const express = require('express');
const cheerio = require('cheerio');
const path = require('path');

const SOURCE = 'https://tvismypacifier.com';
const CATEGORY_ID = 4; // "This Week on TV"
const PER_PAGE = 20;
const MAX_PAGES = 10; // ~200 weekly posts, well beyond any reasonable navigation range
const CACHE_TTL_MS = 30 * 60 * 1000;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const pageCache = new Map(); // page -> { fetchedAt, posts }

async function fetchPostsPage(page) {
  const cached = pageCache.get(page);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return cached.posts;
  }
  const url = `${SOURCE}/wp-json/wp/v2/posts?categories=${CATEGORY_ID}&per_page=${PER_PAGE}&page=${page}&_fields=id,title,link,date,content`;
  const res = await fetch(url, { headers: { 'User-Agent': 'tvis-app/1.0' } });
  if (res.status === 400) return []; // WP returns 400 once page exceeds available pages
  if (!res.ok) throw new Error(`Upstream fetch failed: ${res.status}`);
  const posts = await res.json();
  pageCache.set(page, { fetchedAt: Date.now(), posts });
  return posts;
}

function toISO(y, m, d) {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function parseISO(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function addDaysISO(iso, days) {
  const dt = parseISO(iso);
  dt.setUTCDate(dt.getUTCDate() + days);
  return toISO(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

function diffDaysISO(a, b) {
  return Math.round((parseISO(a) - parseISO(b)) / 86400000);
}

function isValidISO(iso) {
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) && !Number.isNaN(parseISO(iso).getTime());
}

// Titles look like "This Week on TV &#8211; 7/5/26-7/11/26"
function parseDateRangeFromTitle(titleRendered) {
  const match = titleRendered.match(
    /(\d{1,2})\/(\d{1,2})\/(\d{2,4})\s*-\s*(\d{1,2})\/(\d{1,2})\/(\d{2,4})/
  );
  if (!match) return null;
  const [, m1, d1, y1, m2, d2, y2] = match;
  const fullYear = (y) => (y.length === 2 ? 2000 + Number(y) : Number(y));
  return {
    startISO: toISO(fullYear(y1), Number(m1), Number(d1)),
    endISO: toISO(fullYear(y2), Number(m2), Number(d2)),
  };
}

async function findPostForDate(targetISO) {
  for (let page = 1; page <= MAX_PAGES; page++) {
    const posts = await fetchPostsPage(page);
    if (posts.length === 0) break;
    for (const post of posts) {
      const range = parseDateRangeFromTitle(post.title.rendered);
      if (!range) continue;
      if (targetISO >= range.startISO && targetISO <= range.endISO) {
        return { post, range };
      }
    }
  }
  return null;
}

function extractDayEntries(contentHtml) {
  const $ = cheerio.load(contentHtml);
  $('script').remove();
  const children = $('body').children().toArray();
  const entries = [];
  let current = null;
  for (const el of children) {
    const $el = $(el);
    if (el.tagName === 'h3' && WEEKDAYS.includes($el.text().trim())) {
      current = { weekday: $el.text().trim(), html: [] };
      entries.push(current);
      continue;
    }
    if (current) current.html.push($.html(el));
  }
  return entries;
}

// Flatten the site's click-to-expand accordion markup into always-visible sections,
// since we don't ship their accordion JS/CSS.
function deAccordion(html) {
  const $ = cheerio.load(html, null, false);
  $('.accordion').each((_, el) => {
    const $el = $(el);
    const label = $el.find('p.blurb').first();
    label.replaceWith(`<p class="accordion-label">${label.text().trim()}</p>`);
  });
  return $.html();
}

const app = express();

app.get('/api/day', async (req, res) => {
  const dateParam = req.query.date;
  if (typeof dateParam !== 'string' || !isValidISO(dateParam)) {
    return res.status(400).json({ error: 'Provide ?date=YYYY-MM-DD' });
  }

  try {
    const found = await findPostForDate(dateParam);
    if (!found) {
      return res.json({ date: dateParam, hasData: false });
    }
    const { post, range } = found;
    const entries = extractDayEntries(post.content.rendered);
    const dayIndex = diffDaysISO(dateParam, range.startISO);
    const entry = entries[dayIndex];

    if (!entry) {
      return res.json({ date: dateParam, hasData: false });
    }

    res.json({
      date: dateParam,
      hasData: true,
      weekday: entry.weekday,
      html: deAccordion(entry.html.join('\n')),
      weekTitle: post.title.rendered,
      sourceUrl: post.link,
    });
  } catch (err) {
    console.error(err);
    res.status(502).json({ error: 'Failed to fetch schedule from source site' });
  }
});

app.use(express.static(path.join(__dirname, 'public')));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`TVIS app running at http://localhost:${PORT}`);
});
