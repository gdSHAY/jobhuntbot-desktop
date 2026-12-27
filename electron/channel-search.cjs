'use strict';

// Public-channel discovery for local talent sites, public-account articles,
// government/HRSS notices, NCSS and employer career pages. Search snippets are
// leads only: the renderer marks them research-lead and never auto-applies them.
const cheerio = require('cheerio');

const SEARCH_ORIGIN = 'https://cn.bing.com';
const OHR_ORIGIN = 'https://www.o-hr.com';
const SOGOU_ORIGIN = 'https://www.sogou.com';
const WECHAT_SEARCH_ORIGIN = 'https://weixin.sogou.com';
const CHANNELS = Object.freeze([
  { id: 'local_talent', label: '地方人才网', color: 'cyan' },
  { id: 'wechat', label: '公众号渠道', color: 'green' },
  { id: 'government', label: '地方官网 / 人社局', color: 'blue' },
  { id: 'national', label: '国家大学生就业服务平台', color: 'purple' },
  { id: 'employer', label: '企业官网招聘', color: 'orange' },
]);
const CHANNEL_IDS = new Set(CHANNELS.map((x) => x.id));
const BLOCKED_HOSTS = [
  'zhipin.com', 'liepin.com', 'zhaopin.com', '51job.com', 'yupao.com',
  '58.com', 'ganji.com', 'kanzhun.com', 'maimai.cn', 'zhihu.com',
  'baidu.com', 'so.com', 'sogou.com', 'bing.com', 'google.com',
];

const clean = (value) => String(value || '').replace(/\s+/g, ' ').trim();
const hostMatches = (host, domain) => host === domain || host.endsWith(`.${domain}`);
const isBlockedHost = (host) => BLOCKED_HOSTS.some((d) => hostMatches(host, d));

function safeResultUrl(value) {
  try {
    const u = new URL(String(value || ''));
    if (u.protocol !== 'https:' || u.username || u.password || (u.port && u.port !== '443')) return '';
    const host = u.hostname.toLowerCase().replace(/\.$/, '');
    if (!host || host === 'localhost' || /^(?:127\.|10\.|192\.168\.|169\.254\.)/.test(host)
      || /^172\.(?:1[6-9]|2\d|3[01])\./.test(host)) return '';
    u.hash = '';
    return u.href;
  } catch { return ''; }
}

function buildQueries(city, keyword, channel) {
  if (channel === 'local_talent') return [
    `site:szrc.cn ${city} ${keyword} 招聘`,
    `site:o-hr.com ${city} ${keyword} 招聘`,
    `${city} 人才网 ${keyword} 招聘`,
  ];
  if (channel === 'wechat') return [
    `site:mp.weixin.qq.com ${city} ${keyword} 招聘`,
    `${city} 人社 发布 公众号 ${keyword} 招聘`,
  ];
  if (channel === 'government') return [
    `${city}市人民政府 ${keyword} 招聘 公告`,
    `${city} 人力资源和社会保障局 ${keyword} 招聘 公告`,
  ];
  if (channel === 'national') return [
    `site:ncss.cn ${city} ${keyword} 招聘`,
  ];
  return [
    `${city} ${keyword} 招聘 官网 careers`,
    `${city} ${keyword} 加入我们 社会招聘`,
  ];
}

function matchesKeyword(row, keyword) {
  const text = clean(`${row.title} ${row.snippet}`).toLowerCase();
  const wanted = clean(keyword).toLowerCase();
  if (text.includes(wanted)) return true;
  const core = wanted.replace(/(?:高级|资深|初级|助理|工程师|主管|经理|专员|岗位|招聘)/g, '').trim();
  return core.length >= 2 && text.includes(core);
}

function parseSearchHtml(html) {
  const $ = cheerio.load(String(html || ''));
  const rows = [];
  $('li.b_algo').each((_index, el) => {
    const link = $(el).find('h2 a').first();
    const url = safeResultUrl(link.attr('href'));
    const title = clean(link.text());
    const snippet = clean($(el).find('.b_caption p, .b_snippet').first().text());
    if (url && title) rows.push({ title, url, snippet });
  });
  return rows;
}

function parseSearchRss(xml) {
  const $ = cheerio.load(String(xml || ''), { xmlMode: true });
  const rows = [];
  $('item').each((_index, el) => {
    const title = clean($(el).find('title').first().text());
    const url = safeResultUrl($(el).find('link').first().text());
    const rawDescription = $(el).find('description').first().text();
    const snippet = clean(cheerio.load(`<body>${rawDescription}</body>`)('body').text());
    if (url && title) rows.push({ title, url, snippet });
  });
  return rows;
}

