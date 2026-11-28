import test from 'node:test';
import assert from 'node:assert/strict';
import { demoWorkers, practiceHouseholds, sampleVisit } from '../public/demo-data.mjs';
import { languages } from '../public/i18n/catalog.mjs';
import { extract } from '../public/extract.mjs';
import { seedVisits } from '../public/register.mjs';
import { highestSeverity } from '../public/rules.config.mjs';
test('demo districts have distinct workers, paired villages, and one urgent case', () => {
  assert.equal(demoWorkers.length, 5);
  for (const w of demoWorkers) {
    const homes = practiceHouseholds.filter((p) => p.worker === w.name);
    assert.equal(homes.length, 6);
    assert.equal(new Set(homes.map((p) => p.village)).size, 2);
  }
  assert.equal(seedVisits().filter((v) => highestSeverity(v) === 'urgent').length, 1);
});
for (const [code, pack] of languages)
  test(code + ' sample visit fills the intended card', () => {
    const v = extract(sampleVisit(pack), [], code);
    assert.deepEqual(v, { person: 'home-1', systolic: 128, diastolic: 84, month: 7, hb: 9.5 });
  });
