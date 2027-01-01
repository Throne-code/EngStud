const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {createApp, grade} = require('../server.cjs');
const curriculum = require('../data/levels.json');

test('all four learning stages contain valid, gradable quests', () => {
  assert.equal(curriculum.levels.length, 4);
  assert.equal(curriculum.lessons.length, 12);
  for (const level of curriculum.levels) {
    const lessons = curriculum.lessons.filter(x => x.tier === level.id);
    assert.equal(lessons.length, 3);
    for (const lesson of lessons) {
      assert.equal(lesson.questions.length, 3);
      lesson.questions.forEach((q,index) => {
        assert.ok(q.options[q.answer]);
        assert.equal(grade({id:lesson.id,index,answer:q.answer}).body.correct, true);
      });
    }
  }
});
test('nickname, profile persistence, progress and leaderboard', {timeout:15000}, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'linguaquest-test-'));
  const server = createApp({dataDir:dir}).listen(0,'127.0.0.1');
  await new Promise((resolve,reject) => {server.once('listening',resolve);server.once('error',reject);});
  const base = 'http://127.0.0.1:'+server.address().port;
  const call = async (url,method='GET',body) => {
    const res = await fetch(base+url,{method,headers:body?{'content-type':'application/json'}:{},body:body?JSON.stringify(body):undefined});
    return {status:res.status,body:await res.json()};
  };
  try {
    const profile = {nickname:'PixelLearner',startingTier:'beginner',interests:['travel'],deviceId:'browser_test_device_000000000001'};
    assert.equal((await call('/api/learners','POST',{...profile,nickname:''})).status,400);
    assert.equal((await call('/api/learners','POST',{...profile,interests:[]})).status,400);
    assert.equal((await call('/api/learners','POST',{nickname:'NoDevice',startingTier:'beginner',interests:['travel']})).status,400);
    const created = await call('/api/learners','POST',profile);
    assert.equal(created.status,201);
    const id = created.body.id;
    assert.equal((await call('/api/learners','POST',{...profile,nickname:'pixellearner'})).status,409);
    assert.equal((await call('/api/learners','POST',{...profile,nickname:'SecondExplorer'})).status,409);
    assert.equal((await call('/api/learners/device/'+profile.deviceId)).body.id,id);
    assert.equal((await call('/api/learners/device/browser_other_device_000000000001')).status,404);
    const updated = await call('/api/learners/'+id+'/progress','PUT',{progress:{best:{'lesson-a1-everyday':30},days:['Mon'],history:[]}});
    assert.equal(updated.body.progress.xp,30);
    const stale = await call('/api/learners/'+id+'/progress','PUT',{progress:{best:{'lesson-a1-everyday':10}}});
    assert.equal(stale.body.progress.xp,30);
    assert.equal((await call('/api/learners/'+id)).body.nickname,'PixelLearner');
    assert.deepEqual((await call('/api/leaderboard')).body,[{nickname:'PixelLearner',xp:30}]);
    assert.equal((await call('/api/learners/'+id,'PUT',{...profile,nickname:'NewPixel',startingTier:'intermediate'})).body.startingTier,'intermediate');
    assert.equal((await call('/api/learners','POST',{...profile,nickname:'SecondAfterEdit'})).status,409);
  } finally {
    await new Promise(resolve => server.close(resolve));
    const file = path.join(dir,'learners.json');
    if (fs.existsSync(file)) fs.unlinkSync(file);
    fs.rmdirSync(dir);
  }
});
