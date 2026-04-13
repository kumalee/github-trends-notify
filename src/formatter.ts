import type { TrendingRepo } from "./scraper.js";

const MAX_MESSAGE_BYTES = 4096;

function formatDate(): string {
  const now = new Date();
  return now.toISOString().slice(0, 10);
}

function truncate(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return text.slice(0, maxLen - 3) + "...";
}

function periodLabel(period: "daily" | "weekly"): string {
  return period === "daily" ? "Daily" : "Weekly";
}

function starsGainedLabel(starsToday: string): string {
  if (!starsToday) return "";
  return ` (${starsToday.replace(/\s+/g, " ").trim()})`;
}

function formatRepo(repo: TrendingRepo): string {
  const desc = repo.description
    ? `\n> ${truncate(repo.description, 80)}`
    : "";
  const lang = repo.language ? `\`${repo.language}\`` : "";
  const forks = `🍴 ${repo.forks.toLocaleString()} forks`;
  const meta = [lang, forks].filter(Boolean).join(" | ");
  const gained = starsGainedLabel(repo.starsToday);

  return [
    `${repo.rank}. **[${repo.name}](${repo.url})** ⭐ ${repo.stars.toLocaleString()}${gained}`,
    desc,
    `${meta}`,
  ]
    .filter(Boolean)
    .join("\n");
}

function byteLength(str: string): number {
  return new TextEncoder().encode(str).length;
}

export function formatTrendingRepos(
  repos: TrendingRepo[],
  period: "daily" | "weekly",
  language?: string
): string[] {
  const label = periodLabel(period);
  const langSuffix = language ? ` — ${language}` : "";
  const date = formatDate();

  const formattedRepos = repos.map(formatRepo);
  const messages: string[] = [];

  let currentRepos: string[] = [];
  let currentSize = 0;

  for (const repoBlock of formattedRepos) {
    const repoBytes = byteLength(repoBlock);
    // Estimate header size (with page indicator)
    const headerTemplate = `🔥 GitHub Trending ${label}${langSuffix} (${date}) (99/99)\n\n`;
    const headerBytes = byteLength(headerTemplate);

    const separatorBytes = byteLength("\n\n");
    const newSize =
      currentSize === 0
        ? headerBytes + repoBytes
        : currentSize + separatorBytes + repoBytes;

    if (newSize > MAX_MESSAGE_BYTES && currentRepos.length > 0) {
      messages.push(currentRepos.join("\n\n"));
      currentRepos = [repoBlock];
      currentSize = headerBytes + repoBytes;
    } else {
      currentRepos.push(repoBlock);
      currentSize = newSize;
    }
  }

  if (currentRepos.length > 0) {
    messages.push(currentRepos.join("\n\n"));
  }

  const totalPages = messages.length;
  return messages.map((body, i) => {
    const pageIndicator = totalPages > 1 ? ` (${i + 1}/${totalPages})` : "";
    const header = `🔥 GitHub Trending ${label}${langSuffix} (${date})${pageIndicator}`;
    return `${header}\n\n${body}`;
  });
}
