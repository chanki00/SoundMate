// src/ringBuffer.js
// Int16 샘플을 담는 고정 크기 원형 버퍼
export class CircularInt16Buffer {
  constructor(capacitySamples) {
    this.buf = new Int16Array(capacitySamples);
    this.capacity = capacitySamples;
    this.writePos = 0;
    this.filled = 0;
  }

  push(int16Chunk) {
    const n = int16Chunk.length;
    if (n >= this.capacity) {
      // 너무 큰 조각이 오면 마지막 capacity만 보관
      this.buf.set(int16Chunk.subarray(n - this.capacity));
      this.writePos = 0;
      this.filled = this.capacity;
      return;
    }

    const endSpace = this.capacity - this.writePos;
    if (n <= endSpace) {
      this.buf.set(int16Chunk, this.writePos);
      this.writePos += n;
      if (this.writePos === this.capacity) this.writePos = 0;
    } else {
      this.buf.set(int16Chunk.subarray(0, endSpace), this.writePos);
      this.buf.set(int16Chunk.subarray(endSpace), 0);
      this.writePos = n - endSpace;
    }
    this.filled = Math.min(this.filled + n, this.capacity);
  }

  // 마지막 lastSamples 만큼 복사해서 반환 (Int16Array)
  getLastSamples(lastSamples) {
    const n = Math.min(lastSamples, this.filled);
    const out = new Int16Array(n);
    if (n === 0) return out;

    const start = (this.writePos - n + this.capacity) % this.capacity;
    const end = (start + n) % this.capacity;

    if (start < end) {
      out.set(this.buf.subarray(start, end));
    } else {
      const first = this.capacity - start;
      out.set(this.buf.subarray(start, this.capacity), 0);
      out.set(this.buf.subarray(0, end), first);
    }
    return out;
  }
}
