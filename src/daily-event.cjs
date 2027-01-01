const tests = require('../data/level-tests.json');
function eventEntries() {
  return tests.flatMap(test => Array.from({length:6},(_,slot) => ({
    id:'event-'+test.tier+'-'+slot,
    questions:Array.from({length:3},(_,i) => test.questions[(slot+i)%test.questions.length])
  })));
}
const entries = eventEntries();
function currentEvent(tier, now = new Date()) {
  const selected = tests.find(x => x.tier === tier) || tests[0];
  const date = now.toISOString().slice(0,10);
  const day = Math.floor(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate())/86400000);
  const slot = day % 6;
  const entry = entries.find(x => x.id === 'event-'+selected.tier+'-'+slot);
  return {
    date, bankId:entry.id, title:'Daily Skill Challenge',
    description:'A fresh three-question challenge for your learning level.',
    tier:selected.tier, range:selected.range, questions:entry.questions,
    endsAt:new Date((day+1)*86400000).toISOString()
  };
}
module.exports = {entries,currentEvent};
