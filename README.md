# 🏮 暑假成語大挑戰 (Idiom Junior Android)

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
![Platform: Android](https://img.shields.io/badge/Platform-Android-green.svg)
![React: 18](https://img.shields.io/badge/React-18-blue.svg)

一個專為兒童設計的成語學習 Android App，結合了**錄音練習**、**智能標注**與**每日挑戰**，讓學習成語變得像闖關一樣有趣！

---

## ✨ 核心特色

<p align="center">
  <img src="screenshots/Screenshot_20260404_135317.png" width="300" alt="主畫面" style="margin-right: 20px;" />
  <img src="screenshots/Screenshot_20260404_135358.png" width="300" alt="挑戰模式" />
</p>

### 🏆 暑假成語大挑戰 (Summer Challenge)
- **智能分配任務**：每日自動挑選 15 個新成語與 5 個複習成語。
- **成就系統**：完成當日挑戰可獲得獎盃勳章，追蹤暑假總體進度。
- **溫故知新**：透過隨機複習演算法，確保學習記憶持久。

### 📖 智能標注與字典
- **三種顯示模式**：隨時切換 **注音 (Bopomofo)**、**拼音 (Pinyin)** 或 **隱藏標注**。
- **559 筆完整資料**：同步自網頁版數據庫，涵蓋國小必備成語。
- **極速搜尋**：支援成語、拼音或意思的即時關鍵字過濾。

### 🎙️ 互動練習
- **錄音與回放**：孩子可以錄下自己的發音並回放，對比老師的範例。
- **本地存儲**：所有錄音均安全保存在手機本地空間。
- **語音朗讀 (TTS)**：支援流暢的台灣繁體中文語音引導。

---

## 🛠️ 技術棧

- **前端框架**: React 18 (TypeScript)
- **移動框架**: [Capacitor 6](https://capacitorjs.com/)
- **建構工具**: Vite
- **UI 圖示**: Lucide React
- **數據處理**: Python (pypinyin & pandas)
- **儲存**: Capacitor Filesystem & LocalStorage

---

## 🚀 快速開始

### 1. 環境需求
- Node.js (v18+)
- Android Studio (最新版)
- Java SDK (v17+)

### 2. 安裝與同步
```bash
# 安裝依賴
npm install

# 編譯前端資源
npm run build

# 同步至 Android 專案
npx cap sync android
```

### 3. 編譯 APK
```bash
cd android
./gradlew assembleDebug
```
編譯完成後，APK 位於 `android/app/build/outputs/apk/debug/app-debug.apk`。

---

## 📊 數據處理流程

本專案使用自動化腳本將原始 CSV 資料轉換為 App 使用的 JSON 格式：

1. **原始資料**: `idiom_details.csv` (599 筆)
2. **轉換腳本**: `convert_data.py` (自動生成注音/拼音標註)

3. **輸出目標**: `public/idioms.json`

執行轉換：
```bash
# 需要 Python 環境與 pypinyin 套件
python convert_data.py
```

---

## 📝 開源協議

本專案採用 **MIT License**。您可以自由地使用、修改與分發，但請保留原作者標註。

---

## 👨‍💻 作者

**Erin** - [wcy203@gmail.com](mailto:wcy203@gmail.com)

---
*本專案為開源學習工具，歡迎提交 Pull Request 共同改進！*
