import test from 'node:test';
import assert from 'node:assert/strict';
import { profileTarget } from '../public/profile-voice.mjs';

test('spoken profile requests name one woman, or ask when the name is shared', () => {
  assert.equal(profileTarget('Rekha ki profile dikhao'), 'home-1');
  assert.equal(profileTarget('रेखा की जानकारी'), 'home-1');
  assert.equal(profileTarget('Tell me about Anita'), 'home-2');
  assert.equal(profileTarget('Rekha Devi, saatvan mahina, BP 140 by 90'), null);
  assert.equal(profileTarget('profile'), null);
  assert.equal(profileTarget('Sunita Devi ki profile').choices.length, 2);
});
