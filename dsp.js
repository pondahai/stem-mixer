// HT-Demucs 的頻譜轉換（STFT / iSTFT），照 Demucs 原始程式的做法用 JavaScript 實作。
// 模型本身不含頻譜轉換，所以拆軌前後要在這裡算。
export const SR = 44100;
export const N = Math.round(7.8 * SR);            // 每段樣本數 343980
const NFFT = 4096, HOP = 1024, HALF = NFFT / 2;
export const T = Math.ceil(N / HOP);              // 336 個時間格
export const F = NFFT / 2;                        // 2048 個頻率格（丟掉最高那格）
const PAD = (HOP / 2) * 3;                        // 1536
const PADDED = T * HOP + 2 * PAD;                 // 347136
const FRAMES = T + 4;                             // iSTFT 前後各補 2 格
const SCALE = 1 / Math.sqrt(NFFT);

const win = new Float64Array(NFFT);
for (let n = 0; n < NFFT; n++) win[n] = 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / NFFT);

// ---- 4096 點 FFT（radix-2）----
const LOG = 12, rev = new Uint16Array(NFFT), cosT = new Float64Array(HALF), sinT = new Float64Array(HALF);
for (let i = 0; i < NFFT; i++) { let r = 0; for (let b = 0; b < LOG; b++) r |= ((i >> b) & 1) << (LOG - 1 - b); rev[i] = r; }
for (let i = 0; i < HALF; i++) { cosT[i] = Math.cos((2 * Math.PI * i) / NFFT); sinT[i] = -Math.sin((2 * Math.PI * i) / NFFT); }
function fft(re, im) {
  for (let i = 0; i < NFFT; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let size = 2; size <= NFFT; size <<= 1) {
    const h = size >> 1, step = NFFT / size;
    for (let s = 0; s < NFFT; s += size) {
      for (let k = 0, t = 0; k < h; k++, t += step) {
        const a = s + k, b = a + h, wr = cosT[t], wi = sinT[t];
        const xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
      }
    }
  }
}
const re = new Float64Array(NFFT), im = new Float64Array(NFFT);

function reflect(i, len) { if (i < 0) i = -i; if (i >= len) i = 2 * (len - 1) - i; return i; }

// 把一段立體聲 x（[左 N 個, 右 N 個]）轉成模型要的頻譜 [1, 2, 2048, 336, 2]
export function makeSpec(x) {
  const spec = new Float32Array(2 * F * T * 2);
  for (let c = 0; c < 2; c++) {
    const off = c * N;
    for (let t = 0; t < T; t++) {
      const start = (t + 2) * HOP - HALF;          // 在補過邊的訊號上的位置
      for (let n = 0; n < NFFT; n++) {
        const u = reflect(start + n, PADDED);       // torch.stft 的 center 反射補邊
        const j = reflect(u - PAD, N);              // Demucs 的 pad1d 反射補邊
        re[n] = win[n] * x[off + j]; im[n] = 0;
      }
      fft(re, im);
      for (let f = 0; f < F; f++) {
        const k = ((c * F + f) * T + t) * 2;
        spec[k] = re[f] * SCALE; spec[k + 1] = im[f] * SCALE;
      }
    }
  }
  return spec;
}

// 重疊相加時要除掉的視窗包絡（固定，只算一次）
const env = new Float64Array((FRAMES - 1) * HOP + NFFT);
for (let t = 0; t < FRAMES; t++) for (let n = 0; n < NFFT; n++) env[t * HOP + n] += win[n] * win[n];
for (let i = 0; i < env.length; i++) env[i] = Math.max(env[i], 1e-11);
const y = new Float64Array(env.length);
const OUT0 = HALF + PAD;                            // 輸出從這裡開始取 N 個

// 模型輸出 freq [1,6,4,2048,336] 轉回聲音，加上 time [1,6,2,N]，結果放在 time 上
export function finish(freq, time) {
  const norm = Math.sqrt(NFFT) / NFFT;
  for (let s = 0; s < 6; s++) {
    for (let c = 0; c < 2; c++) {
      y.fill(0);
      const bR = (s * 4 + c * 2) * F * T, bI = (s * 4 + c * 2 + 1) * F * T;
      for (let t = 0; t < T; t++) {
        for (let f = 0; f < F; f++) { re[f] = freq[bR + f * T + t]; im[f] = -freq[bI + f * T + t]; }
        re[F] = 0; im[F] = 0;
        for (let f = 1; f < F; f++) { re[NFFT - f] = re[f]; im[NFFT - f] = -im[f]; }
        fft(re, im);                                // 共軛技巧做反 FFT，實部即結果
        const base = (t + 2) * HOP;
        for (let n = 0; n < NFFT; n++) y[base + n] += re[n] * norm * win[n];
      }
      const o = (s * 2 + c) * N;
      for (let k = 0; k < N; k++) time[o + k] += y[OUT0 + k] / env[OUT0 + k];
    }
  }
  return time;
}
