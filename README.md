<div align="center">

<img src="./public/icons/icon-192.png" alt="" width="68" height="68">

# astt

**Your wealth, in one place. Under your control.**

Track your net worth and investments across currencies with an open-source app you can host yourself.

**[Try the demo](https://astt.app/login) · [Website](https://astt.app/landing) · [Self-host](#quick-start) · [Docs](#documentation)**

No sign-up for the demo · 180 days of sample history · 24-hour workspace

[English](./README.md) · [繁體中文](./README.zh-TW.md) · [简体中文](./README.zh-CN.md)

[![Release](https://img.shields.io/github/v/release/mike840609/assets_tracker)](https://github.com/mike840609/assets_tracker/releases/latest)
[![GHCR](https://img.shields.io/badge/GHCR-container-blue?logo=docker)](https://github.com/mike840609/assets_tracker/pkgs/container/assets_tracker)
[![CI](https://github.com/mike840609/assets_tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/mike840609/assets_tracker/actions/workflows/ci.yml)
[![E2E](https://github.com/mike840609/assets_tracker/actions/workflows/e2e.yml/badge.svg?branch=master&event=push)](https://github.com/mike840609/assets_tracker/actions/workflows/e2e.yml?query=branch%3Amaster+event%3Apush)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

</div>

![astt dashboard on desktop and mobile](./public/readme-hero.jpg)

## Why astt?

- **See what you own and owe.** Bring cash, property, investments and debt into one net worth figure.
- **Review your portfolio.** See how much of it depends on one account, stock, ETF, crypto asset or option.
- **Understand what changed.** Compare today’s balance with the latest snapshot and check deposits, withdrawals and investment performance.
- **Keep each account in its own currency.** View the whole portfolio in your base currency, with a second currency alongside it.
- **Plan for financial independence.** Track goals and recurring investments, then see how savings and spending affect your projected retirement date.
- **Check in privately.** Install the web app on your phone, hide amounts on a shared screen and keep your records in your own PostgreSQL database.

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

[Open astt](https://astt.app/login) and choose **Try the Demo without signing in** to explore a temporary portfolio. Open the change under Net Worth to see the comparison amount, then check History for daily snapshots. The workspace expires after 24 hours. Use sample data only.

## Quick Start

For a local installation, use Git and Docker with the Compose plugin in a POSIX shell. The full profile starts PostgreSQL, runs migrations and launches astt.

```bash
git clone https://github.com/mike840609/assets_tracker.git
cd assets_tracker
./scripts/setup-env.sh
docker compose --profile full up --no-build -d
```

Open [localhost:3000](http://localhost:3000) and sign in with the password printed by the setup script. Keep it safe. The script generates fresh secrets and leaves an existing `.env` untouched.

For a server or NAS, set `NEXT_PUBLIC_APP_URL` in `.env` before starting the containers. [Configure HTTPS and backups](./docs/DEPLOYMENT.md) before exposing the app. [Schedule daily snapshots](./docs/DEPLOYMENT.md#scheduled-snapshots) to build history and run recurring entries.

Other options include [Vercel + Neon with Google sign-in](./docs/DEPLOYMENT.md#vercel-and-neon), [setup with an AI agent](#install-with-ai) and [local development](./docs/DEVELOPMENT.md).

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
