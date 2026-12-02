/**
 * ?debug=1 overlay: per-stage avg/p95 table (main + worker + e2e),
 * delegate requested-vs-actual, engine benchmark report, chosen EPs,
 * ACTUAL WebGL backend (renderer string + software flag), COI/SAB/SIMD/
 * threads/visibility, worker busy %, dropped frames, fps.
 * Reads the module-level debugStats (worker-reported at 2 Hz); the React
 * tree only re-renders on this overlay's own 500ms interval. The same
 * data is dumped via console.table (profiling.debugTables) for pasting.
 */
import { useEffect, useRef, useState } from "react";
import { debugStats } from "../ondevice/useOnDeviceCamera";
import { debugTables } from "../ondevice/profiling";

export default function DebugOverlay() {
  const [snap, setSnap] = useState(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    const id = setInterval(() => {
      if (!mounted.current) return;
      const tables = debugTables(debugStats);
      if (tables && tables.stages.length) setSnap(tables);
    }, 500);
    return () => { mounted.current = false; clearInterval(id); };
  }, []);

  if (!snap) return null;
  const { stages, env } = snap;
  const fmt = (v) => (typeof v === "number" ? (Number.isInteger(v) ? v : v.toFixed(1)) : String(v ?? "?"));

  return (
    <div
      style={{
        position: "fixed", top: 8, right: 8, zIndex: 9999,
        background: "rgba(5,8,24,0.92)", color: "#cfe8ff",
        fontFamily: "monospace", fontSize: 11, lineHeight: 1.5,
        padding: "10px 12px", borderRadius: 8,
        border: "1px solid rgba(34,211,238,0.4)",
        maxWidth: 480, pointerEvents: "none", whiteSpace: "pre",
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
          {stages.map((row) => (
            <tr key={row.stage}>
              <td style={{ color: row.group === "main" ? "#7fd4ff" : row.group === "worker" ? "#b8e6ff" : "#facc15" }}>
                {row.stage}
              </td>
              <td align="right">{fmt(row.avgMs)}</td>
              <td align="right">{fmt(row.p95Ms)}</td>
              <td align="right" style={{ color: "#667788" }}>{row.n}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div style={{ marginTop: 6 }}>
        <span style={{ color: "#8899bb" }}>fps </span>{fmt(env.fps)}
        <span style={{ color: "#8899bb" }}> · onnx runs/s </span>{fmt(env.onnxRunsPerSec)}
        <span style={{ color: "#8899bb" }}> · frames </span>{fmt(env.framesProcessed)}
        <span style={{ color: "#8899bb" }}> · dropped </span>{fmt(env.framesDroppedWorkerBusy)}
        <span style={{ color: "#8899bb" }}> · busy% </span>{fmt(env.workerBusyPct)}
      </div>
      <div style={{ marginTop: 4 }}>
        <span style={{ color: "#8899bb" }}>delegate: req </span>{env.delegateRequested || "?"}
        <span style={{ color: "#8899bb" }}> → act </span>
        <span style={{ color: (env.delegateActual || "").includes("gpu") && env.GLSoftware ? "#f87171" : "#2dd4bf" }}>
          {env.delegateActual || "?"}
        </span>
      </div>
      {env.lmCandidates && (
        <div style={{ color: "#8899bb" }}>engine bench: {env.lmCandidates}</div>
      )}
      {env.chosenEP && (
        <div><span style={{ color: "#8899bb" }}>chosen EP: </span>{env.chosenEP}</div>
      )}
      <div style={{ marginTop: 4, color: "#8899bb" }}>
        COI={String(env.COI)} SAB={String(env.SAB)} SIMD={String(env.SIMD)} threads={fmt(env.threads)}
        {env.visibility ? ` vis=${env.visibility}` : ""}
      </div>
      <div style={{ color: "#8899bb" }}>
        webgl2={String(env.webgl2)}
        {env.GLSoftware ? " " : ""}
        {env.GLSoftware != null && (
          <span style={{ color: env.GLSoftware ? "#f87171" : "#2dd4bf" }}>
            {" "}software={String(env.GLSoftware)}
          </span>
        )}
      </div>
      {env.GLRenderer && (
        <div style={{ color: "#667788", maxWidth: 460, overflow: "hidden", textOverflow: "ellipsis" }}>
          {env.GLRenderer}
        </div>
      )}
    </div>
  );
}
