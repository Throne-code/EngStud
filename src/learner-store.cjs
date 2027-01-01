const fs = require('node:fs');
const path = require('node:path');
const {randomUUID} = require('node:crypto');
const curriculum = require('../data/levels.json');
const bank = require('../data/bank.json');
const games = require('../data/games.json');
const tenses = require('../data/tenses.json');
const levelTests = require('../data/level-tests.json');

const tierIds = curriculum.levels.map(x => x.id);
const interestIds = curriculum.interests.map(x => x.id);
const limits = Object.fromEntries([
  ...[...curriculum.lessons, ...bank.lessons].map(x => ['lesson-'+x.id, x.questions.length*10]),
  ...bank.tests.map(x => ['test-'+x.id, x.questions.length*10]),
  ...levelTests.map(x => ['test-'+x.id, x.questions.length*10]),
  ...tenses.map(x => ['tense-'+x.id, x.questions.length*10]),
  ...curriculum.lessons.map(x => ['mini-lesson-'+x.id, x.questions.length*10]),
  ...levelTests.map(x => ['mini-test-'+x.id, x.questions.length*10]),
  ...bank.tests.map(x => ['mini-test-'+x.id, x.questions.length*10]),
  ...tenses.map(x => ['mini-tense-'+x.id, x.questions.length*10]),
  ['game-words', games.pairs.length*10], ['game-sprint', games.sprint.questions.length*10]
]);
function scoreLimit(key) {
  if (Object.hasOwn(limits,key)) return limits[key];
  return /^event-\d{4}-\d{2}-\d{2}$/.test(key) ? 30 : 0;
}
function cleanProgress(value = {}) {
  value = value && typeof value === 'object' ? value : {};
  const best = {};
  for (const key of Object.keys(value.best || {})) {
    const max = scoreLimit(key);
    if (!max) continue;
    const score = Number(value.best?.[key]);
    if (Number.isFinite(score) && score > 0) best[key] = Math.min(max, Math.floor(score/10)*10);
  }
  const days = Array.isArray(value.days) ? [...new Set(value.days.filter(d => typeof d === 'string' && d.length <= 40))].slice(-400) : [];
  const history = Array.isArray(value.history) ? value.history.filter(x => x && scoreLimit(x.key) && Number.isInteger(x.score) && Number.isInteger(x.total) && x.score >= 0 && x.score <= x.total && typeof x.date === 'string').slice(0,30) : [];
  return {xp:Object.values(best).reduce((a,b) => a+b, 0), best, days, history};
}
function validateProfile(input) {
  const nickname = typeof input.nickname === 'string' ? input.nickname.trim() : '';
  const interests = Array.isArray(input.interests) ? [...new Set(input.interests.filter(x => interestIds.includes(x)))] : [];
  if (!/^[a-zA-Z0-9_]{3,16}$/.test(nickname)) return {error:'Use 3–16 letters, numbers or underscores for your nickname.'};
  if (!tierIds.includes(input.startingTier)) return {error:'Choose a starting level.'};
  if (!interests.length) return {error:'Choose at least one learning interest.'};
  return {nickname, interests, startingTier:input.startingTier};
}
function validDeviceId(value) {
  return typeof value === 'string' && /^[a-zA-Z0-9_-]{24,80}$/.test(value);
}
function createStore(directory) {
  const file = path.join(directory, 'learners.json');
  function read() { return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : []; }
  function write(rows) {
    fs.mkdirSync(directory, {recursive:true});
    const temp = file+'.tmp';
    fs.writeFileSync(temp, JSON.stringify(rows,null,2));
    fs.renameSync(temp,file);
  }
  function create(input) {
    if (!validDeviceId(input.deviceId)) return {status:400, body:{error:'A valid browser identifier is required.'}};
    const profile = validateProfile(input);
    if (profile.error) return {status:400, body:profile};
    const rows = read();
    if (rows.some(x => x.deviceId === input.deviceId)) return {status:409, body:{error:'This browser already has an explorer. Open the saved explorer or edit its profile.'}};
    if (rows.some(x => x.nickname.toLowerCase() === profile.nickname.toLowerCase())) return {status:409, body:{error:'That nickname is already in use.'}};
    const learner = {id:randomUUID(), ...profile, deviceId:input.deviceId, progress:cleanProgress(input.progress), createdAt:new Date().toISOString()};
    rows.push(learner);write(rows);return {status:201, body:learner};
  }
  function get(id) {return read().find(x => x.id === id);}
  function getByDeviceId(deviceId) {return validDeviceId(deviceId) ? read().find(x => x.deviceId === deviceId) : undefined;}
  function update(id, input, progressOnly = false) {
    const rows = read(), learner = rows.find(x => x.id === id);
    if (!learner) return {status:404, body:{error:'Learner not found.'}};
    if (progressOnly) {
      const incoming = cleanProgress(input.progress);
      const best = {...learner.progress.best};
      for (const [key, value] of Object.entries(incoming.best)) best[key] = Math.max(best[key] || 0, value);
      learner.progress = cleanProgress({best, days:[...learner.progress.days,...incoming.days], history:incoming.history.length ? incoming.history : learner.progress.history});
    } else {
      if (input.deviceId !== undefined) {
        if (!validDeviceId(input.deviceId)) return {status:400, body:{error:'A valid browser identifier is required.'}};
        if (rows.some(x => x.id !== id && x.deviceId === input.deviceId)) return {status:409, body:{error:'This browser already has an explorer.'}};
        if (learner.deviceId && learner.deviceId !== input.deviceId) return {status:409, body:{error:'This explorer is already linked to another browser.'}};
      }
      const profile = validateProfile(input);
      if (profile.error) return {status:400, body:profile};
      if (rows.some(x => x.id !== id && x.nickname.toLowerCase() === profile.nickname.toLowerCase())) return {status:409, body:{error:'That nickname is already in use.'}};
      Object.assign(learner,profile);
      if (input.deviceId) learner.deviceId=input.deviceId;
    }
    write(rows);return {status:200, body:learner};
  }
  function leaderboard() {
    return read().map(x => ({nickname:x.nickname, xp:x.progress.xp})).sort((a,b) => b.xp-a.xp || a.nickname.localeCompare(b.nickname)).slice(0,100);
  }
  return {create,get,getByDeviceId,update,leaderboard};
}
module.exports = {createStore, cleanProgress, validateProfile};
