// Input has already been validated as mono signed PCM, 16 kHz with a 44-byte header.
export function splitRecording(wav) {
  const bytesPerSecond = 32000,
    limit = 28 * bytesPerSecond,
    chunks = [];
  let start = 44;
  while (start < wav.length) {
    let end = Math.min(start + limit, wav.length);
    if (end < wav.length) {
      // Prefer the quietest 20 ms window in the last four seconds before the cap.
      let bestEnergy = Infinity;
      for (let pos = end - 4 * bytesPerSecond; pos + 640 <= start + limit; pos += 640) {
        let energy = 0;
        for (let i = pos; i < pos + 640; i += 2) energy += wav.readInt16LE(i) ** 2;
        if (energy <= bestEnergy) {
          bestEnergy = energy;
          end = pos + 320;
        }
      }
    }
    const chunk = Buffer.concat([wav.subarray(0, 44), wav.subarray(start, end)]);
    chunk.writeUInt32LE(chunk.length - 8, 4);
    chunk.writeUInt32LE(chunk.length - 44, 40);
    chunks.push(chunk);
    start = end;
  }
  return chunks;
}
