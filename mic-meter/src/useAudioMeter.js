// src/useAudioMeter.js
import { useEffect, useRef, useState, useCallback } from "react";
import { CircularInt16Buffer } from "./ringBuffer";

export default function useAudioMeter() {
  const [supported] = useState(!!navigator.mediaDevices?.getUserMedia);
  const [devices, setDevices] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState(null);
  const [error, setError] = useState(null);

  const [rms, setRms] = useState(0);
  const [peak, setPeak] = useState(0);
  const [dbfs, setDbfs] = useState(-Infinity);

  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const dataRef = useRef(null);
  const sourceRef = useRef(null);
  const rafRef = useRef(null);
  const streamRef = useRef(null);

  // PCM 수집/버퍼
  const ringRef = useRef(null);
  const sampleRateRef = useRef(16000);
  const workletNodeRef = useRef(null);

  const stop = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;

    if (workletNodeRef.current) {
      try { workletNodeRef.current.port.onmessage = null; } catch {}
      try { workletNodeRef.current.disconnect(); } catch {}
      workletNodeRef.current = null;
    }
    if (sourceRef.current) {
      try { sourceRef.current.disconnect(); } catch {}
      sourceRef.current = null;
    }
    if (analyserRef.current) {
      try { analyserRef.current.disconnect(); } catch {}
      analyserRef.current = null;
    }
    if (audioCtxRef.current) {
      try { audioCtxRef.current.close(); } catch {}
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    ringRef.current = null;
  }, []);

  const refreshDevices = useCallback(async () => {
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      const mics = list.filter(d => d.kind === "audioinput")
        .map(d => ({ deviceId: d.deviceId, label: d.label || "마이크" }));
      setDevices(mics);
      if (mics.length > 0 && !selectedDeviceId) setSelectedDeviceId(mics[0].deviceId);
    } catch {}
  }, [selectedDeviceId]);

  const start = useCallback(async (deviceId = null) => {
    setError(null);
    stop();

    if (!supported) {
      setError("이 브라우저는 마이크 캡처를 지원하지 않습니다.");
      return;
    }

    try {
      const constraints = {
        audio: {
          deviceId: deviceId ? { exact: deviceId } : undefined,
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          channelCount: 1
        }
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;

      await refreshDevices();

      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ctx = new Ctx({ sampleRate: sampleRateRef.current });
      audioCtxRef.current = ctx;

      const source = ctx.createMediaStreamSource(stream);
      sourceRef.current = source;

      // 레벨 측정용
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyserRef.current = analyser;
      source.connect(analyser);

      // PCM 수집용 Worklet
      await ctx.audioWorklet.addModule('/worklets/pcm-collector.js');
      const workletNode = new AudioWorkletNode(ctx, 'pcm-collector');
      workletNodeRef.current = workletNode;
      source.connect(workletNode);

      // 원형버퍼(최근 12초 보관)
      const sr = ctx.sampleRate;
      sampleRateRef.current = sr;
      ringRef.current = new CircularInt16Buffer(Math.ceil(sr * 12));

      workletNode.port.onmessage = (ev) => {
        const { type, chunk } = ev.data || {};
        if (type === 'pcm' && chunk) {
          ringRef.current?.push(chunk);
        }
      };

      // 레벨 갱신
      const data = new Float32Array(analyser.fftSize);
      dataRef.current = data;
      const tick = () => {
        analyser.getFloatTimeDomainData(data);
        let sum = 0, maxAbs = 0;
        for (let i = 0; i < data.length; i++) {
          const v = data[i];
          sum += v * v;
          const a = Math.abs(v);
          if (a > maxAbs) maxAbs = a;
        }
        const rmsVal = Math.sqrt(sum / data.length);
        setRms(rmsVal);
        setPeak(maxAbs);
        setDbfs(rmsVal > 0 ? 20 * Math.log10(rmsVal) : -Infinity);

        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch (e) {
      setError(e.message || String(e));
    }
  }, [refreshDevices, stop, supported]);

  useEffect(() => {
    if (!supported) return;
    navigator.mediaDevices?.addEventListener?.("devicechange", refreshDevices);
    return () => navigator.mediaDevices?.removeEventListener?.("devicechange", refreshDevices);
  }, [supported, refreshDevices]);

  useEffect(() => () => stop(), [stop]);

  // ───────── WAV 인코딩/샘플 추출/평균·최대 dB 계산 ─────────
  function encodeWavFromInt16(int16, sampleRate) {
    const numChannels = 1;
    const bytesPerSample = 2;
    const blockAlign = numChannels * bytesPerSample;
    const byteRate = sampleRate * blockAlign;
    const dataSize = int16.length * bytesPerSample;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);

    let off = 0;
    function writeStr(s) { for (let i = 0; i < s.length; i++) view.setUint8(off++, s.charCodeAt(i)); }

    writeStr('RIFF');
    view.setUint32(off, 36 + dataSize, true); off += 4;
    writeStr('WAVE');
    writeStr('fmt ');
    view.setUint32(off, 16, true); off += 4;
    view.setUint16(off, 1, true); off += 2;                 // PCM
    view.setUint16(off, numChannels, true); off += 2;
    view.setUint32(off, sampleRate, true); off += 4;
    view.setUint32(off, byteRate, true); off += 4;
    view.setUint16(off, blockAlign, true); off += 2;
    view.setUint16(off, 16, true); off += 2;                // bitsPerSample
    writeStr('data');
    view.setUint32(off, dataSize, true); off += 4;

    for (let i = 0; i < int16.length; i++, off += 2) {
      view.setInt16(off, int16[i], true);
    }
    return new Blob([view], { type: 'audio/wav' });
  }

  // 최근 windowMs 만큼 Int16 샘플 추출
  const extractPreRollSamples = useCallback((windowMs) => {
    const sr = sampleRateRef.current;
    const needSamples = Math.floor(sr * (windowMs / 1000));
    const ints = ringRef.current?.getLastSamples(needSamples) ?? new Int16Array();
    return { samples: ints, sampleRate: sr };
  }, []);

  // 최근 windowMs 만큼을 WAV로
  const extractPreRollWav = useCallback((windowMs) => {
    const { samples, sampleRate } = extractPreRollSamples(windowMs);
    return encodeWavFromInt16(samples, sampleRate);
  }, [extractPreRollSamples]);

  // 평균 dBFS (RMS 기반)
  function computeAvgDbFromInt16(int16) {
    if (!int16 || int16.length === 0) return -Infinity;
    let sum = 0;
    const inv = 1 / 32768;
    for (let i = 0; i < int16.length; i++) {
      const f = int16[i] * inv;
      sum += f * f;
    }
    const r = Math.sqrt(sum / int16.length);
    return r > 0 ? 20 * Math.log10(r) : -Infinity;
  }

  // 최대 dBFS (Peak 기반)
  function computeMaxDbFromInt16(int16) {
    if (!int16 || int16.length === 0) return -Infinity;
    let maxAbs = 0;
    const inv = 1 / 32768;
    for (let i = 0; i < int16.length; i++) {
      const a = Math.abs(int16[i]) * inv;
      if (a > maxAbs) maxAbs = a;
    }
    return maxAbs > 0 ? 20 * Math.log10(maxAbs) : -Infinity;
  }

  return {
    // 상태/제어
    supported, devices, selectedDeviceId, setSelectedDeviceId,
    start, stop, error,
    // 실시간 레벨
    rms, peak, dbfs,
    // 추출/계산 도구
    extractPreRollWav,
    extractPreRollSamples,
    computeAvgDbFromInt16,
    computeMaxDbFromInt16,
  };
}
