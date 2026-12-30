/* 錄音線程：把話筒聲音分成小段交給頁面 */
registerProcessor('rec', class extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Float32Array(2048); this.n = 0 }
  process(ins) { const x = ins[0][0]; if (x) for (let i = 0; i < x.length; i++) { this.b[this.n++] = x[i]; if (this.n === 2048) { this.port.postMessage(this.b.slice()); this.n = 0 } } return true }
});
