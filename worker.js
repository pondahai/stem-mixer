// 在背景執行 AI 推論與頻譜轉換，介面不會卡住。
import * as ort from "./ort/ort.webgpu.min.mjs";
import { makeSpec, finish, N, F, T } from "./dsp.js";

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
      const spec = makeSpec(m.x);
      const res = await session.run({
        mix: new ort.Tensor("float32", m.x, [1, 2, N]),
        spec: new ort.Tensor("float32", spec, [1, 2, F, T, 2]),
      });
      const freq = res.freq.data, y = new Float32Array(res.time.data);
      finish(freq, y);
      for (const k in res) if (res[k].dispose) res[k].dispose();
      self.postMessage({ type: "out", y, x: m.x }, [y.buffer, m.x.buffer]);
    }
  } catch (err) {
    self.postMessage({ type: "error", message: String(err && err.message || err) });
  }
};
