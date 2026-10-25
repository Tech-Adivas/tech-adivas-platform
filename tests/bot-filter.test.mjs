import test from 'node:test';
import assert from 'node:assert/strict';
import {automatedAgent, filtersPath, overPageRate, resetPageRate, PAGE_LIMIT_PER_MINUTE} from '../lib/bot-filter.ts';

const BROWSERS = [
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:127.0) Gecko/20100101 Firefox/127.0',
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36 EdgA/126.0',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0',
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/460.0]',
];
test('real browsers are never treated as automated', () => { for (const ua of BROWSERS) assert.equal(automatedAgent(ua), false, ua); });

test('scraping libraries, command-line fetchers and an empty user-agent are refused', () => {
  for (const ua of ['curl/8.4.0', 'Wget/1.21', 'python-requests/2.31.0', 'Python-urllib/3.11', 'Go-http-client/2.0', 'Scrapy/2.11.0 (+https://scrapy.org)', 'axios/1.6.0', 'node-fetch/1.0',
    'okhttp/4.12.0', 'Java/17.0.2', 'libwww-perl/6.67', 'aiohttp/3.9', 'HeadlessChrome/126.0.0.0', 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 HeadlessChrome/126.0 Safari/537.36',
    'Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)', 'Mozilla/5.0 (compatible; SemrushBot/7~bl)', 'Bytespider', '', '   ', undefined, null]) assert.equal(automatedAgent(ua), true, String(ua));
});

test('search engines, link previews, AI answer engines and uptime checks are always allowed', () => {
  for (const ua of ['Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)', 'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X) AppleWebKit/537.36 (compatible; Googlebot/2.1)', 'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
    'Mozilla/5.0 (compatible; DuckDuckBot-Https/1.1)', 'facebookexternalhit/1.1', 'LinkedInBot/1.0', 'Twitterbot/1.0', 'WhatsApp/2.23', 'Slackbot-LinkExpanding 1.0',
    'Mozilla/5.0 AppleWebKit/537.36 (compatible; GPTBot/1.0; +https://openai.com/gptbot)', 'Mozilla/5.0 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)', 'PerplexityBot/1.0',
    'GoogleStackdriverMonitoring-UptimeChecks(https://cloud.google.com/monitoring)', 'node']) assert.equal(automatedAgent(ua), false, ua);
  assert.equal(automatedAgent('node-fetch/1.0'), true, 'only the exact "node" (our own jobs) is let through, not node-fetch');
});

test('only public pages are filtered: not APIs, assets, crawler files or non-GET requests', () => {
  for (const p of ['/', '/school', '/school/courses', '/school/courses/data-science', '/learn']) assert.equal(filtersPath(p, 'GET'), true, p);
  for (const p of ['/api/health', '/api/leads', '/_next/static/chunks/a.js', '/brand/logo.png', '/robots.txt', '/sitemap.xml', '/favicon.ico', '/icon.png', '/opengraph-image', '/files/x.pdf', '/.well-known/security.txt']) assert.equal(filtersPath(p, 'GET'), false, p);
  assert.equal(filtersPath('/school', 'POST'), false);
});

test('page rate: a visitor over the per-minute limit is slowed, the next minute is fresh, an unknown address is never limited', () => {
  resetPageRate();
  const t = 1_000_000;
  for (let i = 0; i < PAGE_LIMIT_PER_MINUTE; i++) assert.equal(overPageRate('1.2.3.4', t + i), false);
  assert.equal(overPageRate('1.2.3.4', t + 500), true);
  assert.equal(overPageRate('5.6.7.8', t + 500), false, 'another visitor is unaffected');
  assert.equal(overPageRate('1.2.3.4', t + 61_000), false, 'a new minute starts fresh');
  for (let i = 0; i < PAGE_LIMIT_PER_MINUTE * 3; i++) assert.equal(overPageRate('gateway', t + i), false);
});
