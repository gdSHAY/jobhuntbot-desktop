import { useEffect, useMemo, useState } from 'react';
import { Alert, Button, Card, Checkbox, Col, Empty, Input, InputNumber, List, Progress, Row, Space, Tag, Typography, message } from 'antd';
import { GlobalOutlined, LinkOutlined, SearchOutlined } from '@ant-design/icons';
import electronApi from '@/lib/electronApi';
import { useDataStore } from '@/store/useDataStore';
import { useRuntimeLogsStore } from '@/store/useRuntimeLogsStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import { CHANNEL_OPTIONS, useChannelSearchStore } from '@/store/useChannelSearchStore';
import type { PendingItem } from '@/lib/bossclaw/types';

const { Text, Paragraph } = Typography;

interface ChannelLead {
  title: string;
  company: string;
  url: string;
  snippet: string;
  location: string;
  keyword: string;
  sourceChannel: string;
  sourceLabel: string;
  sourceHost: string;
  verification: string;
}

interface SearchResult {
  ok: boolean;
  jobs: ChannelLead[];
  grouped?: Record<string, number>;
  errors?: Array<{ channel?: string; keyword?: string; message: string }>;
  searchedAt?: number;
}

const splitKeywords = (text: string) => [...new Set(text.split(/[,，;；\n]/).map((x) => x.trim()).filter(Boolean))];
const leadKey = (url: string) => String(url || '').replace(/[?#].*$/, '').replace(/\/$/, '').toLowerCase();

export default function ChannelSearch() {
  const profile = useDataStore((s) => s.profile);
  const pending = useDataStore((s) => s.pending);
  const addPendingItem = useDataStore((s) => s.addPendingItem);
  const recomputeStats = useDataStore((s) => s.recomputeStats);
  const addLog = useRuntimeLogsStore((s) => s.addLog);
  const targetLocations = useSettingsStore((s) => s.config.targetLocations);
  const settings = useChannelSearchStore();
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<SearchResult | null>(null);

  useEffect(() => {
    if (!settings.city && targetLocations?.[0]) settings.setSettings({ city: targetLocations[0] });
    if (!settings.keywordsText && profile?.searchKeywords?.length) {
      settings.setSettings({ keywordsText: profile.searchKeywords.slice(0, 8).join('，') });
    }
  }, [profile?.searchKeywords, settings, targetLocations]);

  const grouped = useMemo(() => CHANNEL_OPTIONS.map((channel) => ({
    ...channel,
    jobs: (result?.jobs || []).filter((job) => job.sourceChannel === channel.value),
  })), [result]);

  const collect = async () => {
    const keywords = splitKeywords(settings.keywordsText);
    if (!settings.city.trim()) { message.warning('请先填写城市'); return; }
    if (!keywords.length) { message.warning('请填写至少一个岗位关键词'); return; }
    if (keywords.length > 8) { message.warning('单次最多 8 个关键词'); return; }
    if (!settings.channels.length) { message.warning('请至少选择一个渠道'); return; }
    setRunning(true);
    setProgress(12);
    setResult(null);
    addLog('info', `开始渠道自动检索：${settings.city} · ${keywords.join(' / ')}`);
    try {
      const timer = window.setInterval(() => setProgress((p) => Math.min(88, p + 4)), 700);
      let response: SearchResult;
      try {
        response = await electronApi.channels.search({
          city: settings.city.trim(), keywords, channels: settings.channels, limitPerChannel: settings.limitPerChannel,
        });
      } finally { window.clearInterval(timer); }
      setProgress(100);
      setResult(response);

      const existing = new Set(pending.map((p) => leadKey(String(p.job?.url || ''))));
      let added = 0;
      for (const [index, lead] of (response.jobs || []).entries()) {
        const key = leadKey(lead.url);
        if (!key || existing.has(key)) continue;
        existing.add(key);
        const item: PendingItem = {
          id: `channel_${Date.now().toString(36)}_${index}_${Math.random().toString(36).slice(2, 7)}`,
          job: {
            title: lead.title,
            company: lead.company,
            location: lead.location,
            url: lead.url,
            description: lead.snippet,
            cardText: lead.snippet,
            applicationMode: 'research-lead',
            sourceChannel: lead.sourceLabel,
            sourceCategory: lead.sourceChannel,
            sourceHost: lead.sourceHost,
            channelKeyword: lead.keyword,
            verification: lead.verification,
          },
          status: 'pending',
          createdAt: Date.now() + index,
          retryCount: 0,
          deliveryGreeting: '',
          task: { kind: 'channel-research', verified: false, sourceCategory: lead.sourceChannel },
        };
        addPendingItem(item);
        added += 1;
      }
      recomputeStats();
      if (added) {
        message.success(`已自动归类并收集 ${added} 条待核实线索`);
        addLog('success', `渠道检索完成：收集 ${added} 条，搜索返回 ${(response.jobs || []).length} 条`);
      } else {
        message.info(response.errors?.length ? '本次渠道读取失败或没有新增结果，请查看错误提示' : '没有新增线索，已有结果已自动去重');
        addLog('warn', `渠道检索完成：无新增线索`);
      }
    } catch (error) {
      const reason = (error as Error).message || String(error);
      setResult({ ok: false, jobs: [], errors: [{ message: reason }] });
      message.error(`渠道检索失败：${reason}`);
      addLog('error', `渠道检索失败：${reason}`);
    } finally {
      setRunning(false);
      window.setTimeout(() => setProgress(0), 1000);
    }
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title"><GlobalOutlined className="page-title-icon" />渠道自动检索</h1>
          <p className="page-sub">选择城市和岗位关键词后，自动检索并归类地方人才网、公众号、人社与政府公告、国家就业平台和企业招聘官网。</p>
        </div>
      </div>

      <Alert
        type="info" showIcon style={{ marginBottom: 16 }}
        message="自动收集的是公开招聘线索"
        description="线索会进入待确认队列并按渠道归类。打开原文核实招聘主体、发布日期、截止日期和完整 JD 前，系统禁止将其送入自动投递。"
      />

      <Card title="检索设置" style={{ marginBottom: 16 }}>
        <Row gutter={[16, 14]}>
          <Col xs={24} md={8}>
            <Text strong>目标城市</Text>
            <Input style={{ marginTop: 8 }} value={settings.city} onChange={(e) => settings.setSettings({ city: e.target.value })} placeholder="例如：苏州" />
          </Col>
          <Col xs={24} md={12}>
            <Text strong>岗位关键词</Text>
            <Input.TextArea style={{ marginTop: 8 }} rows={2} value={settings.keywordsText} onChange={(e) => settings.setSettings({ keywordsText: e.target.value })} placeholder="招投标，AI解决方案，数据中心暖通，工程造价" />
          </Col>
          <Col xs={24} md={4}>
            <Text strong>每类上限</Text><br />
            <InputNumber style={{ marginTop: 8, width: '100%' }} min={1} max={20} value={settings.limitPerChannel} onChange={(v) => settings.setSettings({ limitPerChannel: Number(v || 8) })} />
          </Col>
        </Row>
        <div style={{ marginTop: 16 }}>
          <Text strong>自动检索渠道</Text>
          <Checkbox.Group
            style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 18px', marginTop: 10 }}
            value={settings.channels}
            onChange={(values) => settings.setSettings({ channels: values.map(String) })}
            options={CHANNEL_OPTIONS.map((x) => ({ label: x.label, value: x.value }))}
          />
        </div>
        <Space style={{ marginTop: 18 }}>
          <Button type="primary" icon={<SearchOutlined />} loading={running} onClick={() => void collect()}>开始自动检索并收集</Button>
          <Text type="secondary">自动去重；未核实线索不会投递</Text>
        </Space>
        {progress > 0 && <Progress percent={progress} status={running ? 'active' : 'success'} style={{ marginTop: 14 }} />}
      </Card>

      {result?.errors?.length ? <Alert type="warning" showIcon style={{ marginBottom: 16 }} message={`有 ${result.errors.length} 个来源请求未成功`} description={[...new Set(result.errors.map((x) => `${x.channel || '渠道'}：${x.message}`))].slice(0, 6).join('；')} /> : null}

      <Card title={`本次自动归类结果${result ? `（${result.jobs.length}）` : ''}`}>
        {!result ? <Empty description="尚未运行渠道检索" /> : result.jobs.length === 0 ? <Empty description="没有发现可收集的新线索" /> : (
          <Space direction="vertical" size={16} style={{ width: '100%' }}>
            {grouped.filter((g) => g.jobs.length).map((group) => (
              <Card size="small" key={group.value} title={<Space><Tag color="blue">{group.label}</Tag><Text type="secondary">{group.jobs.length} 条</Text></Space>}>
                <List dataSource={group.jobs} renderItem={(lead) => (
                  <List.Item actions={[<Button key="open" size="small" icon={<LinkOutlined />} onClick={() => electronApi.external.open(lead.url)}>打开原文</Button>]}>
                    <List.Item.Meta title={<Space wrap><Text strong>{lead.title}</Text><Tag>{lead.keyword}</Tag></Space>} description={<><Paragraph ellipsis={{ rows: 2 }} style={{ marginBottom: 4 }}>{lead.snippet || '搜索摘要为空，请打开原文核实。'}</Paragraph><Text type="secondary">{lead.sourceHost} · {lead.verification}</Text></>} />
                  </List.Item>
                )} />
              </Card>
            ))}
          </Space>
        )}
      </Card>
    </div>
  );
}
