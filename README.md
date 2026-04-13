# GitHub Trends Notify

Scrape [GitHub Trending](https://github.com/trending) repos daily/weekly and send formatted notifications to a WeChat (企业微信) webhook.

## Features

- Scrapes the GitHub trending page directly using Cheerio
- Sends markdown-formatted messages to a WeChat group bot webhook
- Configurable languages, repo count, and schedule
- Runs on GitHub Actions with daily and weekly cron schedules
- Supports manual trigger via `workflow_dispatch`
- Automatically splits long messages into multiple chunks

## Setup

### 1. Create a WeChat Bot Webhook

In your WeChat Work (企业微信) group chat, add a bot and copy the webhook URL.

### 2. Add the Secret

Go to your GitHub repo → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**:

- Name: `WECHAT_WEBHOOK_URL`
- Value: Your webhook URL (e.g., `https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=...`)

### 3. Configure (Optional)

Edit the workflow files in `.github/workflows/` to customize:

| Variable | Default | Description |
|---|---|---|
| `TRENDING_LANGUAGES` | `""` (all) | Comma-separated languages, e.g. `python,go,javascript` |
| `REPO_COUNT` | `10` | Max repos per notification |

### 4. Trigger Manually

Go to **Actions** → select **Daily Trending** or **Weekly Trending** → **Run workflow**.

## Local Development

```bash
npm install

# Run with environment variables
WECHAT_WEBHOOK_URL="https://..." TRENDING_PERIOD=daily npx tsx src/index.ts
```

## Project Structure

```
src/
├── scraper.ts     # Fetch & parse GitHub trending page
├── formatter.ts   # Convert repos to WeChat markdown messages
├── notifier.ts    # Send messages to webhook
└── index.ts       # Entry point & orchestration
```

## License

MIT
