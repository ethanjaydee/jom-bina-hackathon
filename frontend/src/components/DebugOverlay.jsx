/**
 * ?debug=1 overlay: per-stage avg/p95 table, delegate/EP truth,
 * crossOriginIsolated/SharedArrayBuffer/threads, ONNX run rate, fps.
 * Reads the module-level debugStats (worker-reported at 2 Hz); the React
 * tree only re-renders on this overlay's own 500ms interval.
 */
import { useEffect, useRef, useState } from "react";
import { debugStats } from "../ondevice/useOnDeviceCamera";

const STAGE_LABELS = [
  ["landmarks", "MediaPipe Holistic"],
  ["features", "258-row + overlay"],
  ["onnxGloss", "ONNX + gloss logic"],
];

export default function DebugOverlay() {
  const [rows, setRows] = useState(null);
  const [env, setEnv] = useState(null);
  const [ep, setEp] = useState(null);
  const [chosen, setChosen] = useState(null);
  const [delegate, setDelegate] = useState(null);
  const [lmReport, setLmReport] = useState(null);
  const [rate, setRate] = useState(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    const id = setInterval(() => {
      if (!mounted.current) return;
      const s = debugStats;
      setRows(s.stages && Object.keys(s.stages).length ? s.stages : null);
      setEnv(s.env);
      setEp(s.epReport);
      setChosen(s.chosenEP);
      setDelegate(s.landmarkerDelegate);
      setLmReport(s.landmarkerReport);
      setRate({ onnx: s.onnxRunsPerSec, frames: s.frames, fps: s.fps });
    }, 500);
    return () => { mounted.current = false; clearInterval(id); };
  }, []);

  if (!rows || !Object.keys(rows).length) return null;

  return (
    <div
      style={{
        position: "fixed", top: 8, right: 8, zIndex: 9999,
        background: "rgba(5,8,24,0.92)", color: "#cfe8ff",
        fontFamily: "monospace", fontSize: 11, lineHeight: 1.5,
        padding: "10px 12px", borderRadius: 8,
        border: "1px solid rgba(34,211,238,0.4)",
        maxWidth: 440, pointerEvents: "none", whiteSpace: "pre",
      }}
    >
      <div style={{ color: "#22d3ee", fontWeight: "bold" }}>on-device debug</div>
      <table style={{ borderCollapse: "collapse", marginTop: 4 }}>
        <thead>
          <tr style={{ color: "#8899bb" }}>
            <th align="left">stage</th><th align="right">avg ms</th><th align="right">p95 ms</th><th align="right">n</th>
          </tr>
        </thead>
        <tbody>
          {STAGE_LABELS.map(([key, label]) => rows[key] && (
            <tr key={key}>
              <td>{label}</td>
              <td align="right">{rows[key].avgMs.toFixed ? rows[key].avgMs.toFixed(1) : rows[key].avgMs}</td>
              <td align="right">{rows[key].p95Ms.toFixed ? rows[key].p95Ms.toFixed(1) : rows[key].p95Ms}</td>
              <td align="right" style={{ color: "#667788" }}>{rows[key].n}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div style={{ marginTop: 6 }}>
        <span style={{ color: "#8899bb" }}>fps </span>{(rate && rate.fps || 0).toFixed(1)}
        <span style={{ color: "#8899bb" }}> · onnx runs/s </span>{rate && rate.onnx || 0}
        <span style={{ color: "#8899bb" }}> · frames </span>{rate && rate.frames || 0}
      </div>
      <div style={{ marginTop: 4 }}>
        <span style={{ color: "#8899bb" }}>landmarker delegate: </span>{delegate || "?"}
        {lmReport && (
          <span style={{ color: "#8899bb" }}>
            {"  "}({lmReport.map((c) => `${c.delegate}=${c.msPerRun}ms`).join("  ")})
          </span>
        )}
      </div>
      {chosen && (
        <div>
          <span style={{ color: "#8899bb" }}>chosen EP: </span>
          bim={chosen.bim} asl={chosen.asl} spell={chosen.spell}
        </div>
      )}
      {ep && (
        <div style={{ color: "#8899bb" }}>
          {Object.entries(ep).map(([m, cands]) => (
            <div key={m}>
              {"  "}{m}: {cands.map((c) => `${c.provider}=${c.msPerRun}ms`).join("  ")}
            </div>
          ))}
        </div>
      )}
      {env && (
        <div style={{ marginTop: 4, color: "#8899bb" }}>
          COI={String(env.crossOriginIsolated)} SAB={String(env.sharedArrayBuffer)}
          {"  "}SIMD={String(env.wasmSimd)} threads={env.hardwareConcurrency}
        </div>
      )}
    </div>
  );
}
