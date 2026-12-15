<div align="center">

<img src="./public/icons/icon-192.png" alt="" width="68" height="68">

# astt

**你的所有資產，一目了然，由你掌握。**

用可自行部署的開源工具，整合台幣存款、海外投資和房貸，追蹤多幣別淨資產與投資組合。

**[免登入試用](https://astt.app/login) · [官網](https://astt.app/landing) · [自行部署](#快速開始) · [文件](#文件)**

免註冊 · 180 天範例紀錄 · 獨立試用空間保留 24 小時

[English](./README.md) · [繁體中文](./README.zh-TW.md) · [简体中文](./README.zh-CN.md)

[![Release](https://img.shields.io/github/v/release/mike840609/assets_tracker)](https://github.com/mike840609/assets_tracker/releases/latest)
[![GHCR](https://img.shields.io/badge/GHCR-container-blue?logo=docker)](https://github.com/mike840609/assets_tracker/pkgs/container/assets_tracker)
[![CI](https://github.com/mike840609/assets_tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/mike840609/assets_tracker/actions/workflows/ci.yml)
[![E2E](https://github.com/mike840609/assets_tracker/actions/workflows/e2e.yml/badge.svg?branch=master&event=push)](https://github.com/mike840609/assets_tracker/actions/workflows/e2e.yml?query=branch%3Amaster+event%3Apush)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

</div>

![astt 桌面與行動版儀表板](./public/readme-hero.jpg)

## 為什麼選擇 astt？

- **掌握淨資產。** 一起看存款、房產、投資和負債，了解扣除貸款後還有多少資產。
- **看清投資配置。** 按帳戶和持倉檢視股票、ETF、加密貨幣及選擇權，找出過度集中的部位。
- **了解資產變動。** 點擊淨資產下方的差額，核對最近一次快照，再從分析頁查看存提款和投資表現。
- **跨幣別追蹤。** 台幣帳戶和美元持倉各自保留原幣金額，總覽可同時顯示兩種幣別。
- **規劃財務自由。** 設定目標與定期投資，調整每年儲蓄和支出，試算可能達到財務獨立的時間。
- **保護財務隱私。** 手機可安裝網頁 App，分享畫面時可隱藏金額，資料存放在自己的 PostgreSQL 資料庫。

## 操作展示

<details>
<summary>觀看 14 秒桌面版操作展示</summary>

![astt · 桌面版](./public/readme-demo-desktop.gif)

</details>

### 桌面版

<table>
  <tr>
    <th>儀表板</th>
    <th>帳戶</th>
  </tr>
  <tr>
    <td width="50%"><a href="./public/landing/desktop-dashboard.png"><img src="./public/landing/desktop-dashboard.png" alt="桌面版 · 儀表板"></a></td>
    <td width="50%"><a href="./public/landing/desktop-accounts.png"><img src="./public/landing/desktop-accounts.png" alt="桌面版 · 帳戶"></a></td>
  </tr>
  <tr>
    <th>分析</th>
    <th>歷史紀錄</th>
  </tr>
  <tr>
    <td width="50%"><a href="./public/landing/desktop-analysis.png"><img src="./public/landing/desktop-analysis.png" alt="桌面版 · 分析"></a></td>
    <td width="50%"><a href="./public/landing/desktop-history.png"><img src="./public/landing/desktop-history.png" alt="桌面版 · 歷史紀錄"></a></td>
  </tr>
  <tr>
    <th>目標</th>
    <th>財務自由推估</th>
  </tr>
  <tr>
    <td width="50%"><a href="./docs/screenshots/desktop-goals.png"><img src="./docs/screenshots/desktop-goals.png" alt="桌面版 · 目標"></a></td>
    <td width="50%"><a href="./docs/screenshots/desktop-fire.png"><img src="./docs/screenshots/desktop-fire.png" alt="桌面版 · 財務自由推估"></a></td>
  </tr>
</table>

### 手機版

<table>
  <tr>
    <th>儀表板</th>
    <th>帳戶</th>
    <th>分析</th>
    <th>歷史紀錄</th>
  </tr>
  <tr>
    <td width="25%"><a href="./public/readme-demo-mobile.png"><img src="./public/readme-demo-mobile.png" alt="手機版 · 儀表板"></a></td>
    <td width="25%"><a href="./docs/screenshots/mobile-accounts.png"><img src="./docs/screenshots/mobile-accounts.png" alt="手機版 · 帳戶"></a></td>
    <td width="25%"><a href="./docs/screenshots/mobile-analysis.png"><img src="./docs/screenshots/mobile-analysis.png" alt="手機版 · 分析"></a></td>
    <td width="25%"><a href="./docs/screenshots/mobile-history.png"><img src="./docs/screenshots/mobile-history.png" alt="手機版 · 歷史紀錄"></a></td>
  </tr>
</table>

[開啟線上展示](https://astt.app/login)，選擇免登入試用。先點淨資產下方的變動金額查看比較基準，再到歷史紀錄查看每日快照。試用空間會在 24 小時後到期，請只使用範例資料。

## 快速開始

本機安裝需要 Git、Docker 與 Compose 外掛。請在支援 POSIX 的終端機執行以下指令，系統會啟動 PostgreSQL、套用資料庫遷移並啟動 astt。

```bash
git clone https://github.com/mike840609/assets_tracker.git
cd assets_tracker
./scripts/setup-env.sh
docker compose --profile full up --no-build -d
```

開啟 [localhost:3000](http://localhost:3000)，使用設定腳本印出的密碼登入並妥善保存。腳本會產生新的密鑰，已有 `.env` 時會停止，不會覆寫原檔。

部署到伺服器或 NAS 時，請在啟動容器前修改 `.env` 的 `NEXT_PUBLIC_APP_URL`。對外開放前請[設定 HTTPS 與備份](./docs/DEPLOYMENT.md)，並[設定每日快照排程](./docs/DEPLOYMENT.md#scheduled-snapshots)，讓系統累積歷史紀錄並執行定期交易。

也可選擇 [Vercel + Neon 與 Google 登入](./docs/DEPLOYMENT.md#vercel-and-neon)、[用 AI 安裝](#用-ai-安裝)或[本機開發流程](./docs/DEVELOPMENT.md)。

## 用 AI 安裝

想把安裝交給 AI coding agent？把以下 prompt 貼給你的 agent：

> 請依循指南安裝 astt：https://raw.githubusercontent.com/mike840609/assets_tracker/master/docs/INSTALL_WITH_AI.md

指南涵蓋本機開發與正式自行部署。

## 工具比較

<details>
<summary><b>astt 與 Ghostfolio、Firefly III、Actual Budget 的比較</b></summary>

astt 專注於淨值與投資追蹤。若你主要需要複式記帳或信封預算，[Firefly III](https://github.com/firefly-iii/firefly-iii) 與 [Actual Budget](https://github.com/actualbudget/actual) 是很好的選擇——以下是各工具的定位：

|                                     | astt               | [Ghostfolio](https://github.com/ghostfolio/ghostfolio) | [Firefly III](https://github.com/firefly-iii/firefly-iii) | [Actual Budget](https://github.com/actualbudget/actual) |
| ----------------------------------- | ------------------ | ------------------------------------------------------ | --------------------------------------------------------- | ------------------------------------------------------- |
| 主要定位                            | 淨值 + 投資        | 投資組合                                               | 記帳與預算                                                | 信封預算                                                |
| 即時市場資料（股票、ETF、加密貨幣） | ✅                 | ✅                                                     | —                                                         | —                                                       |
| 選擇權部位                          | ✅                 | —                                                      | —                                                         | —                                                       |
| 多幣別帳戶與歷史                    | ✅                 | ✅                                                     | ✅                                                        | —                                                       |
| 定期規則                            | ✅ 現金 + 定期定額 | —                                                      | ✅ 現金                                                   | ✅ 現金                                                 |
| 目標與 FIRE 推估                    | ✅                 | ✅                                                     | —                                                         | —                                                       |
| 預算／複式記帳                      | —                  | —                                                      | ✅                                                        | ✅                                                      |
| 授權條款                            | MIT                | AGPL-3.0                                               | AGPL-3.0                                                  | MIT                                                     |

<sub>整理自各專案 2026 年 7 月的公開文件——最新功能請以各專案官網為準。</sub>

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
