import { languagePack, choices } from './public/i18n/catalog.mjs';
import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { readdir, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { ensureModel } from './whisper-model.mjs';
import {
  available,
  sarvamTranscript,
  sarvamReadback,
  translateTranscript,
  suggest,
} from './providers.mjs';
import { fields, seedVisits, validate, reasons } from './public/register.mjs';

const execute = promisify(execFile);
const publicDir = fileURLToPath(new URL('./public/', import.meta.url));
const shellDigest = createHash('sha256');
const assets = new Set();
for (const entry of await readdir(publicDir, { withFileTypes: true, recursive: true })) {
  if (!entry.isFile()) continue;
  const name = path.relative(publicDir, path.join(entry.parentPath, entry.name));
  assets.add(name);
}
for (const name of [...assets].sort())
  shellDigest.update(name).update(await readFile(path.join(publicDir, name)));
const shellVersion = shellDigest.digest('hex').slice(0, 16);
const dataDir = process.env.DATA_DIR || fileURLToPath(new URL('./data/', import.meta.url));
await mkdir(dataDir, { recursive: true });
const db = new DatabaseSync(path.join(dataDir, 'register.sqlite'));
db.exec(
  'PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS visits (space TEXT, id TEXT, payload TEXT, reviewed INTEGER DEFAULT 0, PRIMARY KEY(space,id)); CREATE TABLE IF NOT EXISTS spaces(id TEXT PRIMARY KEY)',
);
const insert = db.prepare('INSERT OR IGNORE INTO visits(space,id,payload) VALUES(?,?,?)');
const select = db.prepare('SELECT payload,reviewed FROM visits WHERE space=?');
function openRegister(space) {
  if (db.prepare('SELECT 1 FROM spaces WHERE id=?').get(space)) return;
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('INSERT INTO spaces(id) VALUES(?)').run(space);
    for (const visit of seedVisits()) insert.run(space, visit.id, JSON.stringify(visit));
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
function fail(status, message) {
  return Object.assign(new Error(message), { status });
}
function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}
async function body(req, limit) {
  let length = 0;
  const parts = [];
  for await (const part of req) {
    length += part.length;
    if (length > limit) throw fail(413, 'Recording or visit is too large.');
    parts.push(part);
  }
  return Buffer.concat(parts);
}
function checkAudio(wav) {
  const length = wav.length - 44;
  if (
    length < 3200 ||
    length % 2 ||
    wav.toString('ascii', 0, 4) !== 'RIFF' ||
    wav.toString('ascii', 8, 16) !== 'WAVEfmt ' ||
    wav.readUInt32LE(16) !== 16 ||
    wav.readUInt16LE(20) !== 1 ||
    wav.readUInt16LE(22) !== 1 ||
    wav.readUInt32LE(24) !== 16000 ||
    wav.readUInt16LE(34) !== 16 ||
    wav.toString('ascii', 36, 40) !== 'data' ||
    wav.readUInt32LE(40) !== length
  ) {
    throw fail(422, 'Record again using the visit microphone.');
  }
}
let active = 0;
async function transcribe(req, url) {
  if (active >= 2) throw fail(429, 'Speech engine is busy. Your recording can be retried.');
  const lang = languagePack(url.searchParams.get('lang')).code;
  active++;
  let folder;
  try {
    const audio = await body(req, 16000 * 2 * 185 + 44);
    checkAudio(audio);
    if (
      available.sarvam &&
      url.searchParams.get('local') !== '1' &&
      audio.length <= 30 * 32000 + 44
    ) {
      try {
        return await sarvamTranscript(audio, lang);
      } catch {
        /* Continue with bundled recognition. */
      }
    }
    folder = await mkdtemp(path.join(os.tmpdir(), 'saathi-'));
    const wav = path.join(folder, 'visit.wav'),
      output = path.join(folder, 'result');
    await writeFile(wav, audio);
    await execute(
      'whisper-cli',
      [
        '-m',
        await ensureModel(dataDir),
        '-l',
        lang,
        '-t',
        '4',
        '-bs',
        '5',
        '-bo',
        '5',
        ...(lang === 'hi'
          ? ['--prompt', 'गर्भावस्था रजिस्टर। नाम, महीना, बीपी, रक्तचाप, हीमोग्लोबिन, आयरन, सूजन।']
          : []),
        '-ojf',
        '-of',
        output,
        '-f',
        wav,
      ],
      { timeout: 150000, maxBuffer: 4 * 1024 * 1024 },
    );
    const result = JSON.parse(await readFile(output + '.json', 'utf8'));
    const segments = result.transcription || [];
    const tokens = segments
      .flatMap((s) => s.tokens || [])
      .filter((t) => t.p != null && !t.text.startsWith('[_'));
    const confidence = tokens.length ? tokens.reduce((sum, t) => sum + t.p, 0) / tokens.length : 0;
    const text = segments
      .map((s) => s.text.trim())
      .join(' ')
      .trim();
    if (!text || confidence < 0.39 || /^\s*[[（(].*?[\])）]\s*$/u.test(text))
      throw fail(422, 'Speech was unclear. Record this part again.');
    return { text, confidence, engine: 'Whisper' };
  } catch (err) {
    if (err.status) throw err;
    throw fail(503, 'Speech engine unavailable. Your recording can be retried.');
  } finally {
    active--;
    if (folder) await rm(folder, { recursive: true, force: true });
  }
}
const mime = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.wav': 'audio/wav',
};
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    if (url.pathname === '/languages.json')
      return json(
        res,
        200,
        [...assets]
          .filter((name) => /^lang\/[a-z]{2,3}\.mjs$/.test(name))
          .map((name) => path.basename(name))
          .sort(),
      );
    if (url.pathname === '/health') return json(res, 200, { status: 'ok' });
    if (url.pathname.startsWith('/api/')) {
      const space = req.headers['x-register'];
      if (typeof space !== 'string' || !uuid.test(space))
        throw fail(400, 'Open a valid demo register.');
      if (url.pathname === '/api/providers' && req.method === 'GET')
        return json(res, 200, available);
      if (url.pathname === '/api/translate' && req.method === 'POST') {
        if (!available.sarvam) throw fail(503, 'Translation key not set.');
        const from = url.searchParams.get('from'),
          to = url.searchParams.get('to');
        if (!choices.has(from) || !choices.has(to)) throw fail(422, 'Unknown language.');
        const input = (await body(req, 16000)).toString('utf8');
        return json(res, 200, {
          text: await translateTranscript(
            input,
            languagePack(from).speechCode,
            languagePack(to).speechCode,
          ),
        });
      }
      if (url.pathname === '/api/suggest' && req.method === 'POST') {
        if (!available.gemini) throw fail(503, 'Gemini is unavailable.');
        const text = (await body(req, 6000)).toString('utf8');
        try {
          return json(res, 200, await suggest(text));
        } catch {
          throw fail(503, 'Field suggestions unavailable. Continue with the editable fields.');
        }
      }
      if (url.pathname === '/api/readback' && req.method === 'POST') {
        const text = (await body(req, 6000)).toString('utf8').slice(0, 1800);
        if (!text.trim()) throw fail(422, 'A readback needs text.');
        const lang = languagePack(url.searchParams.get('lang')).code;
        let wav, engine;
        if (available.sarvam && url.searchParams.get('local') !== '1') {
          try {
            wav = await sarvamReadback(text, lang);
            engine = 'Sarvam';
          } catch {
            /* Use the bundled voice. */
          }
        }
        if (!wav) {
          try {
            const result = await execute(
              'espeak-ng',
              ['-v', lang, '-s', '145', '--stdout', '--', text],
              { encoding: 'buffer', timeout: 10000, maxBuffer: 16 * 1024 * 1024 },
            );
            wav = result.stdout;
            engine = 'eSpeak NG';
            if (wav.length > 44) {
              wav.writeUInt32LE(wav.length - 8, 4);
              wav.writeUInt32LE(wav.length - 44, 40);
            }
          } catch {
            throw fail(503, 'Device readback available.');
          }
        }
        res.writeHead(200, {
          'Content-Type': 'audio/wav',
          'Cache-Control': 'no-store',
          'X-Voice-Engine': engine,
        });
        res.end(wav);
        return;
      }
      if (url.pathname === '/api/speech' && req.method === 'POST')
        return json(res, 200, await transcribe(req, url));
      openRegister(space);
      if (url.pathname === '/api/visits' && req.method === 'GET') {
        return json(
          res,
          200,
          select.all(space).map((r) => ({ ...JSON.parse(r.payload), reviewed: !!r.reviewed })),
        );
      }
      if (url.pathname === '/api/visits' && req.method === 'POST') {
        let data;
        try {
          data = JSON.parse(await body(req, 24000));
        } catch (err) {
          throw err.status ? err : fail(400, 'Invalid visit.');
        }
        if (
          !data ||
          !uuid.test(data.id) ||
          data.confirmed !== true ||
          typeof data.at !== 'string' ||
          isNaN(Date.parse(data.at))
        )
          throw fail(422, 'A confirmed and dated visit is required.');
        const visit = Object.fromEntries(fields.map((k) => [k, data[k] ?? null]));
        const issue = validate(visit);
        if (issue) throw fail(422, 'Check the visit field: ' + issue);
        visit.id = data.id;
        visit.at = new Date(data.at).toISOString();
        if (data.transcript != null) {
          if (
            typeof data.transcript !== 'string' ||
            data.transcript.length > 3500 ||
            !choices.has(data.language)
          )
            throw fail(422, 'Invalid transcript.');
          visit.transcript = data.transcript;
          visit.language = data.language;
        }
        const payload = JSON.stringify(visit);
        if (
          !insert.run(space, visit.id, payload).changes &&
          db.prepare('SELECT payload FROM visits WHERE space=? AND id=?').get(space, visit.id)
            ?.payload !== payload
        )
          throw fail(409, 'Visit ID already belongs to a different record.');
        return json(res, 200, { saved: true });
      }
      if (url.pathname === '/api/review' && req.method === 'POST') {
        const id = url.searchParams.get('id');
        const row = db.prepare('SELECT payload FROM visits WHERE space=? AND id=?').get(space, id);
        if (!row || !reasons(JSON.parse(row.payload)).length)
          throw fail(404, 'Review item unavailable.');
        db.prepare('UPDATE visits SET reviewed=1 WHERE space=? AND id=?').run(space, id);
        return json(res, 200, { reviewed: true });
      }
      throw fail(404, 'Unknown action.');
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') throw fail(405, 'Unsupported method.');
    const name = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
    if (!assets.has(name) || !Object.hasOwn(mime, path.extname(name)))
      throw fail(404, 'Page unavailable.');
    let content;
    try {
      content = await readFile(path.join(publicDir, name));
    } catch {
      throw fail(404, 'Page unavailable.');
    }
    if (name === 'sw.js')
      content = content
        .toString()
        .replace('__ASSET_VERSION__', shellVersion)
        .replace(
          '/* SHELL_ASSETS */ []',
          JSON.stringify([
            '/',
            '/languages.json',
            ...[...assets].filter((s) => s !== 'sw.js').map((s) => '/' + s),
          ]),
        );
    res.writeHead(200, { 'Content-Type': mime[path.extname(name)], 'Cache-Control': 'no-cache' });
    res.end(req.method === 'HEAD' ? undefined : content);
  } catch (err) {
    json(res, err.status || 500, {
      error: err.status ? err.message : 'Unable to complete this request.',
    });
  }
});
server.listen(Number(process.env.PORT || 3000), '0.0.0.0', () =>
  console.log('ASHA Saathi register is ready.'),
);
