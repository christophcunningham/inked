// How long Cloudflare may reuse a publisher's feed before asking for it again. This is
// what keeps a refresh from waiting on the slowest publisher every time; it also means
// a story can show up this much later.
const FEED_CACHE_SECONDS = 300;

// The app shows at most this much of an article's text (see extractText in index.html)
const MAX_TEXT = 2000;

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const feedUrl = url.searchParams.get('url');
    const debug = url.searchParams.get('debug') === '1';
    // The app sends text=0 for sources whose article text it doesn't show
    const withText = url.searchParams.get('text') !== '0';

    if (!feedUrl) {
      return new Response(JSON.stringify({ error: 'Missing url parameter' }), {
        status: 400,
        headers: corsHeaders('application/json'),
      });
    }

    let feedRes;
    try {
      feedRes = await fetch(feedUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        cf: {
          cacheEverything: true,
          // Only good responses: an outage or a block should clear as soon as it's over
          cacheTtlByStatus: { '200-299': FEED_CACHE_SECONDS, '300-599': -1 },
        },
      });
    } catch (e) {
      return new Response(JSON.stringify({ error: 'Failed to fetch feed', detail: e.message }), {
        status: 502,
        headers: corsHeaders('application/json'),
      });
    }

    const xml = await feedRes.text();

    // Debug mode — return raw XML so we can inspect what the feed looks like
    if (debug) {
      return new Response(xml, {
        headers: { 'Content-Type': 'text/plain', 'Access-Control-Allow-Origin': '*' },
      });
    }

    const items = [];

    // Detect format by checking which block type appears and how many
    const rssBlocks  = xml.split(/<item[\s>]/i);
    const atomBlocks = xml.split(/<entry[\s>]/i);

    // Use whichever has more splits (more items), defaulting to RSS
    const useAtom = atomBlocks.length > rssBlocks.length && atomBlocks.length > 1;

    if (!useAtom && rssBlocks.length > 1) {
      // RSS feed
      for (let i = 1; i < rssBlocks.length; i++) {
        const item    = rssBlocks[i].split(/<\/item>/i)[0];
        const desc    = decodeEntities(tag(item, 'description'));
        const title   = decodeEntities(tag(item, 'title')) || desc.split('\n')[0];
        const rawLink = linkTag(item) || tag(item, 'guid');
        // For Bluesky feeds, extract the article URL from the end of the description
        const bskyUrl = rawLink && rawLink.includes('bsky.app') ? (desc.match(/https?:\/\/\S+$/) || [])[0] : null;
        const link    = bskyUrl || rawLink;
        const pubDate = tag(item, 'pubDate') || tag(item, 'dc:date');
        const content = tagNS(item, 'content:encoded') || tag(item, 'description');
        if (title) items.push({ title, link, pubDate, ...trimContent(content, mediaFields(item), withText) });
      }
    } else if (useAtom && atomBlocks.length > 1) {
      // Atom feed
      for (let i = 1; i < atomBlocks.length; i++) {
        const entry   = atomBlocks[i].split(/<\/entry>/i)[0];
        const title   = decodeEntities(tag(entry, 'title'));
        const link    = attr(entry, 'link', 'href') || tagInner(entry, 'link');
        const pubDate = tag(entry, 'published') || tag(entry, 'updated');
        const content = tag(entry, 'content') || tag(entry, 'summary');
        if (title) items.push({ title, link, pubDate, ...trimContent(content, mediaFields(entry), withText) });
      }
    }

    return new Response(JSON.stringify({ status: 'ok', items, _count: items.length }), {
      headers: corsHeaders('application/json'),
    });
  },
};

// ── Helpers ──────────────────────────────────────────────────────────────────

function corsHeaders(contentType) {
  return {
    'Content-Type': contentType,
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 's-maxage=300',
  };
}

// Standard tag — handles CDATA and plain text
function tag(xml, tagName) {
  const escaped = tagName.replace(':', '\\:');
  const cdata = xml.match(new RegExp(`<${escaped}[^>]*><!\\[CDATA\\[([\\s\\S]*?)\\]\\]>`, 'i'));
  if (cdata) return cdata[1].trim();
  const plain = xml.match(new RegExp(`<${escaped}[^>]*>([\\s\\S]*?)<\\/${escaped}>`, 'i'));
  return plain ? plain[1].trim() : '';
}

