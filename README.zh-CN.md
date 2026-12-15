# astt

[![CI](https://github.com/mike840609/assets_tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/mike840609/assets_tracker/actions/workflows/ci.yml)
[![E2E](https://github.com/mike840609/assets_tracker/actions/workflows/e2e.yml/badge.svg?branch=master&event=push)](https://github.com/mike840609/assets_tracker/actions/workflows/e2e.yml?query=branch%3Amaster+event%3Apush)
[![Release](https://img.shields.io/github/v/release/mike840609/assets_tracker)](https://github.com/mike840609/assets_tracker/releases/latest)
[![GHCR](https://img.shields.io/badge/GHCR-container-blue?logo=docker)](https://github.com/mike840609/assets_tracker/pkgs/container/assets_tracker)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

[English](./README.md) | [简体中文](./README.zh-CN.md) | [繁体中文](./README.zh-TW.md)

**开源、可自行部署的净资产与投资组合追踪工具。**

支持多币种，让你集中追踪净资产、投资、现金、不动产、负债与长期财务目标，同时保有自己的数据控制权。

> 原名 Assets Tracker，为同一个项目，现以 **astt** 作为品牌名。

[在线演示](https://astt.app) · [快速开始](#快速开始) · [用 AI 安装](#用-ai-安装) · [文档](#文档) · [安全政策](./.github/SECURITY.md) · [参与贡献](./.github/CONTRIBUTING.md)

![astt 桌面与移动端仪表盘](./public/readme-hero.jpg)

## 为什么选择 astt？

- **数据由你掌控** — 可通过 Docker 与 PostgreSQL 自行部署，也可使用 Vercel 与 Neon。
- **统一财务视图** — 整合银行、券商、加密钱包、不动产、负债与期权仓位。
- **原生多币种支持** — 保留原始余额与币种，并使用偏好的基准币种查看历史数据。
- **实时市场数据** — 从支持的数据源更新股票、ETF、加密货币、期权与汇率。
- **规划与自动化** — 支持定期收支、定投、每日快照、财务目标以及 FIRE 测算。
- **桌面与移动设备适配** — 响应式界面、主题切换、英文、简体中文与繁体中文，以及可安装 PWA。

## 操作展示

<details>
<summary>观看 14 秒桌面版操作演示</summary>

![astt · 桌面版](./public/readme-demo-desktop.gif)

</details>

### 桌面版

<table>
  <tr>
    <th>仪表板</th>
    <th>账户</th>
  </tr>
  <tr>
    <td width="50%"><a href="./public/landing/desktop-dashboard.png"><img src="./public/landing/desktop-dashboard.png" alt="桌面版 · 仪表板"></a></td>
    <td width="50%"><a href="./public/landing/desktop-accounts.png"><img src="./public/landing/desktop-accounts.png" alt="桌面版 · 账户"></a></td>
  </tr>
  <tr>
    <th>分析</th>
    <th>历史记录</th>
  </tr>
  <tr>
    <td width="50%"><a href="./public/landing/desktop-analysis.png"><img src="./public/landing/desktop-analysis.png" alt="桌面版 · 分析"></a></td>
    <td width="50%"><a href="./public/landing/desktop-history.png"><img src="./public/landing/desktop-history.png" alt="桌面版 · 历史记录"></a></td>
  </tr>
  <tr>
    <th>目标</th>
    <th>财务自由预测</th>
  </tr>
  <tr>
    <td width="50%"><a href="./docs/screenshots/desktop-goals.png"><img src="./docs/screenshots/desktop-goals.png" alt="桌面版 · 目标"></a></td>
    <td width="50%"><a href="./docs/screenshots/desktop-fire.png"><img src="./docs/screenshots/desktop-fire.png" alt="桌面版 · 财务自由预测"></a></td>
  </tr>
</table>

### 手机版

<table>
  <tr>
    <th>仪表板</th>
    <th>账户</th>
    <th>分析</th>
    <th>历史记录</th>
  </tr>
  <tr>
    <td width="25%"><a href="./public/readme-demo-mobile.png"><img src="./public/readme-demo-mobile.png" alt="手机版 · 仪表板"></a></td>
    <td width="25%"><a href="./docs/screenshots/mobile-accounts.png"><img src="./docs/screenshots/mobile-accounts.png" alt="手机版 · 账户"></a></td>
    <td width="25%"><a href="./docs/screenshots/mobile-analysis.png"><img src="./docs/screenshots/mobile-analysis.png" alt="手机版 · 分析"></a></td>
    <td width="25%"><a href="./docs/screenshots/mobile-history.png"><img src="./docs/screenshots/mobile-history.png" alt="手机版 · 历史记录"></a></td>
  </tr>
</table>

[在线演示](https://astt.app) 使用 [`src/lib/demo/demo-data.json`](./src/lib/demo/demo-data.json) 这份示例数据。在「设置 → 从备份还原」中导入该文件，即可在你自己的站点加载相同的示例投资组合。

## 快速开始

如需自行正式部署，可以直接使用 Docker Compose：

```bash
./scripts/setup-env.sh   # 生成 .env 和各类密钥
docker compose --profile full up --no-build -d
```

脚本会输出登录密码。该脚本不会覆盖已存在的 `.env` 文件；只要任意密钥还是 `.env.example` 里的占位字符串，应用就无法启动。

环境变量、HTTPS、备份、升级、Vercel + Neon 以及其他正式部署相关细节，请参考[部署与自托管](./docs/DEPLOYMENT.md)。

想要在本地开发 astt？请查阅[开发流程](./docs/DEVELOPMENT.md)。

## 用 AI 安装

想交由 AI 代码助手完成安装？将下面的提示词发给你的 AI 助手：

> 请按照指引安装 astt：https://raw.githubusercontent.com/mike840609/assets_tracker/master/docs/INSTALL_WITH_AI.md

该指引包含本地开发以及正式自托管两种场景。

## 工具对比

<details>
<summary><b>astt 与 Ghostfolio、Firefly III、Actual Budget 的对比</b></summary>

astt 专注于净资产与投资追踪。如果你主要需要复式记账或者信封预算，[Firefly III](https://github.com/firefly-iii/firefly-iii) 和 [Actual Budget](https://github.com/actualbudget/actual) 会是不错的选择——下面是各个工具的定位：

|                                     | astt               | [Ghostfolio](https://github.com/ghostfolio/ghostfolio) | [Firefly III](https://github.com/firefly-iii/firefly-iii) | [Actual Budget](https://github.com/actualbudget/actual) |
| ----------------------------------- | ------------------ | ------------------------------------------------------ | --------------------------------------------------------- | ------------------------------------------------------- |
| 核心定位                            | 净资产 + 投资追踪  | 投资组合管理                                           | 记账与预算管理                                            | 信封式预算                                              |
| 实时行情数据（股票、ETF、加密货币） | ✅                 | ✅                                                     | —                                                         | —                                                       |
| 期权持仓                            | ✅                 | —                                                      | —                                                         | —                                                       |
| 多币种账户与历史记录                | ✅                 | ✅                                                     | ✅                                                        | —                                                       |
| 定期规则                            | ✅ 现金 + 定期定投 | —                                                      | ✅ 现金                                                   | ✅ 现金                                                 |
| 目标与FIRE测算                      | ✅                 | ✅                                                     | —                                                         | —                                                       |
| 预算/复式记账                       | —                  | —                                                      | ✅                                                        | ✅                                                      |
| 许可协议                            | MIT                | AGPL-3.0                                               | AGPL-3.0                                                  | MIT                                                     |

<sub>整理自各项目2026年7月公开文档，最新功能请以各项目官网为准。</sub>

</details>

## 文档

- [借助AI代理安装](./docs/INSTALL_WITH_AI.md)
- [部署与自建托管](./docs/DEPLOYMENT.md)
- [开发流程](./docs/DEVELOPMENT.md)
- [架构说明](./docs/ARCHITECTURE.md)
- [数据库与迁移脚本](./docs/DATABASE.md)
- [CI规范](./docs/CI.md)
- [版本管理](./docs/VERSIONING.md)
- [环境变量参考](./.env.example)

## 支持与安全说明

你可以通过 [GitHub Issues](https://github.com/mike840609/assets_tracker/issues) 提交可复现的bug或者功能建议。安全漏洞请按照[安全政策](./.github/SECURITY.md)私下提交。

## 数据责任声明

astt 属于个人财务追踪软件，不构成财务、税务或投资建议。自行部署的用户需要自行负责部署环境、数据、备份、密钥以及访问权限的安全。

## 许可协议

本项目基于 [MIT License](./LICENSE) 开源，© 2026 Mike Tsai。
