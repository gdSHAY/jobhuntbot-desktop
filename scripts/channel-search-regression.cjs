'use strict';

const assert = require('node:assert/strict');
const {
  parseSearchRss,
  parseSogouWeb,
  classifyResult,
  validateRequest,
} = require('../electron/channel-search.cjs');

const rss = `<?xml version="1.0"?><rss><channel><item><title>暖通工程师招聘</title><link>https://www.szrc.cn/jobs/123</link><description><![CDATA[苏州企业招聘暖通工程师]]></description></item></channel></rss>`;
const rssRows = parseSearchRss(rss);
assert.equal(rssRows.length, 1);
assert.equal(rssRows[0].url, 'https://www.szrc.cn/jobs/123');

const sogou = `<div class="vrwrap"><h3><a href="/link?url=abc">苏州人社局暖通工程师招聘公告</a></h3><p>公开招聘岗位</p></div>`;
const sogouRows = parseSogouWeb(sogou);
assert.equal(sogouRows.length, 1);
assert.match(sogouRows[0].url, /^https:\/\/www\.sogou\.com\/link\?/);

const local = classifyResult(rssRows[0], 'local_talent', '苏州', '暖通工程师');
assert.equal(local.sourceChannel, 'local_talent');
assert.equal(local.sourceLabel, '地方人才网');

const national = classifyResult({
  title: '水暖设计工程师-国家大学生就业服务平台',
  url: 'https://ecnu.ncss.cn/student/jobs/abc/detail.html',
  snippet: '苏州 暖通设计与投标',
}, 'national', '苏州', '暖通工程师');
assert.equal(national.sourceChannel, 'national');

assert.equal(classifyResult({
  title: '企业详情-国家大学生就业服务平台',
  url: 'https://example.ncss.cn/company/1',
  snippet: '苏州教育培训中心',
}, 'national', '苏州', '暖通工程师'), null);

assert.equal(classifyResult({
  title: '暖通工程师招聘',
  url: 'https://www.zhipin.com/job/1',
  snippet: '苏州岗位',
}, 'employer', '苏州', '暖通工程师'), null);

assert.throws(() => validateRequest({ city: '', keywords: ['暖通'], channels: ['local_talent'] }), /请选择城市/);
assert.throws(() => validateRequest({ city: '苏州', keywords: ['暖通'], channels: ['unknown'] }), /至少选择一个渠道/);

console.log('channel-search regression: ok');
