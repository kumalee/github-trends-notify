import { scrapeTrending } from "./scraper.js";
import { formatTrendingRepos } from "./formatter.js";
import { sendNotifications, sendErrorNotification } from "./notifier.js";

interface Config {
  webhookUrl: string;
  period: "daily" | "weekly";
  languages: string[];
  repoCount: number;
}

function loadConfig(): Config {
  const webhookUrl = process.env.WECHAT_WEBHOOK_URL;
  if (!webhookUrl) {
    console.error("Error: WECHAT_WEBHOOK_URL environment variable is required");
    process.exit(1);
  }

  const period = (process.env.TRENDING_PERIOD || "daily") as "daily" | "weekly";
  if (period !== "daily" && period !== "weekly") {
    console.error(`Error: TRENDING_PERIOD must be "daily" or "weekly", got "${period}"`);
    process.exit(1);
  }

  const languagesRaw = process.env.TRENDING_LANGUAGES || "";
  const languages = languagesRaw
    ? languagesRaw.split(",").map((l) => l.trim()).filter(Boolean)
    : [""];

  const repoCount = parseInt(process.env.REPO_COUNT || "10", 10);
  if (isNaN(repoCount) || repoCount < 1) {
    console.error("Error: REPO_COUNT must be a positive integer");
    process.exit(1);
  }

  return { webhookUrl, period, languages, repoCount };
}

async function run(): Promise<void> {
  const config = loadConfig();

  console.log(
    `Fetching ${config.period} trending repos (languages: ${config.languages.join(", ") || "all"}, count: ${config.repoCount})`
  );

  const allMessages: string[] = [];

  try {
    for (const language of config.languages) {
      const langLabel = language || "all languages";
      console.log(`Scraping trending repos for: ${langLabel}`);

      const repos = await scrapeTrending(
        config.period,
        language || undefined,
        config.repoCount
      );
      console.log(`Found ${repos.length} trending repos for ${langLabel}`);

      const messages = formatTrendingRepos(
        repos,
        config.period,
        language || undefined
      );
      allMessages.push(...messages);
    }
  } catch (error) {
    console.error("Scraping/formatting failed:", error);
    await sendErrorNotification(config.webhookUrl, error as Error);
    process.exit(1);
  }

  try {
    console.log(`Sending ${allMessages.length} message(s) to WeChat webhook`);
    await sendNotifications(config.webhookUrl, allMessages);
    console.log("Done! Notifications sent successfully.");
  } catch (error) {
    console.error("Failed to send notifications:", error);
    process.exit(1);
  }
}

run();
