import * as cheerio from "cheerio";

export interface TrendingRepo {
  rank: number;
  name: string;
  url: string;
  description: string;
  language: string;
  stars: number;
  starsToday: string;
  forks: number;
}

function parseCount(text: string): number {
  return parseInt(text.replace(/,/g, "").trim(), 10) || 0;
}

export async function scrapeTrending(
  period: "daily" | "weekly",
  language?: string,
  repoCount = 10
): Promise<TrendingRepo[]> {
  const langPath = language ? `/${encodeURIComponent(language)}` : "";
  const url = `https://github.com/trending${langPath}?since=${period}`;

  const response = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (compatible; github-trends-notify/1.0; +https://github.com)",
      Accept: "text/html",
    },
  });

  if (!response.ok) {
    throw new Error(
      `Failed to fetch trending page: ${response.status} ${response.statusText} (${url})`
    );
  }

  const html = await response.text();
  const $ = cheerio.load(html);
  const repos: TrendingRepo[] = [];

  $("article.Box-row").each((index, element) => {
    if (index >= repoCount) return false;

    const el = $(element);

    const nameEl = el.find("h2 a");
    const rawName = nameEl
      .text()
      .replace(/\s+/g, "")
      .replace(/\n/g, "")
      .trim();
    const name = rawName.startsWith("/") ? rawName.slice(1) : rawName;
    const url = `https://github.com/${name}`;

    const description = el.find("p.col-9").text().trim();

    const language =
      el.find('[itemprop="programmingLanguage"]').text().trim() || "";

    const starsText = el
      .find('a[href$="/stargazers"]')
      .first()
      .text()
      .trim();
    const stars = parseCount(starsText);

    const forksText = el
      .find('a[href$="/forks"]')
      .first()
      .text()
      .trim();
    const forks = parseCount(forksText);

    const starsTodayText = el
      .find("span.d-inline-block.float-sm-right")
      .text()
      .trim();
    const starsToday = starsTodayText || "";

    repos.push({
      rank: index + 1,
      name,
      url,
      description,
      language,
      stars,
      starsToday,
      forks,
    });
  });

  if (repos.length === 0) {
    throw new Error(
      `No trending repos found. The page structure may have changed. URL: ${url}`
    );
  }

  return repos;
}
