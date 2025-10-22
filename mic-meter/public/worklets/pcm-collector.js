// public/worklets/pcm-collector.js
// 입력 오디오(Float32) → Int16으로 변환하여 메인 스레드로 전송
class PCMCollector extends AudioWorkletProcessor {
  constructor() {
    super();
    this.tmp = null;
    this.sampleRate = sampleRate; // 오디오 컨텍스트의 샘플레이트
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || input.length === 0) return true;

    const ch0 = input[0]; // mono만 사용 (channel 0)
    if (!ch0 || ch0.length === 0) return true;

    // Float32 [-1,1] → Int16 [-32768,32767]
    const len = ch0.length;
    if (!this.tmp || this.tmp.length !== len) this.tmp = new Int16Array(len);
    for (let i = 0; i < len; i++) {
      let s = ch0[i];
      s = Math.max(-1, Math.min(1, s));
      this.tmp[i] = (s * 0x7fff) | 0;
    }

    // 현재 오디오 타임도 넘겨줌(절대 필요하진 않지만 참고용)
    this.port.postMessage({
      type: 'pcm',
      sr: this.sampleRate,
      chunk: this.tmp,
      t: currentTime // seconds
    });

    return true;
  }
}

registerProcessor('pcm-collector', PCMCollector);
