import { callModel, type ChatMessage } from './bossclaw/llm';
import type { AppConfig } from './bossclaw/types';

const compact = (value?: string, max = 12000) => String(value || '').trim().slice(0, max);

export const BLACKLIST_PRESETS = {
  general: ['外包', '外派', '驻场', '劳务派遣', '刷单', '培训贷', '试岗', '日结'],
  development: ['外包', '外派', '驻场', '劳务派遣', '人力外包', '销售', '地推', '电销', '客服', '招生', '刷单', '培训贷'],
  product: ['外包', '外派', '驻场', '劳务派遣', '刷单', '培训贷', '试岗', '地推', '电销'],
  operations: ['外包', '外派', '驻场', '劳务派遣', '刷单', '培训贷', '试岗', '日结'],
} as const;

export function screenBlacklist(text: string, words: string[]): string[] {
  const haystack = compact(text, 50000).toLowerCase();
  return [...new Set(words.map((word) => String(word).trim()).filter((word) => word && haystack.includes(word.toLowerCase())))];
}

async function ask<T>(system: string, user: string, config: AppConfig['model'], purpose: string): Promise<T> {
  const messages: ChatMessage[] = [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
  return await callModel(messages, config, { jsonMode: true, maxTokens: 3200, purpose }) as T;
}

export async function generateGreeting(input: { resume: string; jd: string; company?: string; role?: string }, config: AppConfig['model']) {
  return ask<{ greeting: string; evidence: string[] }>(
    '你是求职沟通助手。只使用简历和JD中明确存在的事实，不得虚构经历、技能、学历、薪资或到岗时间。输出 json：{"greeting":"80到160字中文招呼语","evidence":["引用的简历证据"]}。',
    `公司：${compact(input.company, 120)}\n岗位：${compact(input.role, 120)}\nJD：\n${compact(input.jd)}\n简历：\n${compact(input.resume)}`,
    config,
    'jobhunt-greeting',
  );
}

export async function matchDirections(input: { stage: string; constraint: string; city: string; experience: string; resume: string }, config: AppConfig['model']) {
  return ask<{ directions: Array<{ name: string; fit: '强匹配' | '可尝试' | '需补证据'; reasons: string[]; gaps: string[]; keywords: string[] }> }>(
    '你是职业方向分析助手。结论必须能由用户经历或简历佐证；没写到的能力不得当成已有能力。给出3到6个可搜索的岗位方向。输出 json：{"directions":[{"name":"岗位方向","fit":"强匹配|可尝试|需补证据","reasons":["证据"],"gaps":["缺口"],"keywords":["搜索词"]}]}。',
    `阶段：${input.stage}\n意向约束：${input.constraint}\n城市：${compact(input.city, 80)}\n补充经历：${compact(input.experience, 8000)}\n简历：${compact(input.resume)}`,
    config,
    'jobhunt-direction-match',
  );
}

export async function generateInterview(input: { role: string; jd: string; resume: string }, config: AppConfig['model']) {
  return ask<{ questions: Array<{ id: string; question: string; intent: string; evidenceHint: string }> }>(
    '你是严谨的中文面试官。根据JD与简历生成5道文字面试题，覆盖岗位动机、真实经历、专业能力、情境处理和风险核实。不得要求候选人编造经历。输出 json：{"questions":[{"id":"q1","question":"问题","intent":"考察点","evidenceHint":"建议引用的真实经历；若简历无证据写无"}]}。',
    `岗位：${compact(input.role, 120)}\nJD：\n${compact(input.jd)}\n简历：\n${compact(input.resume)}`,
    config,
    'jobhunt-mock-interview-questions',
  );
}

export async function reviewInterview(input: { role: string; jd: string; resume: string; answers: Array<{ question: string; answer: string }> }, config: AppConfig['model']) {
  return ask<{ totalScore: number; verdict: string; reviews: Array<{ question: string; score: number; strengths: string[]; issues: string[]; improvedAnswer: string }> }>(
    '你是面试教练。逐题点评答案的相关性、证据、结构与可信度。改写示例只能重组候选人已提供的事实，不能添加不存在的业绩。分数0到100。输出 json：{"totalScore":0,"verdict":"总评","reviews":[{"question":"题目","score":0,"strengths":["优点"],"issues":["问题"],"improvedAnswer":"基于已有事实的改进示例"}]}。',
    `岗位：${compact(input.role, 120)}\nJD：${compact(input.jd)}\n简历：${compact(input.resume)}\n作答：${compact(JSON.stringify(input.answers), 12000)}`,
    config,
    'jobhunt-mock-interview-review',
  );
}

export async function buildBackgroundReport(input: { company: string; role: string; salary: string; location: string; url: string; jd: string; evidence: string }, config: AppConfig['model']) {
  return ask<{ summary: string; verifiedFacts: string[]; risks: Array<{ level: '高' | '中' | '低'; item: string; basis: string }>; questions: string[]; missingEvidence: string[] }>(
    '你是求职岗位背调助手。只能依据用户提供的岗位信息和粘贴的公开资料，不得假装联网或臆测企业事实。把事实、风险推断和缺失证据分开。输出 json：{"summary":"摘要","verifiedFacts":["可核对事实"],"risks":[{"level":"高|中|低","item":"风险","basis":"依据"}],"questions":["面试时应核实的问题"],"missingEvidence":["还需查询的公开资料"]}。',
    `公司：${compact(input.company, 180)}\n岗位：${compact(input.role, 120)}\n薪资：${compact(input.salary, 80)}\n地点：${compact(input.location, 120)}\n链接：${compact(input.url, 500)}\nJD：${compact(input.jd)}\n公开资料摘录：${compact(input.evidence, 16000)}`,
    config,
    'jobhunt-background-check',
  );
}
