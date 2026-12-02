# 六軌拆軌混音台

在瀏覽器裡把一首歌拆成六軌：人聲、吉他、貝斯、鼓、鋼琴、其他，拆好後直接用推桿混音。純靜態網頁，音檔不會上傳。

👉 線上使用：https://pondahai.github.io/stem-mixer/

![六軌拆軌混音台畫面：波形、播放鍵與六條推桿](docs/mixer.png)

## 緣起

看到一個手機混音 App 的畫面：一首已經混好的歌，被拆成 Vocal、Guitar、Bass、Drum、Piano、Other 六條推桿，每一軌都能單獨調音量、靜音或獨奏。好奇這種 App 做起來難不難，是不是一定要用 AI。

<img src="docs/inspiration.jpg" alt="啟發這個專案的手機混音 App 畫面" width="280">

追下去才發現：

- 把混好的歌拆開，傳統訊號處理（左右聲道相減去人聲、濾波器、打擊樂分離）只能做到很粗糙的程度，要拆得乾淨確實得靠神經網路。
- 但模型不用自己訓練。Meta 開源的 HT-Demucs 有一個 6 軌版本，輸出剛好就是這六軌。
- 這個模型對硬體的要求不高。有 GPU 很快，只用 CPU 也能跑，只是要多等一下。
- 甚至不需要伺服器：模型可以轉成 ONNX，用 WebAssembly／WebGPU 直接在瀏覽器裡執行。

於是就做了這個單頁版本：打開網頁、丟一首歌進去，在自己的電腦上拆軌，拆完直接變成一台六軌混音台。拆軌最難，介面反而簡單。

## 技術說明

- 拆軌模型：Meta 的 HT-Demucs 6 軌版（htdemucs_6s），使用 [AudioWeb 的 ONNX 匯出版](https://huggingface.co/Andremi/audioweb-models)（`demucs_htdemucs_6s_s78_fp16w_ca.onnx`，約 55 MB），第一次使用時從 Hugging Face 下載，之後存在瀏覽器快取。
- 頻譜轉換（STFT／iSTFT）在 `dsp.js` 用 JavaScript 實作，已和 PyTorch 原版比對到浮點誤差等級。
- 推論引擎：onnxruntime-web 1.29.0（放在 `ort/` 資料夾），在背景 Web Worker 執行；瀏覽器支援 WebGPU 時先用 GPU，失敗自動改用 CPU。
- `coi-serviceworker.min.js` 讓 GitHub Pages 也能開啟多執行緒（第一次開啟頁面會自動重新整理一次）。

## 功能

- 拖曳或選擇音檔，顯示拆軌進度與預估剩餘時間
- 六軌推桿（雙擊歸零 dB）、M 靜音、S 獨奏、即時音量表
- 波形點擊／拖曳跳轉、空白鍵播放暫停
- 下載單一軌，或匯出目前的混音（例如關掉人聲做伴奏）

## 授權

onnxruntime-web：MIT（Microsoft）。coi-serviceworker：MIT（Guido Zuidhof）。HT-Demucs：MIT（Meta）。
