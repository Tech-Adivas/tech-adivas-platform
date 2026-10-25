/**
 * A light filter for automated page fetching. It stops the common scraping libraries and tools, and a visitor who requests far more
 * pages than a person could read. It is a deterrent, not a wall: anyone who sends a browser's user-agent, or drives a real browser, still gets through.
 * Search engines, social link previews and AI answer engines are always allowed, so the site stays findable. Switch off with BOT_FILTER=off.
 */

/** Crawlers that must always reach the public pages (search, link previews, AI answers). */
const ALLOWED = /googlebot|google-inspectiontool|googleother|adsbot-google|mediapartners-google|bingbot|bingpreview|duckduckbot|applebot|yandex(bot)?|baiduspider|slurp|petalbot|facebookexternalhit|facebot|linkedinbot|twitterbot|slackbot|whatsapp|telegrambot|discordbot|pinterest|embedly|redditbot|gptbot|chatgpt-user|oai-searchbot|perplexitybot|perplexity-user|claudebot|claude-user|claude-searchbot|googlestackdrivermonitoring|google-site-verification|uptimerobot|pingdom|statuscake|betterstack/i;

/** HTTP libraries, command-line fetchers and scraping frameworks. */
const BLOCKED = /\b(curl|wget|libwww-perl|lwp-trivial|python-requests|python-urllib|python-httpx|httpx|aiohttp|urllib3|go-http-client|java\/\d+|apache-httpclient|okhttp|axios|node-fetch|scrapy|colly|mechanize|httrack|webcopier|offline explorer|pycurl|php\/|guzzlehttp|ruby|libcurl|jsoup|selenium|phantomjs|headlesschrome|puppeteer|playwright|crawler4j|nutch|heritrix|semrushbot|ahrefsbot|mj12bot|dotbot|dataforseobot|blexbot|seokicks|zoominfobot|bytespider|ccbot|amazonbot|scraper|spider(?!man)|bot\/|harvest)\b/i;

/** Only public pages are filtered: not APIs, assets, icons, feeds for crawlers or health checks. */
export function filtersPath(path: string, method: string): boolean {
  if (method !== 'GET' && method !== 'HEAD') return false;
  if (path.startsWith('/api/') || path.startsWith('/_next/') || path.startsWith('/brand/') || path.startsWith('/.well-known/')) return false;
  if (path === '/robots.txt' || path === '/sitemap.xml' || path === '/favicon.ico' || path === '/icon.png' || path === '/apple-icon.png' || path === '/opengraph-image') return false;
  return !/\.[a-z0-9]{2,5}$/i.test(path);
}

/** True when the user-agent is an automated fetcher that is not on the allowed list. A missing user-agent counts as automated. */
export function automatedAgent(ua: string | null | undefined): boolean {
  const s = (ua ?? '').trim();
  if (!s) return true;
  if (/^node$/i.test(s)) return false;   // Node's own fetch (our smoke jobs and tests) sends exactly "node"
  if (ALLOWED.test(s)) return false;
  return BLOCKED.test(s);
}

/** Page views per visitor address in a minute; over it the visitor is asked to slow down. Per server instance, in memory (best effort). */
export const PAGE_LIMIT_PER_MINUTE = 120;
const hits = new Map<string, {n: number; reset: number}>();
export function overPageRate(key: string, now = Date.now(), max = PAGE_LIMIT_PER_MINUTE): boolean {
  if (!key || key === 'gateway') return false;   // an unknown address shares one bucket with everyone: never limit it
  const h = hits.get(key);
  if (!h || now >= h.reset) {
    if (hits.size > 5000) for (const [k, v] of hits) if (now >= v.reset) hits.delete(k);
    hits.set(key, {n: 1, reset: now + 60000});
    return false;
  }
  h.n += 1;
  return h.n > max;
}
export const resetPageRate = () => hits.clear();
