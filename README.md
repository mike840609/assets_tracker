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

<table>
  <tr>
    <th width="70%">Desktop</th>
    <th width="30%">Mobile</th>
  </tr>
  <tr>
    <td><img src="./public/readme-demo-desktop.gif" alt="astt desktop dashboard demo"></td>
    <td><img src="./public/readme-demo-mobile.png" alt="astt mobile dashboard"></td>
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

## Privacy and data ownership

**Your instance stores your financial records in PostgreSQL.** You choose the host and control access and backups. If you use managed hosting or Google sign-in, those providers also take part in running your instance.

**Price lookups contact external services.** The server requests quotes by symbol from Yahoo Finance and can fall back to CoinGecko for crypto. Quotes and exchange rates are cached and may be delayed. [How pricing works](./docs/ARCHITECTURE.md)

**Privacy mode hides amounts on screen.** Protect the server and exported files separately. Use HTTPS and keep backups in a secure location. [Deployment guide](./docs/DEPLOYMENT.md)

## How It Compares

<details>
<summary>Which tool fits your needs?</summary>

Start with the task you do most often. The links below point to each project’s own documentation.

| Project                                                   | A good starting point for                                                                                            |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| **astt**                                                  | Combining assets and debts across currencies, reviewing daily changes and planning for financial independence        |
| [Ghostfolio](https://github.com/ghostfolio/ghostfolio)    | Tracking investment returns including dividends and checking portfolio risks                                         |
| [Wealthfolio](https://github.com/wealthfolio/wealthfolio) | Managing a local-first portfolio on desktop or mobile                                                                |
| [Sure](https://github.com/we-promise/sure)                | Following cash flow, spending and net worth in the community fork of [Maybe](https://github.com/maybe-finance/maybe) |
| [Firefly III](https://github.com/firefly-iii/firefly-iii) | Keeping double-entry records and categorizing transactions with rules                                                |
| [Actual Budget](https://github.com/actualbudget/actual)   | Planning spending with envelope budgets                                                                              |

</details>

## FAQ

<details>
<summary>Is astt free to self-host?</summary>

Yes. The [MIT license](./LICENSE) allows self-hosting without a subscription. Hosting, storage and backups may cost extra.

</details>

<details>
<summary>Can I run it on a NAS?</summary>

Yes, if it supports Docker Compose and the container image for your CPU. Follow the [Docker guide](./docs/DEPLOYMENT.md#docker-compose) and schedule snapshots separately.

</details>

<details>
<summary>Do I need to connect a bank or broker?</summary>

No. Enter balances, holdings and transactions yourself. astt does not require banking credentials or automatically sync bank transactions.

</details>

<details>
<summary>Where does the public demo save my data?</summary>

The demo runs on a hosted server in a temporary workspace that expires after 24 hours. Use sample data only. Use your own instance for personal records.

</details>

<details>
<summary>Can I track US and Taiwan markets together?</summary>

Yes. You can hold USD and TWD accounts and choose a base and secondary currency. Quote availability for stocks, ETFs, options and crypto varies by symbol and provider.

</details>

<details>
<summary>Can I install it on my iPhone?</summary>

Open your HTTPS site in Safari, tap Share and choose Add to Home Screen.

</details>

<details>
<summary>Can I move my data to another instance?</summary>

Export a JSON backup in Settings. Back up the destination first. **Restoring replaces the current user’s data** on that instance. Review the import preview before confirming.

</details>

<details>
<summary>Does astt handle monthly budgets?</summary>

The focus is net worth, investments and long-term goals. For envelope budgeting, look at [Actual Budget](https://actualbudget.org/).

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

If astt helps you track your finances, [star the project on GitHub](https://github.com/mike840609/assets_tracker) or [contribute](./.github/CONTRIBUTING.md).

<sub>astt was previously called Assets Tracker.</sub>