function classifyResult(row, requestedChannel, city, keyword) {
  if (!matchesKeyword(row, keyword)) return null;
  const url = safeResultUrl(row.url);
  if (!url) return null;
  const u = new URL(url);
  const host = u.hostname.toLowerCase();
  const text = `${row.title} ${row.snippet} ${u.pathname}`;
  let sourceChannel = requestedChannel;

  if (hostMatches(host, 'ncss.cn')) sourceChannel = 'national';
  else if (hostMatches(host, 'mp.weixin.qq.com') || hostMatches(host, 'weixin.sogou.com')) sourceChannel = 'wechat';
  else if (host.endsWith('.gov.cn') || host === 'gov.cn' || /人力资源和社会保障|人社局|政府/.test(text)) sourceChannel = 'government';
  else if (hostMatches(host, 'szrc.cn') || hostMatches(host, 'o-hr.com') || /人才网|人才市场/.test(text)) sourceChannel = 'local_talent';
  else if (isBlockedHost(host)) return null;
  else sourceChannel = 'employer';

  // Keep the selected channel precise. Cross-classified results belong to their actual bucket.
  if (sourceChannel === 'employer' && !/招聘|职位|岗位|career|job|join|人才/i.test(text)) return null;
  if (sourceChannel === 'government' && !/招聘|招录|选聘|岗位|人才|就业/.test(text)) return null;
  if (sourceChannel === 'wechat' && !/招聘|岗位|就业|人才/.test(text)) return null;

  const label = CHANNELS.find((x) => x.id === sourceChannel)?.label || sourceChannel;
  const company = clean(row.company || row.title.split(/[-_|｜]/)[0]).slice(0, 80) || host;
  return {
    title: clean(row.title).slice(0, 180),
    company,
    url,
    snippet: clean(row.snippet).slice(0, 1200),
    location: city,
    keyword,
    sourceChannel,
    sourceLabel: label,
    sourceHost: host,
    verification: sourceChannel === 'employer'
      ? '搜索结果疑似企业官方招聘页，仍需核对网站主体、岗位详情和在招状态'
      : '公开搜索线索，仍需打开原文核对招聘主体、发布日期、截止日期和岗位详情',
  };
}

async function fetchText(url, signal, accept = 'text/html') {
  const response = await fetch(url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
    redirect: 'error',
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/139.0 Safari/537.36',
      Accept: accept,
      'Accept-Language': 'zh-CN,zh;q=0.9',
    },
  });
  if (!response.ok) throw new Error(`来源返回 HTTP ${response.status}`);
  const length = Number(response.headers.get('content-length') || 0);
  if (length > 4_000_000) throw new Error('来源响应过大');
  const text = await response.text();
  if (text.length > 4_000_000) throw new Error('来源响应过大');
  return text;
}

async function fetchOhr(keyword, signal) {
  const url = new URL('/recruit/job/list', OHR_ORIGIN);
  url.searchParams.set('keywords', keyword);
  url.searchParams.set('page', '1');
  url.searchParams.set('sort', '1');
  const $ = cheerio.load(await fetchText(url, signal));
  return $('.result .job-item').map((_index, el) => {
    const item = $(el);
    const link = item.find('.job-name a').first();
    const href = link.attr('href');
    return {
      title: clean(link.text()),
      company: clean(item.find('.company-name').text()),
      url: href ? new URL(href, OHR_ORIGIN).href : '',
      snippet: clean(`${item.find('.salary').text()} ${item.find('.job-detail').text()} ${item.find('.company-tag').text()}`),
    };
  }).get().filter((row) => row.title && /^https:\/\/www\.o-hr\.com\/recruit\/job\/detail\/[A-Za-z0-9]+$/.test(row.url));
}

async function fetchWechat(city, keyword, signal) {
  const url = new URL('/weixin', WECHAT_SEARCH_ORIGIN);
  url.searchParams.set('type', '2');
  url.searchParams.set('query', `${city} ${keyword} 招聘`);
  const $ = cheerio.load(await fetchText(url, signal));
  return $('ul.news-list li').map((_index, el) => {
    const item = $(el);
    const link = item.find('h3 a').first();
    const href = link.attr('href');
    return {
      title: clean(link.text()),
      company: clean(item.find('.s-p a, .account').first().text()) || '公众号文章',
      url: href ? new URL(href, WECHAT_SEARCH_ORIGIN).href : '',
      snippet: clean(item.find('.txt-info').text()),
    };
  }).get().filter((row) => row.title && row.url);
}

function parseSogouWeb(html) {
  const $ = cheerio.load(String(html || ''));
  return $('h3').map((_index, el) => {
    const link = $(el).find('a').first();
    const container = $(el).closest('[class*=vrwrap], .rb, li');
    return {
      title: clean(link.text()),
      url: link.attr('href') ? new URL(link.attr('href'), SOGOU_ORIGIN).href : '',
      snippet: clean(container.text()).slice(0, 1500),
    };
  }).get().filter((row) => row.title && row.url).slice(0, 6);
}

