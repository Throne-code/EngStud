const test = require('node:test');
const assert = require('node:assert/strict');
const tenses = require('../data/tenses.json');
const levelTests = require('../data/level-tests.json');
const bank = require('../data/bank.json');
const curriculum = require('../data/levels.json');
const {grade} = require('../server.cjs');
const {currentEvent} = require('../src/daily-event.cjs');
const {cleanProgress} = require('../src/learner-store.cjs');
const {accessFor, learnerTierIndex, testById} = require('../src/access-policy.cjs');

test('tense lessons and every expanded test set have gradable questions', () => {
  assert.equal(tenses.length,12);
  assert.deepEqual(tenses.map(item=>item.questions.length),Array(12).fill(5));
  assert.equal(new Set(tenses.map(t=>t.stage)).size,3);
  assert.equal(levelTests.length,4);
  assert.deepEqual([...levelTests,...bank.tests].map(item=>item.questions.length),Array(7).fill(10));
  assert.equal([...levelTests,...bank.tests].reduce((count,item)=>count+item.questions.length,0),70);
  assert.ok([...levelTests,...bank.tests].every(item=>item.questions.some(q=>q.type==='text')&&item.questions.some(q=>q.type!=='text')));
  for (const item of [...tenses,...levelTests,...bank.tests]) {
    item.questions.forEach((q,index) => {
      if(q.type==='text')assert.ok(q.acceptedAnswers.includes(q.answer));
      else assert.ok(q.options[q.answer]);
      const advanced={startingTier:'advanced',progress:{best:{}}};
      assert.equal(grade({id:item.id,index,answer:q.answer},advanced).body.correct,true);
    });
  }
  for (const tense of tenses) {
    assert.ok(tense.form && tense.usage);
    assert.equal(tense.examples.length,3);
  }
});
test('every learning quest includes a complete case mission', () => {
  assert.equal(curriculum.lessons.length,12);
  assert.equal(curriculum.lessons.reduce((count,lesson)=>count+1+lesson.alternateCases.length,0),24);
  for(const lesson of curriculum.lessons){
    assert.ok(lesson.caseStudy?.title);
    assert.ok(lesson.caseStudy?.scenario);
    assert.ok(lesson.caseStudy?.mission);
    assert.ok(lesson.alternateCases?.length >= 1);
    assert.ok(lesson.alternateCases.every(item=>item.title&&item.scenario&&item.mission));
    assert.equal(new Set([lesson.caseStudy.title,...lesson.alternateCases.map(item=>item.title)]).size,1+lesson.alternateCases.length);
  }
});
test('typed mock-test answers ignore case and surrounding whitespace', () => {
  const advanced={startingTier:'advanced',progress:{best:{}}};
  assert.equal(grade({id:'level-beginner',index:1,answer:' IS '},advanced).body.correct,true);
  assert.equal(grade({id:'level-beginner',index:1,answer:'are'},advanced).body.correct,false);
  assert.equal(grade({id:'level-beginner',index:1,answer:''},advanced).status,400);
});
test('mock tests unlock only at the learner current or a lower level', () => {
  const beginner={startingTier:'beginner',progress:{best:{}}};
  assert.equal(learnerTierIndex(beginner),0);
  assert.equal(accessFor(beginner,testById('level-beginner')).allowed,true);
  assert.equal(accessFor(beginner,testById('level-intermediate')).allowed,false);
  assert.equal(accessFor(beginner,testById('toeic')).allowed,false);
  assert.equal(accessFor(beginner,testById('toefl')).allowed,false);
  assert.equal(accessFor(beginner,testById('ielts')).allowed,false);
  const upper={startingTier:'upper',progress:{best:{}}};
  assert.equal(accessFor(upper,testById('level-intermediate')).allowed,true);
  assert.equal(accessFor(upper,testById('toeic')).allowed,true);
  assert.equal(accessFor(upper,testById('toefl')).allowed,true);
  assert.equal(accessFor(upper,testById('ielts')).allowed,false);
  const advanced={startingTier:'advanced',progress:{best:{}}};
  assert.equal(accessFor(advanced,testById('ielts')).allowed,true);
  assert.equal(grade({id:'ielts',index:0,answer:1},upper).status,403);
  assert.equal(grade({id:'level-intermediate',index:0,answer:0},beginner).status,403);
});
test('mock tests unlock by meeting the full previous learning stage', () => {
  const learner={startingTier:'beginner',progress:{best:{}}};
  for(const lesson of curriculumLessons()){
    learner.progress.best['lesson-'+lesson.id]=20;
  }
  assert.equal(learnerTierIndex(learner),1);
  assert.equal(accessFor(learner,testById('level-intermediate')).allowed,true);
  assert.equal(accessFor(learner,testById('toeic')).allowed,true);
  assert.equal(accessFor(learner,testById('ielts')).allowed,false);
});
function curriculumLessons(){return curriculum.lessons.filter(x=>x.tier==='beginner');}
test('daily event is stable within a UTC day and matches grading', () => {
  const morning = currentEvent('beginner',new Date('2027-01-01T02:00:00Z'));
  const evening = currentEvent('beginner',new Date('2027-01-01T23:59:59Z'));
  assert.deepEqual(morning,evening);
  assert.equal(morning.endsAt,'2027-01-02T00:00:00.000Z');
  assert.equal(morning.questions.length,3);
  morning.questions.forEach((q,index) => assert.equal(grade({id:morning.bankId,index,answer:q.answer}).body.correct,true));
  assert.notEqual(currentEvent('beginner',new Date('2027-01-02T02:00:00Z')).bankId,morning.bankId);
});
test('new activities contribute bounded XP', () => {
  const progress=cleanProgress({best:{'tense-present-simple':20,'test-level-beginner':1000,'mini-lesson-a1-everyday':1000,'event-2027-01-01':1000}});
  assert.equal(progress.xp,180);
  assert.equal(progress.best['test-level-beginner'],100);
  assert.equal(progress.best['event-2027-01-01'],30);
  assert.equal(progress.best['mini-lesson-a1-everyday'],30);
});
