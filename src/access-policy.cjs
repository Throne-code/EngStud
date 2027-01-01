const curriculum = require('../data/levels.json');
const levelTests = require('../data/level-tests.json');
const internationalTests = require('../data/bank.json').tests;

const internationalRequirements = {
  toeic: 'intermediate',
  toefl: 'upper',
  ielts: 'advanced'
};
function learnerTierIndex(learner) {
  if (!learner) return -1;
  let index = curriculum.levels.findIndex(x => x.id === learner.startingTier);
  if (index < 0) return -1;
  while (index < curriculum.levels.length - 1) {
    const lessons = curriculum.lessons.filter(x => x.tier === curriculum.levels[index].id);
    if (lessons.length !== 3 || !lessons.every(x => (learner.progress?.best?.['lesson-'+x.id] || 0) >= 20)) break;
    index++;
  }
  return index;
}
function requirementFor(test) {
  if (!test) return null;
  return test.tier || internationalRequirements[test.id] || null;
}
function accessFor(learner, test) {
  const requiredTier = requirementFor(test);
  const requiredIndex = curriculum.levels.findIndex(x => x.id === requiredTier);
  const currentIndex = learnerTierIndex(learner);
  return {
    allowed: requiredIndex >= 0 && currentIndex >= requiredIndex,
    requiredTier,
    requiredLevel: requiredIndex >= 0 ? curriculum.levels[requiredIndex] : null,
    currentLevel: currentIndex >= 0 ? curriculum.levels[currentIndex] : null
  };
}
function testById(id) {
  return [...levelTests, ...internationalTests].find(x => x.id === id);
}
module.exports = {internationalRequirements, learnerTierIndex, requirementFor, accessFor, testById};
