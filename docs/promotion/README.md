# Sharing astt

Start with [the public demo](https://astt.app/login). Choose **Try the Demo without signing in** and open the change under Net Worth. Then open History to see the daily snapshots. The demo uses sample data and the workspace expires after 24 hours.

## GitHub About

The repository owner can apply these values from the gear next to **About**. Merging the files in this directory leaves the repository settings unchanged.

**Description**

> Self-hosted net worth and portfolio tracker for stocks, ETFs, crypto, cash, property and debt. Track multiple currencies, daily snapshots and financial independence goals.

**Website** — [https://astt.app/landing](https://astt.app/landing)

**Topics**

```text
asset-management finance finance-tracker financial-independence investment-tracker
multi-currency net-worth net-worth-tracker nextjs personal-finance
portfolio-tracker pwa retirement-planning self-hosted self-hosting
stock-analysis stock-market stocks typescript wealth-management
```

Alternatively, review the existing topics with `gh repo view mike840609/assets_tracker --json repositoryTopics`. The following command updates the live About panel and assumes the original 17 topics are still in place. GitHub allows up to 20.

```bash
gh repo edit mike840609/assets_tracker \
  --description 'Self-hosted net worth and portfolio tracker for stocks, ETFs, crypto, cash, property and debt. Track multiple currencies, daily snapshots and financial independence goals.' \
  --homepage https://astt.app/landing \
  --remove-topic assets,postgresql,prisma \
  --add-topic financial-independence,multi-currency,net-worth-tracker,retirement-planning,self-hosting,wealth-management
```

## Share cards

For GitHub, download the original [1280 × 640 PNG](./github-social-preview.png) and upload it under **Settings → General → Social preview → Edit**. Check the crop, then share the repository URL in a private draft to verify the preview.

![astt GitHub preview with the desktop and mobile dashboards](./github-social-preview.png)

The website serves two 1200 × 630 designs after deployment. The [landing card](../../public/landing/social-preview.png) introduces astt. The [default Open Graph card](../../public/opengraph-image.png) and [Twitter card](../../public/twitter-image.png) show the dashboards. Verify the homepage in a signed-out browser and check the preview for /login separately. Social networks may cache older versions.

## Suggested posts

### English

I built astt to answer a simple question. After accounting for my investments, cash and debt in different currencies, how much has my net worth changed?

astt puts those accounts on one dashboard. You can review daily snapshots, check portfolio concentration and explore how much longer you might need to save for financial independence. It's open source under MIT and you can host it with Docker and PostgreSQL.

[Explore 180 days of sample history without signing up](https://astt.app/login) · [Source and setup](https://github.com/mike840609/assets_tracker)

### 繁體中文

台股用台幣、美股用美元，還有存款跟房貸。把這些加總後，這個月的淨資產變了多少？

我做了 astt，把不同幣別的資產和負債整理在同一個儀表板。你可以回看每日快照、檢查持倉是否過度集中，也可以試算調整儲蓄和支出後，距離財務自由還有多久。專案採用 MIT 授權，支援用 Docker 和 PostgreSQL 自行部署。

[免註冊體驗 180 天範例紀錄](https://astt.app/login) · [GitHub 原始碼與安裝方式](https://github.com/mike840609/assets_tracker)

### 简体中文

存款、股票和房贷分散在不同账户，币种也不一样。算在一起，这个月的净资产变了多少？

我做了 astt，把多币种资产和负债汇总到同一个仪表板。你可以回看每日快照、检查持仓是否过于集中，还可以试算调整储蓄和支出后，距离财务自由还有多久。项目采用 MIT 许可协议，支持用 Docker 和 PostgreSQL 自行部署。

[免注册体验 180 天示例记录](https://astt.app/login) · [GitHub 源码和安装方式](https://github.com/mike840609/assets_tracker)
