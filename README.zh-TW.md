<div align="center">

<img src="./public/icons/icon-192.png" alt="" width="68" height="68">

# astt

**你的所有資產，一目了然，由你掌握。**

用可自行部署的開源工具，整合台幣存款、海外投資和房貸，追蹤多幣別淨資產與投資組合。

**[免登入試用](https://astt.app/login) · [官網](https://astt.app/landing) · [自行部署](#快速開始) · [文件](#文件)**

免註冊 · 180 天範例紀錄 · 獨立試用空間保留 24 小時

[English](./README.md) · [繁體中文](./README.zh-TW.md) · [简体中文](./README.zh-CN.md)

[![Release](https://img.shields.io/github/v/release/mike840609/astt)](https://github.com/mike840609/astt/releases/latest)
[![GHCR](https://img.shields.io/badge/GHCR-container-blue?logo=docker)](https://github.com/mike840609/astt/pkgs/container/assets_tracker)
[![CI](https://github.com/mike840609/astt/actions/workflows/ci.yml/badge.svg)](https://github.com/mike840609/astt/actions/workflows/ci.yml)
[![E2E](https://github.com/mike840609/astt/actions/workflows/e2e.yml/badge.svg?branch=master&event=push)](https://github.com/mike840609/astt/actions/workflows/e2e.yml?query=branch%3Amaster+event%3Apush)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dark/hero.jpg">
  <img src="./public/readme-hero.jpg" alt="astt 桌面與行動版儀表板">
</picture>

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

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dark/tour.gif">
  <img src="./public/readme-demo-desktop.gif" alt="astt · 桌面版">
</picture>

</details>

### 桌面版

<table>
  <tr>
    <th>儀表板</th>
    <th>帳戶</th>
  </tr>
  <tr>
    <td width="50%">
      <a href="./docs/screenshots/desktop-dashboard.png">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dark/desktop-dashboard.png">
          <img src="./docs/screenshots/desktop-dashboard.png" alt="桌面版 · 儀表板">
        </picture>
      </a>
    </td>
    <td width="50%">
      <a href="./docs/screenshots/desktop-accounts.png">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dark/desktop-accounts.png">
          <img src="./docs/screenshots/desktop-accounts.png" alt="桌面版 · 帳戶">
        </picture>
      </a>
    </td>
  </tr>
  <tr>
    <th>分析</th>
    <th>歷史紀錄</th>
  </tr>
  <tr>
    <td width="50%">
      <a href="./docs/screenshots/desktop-analysis.png">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dark/desktop-analysis.png">
          <img src="./docs/screenshots/desktop-analysis.png" alt="桌面版 · 分析">
        </picture>
      </a>
    </td>
    <td width="50%">
      <a href="./docs/screenshots/desktop-history.png">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dark/desktop-history.png">
          <img src="./docs/screenshots/desktop-history.png" alt="桌面版 · 歷史紀錄">
        </picture>
      </a>
    </td>
  </tr>
  <tr>
    <th>目標</th>
    <th>財務自由推估</th>
  </tr>
  <tr>
    <td width="50%">
      <a href="./docs/screenshots/desktop-goals.png">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dark/desktop-goals.png">
          <img src="./docs/screenshots/desktop-goals.png" alt="桌面版 · 目標">
        </picture>
      </a>
    </td>
    <td width="50%">
      <a href="./docs/screenshots/desktop-fire.png">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dark/desktop-fire.png">
          <img src="./docs/screenshots/desktop-fire.png" alt="桌面版 · 財務自由推估">
        </picture>
      </a>
    </td>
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
    <td width="25%">
      <a href="./public/readme-demo-mobile.png">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dark/mobile-dashboard.png">
          <img src="./public/readme-demo-mobile.png" alt="手機版 · 儀表板">
        </picture>
      </a>
    </td>
    <td width="25%">
      <a href="./docs/screenshots/mobile-accounts.png">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dark/mobile-accounts.png">
          <img src="./docs/screenshots/mobile-accounts.png" alt="手機版 · 帳戶">
        </picture>
      </a>
    </td>
    <td width="25%">
      <a href="./docs/screenshots/mobile-analysis.png">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dark/mobile-analysis.png">
          <img src="./docs/screenshots/mobile-analysis.png" alt="手機版 · 分析">
        </picture>
      </a>
    </td>
    <td width="25%">
      <a href="./docs/screenshots/mobile-history.png">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dark/mobile-history.png">
          <img src="./docs/screenshots/mobile-history.png" alt="手機版 · 歷史紀錄">
        </picture>
      </a>
    </td>
  </tr>
</table>

[開啟線上展示](https://astt.app/login)，選擇免登入試用。先點淨資產下方的變動金額查看比較基準，再到歷史紀錄查看每日快照。試用空間會在 24 小時後到期，請只使用範例資料。

## 快速開始

本機安裝需要 Git、Docker 與 Compose 外掛。請在支援 POSIX 的終端機執行以下指令，系統會啟動 PostgreSQL、套用資料庫遷移並啟動 astt。

已經自架的使用者請保留原本的安裝目錄與 Compose 專案名稱，讓 Docker 繼續使用原有的資料庫磁碟區。請參閱[升級說明](./docs/DEPLOYMENT.md#upgrades-and-backups)。

```bash
git clone https://github.com/mike840609/astt.git
cd astt
./scripts/setup-env.sh
docker compose --profile full up --no-build -d
```

開啟 [localhost:3000](http://localhost:3000)，使用設定腳本印出的密碼登入並妥善保存。腳本會產生新的密鑰，已有 `.env` 時會停止，不會覆寫原檔。

部署到伺服器或 NAS 時，請在啟動容器前修改 `.env` 的 `NEXT_PUBLIC_APP_URL`。對外開放前請[設定 HTTPS 與備份](./docs/DEPLOYMENT.md)，並[設定每日快照排程](./docs/DEPLOYMENT.md#scheduled-snapshots)，讓系統累積歷史紀錄並執行定期交易。

也可選擇 [Vercel + Neon 與 Google 登入](./docs/DEPLOYMENT.md#vercel-and-neon)、[用 AI 安裝](#用-ai-安裝)或[本機開發流程](./docs/DEVELOPMENT.md)。

## 用 AI 安裝

想把安裝交給 AI coding agent？把以下 prompt 貼給你的 agent：

> 請依循指南安裝 astt：https://raw.githubusercontent.com/mike840609/astt/master/docs/INSTALL_WITH_AI.md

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

可透過 [GitHub Issues](https://github.com/mike840609/astt/issues) 回報可重現的錯誤或提出功能需求。安全漏洞請依照[安全政策](./.github/SECURITY.md)私下回報。

## 資料責任

astt 是個人財務追蹤軟體，不構成財務、稅務或投資建議。自行部署者需自行負責部署環境、資料、備份、憑證與存取控制的安全。

## 授權

本專案採用 [MIT License](./LICENSE)，© 2026 Mike Tsai。

如果 astt 對你有幫助，歡迎[在 GitHub 上給一顆星](https://github.com/mike840609/astt)或[參與貢獻](./.github/CONTRIBUTING.md)。

<sub>astt 的前身為 Assets Tracker。</sub>
