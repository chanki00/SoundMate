import { useEffect, useMemo, useRef, useState } from "react";
import useAudioMeter from "./useAudioMeter";
import "./index.css";

export default function App() {
  const {
    supported,
    devices,
    selectedDeviceId,
    setSelectedDeviceId,
    start,
    stop,
    rms,
    peak,
    dbfs,
    error,
    extractPreRollWav,
    extractPreRollSamples,
    computeAvgDbFromInt16,
    computeMaxDbFromInt16,
  } = useAudioMeter();

  // 표시 dB = dBFS + 오프셋
  const [dbOffset, setDbOffset] = useState(0);
  const shownDb = useMemo(
    () => (isFinite(dbfs) ? dbfs + dbOffset : -Infinity),
    [dbfs, dbOffset]
  );
  const barWidth = Math.min(1, rms * 2);

  // 마지막 유효 dB
  const lastFiniteDbRef = useRef(-Infinity);
  useEffect(() => {
    if (isFinite(shownDb)) lastFiniteDbRef.current = shownDb;
  }, [shownDb]);

  // 행오버 파라미터
  const START_DB = 50;
  const END_DB = 45;
  const START_MIN_MS = 300;
  const HANGOVER_MS = 1000;
  const PRE_ROLL_MS = 10000;
  const POST_ROLL_MS = 1000;

  // 이벤트 상태
  const [eventActive, setEventActive] = useState(false);
  const eventStartRef = useRef(0);
  const eventStartDbRef = useRef(-Infinity);
  const startSinceRef = useRef(0);
  const lastAboveEndRef = useRef(0);
  const closingRef = useRef(false);
  const timersRef = useRef([]);

  // 저장 목록
  const [clips, setClips] = useState([]);

  useEffect(() => {
    const now = Date.now();

    const aboveStart = isFinite(shownDb) && shownDb >= START_DB;
    if (!eventActive) {
      if (aboveStart) {
        if (startSinceRef.current === 0) startSinceRef.current = now;
        if (now - startSinceRef.current >= START_MIN_MS) {
          eventStartRef.current = startSinceRef.current || now;

          // 시작 dB 보정
          let startDb = -Infinity;
          if (isFinite(shownDb)) startDb = shownDb;
          else if (isFinite(lastFiniteDbRef.current)) startDb = lastFiniteDbRef.current;
          else {
            const { samples } = extractPreRollSamples(200);
            const avgStart = computeAvgDbFromInt16(samples);
            startDb = isFinite(avgStart) ? avgStart + dbOffset : -Infinity;
          }
          eventStartDbRef.current = startDb;

          setEventActive(true);
          closingRef.current = false;
          lastAboveEndRef.current = now;
        }
      } else startSinceRef.current = 0;
      return;
    }

    const aboveEnd = isFinite(shownDb) && shownDb >= END_DB;
    if (aboveEnd) lastAboveEndRef.current = now;

    const hangoverPassed = now - lastAboveEndRef.current >= HANGOVER_MS;
    if (hangoverPassed && !closingRef.current) {
      closingRef.current = true;

      const eventEndMs = lastAboveEndRef.current || now;
      const capturedStartMs = eventStartRef.current || (eventEndMs - 500);
      const capturedStartDb =
        isFinite(eventStartDbRef.current)
          ? eventStartDbRef.current
          : isFinite(lastFiniteDbRef.current)
          ? lastFiniteDbRef.current
          : -Infinity;

      const timerId = setTimeout(() => {
        try {
          const spanMs = Math.max(0, eventEndMs - capturedStartMs);
          const fullWindowMs = PRE_ROLL_MS + spanMs + POST_ROLL_MS;

          // 샘플 추출 및 평균/최대 dB 계산
          const { samples } = extractPreRollSamples(fullWindowMs);
          const avgDbFS = computeAvgDbFromInt16(samples);
          const maxDbFS = computeMaxDbFromInt16(samples);

          // 캘리브레이션 오프셋 적용
          const avgDbDisp = isFinite(avgDbFS) ? avgDbFS + dbOffset : -Infinity;
          const maxDbDisp = isFinite(maxDbFS) ? maxDbFS + dbOffset : -Infinity;

          const blob = extractPreRollWav(fullWindowMs);
          const url = URL.createObjectURL(blob);

          const startDate = new Date(capturedStartMs);
          const endDate = new Date(eventEndMs);
          const filename = `event_${startDate
            .toISOString()
            .replace(/[:.]/g, "-")}__to__${endDate
            .toISOString()
            .replace(/[:.]/g, "-")}_pre10s_post${POST_ROLL_MS}ms.wav`;

          setClips((prev) => [
            {
              id: Date.now(),
              eventStartISO: startDate.toISOString(),
              eventEndISO: endDate.toISOString(),
              startDb: capturedStartDb,
              avgDb: avgDbDisp,
              maxDb: maxDbDisp,
              url,
              size: blob.size,
              filename,
              lengthMs: fullWindowMs,
            },
            ...prev,
          ]);
        } finally {
          setEventActive(false);
          startSinceRef.current = 0;
          lastAboveEndRef.current = 0;
          eventStartRef.current = 0;
          eventStartDbRef.current = -Infinity;
          closingRef.current = false;
          timersRef.current = timersRef.current.filter((id) => id !== timerId);
        }
      }, POST_ROLL_MS);

      timersRef.current.push(timerId);
    }
  }, [
    shownDb,
    rms,
    peak,
    eventActive,
    extractPreRollSamples,
    extractPreRollWav,
    computeAvgDbFromInt16,
    computeMaxDbFromInt16,
    dbOffset,
  ]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => clearTimeout(id));
      timersRef.current = [];
      clips.forEach((c) => URL.revokeObjectURL(c.url));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleStop() {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
    setEventActive(false);
    startSinceRef.current = 0;
    lastAboveEndRef.current = 0;
    eventStartRef.current = 0;
    eventStartDbRef.current = -Infinity;
    closingRef.current = false;
    stop();
  }

  function clearClips() {
    clips.forEach((c) => URL.revokeObjectURL(c.url));
    setClips([]);
  }

  // 🔹 -0.0 방지 포맷 함수
  function fmtDb(x) {
    if (!isFinite(x)) return "-∞";
    const v = Math.abs(x) < 0.05 ? 0 : x;
    return v.toFixed(1);
  }

  return (
    <div className="wrap">
      <h1>🎙️ 행오버 이벤트 · 시작/평균/최대 dB (오프셋·표시보정)</h1>

      {!supported && (
        <p className="error">이 브라우저는 마이크 캡처를 지원하지 않습니다.</p>
      )}
      {error && <p className="error">에러: {error}</p>}

      <section className="controls">
        <div className="row">
          <label>입력장치</label>
          <select
            value={selectedDeviceId || ""}
            onChange={(e) => setSelectedDeviceId(e.target.value)}
          >
            {devices.length === 0 && (
              <option value="">(마이크 없음 또는 권한 전)</option>
            )}
            {devices.map((d) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label || d.deviceId}
              </option>
            ))}
          </select>
        </div>

        <div className="row">
          <button onClick={() => start(selectedDeviceId)}>Start</button>
          <button className="secondary" onClick={handleStop}>
            Stop
          </button>
        </div>

        <div className="row">
          <label>캘리브레이션(dB 오프셋)</label>
          <input
            type="range"
            min="-40"
            max="+40"
            step="1"
            value={dbOffset}
            onChange={(e) => setDbOffset(parseInt(e.target.value, 10))}
          />
          <span>{dbOffset >= 0 ? `+${dbOffset}` : dbOffset} dB</span>
        </div>

        <div className="row small">
          <span>
            시작: <b>{START_DB} dB</b> ≥ {START_MIN_MS}ms | 종료:{" "}
            <b>{END_DB} dB</b> ≤ {HANGOVER_MS}ms | 저장:{" "}
            <b>시작 10초 전 ~ 종료 1초 후</b>
          </span>
        </div>

        <div className="row small">
          <span>이벤트 상태: {eventActive ? "🟢 진행 중" : "⚪️ 대기"}</span>
        </div>
      </section>

      <section className="meter">
        <div className="bar-bg">
          <div className="bar-fill" style={{ width: `${barWidth * 100}%` }} />
        </div>

        <div className="readouts">
          <div>RMS: {rms.toFixed(3)}</div>
          <div>Peak: {peak.toFixed(3)}</div>
          <div>
            dB(상대): {isFinite(shownDb) ? shownDb.toFixed(1) : "-∞"} dB
            <span className="hint"> (dBFS + 오프셋)</span>
          </div>
        </div>
      </section>

      <section className="table-sec">
        <div className="table-head">
          <h3>📦 이벤트 저장 목록 (시작·평균·최대 dB)</h3>
          <div className="spacer" />
          <button onClick={clearClips} className="secondary">
            Clear
          </button>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>시작(ISO)</th>
                <th>종료(ISO)</th>
                <th>길이</th>
                <th>시작 dB</th>
                <th>평균 dB</th>
                <th>최대 dB</th>
                <th>파일</th>
              </tr>
            </thead>
            <tbody>
              {clips.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: "center", color: "#8fa0b8" }}>
                    아직 저장된 이벤트가 없습니다.
                  </td>
                </tr>
              ) : (
                clips.map((c) => (
                  <tr key={c.id}>
                    <td>{c.eventStartISO}</td>
                    <td>{c.eventEndISO}</td>
                    <td>{(c.lengthMs / 1000).toFixed(1)} s</td>
                    <td>{fmtDb(c.startDb)} dB</td>
                    <td>{fmtDb(c.avgDb)} dB</td>
                    <td>{fmtDb(c.maxDb)} dB</td>
                    <td>
                      <a href={c.url} download={c.filename}>
                        다운로드
                      </a>
                      <span style={{ marginLeft: 8, color: "#8fa0b8" }}>
                        ({(c.size / 1024).toFixed(1)} KB)
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="notes">
        <h3>메모</h3>
        <ul>
          <li>평균·최대 dB도 오프셋이 적용되어 shownDb와 같은 기준으로 표시됩니다.</li>
          <li>-0.0 dB는 0.0으로 표시되어 깔끔하게 보입니다.</li>
          <li>모든 수치는 상대치(dBFS + 오프셋)입니다.</li>
        </ul>
      </section>
    </div>
  );
}
