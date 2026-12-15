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

<table>
  <tr>
    <th width="70%">桌面端</th>
    <th width="30%">移动端</th>
  </tr>
  <tr>
    <td><img src="./public/readme-demo-desktop.gif" alt="astt 桌面端仪表盘操作展示"></td>
    <td><img src="./public/readme-demo-mobile.png" alt="astt 移动端仪表盘"></td>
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

你可以通过 [GitHub Issues](https://github.com/mike840609/assets_tracker/issues) 提交可复现的错误或功能建议。安全漏洞请按照[安全政策](./.github/SECURITY.md)私下提交。

## 数据责任声明

astt 属于个人财务追踪软件，不构成财务、税务或投资建议。自行部署的用户需要自行负责部署环境、数据、备份、密钥以及访问权限的安全。

## 许可协议

本项目基于 [MIT License](./LICENSE) 开源，© 2026 Mike Tsai。

如果 astt 对你有帮助，欢迎[在 GitHub 上点亮星标](https://github.com/mike840609/assets_tracker)或[参与贡献](./.github/CONTRIBUTING.md)。

<sub>astt 的前身是 Assets Tracker。</sub>
