// 在背景執行 AI 推論，介面不會卡住。
import * as ort from "./ort/ort.webgpu.min.mjs";

ort.env.wasm.wasmPaths = new URL("./ort/", import.meta.url).href;
let session = null;

self.onmessage = async (e) => {
  const m = e.data;
  try {
    if (m.type === "init") {
      ort.env.wasm.numThreads = m.threads;
      session = await ort.InferenceSession.create(m.bytes, {
        executionProviders: [m.kind],
        graphOptimizationLevel: "all",
      });
      self.postMessage({ type: "ready" });
    } else if (m.type === "run") {
      const res = await session.run({ mix: new ort.Tensor("float32", m.x, m.dims) });
      const y = new Float32Array(res.stems.data); // 複製一份，才能交回主執行緒
      if (res.stems.dispose) res.stems.dispose();
      self.postMessage({ type: "out", y, x: m.x }, [y.buffer, m.x.buffer]);
    }
  } catch (err) {
    self.postMessage({ type: "error", message: String(err && err.message || err) });
  }
};
