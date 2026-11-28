import http from 'node:http';
import path from 'node:path';
import os from 'node:os';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { ensureModel } from './whisper-model.mjs';
const execute = promisify(execFile);
const dataDir = process.env.DATA_DIR || '/app/data';
let active = 0;
async function recognize(audio, lang) {
  let folder;
  try {
    folder = await mkdtemp(path.join(os.tmpdir(), 'saathi-'));
    const wav = path.join(folder, 'visit.wav'),
      output = path.join(folder, 'result');
    await writeFile(wav, audio);
    const model = await ensureModel(dataDir);
    if (lang === 'auto') {
      const { stderr } = await execute(
        'whisper-cli', ['-m', model, '-l', 'auto', '-dl', '-t', '4', '-f', wav],
        { timeout: 120000, maxBuffer: 1024 * 1024 },
      );
      const match = /auto-detected language: ([a-z]+) \(p = ([\d.]+)\)/.exec(stderr);
      if (!match || !(Number(match[2]) >= 0.60))
        throw Object.assign(Error('Uncertain language'), { status: 422 });
      return { detected: match[1], engine: 'Offline Whisper' };
    }
    await execute(
      'whisper-cli',
      [
        '-m',
        model,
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
      throw Object.assign(Error('Unclear speech'), { status: 422 });
    return { text, confidence, engine: 'Offline Whisper' };
  } finally {
    if (folder) await rm(folder, { recursive: true, force: true });
  }
}
http
  .createServer(async (req, res) => {
    if (req.url === '/health') {
      res.end('ok');
      return;
    }
    if (req.method !== 'POST' || active >= 2) {
      res.writeHead(503).end();
      return;
    }
    active++;
    try {
      const parts = [];
      let size = 0;
      for await (const part of req) {
        size += part.length;
        if (size > 185 * 32000 + 44) throw Error();
        parts.push(part);
      }
      const lang = new URL(req.url, 'http://offline').searchParams.get('lang') || 'auto';
      if (lang !== 'auto' && !/^[a-z]{2,3}$/.test(lang)) throw Error();
      const result = await recognize(Buffer.concat(parts), lang === 'od' ? 'or' : lang);
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(result));
    } catch (err) {
      res.writeHead(err.status || 503).end();
    } finally {
      active--;
    }
  })
  .listen(3100);
