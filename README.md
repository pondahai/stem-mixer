# 六軌拆軌混音台

在瀏覽器裡把一首歌拆成六軌：人聲、吉他、貝斯、鼓、鋼琴、其他，拆好後直接用推桿混音。純靜態網頁，音檔不會上傳。

- 拆軌模型：Meta 的 HT-Demucs 6 軌版（htdemucs_6s），使用 [StemSplitio/htdemucs-6s-onnx](https://huggingface.co/StemSplitio/htdemucs-6s-onnx) 的 fp16 權重版，第一次使用時從 Hugging Face 下載，之後存在瀏覽器快取。
- 推論引擎：onnxruntime-web 1.29.0（放在 `ort/` 資料夾），在背景 Web Worker 執行；瀏覽器支援 WebGPU 時先用 GPU，失敗自動改用 CPU。
- `coi-serviceworker.min.js` 讓 GitHub Pages 也能開啟多執行緒（第一次開啟頁面會自動重新整理一次）。

## 功能

- 拖曳或選擇音檔，顯示拆軌進度與預估剩餘時間
- 六軌推桿（雙擊歸零 dB）、M 靜音、S 獨奏、即時音量表
- 波形點擊／拖曳跳轉、空白鍵播放暫停
- 下載單一軌，或匯出目前的混音（例如關掉人聲做伴奏）

## 授權

onnxruntime-web：MIT（Microsoft）。coi-serviceworker：MIT（Guido Zuidhof）。HT-Demucs：MIT（Meta）。
