<div align="center">

<img src="./public/icons/icon-192.png" alt="" width="68" height="68">

# astt

**Your wealth, in one place. Under your control.**

Track your net worth and investments across currencies with an open-source app you can host yourself.

**[Try the demo](https://astt.app/login) · [Website](https://astt.app/landing) · [Self-host](#quick-start) · [Docs](#documentation)**

No sign-up for the demo · 180 days of sample history · 24-hour workspace

[English](./README.md) · [繁體中文](./README.zh-TW.md) · [简体中文](./README.zh-CN.md)

[![Release](https://img.shields.io/github/v/release/mike840609/astt)](https://github.com/mike840609/astt/releases/latest)
[![GHCR](https://img.shields.io/badge/GHCR-container-blue?logo=docker)](https://github.com/mike840609/astt/pkgs/container/assets_tracker)
[![CI](https://github.com/mike840609/astt/actions/workflows/ci.yml/badge.svg)](https://github.com/mike840609/astt/actions/workflows/ci.yml)
[![E2E](https://github.com/mike840609/astt/actions/workflows/e2e.yml/badge.svg?branch=master&event=push)](https://github.com/mike840609/astt/actions/workflows/e2e.yml?query=branch%3Amaster+event%3Apush)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dark/hero.jpg">
  <img src="./public/readme-hero.jpg" alt="astt dashboard on desktop and mobile">
</picture>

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

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dark/tour.gif">
  <img src="./public/readme-demo-desktop.gif" alt="astt · Desktop">
</picture>

</details>

### Desktop

<table>
  <tr>
    <th>Dashboard</th>
    <th>Accounts</th>
  </tr>
  <tr>
    <td width="50%">
      <a href="./docs/screenshots/desktop-dashboard.png">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dark/desktop-dashboard.png">
          <img src="./docs/screenshots/desktop-dashboard.png" alt="Desktop · Dashboard">
        </picture>
      </a>
    </td>
    <td width="50%">
      <a href="./docs/screenshots/desktop-accounts.png">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dark/desktop-accounts.png">
          <img src="./docs/screenshots/desktop-accounts.png" alt="Desktop · Accounts">
        </picture>
      </a>
    </td>
  </tr>
  <tr>
    <th>Analysis</th>
    <th>History</th>
  </tr>
  <tr>
    <td width="50%">
      <a href="./docs/screenshots/desktop-analysis.png">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dark/desktop-analysis.png">
          <img src="./docs/screenshots/desktop-analysis.png" alt="Desktop · Analysis">
        </picture>
      </a>
    </td>
    <td width="50%">
      <a href="./docs/screenshots/desktop-history.png">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dark/desktop-history.png">
          <img src="./docs/screenshots/desktop-history.png" alt="Desktop · History">
        </picture>
      </a>
    </td>
  </tr>
  <tr>
    <th>Goals</th>
    <th>FIRE projections</th>
  </tr>
  <tr>
    <td width="50%">
      <a href="./docs/screenshots/desktop-goals.png">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dark/desktop-goals.png">
          <img src="./docs/screenshots/desktop-goals.png" alt="Desktop · Goals">
        </picture>
      </a>
    </td>
    <td width="50%">
      <a href="./docs/screenshots/desktop-fire.png">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dark/desktop-fire.png">
          <img src="./docs/screenshots/desktop-fire.png" alt="Desktop · FIRE projections">
        </picture>
      </a>
    </td>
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
    <td width="25%">
      <a href="./public/readme-demo-mobile.png">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dark/mobile-dashboard.png">
          <img src="./public/readme-demo-mobile.png" alt="Mobile · Dashboard">
        </picture>
      </a>
    </td>
    <td width="25%">
      <a href="./docs/screenshots/mobile-accounts.png">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dark/mobile-accounts.png">
          <img src="./docs/screenshots/mobile-accounts.png" alt="Mobile · Accounts">
        </picture>
      </a>
    </td>
    <td width="25%">
      <a href="./docs/screenshots/mobile-analysis.png">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dark/mobile-analysis.png">
          <img src="./docs/screenshots/mobile-analysis.png" alt="Mobile · Analysis">
        </picture>
      </a>
    </td>
    <td width="25%">
      <a href="./docs/screenshots/mobile-history.png">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dark/mobile-history.png">
          <img src="./docs/screenshots/mobile-history.png" alt="Mobile · History">
        </picture>
      </a>
    </td>
  </tr>
</table>

[Open astt](https://astt.app/login) and choose **Try the Demo without signing in** to explore a temporary portfolio. Open the change under Net Worth to see the comparison amount, then check History for daily snapshots. The workspace expires after 24 hours. Use sample data only.

## Quick Start

For a local installation, use Git and Docker with the Compose plugin in a POSIX shell. The full profile starts PostgreSQL, runs migrations and launches astt.

Already self-hosting? Keep your existing checkout and Compose project name so Docker reuses your database volume. See [upgrade instructions](./docs/DEPLOYMENT.md#upgrades-and-backups).

```bash
git clone https://github.com/mike840609/astt.git
cd astt
./scripts/setup-env.sh
docker compose --profile full up --no-build -d
```

Open [localhost:3000](http://localhost:3000) and sign in with the password printed by the setup script. Keep it safe. The script generates fresh secrets and leaves an existing `.env` untouched.

For a server or NAS, set `NEXT_PUBLIC_APP_URL` in `.env` before starting the containers. [Configure HTTPS and backups](./docs/DEPLOYMENT.md) before exposing the app. [Schedule daily snapshots](./docs/DEPLOYMENT.md#scheduled-snapshots) to build history and run recurring entries.

Other options include [Vercel + Neon with Google sign-in](./docs/DEPLOYMENT.md#vercel-and-neon), [setup with an AI agent](#install-with-ai) and [local development](./docs/DEVELOPMENT.md).

## Install with AI

Prefer to let an AI coding agent handle the setup? Paste this prompt into your agent:

> Install astt by following the guide: https://raw.githubusercontent.com/mike840609/astt/master/docs/INSTALL_WITH_AI.md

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

Use [GitHub Issues](https://github.com/mike840609/astt/issues) for reproducible bugs and feature requests. Report vulnerabilities privately through the [Security Policy](./.github/SECURITY.md).

## Data Responsibility

astt is personal-tracking software, not financial, tax, or investment advice. Self-hosters are responsible for securing their deployment, data, backups, credentials, and access controls.

## License

Licensed under the [MIT License](./LICENSE) © 2026 Mike Tsai.

If astt helps you track your finances, [star the project on GitHub](https://github.com/mike840609/astt) or [contribute](./.github/CONTRIBUTING.md).

<sub>astt was previously called Assets Tracker.</sub>
