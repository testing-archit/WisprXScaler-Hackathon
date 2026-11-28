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

export { uuid, fail, json, body, checkAudio };
