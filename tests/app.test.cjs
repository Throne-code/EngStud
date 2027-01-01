const test = require('node:test');
const assert = require('node:assert/strict');
const {Readable} = require('node:stream');
const fs = require('node:fs');
const path = require('node:path');
const {handler} = require('../preview-server.cjs');
const bank = require('../data/bank.json');
const games = require('../data/games.json');

function request(payload) {
  return new Promise((resolve, reject) => {
    const req = Readable.from([JSON.stringify(payload)]);
    req.url = '/api.php';
    req.method = 'POST';
    const res = {
      writeHead(status) { this.status = status; },
      end(body) { resolve({status:this.status, body:JSON.parse(body)}); }
    };
    try { handler(req, res); } catch (error) { reject(error); }
  });
}
test('all questions have valid answers and explanations', () => {
  const entries = [...bank.lessons, ...bank.tests, games.sprint];
  assert.equal(new Set(entries.map(e => e.id)).size, entries.length);
  for (const entry of entries) for (const q of entry.questions) {
    assert.ok(q.prompt && q.why);
    if (q.type === 'text') {
      assert.equal(typeof q.answer,'string');
      assert.ok(q.acceptedAnswers.includes(q.answer));
    } else {
      assert.ok(q.options.length >= 2);
      assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length);
    }
  }
  assert.equal(games.pairs.length, 6);
});
test('grading returns correct and incorrect results', async () => {
  const good = await request({action:'grade', id:'grammar', index:0, answer:1});
  assert.equal(good.status, 200);
  assert.equal(good.body.correct, true);
  const bad = await request({action:'grade', id:'sprint', index:0, answer:0});
  assert.equal(bad.body.correct, false);
  const typed = await request({action:'grade', id:'toeic', index:1, answer:' BY '});
  assert.equal(typed.status,200);
  assert.equal(typed.body.correct,true);
  const typedWrong = await request({action:'grade', id:'toeic', index:1, answer:'during'});
  assert.equal(typedWrong.body.correct,false);
  const invalid = await request({action:'grade', id:'missing', index:0, answer:0});
  assert.equal(invalid.status, 400);
});
test('grammar suggests corrections and handles empty text', async () => {
  const result = await request({action:'grammar', text:'She go to school. They is happy. He study daily.'});
  assert.equal(result.body.corrected, 'She goes to school. They are happy. He studies daily.');
  assert.equal(result.body.notes.length, 3);
  assert.equal((await request({action:'grammar', text:''})).status, 400);
});
test('application assets exist', () => {
  for (const file of ['index.php','api.php','assets/app.js','assets/art.js','assets/style.css']) {
    assert.ok(fs.existsSync(path.join(__dirname, '..', file)));
  }
});
