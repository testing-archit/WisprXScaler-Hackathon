import { createHash, randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, rename, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const modelName = 'ggml-small-q5_1.bin';
const modelSize = 190085487;
const checksum = 'ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb';
const revision = '5359861c739e955e79d9a303bcbc70fb988958b1';
const modelUrl =
  'https://huggingface.co/ggerganov/whisper.cpp/resolve/' + revision + '/' + modelName;
let download;

async function installModel(destination) {
  await mkdir(path.dirname(destination), { recursive: true });
  const temp = destination + '.' + randomUUID() + '.partial';
  const hash = createHash('sha256');
  let bytes = 0;
  try {
    const response = await fetch(modelUrl, { signal: AbortSignal.timeout(180000) });
    if (!response.ok || !response.body) throw new Error('Model download unavailable');
    const verify = new Transform({
      transform(chunk, encoding, next) {
        bytes += chunk.length;
        if (bytes > modelSize) return next(new Error('Incorrect model size'));
        hash.update(chunk);
        next(null, chunk);
      },
    });
    await pipeline(response.body, verify, createWriteStream(temp, { flags: 'wx' }));
    if (bytes !== modelSize || hash.digest('hex') !== checksum)
      throw new Error('Invalid speech model');
    await rename(temp, destination);
    return destination;
  } finally {
    await rm(temp, { force: true });
  }
}

// The web server and Sarvam path can start without contacting the model host.
// Concurrent local recordings share the first download; interrupted requests can retry.
export async function ensureModel(dataDir) {
  if (process.env.WHISPER_MODEL) return process.env.WHISPER_MODEL;
  const destination = path.join(dataDir, 'models', modelName);
  try {
    if ((await stat(destination)).size === modelSize) return destination;
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  download ??= installModel(destination).finally(() => {
    download = undefined;
  });
  return download;
}
