class Capture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = new Float32Array(2048);
    this.position = 0;
    this.port.onmessage = (e) => {
      if (e.data === 'flush') {
        this.port.postMessage(this.buffer.slice(0, this.position));
        this.port.postMessage('done');
      }
    };
  }
  process(inputs) {
    const channel = inputs[0]?.[0];
    if (!channel) return true;
    for (const sample of channel) {
      this.buffer[this.position++] = sample;
      if (this.position === this.buffer.length) {
        this.port.postMessage(this.buffer);
        this.position = 0;
      }
    }
    return true;
  }
}
registerProcessor('capture', Capture);