async function resolveSogouUrl(value, signal) {
  const url = new URL(value);
  if (!hostMatches(url.hostname, 'sogou.com') || url.pathname !== '/link') return safeResultUrl(value);
  const html = await fetchText(url, signal);
  const match = html.match(/(?:window\.location\.replace|URL=)[(='\"]+([^'\")]+?)(?:['\")<]|$)/i);
  if (!match) return '';
  const target = match[1].replace(/&amp;/g, '&').replace(/^http:/i, 'https:');
  return safeResultUrl(target);
}

async function fetchSogouWeb(query, signal) {
  const url = new URL('/web', SOGOU_ORIGIN);
  url.searchParams.set('query', query);
  const rows = parseSogouWeb(await fetchText(url, signal));
  const settled = await Promise.allSettled(rows.map(async (row) => {
    const target = await resolveSogouUrl(row.url, signal);
    return target ? { ...row, url: target } : null;
  }));
  return settled.filter((item) => item.status === 'fulfilled' && item.value).map((item) => item.value);
}

async function fetchSearch(query, signal) {
  const url = new URL('/search', SEARCH_ORIGIN);
  url.searchParams.set('format', 'rss');
  url.searchParams.set('q', query);
  url.searchParams.set('setlang', 'zh-Hans');
  const response = await fetch(url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
    redirect: 'error',
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/139.0 Safari/537.36',
      Accept: 'application/rss+xml,application/xml,text/xml;q=0.9,text/html;q=0.8',
      'Accept-Language': 'zh-CN,zh;q=0.9',
    },
  });
  if (!response.ok) throw new Error(`搜索服务返回 HTTP ${response.status}`);
  const length = Number(response.headers.get('content-length') || 0);
  if (length > 2_000_000) throw new Error('搜索响应过大');
  const text = await response.text();
  if (text.length > 2_000_000) throw new Error('搜索响应过大');
  const rssRows = parseSearchRss(text);
  return rssRows.length ? rssRows : parseSearchHtml(text);
}

async function fetchChannelRows(channel, city, keyword, signal) {
  if (channel === 'local_talent') {
    const settled = await Promise.allSettled([
      fetchOhr(keyword, signal),
      fetchSogouWeb(`site:szrc.cn OR site:o-hr.com ${city} ${keyword} 招聘`, signal),
    ]);
    return settled.filter((item) => item.status === 'fulfilled').flatMap((item) => item.value);
  }
  if (channel === 'wechat') return fetchWechat(city, keyword, signal);
  const queries = buildQueries(city, keyword, channel);
  const settled = await Promise.allSettled(queries.map((query) => fetchSogouWeb(query, signal)));
  const rows = settled.filter((item) => item.status === 'fulfilled').flatMap((item) => item.value);
  if (rows.length) return rows;
  return fetchSearch(queries[0], signal);
}

function validateRequest(payload) {
  const city = clean(payload?.city);
  const keywords = Array.isArray(payload?.keywords)
    ? [...new Set(payload.keywords.map(clean).filter(Boolean))]
    : [];
  const channels = Array.isArray(payload?.channels)
    ? [...new Set(payload.channels.map(clean).filter((x) => CHANNEL_IDS.has(x)))]
    : [];
  const limitPerChannel = Math.max(1, Math.min(20, Number(payload?.limitPerChannel) || 8));
  if (!city || city.length > 30) throw new Error('请选择城市（最多 30 字）');
  if (!keywords.length || keywords.length > 8 || keywords.some((x) => x.length > 40)) throw new Error('关键词需为 1–8 个，每个最多 40 字');
  if (!channels.length) throw new Error('请至少选择一个渠道');
  return { city, keywords, channels, limitPerChannel };
}

async function searchChannels(payload) {
  const request = validateRequest(payload);
  const controller = new AbortController();
  const jobs = [];
  const errors = [];
  const seen = new Set();
  for (const channel of request.channels) {
    let channelCount = 0;
    for (const keyword of request.keywords) {
      if (channelCount >= request.limitPerChannel) break;
      try {
          const rows = await fetchChannelRows(channel, request.city, keyword, controller.signal);
          for (const row of rows) {
            const item = classifyResult(row, channel, request.city, keyword);
            if (!item) continue;
            const key = item.url.replace(/[?#].*$/, '').toLowerCase();
            if (seen.has(key)) continue;
            seen.add(key);
            jobs.push(item);
            channelCount += 1;
            if (channelCount >= request.limitPerChannel) break;
          }
        } catch (error) {
          errors.push({ channel, keyword, message: String(error?.message || error) });
        }
    }
  }
  const grouped = Object.fromEntries(request.channels.map((id) => [id, jobs.filter((x) => x.sourceChannel === id).length]));
  return { ok: jobs.length > 0, request, jobs, grouped, errors, searchedAt: Date.now() };
}

module.exports = { CHANNELS, buildQueries, parseSearchHtml, parseSearchRss, parseSogouWeb, classifyResult, validateRequest, searchChannels };
