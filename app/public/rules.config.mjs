import { languages, languagePack } from './i18n/catalog.mjs';
const source =
  'Based on MoHFW high-risk pregnancy and newborn care guidance, to be verified by a clinician.';
function rule(id, key, severity, condition) {
  const label = Object.fromEntries(
    [...languages].map(([code, pack]) => [code, pack.ui[key] || pack.symptoms[key]?.split('|')[0]]),
  );
  return { id, label, condition, severity, source };
}
const has = (v, key) => v.symptoms?.includes(key);
const raised = (v) => v.systolic >= 140 || v.diastolic >= 90;
export const rules = [
  rule(
    'age',
    'ageForAnmReview',
    'review',
    (v) => Number.isFinite(v.age) && (v.age < 18 || v.age > 35),
  ),
  rule('bp', 'raisedBloodPressure', 'review', raised),
  rule('severeHb', 'haemoglobinBelow7', 'urgent', (v) => Number.isFinite(v.hb) && v.hb < 7),
  rule(
    'lowHb',
    'haemoglobinBelow11',
    'review',
    (v) => Number.isFinite(v.hb) && v.hb >= 7 && v.hb < 11,
  ),
  rule('swellingBp', 'swellingBp', 'urgent', (v) => raised(v) && has(v, 'swelling')),
  rule('bleeding', 'bleeding', 'urgent', (v) => has(v, 'bleeding')),
  rule('headache', 'severeHeadache', 'urgent', (v) => has(v, 'headache')),
  rule('vision', 'blurredVision', 'urgent', (v) => has(v, 'vision')),
  rule('seizures', 'convulsions', 'urgent', (v) => has(v, 'seizures')),
  rule('movement', 'reducedFetalMovement', 'urgent', (v) => has(v, 'movement')),
  rule('leakingWater', 'leakingWater', 'urgent', (v) => has(v, 'leakingWater')),
  rule('fever', 'fever', 'review', (v) => has(v, 'fever')),
  rule('highFever', 'highFever', 'urgent', (v) => v.extra?.motherTemperature >= 38),
  rule('breathless', 'breathless', 'urgent', (v) => has(v, 'breathless')),
  rule('abdominalPain', 'abdominalPain', 'review', (v) => has(v, 'abdominalPain')),
  rule('caesarean', 'previousCSection', 'review', (v) => has(v, 'caesarean')),
  rule('stillbirth', 'previousStillbirth', 'review', (v) => has(v, 'stillbirth')),
  rule(
    'lowBirthWeight',
    'lowBirthWeight',
    'review',
    (v) => Number.isFinite(v.extra?.babyWeight) && v.extra.babyWeight < 2.5,
  ),
  rule(
    'babyHeat',
    'babyHeat',
    'urgent',
    (v) =>
      Number.isFinite(v.extra?.babyTemperature) &&
      (v.extra.babyTemperature < 35.5 || v.extra.babyTemperature >= 37.5),
  ),
  rule('notFeeding', 'notFeeding', 'urgent', (v) => v.extra?.notFeeding === true),
  rule(
    'fastBreathing',
    'fastBreathing',
    'urgent',
    (v) => v.extra?.fastBreathing === true || v.extra?.breaths >= 60,
  ),
  rule('jaundice', 'jaundice', 'review', (v) => v.extra?.jaundice === true),
  rule('cord', 'cord', 'watch', (v) => v.extra?.cord === true),
  rule('feedingProblem', 'feedingProblem', 'review', (v) => v.extra?.feedingProblem === true),
];
export const findFlags = (visit) => rules.filter((rule) => rule.condition(visit));
export function ruleLabel(id, code) {
  return rules.find((rule) => rule.id === id)?.label[languagePack(code).code];
}
export const severityRank = { urgent: 0, review: 1, watch: 2 };
export function highestSeverity(visit) {
  return findFlags(visit)
    .map((r) => r.severity)
    .sort((a, b) => severityRank[a] - severityRank[b])[0];
}
