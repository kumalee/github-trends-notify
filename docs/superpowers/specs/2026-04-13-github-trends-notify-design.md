# GitHub Trends Notify — Design Spec

**Date:** 2026-04-13
**Status:** Approved

## Problem

GitHub's trending page surfaces popular repositories daily and weekly, but there's no built-in way to receive these as notifications. This project creates a GitHub Actions–based pipeline that scrapes the trending page and sends formatted results to a WeChat (企业微信) webhook on a daily and weekly schedule.

## Approach

**Cheerio-based scraping** — The GitHub trending page is server-rendered static HTML. We use `cheerio` to parse it directly. No headless browser needed. Fast (~5s), lightweight (~50MB), and easy to maintain.

## Architecture

```
┌─────────────┐     ┌──────────────┐     ┌────────────────┐     ┌──────────────┐
│ GitHub       │────▶│ Scraper      │────▶│ Formatter      │────▶│ Notifier     │
│ Trending     │     │ (cheerio)    │     │ (markdown)     │     │ (webhook)    │
│ Page         │     └──────────────┘     └────────────────┘     └──────────────┘
└─────────────┘                                                        │
                                                                       ▼
                                                                 ┌──────────────┐
                                                                 │ WeChat Bot   │
                                                                 └──────────────┘
```

Pipeline: scrape → format → notify. Each step is a separate module.

## Project Structure

```
github-trends-notify/
├── src/
│   ├── scraper.ts        # Scrape GitHub trending page with Cheerio
│   ├── formatter.ts      # Format repo data into WeChat markdown
│   ├── notifier.ts       # Send message to WeChat webhook
│   └── index.ts          # Entry point — orchestrates scrape → format → notify
├── .github/
│   └── workflows/
│       ├── daily.yml      # Cron daily + workflow_dispatch
│       └── weekly.yml     # Cron weekly + workflow_dispatch
├── package.json
├── tsconfig.json
└── README.md
```

## Module Designs

### Scraper (`src/scraper.ts`)

**Input:** `period` (`"daily"` | `"weekly"`), `language` (optional, e.g. `"python"`)
**Output:** Array of `TrendingRepo` objects

```ts
interface TrendingRepo {
  rank: number;
  name: string;          // "owner/repo"
  url: string;           // full GitHub URL
  description: string;
  language: string;
  stars: number;          // total stars
  starsToday: string;    // "1,234 stars today" or "1,234 stars this week"
  forks: number;
}
```

- Constructs URL: `https://github.com/trending/{language}?since={daily|weekly}`
- Uses native `fetch` (Node.js 24) to GET the page
- Uses `cheerio` to parse the HTML and extract repo data from the article elements
- Returns up to `REPO_COUNT` repos (configurable, default 10)

### Formatter (`src/formatter.ts`)

**Input:** Array of `TrendingRepo`, period label, language label
**Output:** Array of markdown strings (chunked to fit WeChat's 4096-byte limit per message)

Example single message:

```markdown
🔥 GitHub Trending Daily (2026-04-13)

1. **[owner/repo](https://github.com/owner/repo)** ⭐ 45,231 (+1,234 today)
   > A short description of the repo
   `Python` | 🍴 2,100 forks

2. **[owner/repo2](https://github.com/owner/repo2)** ⭐ 12,400 (+890 today)
   > Another description
   `JavaScript` | 🍴 800 forks
```

- Title includes period (Daily/Weekly) and current date
- Each repo: rank, linked name, total stars, stars gained, description (truncated at 80 chars), language, forks
- **Message splitting:** If a single message exceeds 4096 bytes, split the repo list across multiple messages. Each chunk gets the title header with a page indicator (e.g., "(1/3)"). Keep splitting until all repos fit.

### Notifier (`src/notifier.ts`)

**Input:** Array of markdown message strings, webhook URL
**Behavior:**

- Sends each message as a POST to the webhook with body:
  ```json
  {
    "msgtype": "markdown",
    "markdown": { "content": "<markdown string>" }
  }
  ```
- Sends messages sequentially with 500ms delay between them to avoid rate limiting
- On failure: throws an error (no retry). The workflow exits non-zero, showing as failed in GitHub Actions.

### Entry Point (`src/index.ts`)

Orchestration:

1. Read configuration from environment variables
2. For each configured language (or "all" if none specified):
   a. Scrape trending repos
   b. Format into markdown message chunks
3. Send all messages via notifier
4. **Error handling:**
   - If scraper or formatter throws: catch the error, send a `⚠️` error notification to the webhook with details, then `process.exit(1)`
   - If notifier throws: just `process.exit(1)` (workflow fails in GitHub Actions)

## Configuration

All configuration via environment variables:

| Variable | Required | Default | Description |
|---|---|---|---|
| `WECHAT_WEBHOOK_URL` | Yes | — | WeChat bot webhook URL |
| `TRENDING_PERIOD` | No | `daily` | `daily` or `weekly` |
| `TRENDING_LANGUAGES` | No | `""` (all) | Comma-separated language filter, e.g. `python,go,javascript` |
| `REPO_COUNT` | No | `10` | Maximum repos per notification |

When multiple languages are configured, the script scrapes each language's trending page separately and sends a separate message group per language.

## GitHub Actions Workflows

### Daily (`.github/workflows/daily.yml`)

```yaml
name: Daily Trending
on:
  schedule:
    - cron: '0 1 * * *'     # 9:00 AM UTC+8 daily
  workflow_dispatch: {}       # manual trigger
```

### Weekly (`.github/workflows/weekly.yml`)

```yaml
name: Weekly Trending
on:
  schedule:
    - cron: '0 1 * * 1'     # 9:00 AM UTC+8 every Monday
  workflow_dispatch: {}
```

Both workflows:
- Use Node.js 24
- Run `npm ci` to install dependencies
- Run `npx tsx src/index.ts` to execute the script (no build step)
- `WECHAT_WEBHOOK_URL` stored as a GitHub Actions secret
- `TRENDING_LANGUAGES` and `REPO_COUNT` set as workflow-level environment variables
- `TRENDING_PERIOD` set to `daily` or `weekly` respectively

## Error Handling

| Failure Point | Behavior |
|---|---|
| Scraping fails (network error, HTML parse error) | Send error message to WeChat webhook, exit 1 |
| Formatting fails (unexpected data shape) | Send error message to WeChat webhook, exit 1 |
| Webhook send fails | Exit 1 (workflow shows as failed in GitHub Actions) |

## Dependencies

- `cheerio` — HTML parsing
- `tsx` — Run TypeScript directly without compilation (dev dependency)
- `typescript` — Type checking (dev dependency)

No other runtime dependencies. Uses Node.js 24 built-in `fetch`.

## Out of Scope

- Persistent storage / deduplication of previously sent repos
- Multiple webhook targets
- Web dashboard or UI
- Unit tests (can be added later)
