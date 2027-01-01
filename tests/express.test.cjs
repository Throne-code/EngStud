const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {createApp, grade, checkGrammar} = require('../server.cjs');

test('Express learning services grade and correct text', () => {
  assert.equal(grade({id:'toeic', index:0, answer:1},{startingTier:'intermediate',progress:{best:{}}}).body.correct, true);
  assert.equal(grade({id:'sprint', index:0, answer:0}).body.correct, false);
  assert.equal(grade({id:'unknown', index:0, answer:0}).status, 400);
  assert.equal(checkGrammar('She go to school. They is happy.').body.corrected, 'She goes to school. They are happy.');
  assert.equal(checkGrammar('').status, 400);
});
test('Express serves the dashboard, data and API', {timeout:15000}, async () => {
  const dataDir=fs.mkdtempSync(path.join(os.tmpdir(),'linguaquest-http-test-'));
  const server = createApp({dataDir}).listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  const base = 'http://127.0.0.1:'+server.address().port;
  try {
    const page = await fetch(base, {signal:AbortSignal.timeout(5000)});
    assert.equal(page.status, 200);
    assert.match(await page.text(), /LinguaQuest/);
    const css = await fetch(base+'/assets/style.css');
    assert.equal(css.status, 200);
    const data = await fetch(base+'/data/bank.json');
    assert.equal((await data.json()).tests.length, 3);
    const tenses = await fetch(base+'/data/tenses.json');
    assert.equal((await tenses.json()).length, 12);
    const event = await fetch(base+'/api/events/current?tier=beginner');
    assert.equal((await event.json()).questions.length, 3);
    const result = await fetch(base+'/api/learning', {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({action:'grammar', text:'He have a book.'})});
    assert.equal((await result.json()).corrected, 'He has a book.');
    const invalid = await fetch(base+'/api/learning', {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({action:'grade',id:'missing'})});
    assert.equal(invalid.status, 400);
    const deviceId='browser_http_test_000000000001';
    const signup={nickname:'TestBeginner',startingTier:'beginner',interests:['travel'],deviceId};
    const beginner=await fetch(base+'/api/learners',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(signup)});
    const learner=await beginner.json();
    assert.equal(beginner.status,201);
    const sameBrowser=await fetch(base+'/api/learners',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...signup,nickname:'SecondExplorer'})});
    assert.equal(sameBrowser.status,409);
    const restored=await fetch(base+'/api/learners/device/'+deviceId);
    assert.equal((await restored.json()).id,learner.id);
    const locked=await fetch(base+'/api/learning',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'grade',id:'level-intermediate',index:0,answer:0,learnerId:learner.id})});
    assert.equal(locked.status,403);
    assert.equal((await locked.json()).requiredLevel,'Intermediate');
    const open=await fetch(base+'/api/learning',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'grade',id:'level-beginner',index:0,answer:0,learnerId:learner.id})});
    assert.equal(open.status,200);
    const typed=await fetch(base+'/api/learning',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'grade',id:'level-beginner',index:1,answer:' IS ',learnerId:learner.id})});
    assert.equal(typed.status,200);
    assert.equal((await typed.json()).correct,true);
  } finally {
    await new Promise(resolve => server.close(resolve));
    const file=path.join(dataDir,'learners.json');
    if(fs.existsSync(file))fs.unlinkSync(file);
    fs.rmdirSync(dataDir);
  }
});
