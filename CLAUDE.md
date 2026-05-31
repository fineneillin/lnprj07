# CLAUDE.md

This file provides guidance to Claude Code when working with code in this repository.

## Project

**LNPRJ07 — 半導體供應鏈圖**
Cloudflare Workers SPA：首頁顯示台積電 / 輝達兩張公司卡片，點擊進入供應鏈頁面（三欄：上游供應商 | 核心企業 | 下游客戶）。點擊節點查看基本資料，點擊「查看財報分析」可上傳 PDF 透過 Claude API 解讀財務數據。

## Commands

```bash
npm install          # 安裝依賴
npm run dev          # 本地開發（wrangler dev，http://localhost:8787）
npm run deploy       # 部署到 Cloudflare Workers
npm run type-check   # TypeScript 型別檢查

# 設定 API key（只需執行一次）
wrangler secret put ANTHROPIC_API_KEY
```

## Architecture

```
src/
├── index.ts              # Hono app；GET /api/chain/:company, POST /api/analyze, GET *（靜態）
├── handlers/analyze.ts   # 解析 multipart form、驗證、呼叫 claude service
├── services/claude.ts    # Anthropic SDK 整合；PDF 以 base64 document 送入 claude-sonnet-4-6
└── prompts/financial.ts  # System prompt + JSON 格式指令

data/
├── tsmc.json             # 台積電供應鏈資料（upstream / downstream）
└── nvidia.json           # 輝達供應鏈資料（upstream / downstream）

public/
├── index.html            # SPA 單頁，包含首頁、供應鏈頁、側邊 panel、分析 modal
├── css/style.css         # 日系極簡金融風，米白底色系
└── js/app.js             # SPA 路由、供應鏈渲染、Panel/Modal 控制、分析結果渲染
```

**Data structure（tsmc.json / nvidia.json）：**
```json
{
  "company": { "id", "name", "nameEn", "ticker", "exchange", "country", "flag", "description" },
  "upstream":   [ { "category": "類別名", "companies": [ { "id", "name", "ticker", ... } ] } ],
  "downstream": [ { "category": "類別名", "companies": [ ... ] } ]
}
```

**Request flow（財報分析）：**
1. 用戶點擊「查看財報分析」→ Modal 顯示上傳表單
2. 前端 POST `/api/analyze`（multipart：`stockCode` + `pdf_q1/q2/q3/q4`）
3. Worker 將 PDF → base64 → 送入 Claude API（document block）
4. Claude 回傳 JSON，Worker 解析後轉發前端
5. 前端渲染 metrics / scoreCard / highlights / risks / outlook

## Environment

- `ANTHROPIC_API_KEY` — Wrangler secret（必填）

## Deployment

```bash
wrangler deploy
# Worker 名稱：supply-chain → supply-chain.neillin-lct.workers.dev
# 部署後記得更新主 repo 的 projects.json 加入此專案
```
