/**
 * Capability probe for on-device mode (no heavy imports - this module is
 * safe for the main bundle; the MediaPipe/ONNX modules load lazily on
 * start). On-device is the DEFAULT when the browser can run it: WASM
 * (universal) + WebGL/WebGPU + getUserMedia - all feature-detected, no
 * UA sniffing.
 */

/** Detect the best available onnxruntime-web execution backend. */
export async function detectOrtBackend() {
  try {
    if (typeof navigator !== "undefined" && navigator.gpu) {
      try {
        const adapter = await navigator.gpu.requestAdapter();
        if (adapter) return "webgpu";
      } catch { /* no adapter */ }
    }
  } catch { /* webgpu unavailable */ }
  if (typeof document !== "undefined") {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2") || c.getContext("webgl");
    if (gl) return "webgl";
  }
  return "wasm";
}

/** On-device mode is the default when supported (WASM + getUserMedia at
 * minimum; WebGL/WebGPU only accelerates the ONNX backend). */
export function onDeviceSupported() {
  try {
    if (typeof WebAssembly === "undefined") return false;
    if (typeof navigator !== "undefined" && navigator.mediaDevices &&
        navigator.mediaDevices.getUserMedia) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}
