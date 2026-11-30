import { languagePack, choices } from './public/i18n/catalog.mjs';
import http from 'node:http';
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { splitRecording } from './speech-chunks.mjs';
import {
  available,
  sarvamTranscript,
  sarvamReadback,
  translateTranscript,
  suggest,
  liveToken,
} from './providers.mjs';
import { registerApi } from './register-api.mjs';
import { uuid, fail, json, body, checkAudio } from './http.mjs';

if (process.env.NODE_ENV === 'production')
  throw new Error('This synthetic shared register runs only in demo mode.');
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
const modulePreloads = [
  '<link rel="preload" href="/languages.json" as="fetch" crossorigin>',
  ...[...assets]
    .filter((name) => name.endsWith('.mjs'))
    .sort()
    .map((name) => `<link rel="modulepreload" href="/${name}">`),
].join('\n    ');
let active = 0;
async function transcribe(req, url) {
  if (active >= 2) throw fail(429, 'Speech engine is busy. Your recording can be retried.');
  const requested = url.searchParams.get('lang');
  const lang = requested === 'auto' ? 'auto' : languagePack(requested).code;
  active++;
  try {
    const audio = await body(req, (lang === 'auto' ? 12 : 180) * 32000 + 44);
    checkAudio(audio);
    const started = Date.now(),
      seconds = ((audio.length - 44) / 32000).toFixed(1);
    // Operational log only: never the transcript or audio.
    const log = (engine, outcome) =>
      console.log(`speech lang=${lang} audio=${seconds}s engine=${engine} ${outcome} ${Date.now() - started}ms`);
    if (available.sarvam && url.searchParams.get('local') !== '1') {
      try {
        const parts = [];
        for (const chunk of splitRecording(audio)) parts.push(await sarvamTranscript(chunk, lang));
        log('sarvam', 'ok');
        return { ...parts[0], text: parts.map((part) => part.text).join(' ') };
      } catch (err) {
        log('sarvam', err.status === 422 ? 'unclear' : 'failed:' + (err.provider || err.name));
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
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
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
      if (url.pathname === '/api/live' && req.method === 'POST') {
        if (!available.gemini) throw fail(503, 'Gemini Live is unavailable.');
        const context = (await body(req, 8000)).toString('utf8');
        const language = languagePack(url.searchParams.get('lang')).name;
        try {
          return json(res, 200, await liveToken(context, language));
        } catch {
          throw fail(503, 'Gemini Live is unavailable right now.');
        }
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
      return await registerApi(req, res, url, space);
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
    // Fetch every module in parallel instead of discovering them import by import.
    if (name === 'index.html')
      content = content.toString().replace('<!-- MODULE_PRELOADS -->', modulePreloads);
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
