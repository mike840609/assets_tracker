<div align="center">

<img src="./public/icons/icon-192.png" alt="" width="68" height="68">

# astt

**所有资产，一目了然，由你掌控。**

用可自行部署的开源工具，整合存款、海外投资和房贷，跟踪多币种净资产与投资组合。

**[免登录试用](https://astt.app/login) · [官网](https://astt.app/landing) · [自行部署](#快速开始) · [文档](#文档)**

免注册 · 180 天示例记录 · 独立试用空间保留 24 小时

[English](./README.md) · [繁體中文](./README.zh-TW.md) · [简体中文](./README.zh-CN.md)

[![Release](https://img.shields.io/github/v/release/mike840609/assets_tracker)](https://github.com/mike840609/assets_tracker/releases/latest)
[![GHCR](https://img.shields.io/badge/GHCR-container-blue?logo=docker)](https://github.com/mike840609/assets_tracker/pkgs/container/assets_tracker)
[![CI](https://github.com/mike840609/assets_tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/mike840609/assets_tracker/actions/workflows/ci.yml)
[![E2E](https://github.com/mike840609/assets_tracker/actions/workflows/e2e.yml/badge.svg?branch=master&event=push)](https://github.com/mike840609/assets_tracker/actions/workflows/e2e.yml?query=branch%3Amaster+event%3Apush)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

</div>

![astt 桌面与移动端仪表盘](./public/readme-hero.jpg)

## 为什么选择 astt？

- **掌握净资产。** 一起查看存款、房产、投资和负债，了解扣除贷款后还剩多少资产。
- **看清投资配置。** 按账户和持仓查看股票、ETF、加密货币及期权，找出过度集中的仓位。
- **了解资产变化。** 点击净资产下方的差额，核对最近一次快照，再从分析页查看存取款和投资表现。
- **跨币种跟踪。** 账户与持仓保留原币金额，总览可同时显示两种货币。
- **规划财务自由。** 设置目标与定投，调整年度储蓄和支出，估算实现财务独立的时间。
- **保护财务隐私。** 手机可安装网页应用，分享屏幕时可隐藏金额，数据存放在自己的 PostgreSQL 数据库。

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

[打开在线演示](https://astt.app/login)，选择免登录试用。先点击净资产下方的变动金额查看比较基准，再到历史记录查看每日快照。试用空间会在 24 小时后到期，请只使用示例数据。

## 快速开始

本地安装需要 Git、Docker 和 Compose 插件。请在支持 POSIX 的终端中执行以下命令，系统会启动 PostgreSQL、应用数据库迁移并启动 astt。

```bash
git clone https://github.com/mike840609/assets_tracker.git
cd assets_tracker
./scripts/setup-env.sh
docker compose --profile full up --no-build -d
```

打开 [localhost:3000](http://localhost:3000)，使用设置脚本打印的密码登录并妥善保存。脚本会生成新的密钥，已有 `.env` 时会停止，不会覆盖原文件。

部署到服务器或 NAS 时，请在启动容器前修改 `.env` 中的 `NEXT_PUBLIC_APP_URL`。对外开放前请[配置 HTTPS 和备份](./docs/DEPLOYMENT.md)，并[配置每日快照任务](./docs/DEPLOYMENT.md#scheduled-snapshots)，让系统累积历史记录并执行定期交易。

也可以选择 [Vercel + Neon 与 Google 登录](./docs/DEPLOYMENT.md#vercel-and-neon)、[用 AI 安装](#用-ai-安装)或[本地开发流程](./docs/DEVELOPMENT.md)。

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
