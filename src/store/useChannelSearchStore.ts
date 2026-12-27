import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { createSafePersistStorage } from '@/lib/persistSafe';

export const CHANNEL_OPTIONS = [
  { value: 'local_talent', label: '地方人才网' },
  { value: 'wechat', label: '公众号渠道' },
  { value: 'government', label: '地方官网 / 人社局' },
  { value: 'national', label: '国家大学生就业服务平台' },
  { value: 'employer', label: '企业官网招聘' },
] as const;

interface ChannelSearchSettings {
  city: string;
  keywordsText: string;
  channels: string[];
  limitPerChannel: number;
  setSettings: (patch: Partial<Omit<ChannelSearchSettings, 'setSettings'>>) => void;
}

export const useChannelSearchStore = create<ChannelSearchSettings>()(
  persist(
    (set) => ({
      city: '苏州',
      keywordsText: '',
      channels: CHANNEL_OPTIONS.map((x) => x.value),
      limitPerChannel: 8,
      setSettings: (patch) => set(patch),
    }),
    { name: 'jobhuntbot-channel-search', storage: createSafePersistStorage() },
  ),
);
