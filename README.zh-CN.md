<div align="center">

<img src="./public/icons/icon-192.png" alt="" width="68" height="68">

# astt

**所有资产，一目了然，由你掌控。**

用可自行部署的开源工具，整合存款、海外投资和房贷，跟踪多币种净资产与投资组合。

**[免登录试用](https://astt.app/login) · [官网](https://astt.app/landing) · [自行部署](#快速开始) · [文档](#文档)**

免注册 · 180 天示例记录 · 独立试用空间保留 24 小时

[English](./README.md) · [繁體中文](./README.zh-TW.md) · [简体中文](./README.zh-CN.md)

[![Release](https://img.shields.io/github/v/release/mike840609/astt)](https://github.com/mike840609/astt/releases/latest)
[![GHCR](https://img.shields.io/badge/GHCR-container-blue?logo=docker)](https://github.com/mike840609/astt/pkgs/container/assets_tracker)
[![CI](https://github.com/mike840609/astt/actions/workflows/ci.yml/badge.svg)](https://github.com/mike840609/astt/actions/workflows/ci.yml)
[![E2E](https://github.com/mike840609/astt/actions/workflows/e2e.yml/badge.svg?branch=master&event=push)](https://github.com/mike840609/astt/actions/workflows/e2e.yml?query=branch%3Amaster+event%3Apush)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dark/hero.jpg">
  <img src="./public/readme-hero.jpg" alt="astt 桌面与移动端仪表盘">
</picture>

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

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dark/tour.gif">
  <img src="./public/readme-demo-desktop.gif" alt="astt · 桌面版">
</picture>

</details>

### 桌面版

<table>
  <tr>
    <th>仪表板</th>
    <th>账户</th>
  </tr>
  <tr>
    <td width="50%">
      <a href="./docs/screenshots/desktop-dashboard.png">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dark/desktop-dashboard.png">
          <img src="./docs/screenshots/desktop-dashboard.png" alt="桌面版 · 仪表板">
        </picture>
      </a>
    </td>
    <td width="50%">
      <a href="./docs/screenshots/desktop-accounts.png">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dark/desktop-accounts.png">
          <img src="./docs/screenshots/desktop-accounts.png" alt="桌面版 · 账户">
        </picture>
      </a>
    </td>
  </tr>
  <tr>
    <th>分析</th>
    <th>历史记录</th>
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
          <img src="./docs/screenshots/desktop-history.png" alt="桌面版 · 历史记录">
        </picture>
      </a>
    </td>
  </tr>
  <tr>
    <th>目标</th>
    <th>财务自由预测</th>
  </tr>
  <tr>
    <td width="50%">
      <a href="./docs/screenshots/desktop-goals.png">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dark/desktop-goals.png">
          <img src="./docs/screenshots/desktop-goals.png" alt="桌面版 · 目标">
        </picture>
      </a>
    </td>
    <td width="50%">
      <a href="./docs/screenshots/desktop-fire.png">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dark/desktop-fire.png">
          <img src="./docs/screenshots/desktop-fire.png" alt="桌面版 · 财务自由预测">
        </picture>
      </a>
    </td>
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
    <td width="25%">
      <a href="./public/readme-demo-mobile.png">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dark/mobile-dashboard.png">
          <img src="./public/readme-demo-mobile.png" alt="手机版 · 仪表板">
        </picture>
      </a>
    </td>
    <td width="25%">
      <a href="./docs/screenshots/mobile-accounts.png">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dark/mobile-accounts.png">
          <img src="./docs/screenshots/mobile-accounts.png" alt="手机版 · 账户">
        </picture>
      </a>
    </td>
    <td width="25%">
      <a href="./docs/screenshots/mobile-analysis.png">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dark/mobile-analysis.png">
          <img src="./docs/screenshots/mobile-analysis.png" alt="手机版 · 分析">
        </picture>
      </a>
    </td>
    <td width="25%">
      <a href="./docs/screenshots/mobile-history.png">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dark/mobile-history.png">
          <img src="./docs/screenshots/mobile-history.png" alt="手机版 · 历史记录">
        </picture>
      </a>
    </td>
  </tr>
</table>

[打开在线演示](https://astt.app/login)，选择免登录试用。先点击净资产下方的变动金额查看比较基准，再到历史记录查看每日快照。试用空间会在 24 小时后到期，请只使用示例数据。

## 快速开始

本地安装需要 Git、Docker 和 Compose 插件。请在支持 POSIX 的终端中执行以下命令，系统会启动 PostgreSQL、应用数据库迁移并启动 astt。

已经自托管的用户请保留原安装目录和 Compose 项目名称，让 Docker 继续使用原有的数据库卷。请参阅[升级说明](./docs/DEPLOYMENT.md#upgrades-and-backups)。

```bash
git clone https://github.com/mike840609/astt.git
cd astt
./scripts/setup-env.sh
docker compose --profile full up --no-build -d
```

打开 [localhost:3000](http://localhost:3000)，使用设置脚本打印的密码登录并妥善保存。脚本会生成新的密钥，已有 `.env` 时会停止，不会覆盖原文件。

部署到服务器或 NAS 时，请在启动容器前修改 `.env` 中的 `NEXT_PUBLIC_APP_URL`。对外开放前请[配置 HTTPS 和备份](./docs/DEPLOYMENT.md)，并[配置每日快照任务](./docs/DEPLOYMENT.md#scheduled-snapshots)，让系统累积历史记录并执行定期交易。

也可以选择 [Vercel + Neon 与 Google 登录](./docs/DEPLOYMENT.md#vercel-and-neon)、[用 AI 安装](#用-ai-安装)或[本地开发流程](./docs/DEVELOPMENT.md)。

## 用 AI 安装

想交由 AI 代码助手完成安装？将下面的提示词发给你的 AI 助手：

> 请按照指引安装 astt：https://raw.githubusercontent.com/mike840609/astt/master/docs/INSTALL_WITH_AI.md

该指引包含本地开发以及正式自托管两种场景。

## 隐私与数据管理

**财务记录存放在你部署的 PostgreSQL 数据库中。** 你可以选择主机、设置访问权限并管理备份。如果使用云托管或 Google 登录，相关服务商也会参与主机托管或身份验证。

**查询行情会连接外部服务。** 服务器按代码向 Yahoo Finance 查询报价，加密货币也可能改用 CoinGecko。报价和汇率会缓存，可能存在延迟。[了解报价机制](./docs/ARCHITECTURE.md)

**隐私模式会隐藏屏幕上的金额。** 主机和导出文件仍需单独保护。请启用 HTTPS 并妥善保管备份。[部署指南](./docs/DEPLOYMENT.md)

## 工具对比

<details>
<summary>哪个工具适合我？</summary>

可以根据最常做的事情来选。下方链接可查看各项目的官方说明。

| 工具                                                      | 适用场景                                                                                  |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| **astt**                                                  | 整合多币种资产与负债、查看每日变化、预测财务自由时间                                      |
| [Ghostfolio](https://github.com/ghostfolio/ghostfolio)    | 跟踪含股息的投资回报，查看投资组合风险                                                    |
| [Wealthfolio](https://github.com/wealthfolio/wealthfolio) | 在电脑或手机上管理投资组合，优先在本地存储                                                |
| [Sure](https://github.com/we-promise/sure)                | 在 [Maybe](https://github.com/maybe-finance/maybe) 的社区维护版中跟踪现金流、支出和净资产 |
| [Firefly III](https://github.com/firefly-iii/firefly-iii) | 采用复式记账，通过规则对交易进行分类                                                      |
| [Actual Budget](https://github.com/actualbudget/actual)   | 使用信封预算法分配可用资金                                                                |

</details>

## 常见问题

<details>
<summary>自行部署需要付费吗？</summary>

采用 [MIT 许可协议](./LICENSE)，自行部署无需订阅。主机、存储空间和备份可能需要额外付费。

</details>

<details>
<summary>可以装在 NAS 上吗？</summary>

可以，请先确认 NAS 支持 Docker Compose，且容器镜像支持你的处理器架构。按照 [Docker 指南](./docs/DEPLOYMENT.md#docker-compose)部署后，单独设置快照计划任务。

</details>

<details>
<summary>需要绑定银行或券商吗？</summary>

不用。你可以自行输入余额、持仓和交易。astt 不要求银行密码，也不会自动同步银行交易。

</details>

<details>
<summary>在线试用的数据保存在哪里？</summary>

试用空间位于演示站的服务器上，24 小时后过期。请只使用示例数据，个人财务记录请保存在自己部署的站点。

</details>

<details>
<summary>可以同时跟踪美股和台股吗？</summary>

可以同时持有美元和新台币账户，并设置主要和次要币种。股票、ETF、期权和加密货币的报价支持情况取决于代码与数据源。

</details>

<details>
<summary>可以装在 iPhone 上吗？</summary>

用 Safari 打开启用了 HTTPS 的站点，点击“分享”，再选择“添加到主屏幕”。

</details>

<details>
<summary>如何迁移到另一台主机？</summary>

在“设置”中导出 JSON 备份。请先备份目标站点的数据，**恢复会替换当前用户的数据**，确认前请核对导入预览。

</details>

<details>
<summary>可以规划每月预算吗？</summary>

astt 侧重净资产、投资和长期目标。如果主要需要信封预算，可以参考 [Actual Budget](https://actualbudget.org/)。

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

你可以通过 [GitHub Issues](https://github.com/mike840609/astt/issues) 提交可复现的错误或功能建议。安全漏洞请按照[安全政策](./.github/SECURITY.md)私下提交。

## 数据责任声明

astt 属于个人财务追踪软件，不构成财务、税务或投资建议。自行部署的用户需要自行负责部署环境、数据、备份、密钥以及访问权限的安全。

## 许可协议

本项目基于 [MIT License](./LICENSE) 开源，© 2026 Mike Tsai。

如果 astt 对你有帮助，欢迎[在 GitHub 上点亮星标](https://github.com/mike840609/astt)或[参与贡献](./.github/CONTRIBUTING.md)。

<sub>astt 的前身是 Assets Tracker。</sub>
