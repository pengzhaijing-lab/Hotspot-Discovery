import { RawSearchResult } from '../types';
import sources from '../config/sources.json';

const BING_API = 'https://api.bing.microsoft.com/v7.0/search';
const BING_NEWS_API = 'https://api.bing.microsoft.com/v7.0/news/search';

function urlToId(url: string): string {
  try {
    const u = new URL(url);
    return u.hostname.replace(/\./g, '-') + '-' + Buffer.from(url).toString('base64').substring(0, 12);
  } catch {
    return 'id-' + Math.random().toString(36).substring(2, 10);
  }
}

export async function searchBing(topic: string): Promise<RawSearchResult[]> {
  const apiKey = process.env.BING_SEARCH_API_KEY;
  if (!apiKey) {
    console.warn('BING_SEARCH_API_KEY not set, skipping Bing search');
    return [];
  }

  const results: RawSearchResult[] = [];

  // Web search
  try {
    const webRes = await fetch(`${BING_API}?q=${encodeURIComponent(topic)}&count=15&mkt=zh-CN`, {
      headers: { 'Ocp-Apim-Subscription-Key': apiKey },
    });
    if (webRes.ok) {
      const data = await webRes.json() as any;
      const webPages = data.webPages?.value || [];
      for (const page of webPages) {
        results.push({
          id: urlToId(page.url),
          title: page.name,
          snippet: page.snippet,
          url: page.url,
          source: page.displayUrl?.split('/')[0] || 'web',
          sourceType: 'web',
          publishedAt: page.dateLastCrawled,
        });
      }
    }
  } catch (err) {
    console.warn('Bing web search failed:', err);
  }

  // News search
  try {
    const newsRes = await fetch(`${BING_NEWS_API}?q=${encodeURIComponent(topic)}&count=15&mkt=zh-CN`, {
      headers: { 'Ocp-Apim-Subscription-Key': apiKey },
    });
    if (newsRes.ok) {
      const data = await newsRes.json() as any;
      const newsItems = data.value || [];
      for (const item of newsItems) {
        results.push({
          id: urlToId(item.url),
          title: item.name,
          snippet: item.description,
          url: item.url,
          source: item.provider?.[0]?.name || 'news',
          sourceType: 'news',
          publishedAt: item.datePublished,
        });
      }
    }
  } catch (err) {
    console.warn('Bing news search failed:', err);
  }

  return results;
}

// Bing web scraper — no API key required, parses cn.bing.com HTML
export async function searchBingWeb(topic: string): Promise<RawSearchResult[]> {
  const results: RawSearchResult[] = [];
  try {
    const url = `https://cn.bing.com/search?q=${encodeURIComponent(topic)}`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return results;
    const html = await res.text();

    // Parse Bing search result blocks only (b_algo = real search result)
    const blockRegex = /<li class="b_algo"[^>]*>([\s\S]*?)<\/li>/gi;
    let match;
    while ((match = blockRegex.exec(html)) !== null) {
      const block = match[1];

      // Inside each b_algo block, find the title link (.2 = title, .1 = favicon)
      const titleMatch = block.match(/<a[^>]*href="(https?:\/\/[^"]+)"[^>]*h="ID=SERP,\d+\.2"[^>]*>([\s\S]*?)<\/a>/i);
      if (!titleMatch) continue;
      const resultUrl = titleMatch[1];
      const rawTitle = titleMatch[2];

      // Skip Microsoft links
      if (resultUrl.includes('go.microsoft.com')) continue;

      const title = stripHtml(rawTitle);
      if (title.length < 5) continue;

      // Extract snippet from <p> in the same block
      const snippetMatch = block.match(/<p[^>]*>([\s\S]*?)<\/p>/);
      let snippet = snippetMatch ? stripHtml(snippetMatch[1]).substring(0, 300) : title;

      // Extract domain as source
      let source: string;
      try {
        source = new URL(resultUrl).hostname.replace('www.', '');
      } catch {
        source = 'web';
      }

      results.push({
        id: urlToId(resultUrl),
        title: title,
        snippet: snippet,
        url: resultUrl,
        source: source,
        sourceType: 'web',
        publishedAt: undefined,
      });
    }
  } catch (err) {
    console.warn('Bing web search failed:', err);
  }
  return results;
}

