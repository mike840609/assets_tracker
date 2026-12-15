# astt

[![CI](https://github.com/mike840609/assets_tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/mike840609/assets_tracker/actions/workflows/ci.yml)
[![E2E](https://github.com/mike840609/assets_tracker/actions/workflows/e2e.yml/badge.svg?branch=master&event=push)](https://github.com/mike840609/assets_tracker/actions/workflows/e2e.yml?query=branch%3Amaster+event%3Apush)
[![Release](https://img.shields.io/github/v/release/mike840609/assets_tracker)](https://github.com/mike840609/assets_tracker/releases/latest)
[![GHCR](https://img.shields.io/badge/GHCR-container-blue?logo=docker)](https://github.com/mike840609/assets_tracker/pkgs/container/assets_tracker)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

[English](./README.md) | [简体中文](./README.zh-CN.md) | [繁體中文](./README.zh-TW.md)

**開源、可自行部署的淨資產與投資組合追蹤工具。**

支援多幣別，讓你集中追蹤淨資產、投資、現金、不動產、負債與長期財務目標，同時保有自己的資料控制權。

> 原名 Assets Tracker，同一個專案，現以 **astt** 為品牌名。

[線上展示](https://astt.app) · [快速開始](#快速開始) · [用 AI 安裝](#用-ai-安裝) · [文件](#文件) · [安全政策](./.github/SECURITY.md) · [參與貢獻](./.github/CONTRIBUTING.md)

![astt 桌面與行動版儀表板](./public/readme-hero.jpg)

## 為什麼選擇 astt？

- **資料由你掌握** — 可透過 Docker 與 PostgreSQL 自行部署，或使用 Vercel 與 Neon。
- **統一財務視圖** — 整合銀行、券商、加密錢包、不動產、負債與選擇權部位。
- **原生多幣別支援** — 保留原始餘額與幣別，並用偏好的基準幣別查看歷史資料。
- **即時市場資料** — 從支援的資料來源更新股票、ETF、加密貨幣、選擇權與匯率。
- **規劃與自動化** — 支援定期收支、定期投資、每日快照、財務目標與 FIRE 推估。
- **桌面與行動裝置** — 響應式介面、主題、英文、簡體中文與繁體中文，以及可安裝 PWA。

## 操作展示

<table>
  <tr>
    <th width="70%">桌面版</th>
    <th width="30%">行動版</th>
  </tr>
  <tr>
    <td><img src="./public/readme-demo-desktop.gif" alt="astt 桌面版儀表板操作展示"></td>
    <td><img src="./public/readme-demo-mobile.png" alt="astt 行動版儀表板"></td>
  </tr>
</table>

[線上展示](https://astt.app) 使用 [`src/lib/demo/demo-data.json`](./src/lib/demo/demo-data.json) 這份範例資料。在「設定 → 從備份還原」匯入同一份檔案，就能在自己的站台載入相同的範例投資組合。

## 快速開始

正式自行部署可直接使用 Docker Compose：

```bash
./scripts/setup-env.sh   # 產生 .env 與各項 secret
docker compose --profile full up --no-build -d
```

腳本會印出登入用的密碼。它不會覆寫既有的 `.env`；只要任一 secret 仍是
`.env.example` 的佔位字串，應用就不會啟動。

環境變數、HTTPS、備份、升級、Vercel + Neon 與其他正式部署細節，請見[部署與自行託管](./docs/DEPLOYMENT.md)。

想在本機開發 astt？請見[開發流程](./docs/DEVELOPMENT.md)。

## 用 AI 安裝

想把安裝交給 AI coding agent？把以下 prompt 貼給你的 agent：

> 請依循指南安裝 astt：https://raw.githubusercontent.com/mike840609/assets_tracker/master/docs/INSTALL_WITH_AI.md

指南涵蓋本機開發與正式自行部署。

## 隱私與資料管理

**財務紀錄存放在你部署的 PostgreSQL 資料庫。** 你可以選擇主機、設定存取權限並管理備份。若使用雲端託管或 Google 登入，相關服務商也會參與主機代管或身分驗證。

**查價會連線到外部服務。** 伺服器依代號向 Yahoo Finance 查價，加密貨幣也可能改用 CoinGecko。報價與匯率會快取，可能有延遲。[了解報價機制](./docs/ARCHITECTURE.md)

**隱私模式會遮蔽畫面上的金額。** 主機與匯出檔仍需另外保護。請啟用 HTTPS，並妥善保管備份。[部署指南](./docs/DEPLOYMENT.md)

## 工具比較

<details>
<summary>哪個工具適合我？</summary>

可以從最常做的事開始選。下方連結可查看各專案的官方說明。

| 工具                                                      | 適合的使用情境                                                                          |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| **astt**                                                  | 整合多幣別資產與負債、查看每日變動、推估財務自由時間                                    |
| [Ghostfolio](https://github.com/ghostfolio/ghostfolio)    | 追蹤含股息的投資報酬，檢視投資組合風險                                                  |
| [Wealthfolio](https://github.com/wealthfolio/wealthfolio) | 在電腦或手機上管理投資組合，以本機儲存為主                                              |
| [Sure](https://github.com/we-promise/sure)                | 在 [Maybe](https://github.com/maybe-finance/maybe) 的社群延續版追蹤現金流、支出與淨資產 |
| [Firefly III](https://github.com/firefly-iii/firefly-iii) | 採用複式記帳，透過規則分類交易                                                          |
| [Actual Budget](https://github.com/actualbudget/actual)   | 以信封預算法分配可用資金                                                                |

</details>

## 常見問題

<details>
<summary>自行部署需要付費嗎？</summary>

採用 [MIT 授權](./LICENSE)，自行部署免訂閱費。主機、儲存空間與備份可能另有費用。

</details>

<details>
<summary>可以裝在 NAS 上嗎？</summary>

可以，請先確認 NAS 支援 Docker Compose，且容器映像檔支援你的處理器架構。依照 [Docker 指南](./docs/DEPLOYMENT.md#docker-compose)部署後，另行設定快照排程。

</details>

<details>
<summary>需要綁定銀行或券商嗎？</summary>

不用。你可以自行輸入餘額、持倉與交易。astt 不要求銀行密碼，也不會自動同步銀行交易。

</details>

<details>
<summary>線上試用的資料存在哪裡？</summary>

試用空間位於展示站的伺服器，24 小時後到期。請只用範例資料，個人財務紀錄請存放在自己部署的站台。

</details>

<details>
<summary>可以一起追蹤美股和台股嗎？</summary>

可以同時持有美元與新台幣帳戶，並設定主要與次要幣別。股票、ETF、選擇權及加密貨幣的報價支援依代號與資料來源而異。

</details>

<details>
<summary>可以裝在 iPhone 上嗎？</summary>

用 Safari 開啟已啟用 HTTPS 的站台，點「分享」，再選「加入主畫面」。

</details>

<details>
<summary>如何搬到另一台主機？</summary>

在「設定」匯出 JSON 備份。請先備份目的站台的資料，**還原會取代目前使用者的資料**，確認前請核對匯入預覽。

</details>

<details>
<summary>可以規劃每月預算嗎？</summary>

astt 著重淨資產、投資與長期目標。若主要需要信封預算，可參考 [Actual Budget](https://actualbudget.org/)。

</details>

## 文件

- [使用 AI 代理安裝](./docs/INSTALL_WITH_AI.md)
- [部署與自行託管](./docs/DEPLOYMENT.md)
- [開發流程](./docs/DEVELOPMENT.md)
- [架構說明](./docs/ARCHITECTURE.md)
- [資料庫與 migrations](./docs/DATABASE.md)
- [CI 政策](./docs/CI.md)
- [版本管理](./docs/VERSIONING.md)
- [環境變數參考](./.env.example)

## 支援與安全性

可透過 [GitHub Issues](https://github.com/mike840609/assets_tracker/issues) 回報可重現的錯誤或提出功能需求。安全漏洞請依照[安全政策](./.github/SECURITY.md)私下回報。

## 資料責任

astt 是個人財務追蹤軟體，不構成財務、稅務或投資建議。自行部署者需自行負責部署環境、資料、備份、憑證與存取控制的安全。

## 授權

本專案採用 [MIT License](./LICENSE)，© 2026 Mike Tsai。

如果 astt 對你有幫助，歡迎[在 GitHub 上給一顆星](https://github.com/mike840609/assets_tracker)或[參與貢獻](./.github/CONTRIBUTING.md)。

<sub>astt 的前身為 Assets Tracker。</sub>