// Namespaced tag like content:encoded
function tagNS(xml, fullName) {
  const escaped = fullName.replace(':', '\\:');
  const cdata = xml.match(new RegExp(`<${escaped}[^>]*><!\\[CDATA\\[([\\s\\S]*?)\\]\\]>`, 'i'));
  if (cdata) return cdata[1].trim();
  const plain = xml.match(new RegExp(`<${escaped}[^>]*>([\\s\\S]*?)<\\/${escaped}>`, 'i'));
  return plain ? plain[1].trim() : '';
}

// RSS <link> — often has no closing tag
function linkTag(xml) {
  const m = xml.match(/<link[^>]*>([^<]+)/i);
  return m ? m[1].trim() : '';
}

// Atom <link> text fallback
function tagInner(xml, tagName) {
  const m = xml.match(new RegExp(`<${tagName}[^/]*?>([\\s\\S]*?)<\\/${tagName}>`, 'i'));
  return m ? m[1].trim() : '';
}

// Extract attribute value
function attr(xml, tagName, attrName) {
  const m = xml.match(new RegExp(`<${tagName}[^>]*\\s${attrName}="([^"]*)"`, 'i'));
  return m ? m[1].trim() : '';
}

// Feeds can carry whole articles as HTML, but the app only uses the first image (when
// the feed has no photo fields) and the start of the text. Sends just those, still as
// HTML, so the app reads them the same way it reads a full article.
function trimContent(content, media, withText) {
  let html = '';
  if (!media.enclosure && !media.media_content && !media.media_thumbnail) {
    const img = content.match(/<img[^>]+src=["']([^"']+)["']/i);
    if (img) html += img[0] + '>';
  }
  if (withText) {
    const text = articleText(content);
    if (text) html += `<p>${text}</p>`;
  }
  return html ? { content: html, ...media } : media;
}

// The same text extractText in index.html finds, cut to what the app shows. Entities
// are left for the app to decode, so the cut is made on the decoded length.
function articleText(html) {
  const strip = (s) => s.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  const paragraphs = [...html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
    .map((m) => strip(m[1]))
    .filter((t) => t.length > 20);
  const text = paragraphs.length ? paragraphs.join(' ') : strip(html);
  let end = MAX_TEXT + 50; // spare room, so an entity cut in half is never shown
  while (end < text.length && decodeEntities(text.slice(0, end)).length < MAX_TEXT + 50) end += 250;
  return text.slice(0, end);
}

// Photo fields for the Images tab. Only fields the feed actually has are included.
function mediaFields(xml) {
  const out = {};
  const enclosures = (xml.match(/<enclosure\s[^>]*>/gi) || [])
    .map((t) => ({ url: mediaUrl(t), type: tagAttr(t, 'type') }));
  const enclosure = enclosures.find((e) => e.url && /image/i.test(e.type));
  if (enclosure) out.enclosure = enclosure;

  const mediaContent = bestImage(xml, 'content');
  if (mediaContent) out.media_content = mediaContent;
  const mediaThumbnail = bestImage(xml, 'thumbnail');
  if (mediaThumbnail) out.media_thumbnail = mediaThumbnail;

  const credit = decodeEntities(tag(xml, 'media:credit')).trim();
  if (credit) out.media_credit = credit;
  const description = decodeEntities(tag(xml, 'media:description')).trim();
  if (description) out.media_description = description;
  return out;
}

// Feeds may list one photo at several sizes. Take the smallest that is at least
// 1000px wide, otherwise the largest. Skips video and audio.
function bestImage(xml, kind) {
  const images = (xml.match(new RegExp(`<media:${kind}\\s[^>]*>`, 'gi')) || [])
    .filter((t) => !/^(video|audio)/i.test(tagAttr(t, 'type')) && !/^(video|audio)$/i.test(tagAttr(t, 'medium')))
    .map((t) => ({ url: mediaUrl(t), width: Number(tagAttr(t, 'width')) || 0 }))
    .filter((i) => i.url);
  if (!images.length) return '';
  const large = images.filter((i) => i.width >= 1000).sort((a, b) => a.width - b.width);
  return (large[0] || images.sort((a, b) => b.width - a.width)[0]).url;
}

function mediaUrl(tagText) {
  const url = decodeEntities(tagAttr(tagText, 'url')).trim();
  return /^https?:\/\//i.test(url) ? url : '';
}

// Attribute from a single tag, in double or single quotes
function tagAttr(tagText, name) {
  const m = tagText.match(new RegExp(`\\s${name}=(?:"([^"]*)"|'([^']*)')`, 'i'));
  return m ? (m[1] ?? m[2]) : '';
}

// Decode HTML entities and strip residual CDATA
function decodeEntities(str) {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
}
