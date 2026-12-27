import type { JobMeta } from './types';

/** 公开渠道搜索摘要只是线索；核实并补齐真实岗位页前不得进入投递状态机。 */
export function isResearchLead(job?: JobMeta | null): boolean {
  return job?.applicationMode === 'research-lead';
}

export function channelSourceLabel(job?: JobMeta | null): string | undefined {
  const value = String(job?.sourceChannel || '').trim();
  return value || undefined;
}
