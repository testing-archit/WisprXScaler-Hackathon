import {stages} from './public/referrals.mjs';
import { validRegistration } from './public/registration.mjs';
import { languagePack, choices } from './public/i18n/catalog.mjs';
import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { readdir, mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { splitRecording } from './speech-chunks.mjs';
import {
  available,
  sarvamTranscript,
  sarvamReadback,
  translateTranscript,
  suggest,
} from './providers.mjs';
import { workers, households, fields, seedVisits, validate, reasons } from './public/register.mjs';

const offlineUrl = process.env.OFFLINE_SPEECH_URL || 'http://offline-speech:3100';
async function offlineAvailable() {
  try {
    return (await fetch(offlineUrl + '/health', { signal: AbortSignal.timeout(500) })).ok;
  } catch {
    return false;
  }
}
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
db.exec('CREATE TABLE IF NOT EXISTS households(space TEXT,id TEXT,payload TEXT,PRIMARY KEY(space,id))');
const householdRows=space=>db.prepare('SELECT payload FROM households WHERE space=?').all(space).map(r=>JSON.parse(r.payload));
db.exec('CREATE TABLE IF NOT EXISTS referrals(space TEXT,visitId TEXT,stage INTEGER,PRIMARY KEY(space,visitId))');
db.exec('CREATE TABLE IF NOT EXISTS audio(space TEXT,visitId TEXT,pcm BLOB,PRIMARY KEY(space,visitId))');
const hasAudio=db.prepare('SELECT 1 FROM audio WHERE space=? AND visitId=?');
const statusFor=db.prepare('SELECT stage FROM referrals WHERE space=? AND visitId=?');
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
  try {
    const audio = await body(req, 180 * 32000 + 44);
    checkAudio(audio);
    if (available.sarvam && url.searchParams.get('local') !== '1') {
      try {
        const parts = [];
        for (const chunk of splitRecording(audio)) parts.push(await sarvamTranscript(chunk, lang));
        return { ...parts[0], text: parts.map((part) => part.text).join(' ') };
      } catch (err) {
        if (err.status === 422) throw err;
      }
    }
    const response = await fetch(offlineUrl + '/speech?lang=' + lang, {
      method: 'POST',
      body: audio,
      signal: AbortSignal.timeout(345000),
    });
    if (!response.ok) throw fail(response.status, 'Speech unavailable.');
    return await response.json();
  } catch (err) {
    if (err.status) throw err;
    throw fail(503, 'Speech engine unavailable. Your recording can be retried.');
  } finally {
    active--;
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
        return json(res, 200, { ...available, offline: await offlineAvailable() });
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
          return json(
            res,
            200,
            await suggest(text, languagePack(url.searchParams.get('lang')).code),
          );
        } catch {
          throw fail(503, 'Field suggestions unavailable. Continue with the editable fields.');
        }
      }
      if (url.pathname === '/api/readback' && req.method === 'POST') {
        const text = (await body(req, 6000)).toString('utf8').slice(0, 1800);
        if (!text.trim()) throw fail(422, 'A readback needs text.');
        const lang = languagePack(url.searchParams.get('lang')).code;
        if (
          !available.sarvam ||
          !languagePack(lang).sarvamVoice ||
          url.searchParams.get('local') === '1'
        )
          throw fail(503, 'Device readback available.');
        const wav = await sarvamReadback(text, lang);
        const engine = 'Sarvam';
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
      if(url.pathname==='/api/households' && req.method==='GET')return json(res,200,householdRows(space));
      if(url.pathname==='/api/households' && req.method==='POST'){
        let row;try{row=JSON.parse(await body(req,8192));}catch{throw fail(400,'Invalid registration.');}
        if(!row || !uuid.test(row.id) || row.confirmed!==true || !validRegistration(row))throw fail(422,'Check registration.');
        const payload=JSON.stringify(row);
        const added=db.prepare('INSERT OR IGNORE INTO households VALUES(?,?,?)').run(space,row.id,payload);
        if(!added.changes && db.prepare('SELECT payload FROM households WHERE space=? AND id=?').get(space,row.id)?.payload!==payload) throw fail(409,'Registration already exists.');
        return json(res,200,{saved:true});
      }
      if(url.pathname==='/api/audio'){
        const id=url.searchParams.get('id');
        if(!db.prepare('SELECT 1 FROM visits WHERE space=? AND id=?').get(space,id))throw fail(404,'Confirmed visit required.');
        if(req.method==='POST'){
          const pcm=await body(req,185*32000+44);checkAudio(pcm);
          const inserted=db.prepare('INSERT OR IGNORE INTO audio VALUES(?,?,?)').run(space,id,pcm);
          if(!inserted.changes && !db.prepare('SELECT 1 FROM audio WHERE space=? AND visitId=? AND pcm=?').get(space,id,pcm))throw fail(409,'Different audio already stored.');
          return json(res,200,{saved:true});
        }
        if(req.method==='GET'){
          const row=db.prepare('SELECT pcm FROM audio WHERE space=? AND visitId=?').get(space,id);
          if(!row)throw fail(404,'Recording unavailable.');
          res.writeHead(200,{'Content-Type':'audio/wav','Cache-Control':'no-store'});res.end(row.pcm);return;
        }
      }
      if(url.pathname==='/api/referrals' && req.method==='POST'){
        let data;try{data=JSON.parse(await body(req,4096));}catch{throw fail(400,'Invalid referral');}
        const index=stages.indexOf(data?.status),visit=db.prepare('SELECT payload FROM visits WHERE space=? AND id=?').get(space,String(data?.visitId));
        if(data?.confirmed!==true || index<0 || !visit || !reasons(JSON.parse(visit.payload)).length)throw fail(422,'Confirm a flagged visit.');
        db.prepare('INSERT INTO referrals VALUES(?,?,?) ON CONFLICT(space,visitId) DO UPDATE SET stage=max(stage,excluded.stage)').run(space,data.visitId,index);
        return json(res,200,{saved:true});
      }
      if (url.pathname === '/api/visits' && req.method === 'GET') {
        return json(
          res,
          200,
          select.all(space).map(r=>{const v=JSON.parse(r.payload);return {...v,reviewed:!!r.reviewed,hasAudio:!!hasAudio.get(space,v.id),referral:stages[statusFor.get(space,v.id)?.stage]};}),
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
        if(data.type!=null){visit.type=data.type;visit.extra=data.extra;}
        if(workers.includes(data.worker))visit.worker=data.worker;
        const issue = validate(visit,[...households,...householdRows(space)]);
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
        if (['Browser', 'Sarvam', 'Offline Whisper'].includes(data.engine))
          visit.engine = data.engine;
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
