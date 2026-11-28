import { mkdir, writeFile } from 'node:fs/promises';
import { languages } from '../public/i18n/catalog.mjs';
import { sampleVisit } from '../public/demo-data.mjs';
import { sarvamReadback } from '../providers.mjs';
if (!process.env.SARVAM_API_KEY) throw Error('Set SARVAM_API_KEY in the ignored .env file.');
const directory = new URL('../public/samples/', import.meta.url);
await mkdir(directory, { recursive: true });
for (const pack of languages.values()) {
  if (!pack.sarvamVoice) continue;
  const audio = await sarvamReadback(sampleVisit(pack), pack.code);
  await writeFile(new URL(pack.code + '.wav', directory), audio);
  console.log('Created sample for ' + pack.code);
}
