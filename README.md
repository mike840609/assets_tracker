# astt

[![CI](https://github.com/mike840609/assets_tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/mike840609/assets_tracker/actions/workflows/ci.yml)
[![E2E](https://github.com/mike840609/assets_tracker/actions/workflows/e2e.yml/badge.svg?branch=master&event=push)](https://github.com/mike840609/assets_tracker/actions/workflows/e2e.yml?query=branch%3Amaster+event%3Apush)
[![Release](https://img.shields.io/github/v/release/mike840609/assets_tracker)](https://github.com/mike840609/assets_tracker/releases/latest)
[![GHCR](https://img.shields.io/badge/GHCR-container-blue?logo=docker)](https://github.com/mike840609/assets_tracker/pkgs/container/assets_tracker)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

[English](./README.md) | [简体中文](./README.zh-CN.md) | [繁體中文](./README.zh-TW.md)

**Open-source, self-hosted net worth & portfolio tracker.**

A private, multi-currency home for tracking your net worth, investments, cash, property, liabilities, and long-term financial goals.

> Formerly Assets Tracker. Same project, now branded as **astt**.

[Live Demo](https://astt.app) · [Quick Start](#quick-start) · [Install with AI](#install-with-ai) · [Documentation](#documentation) · [Security](./.github/SECURITY.md) · [Contributing](./.github/CONTRIBUTING.md)

![astt dashboard on desktop and mobile](./public/readme-hero.jpg)

## Why astt?

- **Own your data** — run your own instance with PostgreSQL using Docker or deploy to Vercel and Neon.
- **One financial view** — combine bank accounts, brokerages, crypto wallets, property, liabilities, and options.
- **Multi-currency by design** — keep original balances and view history in your preferred base currency.
- **Current market data** — refresh stocks, ETFs, crypto, options, and exchange rates through supported providers.
- **Planning and automation** — track recurring cash flow, recurring investments, daily snapshots, goals, and FIRE projections.
- **Desktop and mobile** — responsive UI, themes, English, Simplified Chinese, and Traditional Chinese, and an installable PWA.

## Demo

<details>
<summary>Watch a 14-second tour of the desktop app</summary>

![astt · Desktop](./public/readme-demo-desktop.gif)

</details>

### Desktop

<table>
  <tr>
    <th>Dashboard</th>
    <th>Accounts</th>
  </tr>
  <tr>
    <td width="50%"><a href="./public/landing/desktop-dashboard.png"><img src="./public/landing/desktop-dashboard.png" alt="Desktop · Dashboard"></a></td>
    <td width="50%"><a href="./public/landing/desktop-accounts.png"><img src="./public/landing/desktop-accounts.png" alt="Desktop · Accounts"></a></td>
  </tr>
  <tr>
    <th>Analysis</th>
    <th>History</th>
  </tr>
  <tr>
    <td width="50%"><a href="./public/landing/desktop-analysis.png"><img src="./public/landing/desktop-analysis.png" alt="Desktop · Analysis"></a></td>
    <td width="50%"><a href="./public/landing/desktop-history.png"><img src="./public/landing/desktop-history.png" alt="Desktop · History"></a></td>
  </tr>
  <tr>
    <th>Goals</th>
    <th>FIRE projections</th>
  </tr>
  <tr>
    <td width="50%"><a href="./docs/screenshots/desktop-goals.png"><img src="./docs/screenshots/desktop-goals.png" alt="Desktop · Goals"></a></td>
    <td width="50%"><a href="./docs/screenshots/desktop-fire.png"><img src="./docs/screenshots/desktop-fire.png" alt="Desktop · FIRE projections"></a></td>
  </tr>
</table>

### Mobile

<table>
  <tr>
    <th>Dashboard</th>
    <th>Accounts</th>
    <th>Analysis</th>
    <th>History</th>
  </tr>
  <tr>
    <td width="25%"><a href="./public/readme-demo-mobile.png"><img src="./public/readme-demo-mobile.png" alt="Mobile · Dashboard"></a></td>
    <td width="25%"><a href="./docs/screenshots/mobile-accounts.png"><img src="./docs/screenshots/mobile-accounts.png" alt="Mobile · Accounts"></a></td>
    <td width="25%"><a href="./docs/screenshots/mobile-analysis.png"><img src="./docs/screenshots/mobile-analysis.png" alt="Mobile · Analysis"></a></td>
    <td width="25%"><a href="./docs/screenshots/mobile-history.png"><img src="./docs/screenshots/mobile-history.png" alt="Mobile · History"></a></td>
  </tr>
</table>

The [Live Demo](https://astt.app) is built from [`src/lib/demo/demo-data.json`](./src/lib/demo/demo-data.json). Import that file through Settings → Restore from backup to load the same sample portfolio into your own instance.

## Quick Start

For production self-hosting with Docker Compose:

```bash
./scripts/setup-env.sh   # writes .env and generates your secrets
docker compose --profile full up --no-build -d
```

The script prints the password you sign in with. It refuses to overwrite an
existing `.env`, and the app will not start while a secret is still the
`.env.example` placeholder.

See [Deployment and Self-Hosting](./docs/DEPLOYMENT.md) for required environment variables, HTTPS, backups, upgrades, Vercel + Neon, and other production details.

Developing astt locally? See the [Development workflow](./docs/DEVELOPMENT.md).

## Install with AI

Prefer to let an AI coding agent handle the setup? Paste this prompt into your agent:

> Install astt by following the guide: https://raw.githubusercontent.com/mike840609/assets_tracker/master/docs/INSTALL_WITH_AI.md

The guide covers both local development and production self-hosting.

## How It Compares

<details>
<summary><b>How astt compares to Ghostfolio, Firefly III and Actual Budget</b></summary>

astt focuses on net worth and investments. If you mainly want double-entry bookkeeping or envelope budgeting, [Firefly III](https://github.com/firefly-iii/firefly-iii) and [Actual Budget](https://github.com/actualbudget/actual) are excellent at that — here is where each tool fits:

|                                         | astt                    | [Ghostfolio](https://github.com/ghostfolio/ghostfolio) | [Firefly III](https://github.com/firefly-iii/firefly-iii) | [Actual Budget](https://github.com/actualbudget/actual) |
| --------------------------------------- | ----------------------- | ------------------------------------------------------ | --------------------------------------------------------- | ------------------------------------------------------- |
| Primary focus                           | Net worth + investments | Investment portfolio                                   | Bookkeeping & budgets                                     | Envelope budgeting                                      |
| Live market data (stocks, ETFs, crypto) | ✅                      | ✅                                                     | —                                                         | —                                                       |
| Options positions                       | ✅                      | —                                                      | —                                                         | —                                                       |
| Multi-currency accounts & history       | ✅                      | ✅                                                     | ✅                                                        | —                                                       |
| Recurring rules                         | ✅ cash + DCA investing | —                                                      | ✅ cash                                                   | ✅ cash                                                 |
| Goals & FIRE projections                | ✅                      | ✅                                                     | —                                                         | —                                                       |
| Budgeting / double-entry ledger         | —                       | —                                                      | ✅                                                        | ✅                                                      |
| License                                 | MIT                     | AGPL-3.0                                               | AGPL-3.0                                                  | MIT                                                     |

<sub>Summarized from each project's public documentation as of July 2026 — check their sites for the latest.</sub>

</details>

## Documentation

- [Install with an AI agent](./docs/INSTALL_WITH_AI.md)
- [Deployment and self-hosting](./docs/DEPLOYMENT.md)
- [Development workflow](./docs/DEVELOPMENT.md)
- [Architecture](./docs/ARCHITECTURE.md)
- [Database and migrations](./docs/DATABASE.md)
- [CI policy](./docs/CI.md)
- [Versioning](./docs/VERSIONING.md)
- [Environment variable reference](./.env.example)

## Support and Security

Use [GitHub Issues](https://github.com/mike840609/assets_tracker/issues) for reproducible bugs and feature requests. Report vulnerabilities privately through the [Security Policy](./.github/SECURITY.md).

## Data Responsibility

astt is personal-tracking software, not financial, tax, or investment advice. Self-hosters are responsible for securing their deployment, data, backups, credentials, and access controls.

## License

Licensed under the [MIT License](./LICENSE) © 2026 Mike Tsai.
