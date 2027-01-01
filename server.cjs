const express = require('express');
const fs = require('node:fs');
const path = require('node:path');
const bank = require('./data/bank.json');
const games = require('./data/games.json');
const rules = require('./data/grammar-rules.json');
const curriculum = require('./data/levels.json');
const tenses = require('./data/tenses.json');
const levelTests = require('./data/level-tests.json');
const dailyEvent = require('./src/daily-event.cjs');
const {createStore} = require('./src/learner-store.cjs');
const {accessFor, testById} = require('./src/access-policy.cjs');

function grade(input, learner = null) {
  const entry = [...curriculum.lessons, ...bank.lessons, ...bank.tests, ...levelTests, ...tenses, ...dailyEvent.entries, games.sprint].find(x => x.id === input.id);
  const restrictedTest = testById(input.id);
  if (restrictedTest) {
    const access = accessFor(learner, restrictedTest);
    if (!access.allowed) return {
      status:403,
      body:{
        error:'This practice unlocks at '+(access.requiredLevel?.name || 'the required level')+'.',
        requiredTier:access.requiredTier,
        requiredLevel:access.requiredLevel?.name || null,
        currentLevel:access.currentLevel?.name || null
      }
    };
  }
  const q = entry && Number.isInteger(input.index) && entry.questions[input.index];
  if (q?.type === 'text') {
    if (typeof input.answer !== 'string' || !input.answer.trim()) return {status:400, body:{error:'Enter a short answer.'}};
    const normalize = value => String(value).trim().toLowerCase().replace(/[’‘]/g,"'").replace(/[.,!?;:]/g,'').replace(/\s+/g,' ');
    const accepted = q.acceptedAnswers || [q.answer];
    return {status:200, body:{correct:accepted.some(value=>normalize(value)===normalize(input.answer)),answer:q.answer,why:q.why}};
  }
  if (!q || !Number.isInteger(input.answer) || input.answer < 0 || input.answer >= q.options.length) {
    return {status:400, body:{error:'Invalid question or answer.'}};
  }
  return {status:200, body:{correct:input.answer === q.answer, answer:q.answer, why:q.why}};
}
function checkGrammar(value) {
  let text = typeof value === 'string' ? value.trim() : '';
  if (!text || text.length > 5000) return {status:400, body:{error:'Enter 1–5000 characters.'}};
  const notes = [];
  for (const rule of rules) {
    const expression = new RegExp(rule.pattern, 'gi');
    if (!new RegExp(rule.pattern, 'i').test(text)) continue;
    notes.push(rule.label);
    text = rule.replace ? text.replace(expression, rule.replace) : text.replace(expression, (_, subject, verb) => {
      return subject+' '+(verb.toLowerCase() === 'study' ? 'studies' : verb.toLowerCase()+'s');
    });
  }
  return {status:200, body:{corrected:text, notes}};
}
function createApp(options = {}) {
  const app = express();
  const learners = createStore(options.dataDir || process.env.LEARNER_DATA_DIR || path.join(__dirname,'var'));
  app.use(express.json({limit:'30kb'}));
  app.get('/', (req, res) => {
    res.type('html').send(fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8'));
  });
  app.use('/assets', express.static(path.join(__dirname, 'assets')));
  app.get('/data/:file', (req, res, next) => {
    if (!['bank.json','games.json','levels.json','tenses.json','level-tests.json'].includes(req.params.file)) return next();
    res.sendFile(path.join(__dirname, 'data', req.params.file));
  });
  app.post('/api/learners', (req,res) => {
    const result=learners.create(req.body || {});res.status(result.status).json(result.body);
  });
  app.get('/api/learners/device/:deviceId', (req,res) => {
    const learner=learners.getByDeviceId(req.params.deviceId);
    if (!learner) return res.status(404).json({error:'No explorer is linked to this browser.'});
    res.json(learner);
  });
  app.get('/api/learners/:id', (req,res) => {
    const learner=learners.get(req.params.id);
    if (!learner) return res.status(404).json({error:'Learner not found.'});
    res.json(learner);
  });
  app.put('/api/learners/:id', (req,res) => {
    const result=learners.update(req.params.id,req.body || {});res.status(result.status).json(result.body);
  });
  app.put('/api/learners/:id/progress', (req,res) => {
    const result=learners.update(req.params.id,req.body || {},true);res.status(result.status).json(result.body);
  });
  app.get('/api/leaderboard', (req,res) => res.json(learners.leaderboard()));
  app.get('/api/events/current', (req,res) => res.json(dailyEvent.currentEvent(req.query.tier)));
  app.post('/api/learning', (req, res) => {
    const input = req.body || {};
    let result;
    if (input.action === 'grade') result = grade(input, learners.get(String(input.learnerId || '')) || null);
    else if (input.action === 'grammar') result = checkGrammar(input.text);
    else if (input.action === 'progress') result = {status:200, body:{progress:input.progress || null}};
    else result = {status:400, body:{error:'Unknown action.'}};
    res.status(result.status).json(result.body);
  });
  app.use((err, req, res, next) => {
    res.status(err.status || 500).json({error:'Unable to process request.'});
  });
  return app;
}
if (require.main === module) {
  const port = Number(process.env.PORT || 8080);
  createApp().listen(port, '0.0.0.0', () => console.log('LinguaQuest listening on port '+port));
}
module.exports = {createApp, grade, checkGrammar};