// GitHub Search API — repositories matching topic, sorted by stars
export async function searchGitHub(topic: string): Promise<RawSearchResult[]> {
  const results: RawSearchResult[] = [];
  try {
    const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(topic)}&sort=stars&order=desc&per_page=10`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'HotspotAgent/1.0',
        'Accept': 'application/vnd.github+json',
      },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      console.warn(`GitHub search failed: HTTP ${res.status}`);
      return results;
    }
    const data = await res.json() as any;
    const items = data.items || [];
    for (const item of items) {
      results.push({
        id: urlToId(item.html_url),
        title: item.full_name,
        snippet: item.description || '(无描述)',
        url: item.html_url,
        source: 'GitHub',
        sourceType: 'github',
        publishedAt: item.created_at,
      });
    }
  } catch (err) {
    console.warn('GitHub search failed:', err);
  }
  return results;
}

// Reddit search — posts matching topic. May be blocked on some networks.
export async function searchReddit(topic: string): Promise<RawSearchResult[]> {
  const results: RawSearchResult[] = [];
  try {
    const url = `https://www.reddit.com/search.json?q=${encodeURIComponent(topic)}&limit=10`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; HotspotAgent/1.0)' },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      console.warn(`Reddit search failed: HTTP ${res.status}`);
      return results;
    }
    const data = await res.json() as any;
    const children = data.data?.children || [];
    for (const child of children) {
      const post = child.data;
      if (!post) continue;
      const permalink = post.permalink ? `https://www.reddit.com${post.permalink}` : '';
      if (!permalink) continue;
      results.push({
        id: urlToId(permalink),
        title: post.title,
        snippet: (post.selftext || '').substring(0, 300) || `r/${post.subreddit} · ${post.score} 分 · ${post.num_comments} 评论`,
        url: permalink,
        source: `Reddit r/${post.subreddit}`,
        sourceType: 'reddit',
        publishedAt: post.created_utc ? new Date(post.created_utc * 1000).toISOString() : undefined,
      });
    }
  } catch (err) {
    console.warn('Reddit search failed:', err);
  }
  return results;
}

export async function searchRSS(): Promise<RawSearchResult[]> {
  const results: RawSearchResult[] = [];
  const rssUrls = sources.rssSources;

  for (const rssUrl of rssUrls) {
    try {
      const res = await fetch(rssUrl, {
        headers: { 'User-Agent': 'HotspotAgent/1.0' },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) continue;
      const xml = await res.text();

      // RSS 2.0 format
      const itemRegex = /<item>([\s\S]*?)<\/item>/g;
      let match;
      while ((match = itemRegex.exec(xml)) !== null) {
        const item = match[1];
        const title = extractTag(item, 'title');
        const link = extractTag(item, 'link');
        const description = extractTag(item, 'description');
        const pubDate = extractTag(item, 'pubDate');
        const sourceLabel = extractTag(item, 'dc:creator') || extractTag(item, 'author') || new URL(rssUrl).hostname;

        if (title && link) {
          results.push({
            id: urlToId(link),
            title: stripHtml(title),
            snippet: stripHtml(description || '').substring(0, 300),
            url: link,
            source: sourceLabel,
            sourceType: 'rss',
            publishedAt: pubDate || undefined,
          });
        }
      }

      // Atom format
      const entryRegex = /<entry>([\s\S]*?)<\/entry>/g;
      while ((match = entryRegex.exec(xml)) !== null) {
        const entry = match[1];
        const title = extractTag(entry, 'title');
        const linkMatch = entry.match(/<link[^>]*href="([^"]*)"/);
        const link = linkMatch?.[1] || extractTag(entry, 'link');
        const summary = extractTag(entry, 'summary') || extractTag(entry, 'content');
        const updated = extractTag(entry, 'updated') || extractTag(entry, 'published');

        if (title && link && !results.find((r) => r.url === link)) {
          results.push({
            id: urlToId(link),
            title: stripHtml(title),
            snippet: stripHtml(summary || '').substring(0, 300),
            url: link,
            source: new URL(rssUrl).hostname,
            sourceType: 'rss',
            publishedAt: updated || undefined,
          });
        }
      }
    } catch (err) {
      console.warn(`RSS fetch failed for ${rssUrl}:`, err);
    }
  }

  return results;
}

export async function searchAll(topic: string): Promise<RawSearchResult[]> {
  const [bingResults, bingWebResults, githubResults, redditResults, rssResults] = await Promise.all([
    searchBing(topic),
    searchBingWeb(topic),
    searchGitHub(topic),
    searchReddit(topic),
    searchRSS(),
  ]);

  // Filter RSS results by topic keywords (GitHub/Reddit/Bing already match topic)
  const keywords = topic.toLowerCase().split(/\s+/).filter(k => k.length > 1);
  const filteredRSS = keywords.length > 0
    ? rssResults.filter(r => {
        const text = (r.title + ' ' + r.snippet).toLowerCase();
        return keywords.some(kw => text.includes(kw));
      })
    : rssResults;

  // Combine and deduplicate by URL
  const seen = new Set<string>();
  const all: RawSearchResult[] = [];

  for (const result of [...bingResults, ...bingWebResults, ...githubResults, ...redditResults, ...filteredRSS]) {
    if (!seen.has(result.url)) {
      seen.add(result.url);
      all.push(result);
    }
  }

  return all;
}

// === Helpers ===

function extractTag(xml: string, tag: string): string {
  const regex = new RegExp(`<${tag}[^>]*>(.*?)<\\/${tag}>`, 's');
  const match = xml.match(regex);
  if (!match) return '';
  let content = match[1].trim();
  // Handle CDATA
  const cdataMatch = content.match(/^<!\[CDATA\[([\s\S]*?)\]\]>$/);
  if (cdataMatch) {
    content = cdataMatch[1].trim();
  }
  return content;
}

function stripHtml(html: string): string {
  return html
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}
