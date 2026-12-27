import { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Divider,
  Form,
  Input,
  Row,
  Select,
  Space,
  Tabs,
  Tag,
  Typography,
  message,
} from 'antd';
import {
  AimOutlined,
  BankOutlined,
  CommentOutlined,
  EnvironmentOutlined,
  SafetyCertificateOutlined,
  SoundOutlined,
} from '@ant-design/icons';
import { useDataStore } from '@/store/useDataStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import electronApi from '@/lib/electronApi';
import {
  BLACKLIST_PRESETS,
  buildBackgroundReport,
  generateGreeting,
  generateInterview,
  matchDirections,
  reviewInterview,
  screenBlacklist,
} from '@/lib/jobhuntTools';

const { Text, Paragraph, Title } = Typography;
const { TextArea } = Input;

function AiButton(props: { busy: boolean; onClick: () => void; children: React.ReactNode }) {
  const configured = useSettingsStore((s) => s.isLLMConfigured());
  return (
    <Button type="primary" loading={props.busy} onClick={props.onClick} disabled={!configured}>
      {props.children}
    </Button>
  );
}

function AiNotice() {
  const configured = useSettingsStore((s) => s.isLLMConfigured());
  if (configured) return null;
  return <Alert type="warning" showIcon message="请先在“设置 → AI / LLM 配置”填写 API Key，AI 按钮才会启用。" />;
}

function BlacklistPanel() {
  const config = useSettingsStore((s) => s.config);
  const setConfig = useSettingsStore((s) => s.setConfig);
  const [sample, setSample] = useState('');
  const [preset, setPreset] = useState<keyof typeof BLACKLIST_PRESETS>('general');
  const words = config.excludedJobDescKeywords || [];
  const hits = useMemo(() => screenBlacklist(sample, words), [sample, words]);
  const setWords = (next: string[]) => setConfig({ excludedJobDescKeywords: [...new Set(next.map((x) => x.trim()).filter(Boolean))] });
  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Alert type="warning" showIcon message="关键词可能误伤岗位，请按自身意向增删；命中只会筛选或提示，不会替你作出投递决定。" />
      <Card title="黑名单关键词">
        <Space wrap>
          <Select value={preset} onChange={setPreset} style={{ width: 160 }} options={[
            { value: 'general', label: '通用建议' },
            { value: 'development', label: '开发岗预设' },
            { value: 'product', label: '产品岗预设' },
            { value: 'operations', label: '运营岗预设' },
          ]} />
          <Button onClick={() => setWords([...words, ...BLACKLIST_PRESETS[preset]])}>合并所选预设</Button>
          <Button onClick={() => setWords([])}>清空</Button>
        </Space>
        <Select mode="tags" value={words} onChange={setWords} tokenSeparators={[',', '，', '\n']} style={{ width: '100%', marginTop: 16 }} placeholder="输入关键词后回车，例如：长期驻场" />
      </Card>
      <Card title="命中试算">
        <TextArea rows={6} value={sample} onChange={(e) => setSample(e.target.value)} placeholder="粘贴岗位标题或JD，检查会命中哪些关键词" />
        <div style={{ marginTop: 12 }}>{hits.length ? hits.map((x) => <Tag color="red" key={x}>{x}</Tag>) : <Text type="secondary">当前没有命中</Text>}</div>
      </Card>
    </Space>
  );
}

function GreetingPanel() {
  const resume = useDataStore((s) => s.resumeText);
  const setGreetings = useDataStore((s) => s.setGreetings);
  const greetings = useDataStore((s) => s.greetings);
  const model = useSettingsStore((s) => s.config.model);
  const [form] = Form.useForm();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ greeting: string; evidence: string[] } | null>(null);
  const run = async () => {
    const values = await form.validateFields();
    setBusy(true);
    try {
      const next = await generateGreeting({ ...values, resume }, model);
      setResult(next);
    } catch (e: any) { message.error(e?.message || '生成失败'); }
    finally { setBusy(false); }
  };
  return <Space direction="vertical" size={16} style={{ width: '100%' }}><AiNotice /><Card title="按JD生成打招呼语"><Form form={form} layout="vertical"><Row gutter={12}><Col span={12}><Form.Item name="company" label="公司"><Input /></Form.Item></Col><Col span={12}><Form.Item name="role" label="岗位"><Input /></Form.Item></Col></Row><Form.Item name="jd" label="岗位描述 JD" rules={[{ required: true, message: '请粘贴JD' }]}><TextArea rows={9} /></Form.Item><AiButton busy={busy} onClick={() => void run()}>生成招呼语</AiButton></Form></Card>{result && <Card title="生成结果"><Paragraph copyable>{result.greeting}</Paragraph><Text type="secondary">引用证据：{result.evidence?.join('；') || '未返回'}</Text><div style={{ marginTop: 12 }}><Button onClick={() => { setGreetings([result.greeting, ...greetings.filter((x) => x !== result.greeting)]); message.success('已保存到招呼语列表'); }}>保存到自动沟通</Button></div></Card>}</Space>;
}

function DirectionPanel() {
  const resume = useDataStore((s) => s.resumeText);
  const model = useSettingsStore((s) => s.config.model);
  const [form] = Form.useForm();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<any>(null);
  const run = async () => { const values = await form.validateFields(); setBusy(true); try { setResult(await matchDirections({ ...values, resume }, model)); } catch (e: any) { message.error(e?.message || '匹配失败'); } finally { setBusy(false); } };
  return <Space direction="vertical" size={16} style={{ width: '100%' }}><AiNotice /><Card title="根据可证明经历匹配岗位方向"><Form form={form} layout="vertical" initialValues={{ stage: '0-2年经验', constraint: '可跨方向但需能补证据', city: '苏州' }}><Row gutter={12}><Col span={8}><Form.Item name="stage" label="当前阶段" rules={[{ required: true }]}><Select options={['在校/应届','0-2年经验','3年以上经验','转岗求职'].map((value) => ({ value, label: value }))} /></Form.Item></Col><Col span={8}><Form.Item name="constraint" label="意向约束" rules={[{ required: true }]}><Select options={['希望延续现有方向','可跨方向但需能补证据','不限'].map((value) => ({ value, label: value }))} /></Form.Item></Col><Col span={8}><Form.Item name="city" label="城市"><Input /></Form.Item></Col></Row><Form.Item name="experience" label="个人经历补充" rules={[{ required: true, min: 20, message: '至少填写20字真实经历' }]}><TextArea rows={9} placeholder="相关经历、项目、技能、学历或正在准备的内容；不要填写身份证号等敏感信息" /></Form.Item><AiButton busy={busy} onClick={() => void run()}>匹配能胜任的岗位方向</AiButton></Form></Card>{result?.directions?.map((item: any) => <Card size="small" key={item.name} title={<Space><span>{item.name}</span><Tag color={item.fit === '强匹配' ? 'green' : item.fit === '可尝试' ? 'blue' : 'orange'}>{item.fit}</Tag></Space>}><Paragraph>证据：{item.reasons?.join('；')}</Paragraph><Paragraph>缺口：{item.gaps?.join('；') || '无明显缺口'}</Paragraph><div>{item.keywords?.map((x: string) => <Tag key={x}>{x}</Tag>)}</div></Card>)}</Space>;
}

function InterviewPanel() {
  const resume = useDataStore((s) => s.resumeText);
  const model = useSettingsStore((s) => s.config.model);
  const [form] = Form.useForm();
  const [busy, setBusy] = useState(false);
  const [questions, setQuestions] = useState<any[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [review, setReview] = useState<any>(null);
  const makeQuestions = async () => { const values = await form.validateFields(); setBusy(true); try { const r = await generateInterview({ ...values, resume }, model); setQuestions(r.questions || []); setAnswers({}); setReview(null); } catch (e: any) { message.error(e?.message || '出题失败'); } finally { setBusy(false); } };
  const makeReview = async () => { const values = form.getFieldsValue(); if (questions.some((q) => !answers[q.id]?.trim())) { message.warning('请先回答全部题目'); return; } setBusy(true); try { setReview(await reviewInterview({ ...values, resume, answers: questions.map((q) => ({ question: q.question, answer: answers[q.id] })) }, model)); } catch (e: any) { message.error(e?.message || '点评失败'); } finally { setBusy(false); } };
  return <Space direction="vertical" size={16} style={{ width: '100%' }}><AiNotice /><Card title="岗位、JD 与简历"><Alert style={{ marginBottom: 14 }} type="info" showIcon message="JD 与简历只发送给你在设置中配置的模型服务；建议先删除身份证号、家庭住址等无关敏感信息。" /><Form form={form} layout="vertical"><Form.Item name="role" label="目标岗位"><Input placeholder="例如：招投标专员" /></Form.Item><Form.Item name="jd" label="岗位描述" rules={[{ required: true }]}><TextArea rows={8} /></Form.Item><AiButton busy={busy} onClick={() => void makeQuestions()}>生成 5 道面试题</AiButton></Form></Card>{questions.map((q, index) => <Card key={q.id || index} title={`${index + 1}. ${q.question}`}><Paragraph type="secondary">考察点：{q.intent}；证据提示：{q.evidenceHint}</Paragraph><TextArea rows={5} value={answers[q.id]} onChange={(e) => setAnswers((old) => ({ ...old, [q.id]: e.target.value }))} placeholder="输入你的真实回答" /></Card>)}{questions.length > 0 && <AiButton busy={busy} onClick={() => void makeReview()}>提交作答并点评</AiButton>}{review && <Card title={`总评 ${review.totalScore ?? '-'} 分`}><Paragraph>{review.verdict}</Paragraph>{review.reviews?.map((x: any, i: number) => <div key={i}><Divider /><Title level={5}>{x.score} 分 · {x.question}</Title><Paragraph>优点：{x.strengths?.join('；')}</Paragraph><Paragraph>问题：{x.issues?.join('；')}</Paragraph><Paragraph><Text strong>改进示例：</Text>{x.improvedAnswer}</Paragraph></div>)}</Card>}</Space>;
}

function MapPanel() {
  const [origin, setOrigin] = useState('苏州市高新区');
  const [destination, setDestination] = useState('');
  const [mode, setMode] = useState('公交');
  const url = `https://ditu.amap.com/search?query=${encodeURIComponent([origin, destination, mode, '路线'].filter(Boolean).join(' '))}`;
  return <Space direction="vertical" size={16} style={{ width: '100%' }}><Card title="通勤地图"><Row gutter={12}><Col span={9}><Input value={origin} onChange={(e) => setOrigin(e.target.value)} addonBefore="出发地" /></Col><Col span={9}><Input value={destination} onChange={(e) => setDestination(e.target.value)} addonBefore="岗位地址" /></Col><Col span={4}><Select value={mode} onChange={setMode} style={{ width: '100%' }} options={['公交','驾车','骑行','步行'].map((value) => ({ value, label: value }))} /></Col><Col span={2}><Button type="primary" disabled={!destination.trim()} onClick={() => electronApi.external.open(url)}>查询</Button></Col></Row><Alert style={{ marginTop: 14 }} type="info" showIcon message="点击查询后打开高德地图路线搜索。精确住址只会交给地图网站，请按需填写到小区、地铁站或商圈。" /></Card><Card title="岗位地址批量对比建议"><Paragraph>先以地铁站或商圈作为出发地粗筛；准备投递或面试前，再用精确地址核对早高峰时间。岗位卡片中只有区县时，通勤结果只能作为估算。</Paragraph></Card></Space>;
}

function BackgroundPanel() {
  const model = useSettingsStore((s) => s.config.model);
  const [form] = Form.useForm();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<any>(null);
  const company = Form.useWatch('company', form) || '';
  const search = (site: string) => electronApi.external.open(`https://www.baidu.com/s?wd=${encodeURIComponent(`${company} ${site}`)}`);
  const run = async () => { const values = await form.validateFields(); setBusy(true); try { setResult(await buildBackgroundReport(values, model)); } catch (e: any) { message.error(e?.message || '生成失败'); } finally { setBusy(false); } };
  return <Space direction="vertical" size={16} style={{ width: '100%' }}><AiNotice /><Card title="公司与岗位材料"><Alert type="info" showIcon message="本功能不伪装成已联网调查。先打开公开查询并把关键事实粘贴回来，AI再区分事实、风险和待核实项。" style={{ marginBottom: 14 }} /><Form form={form} layout="vertical"><Row gutter={12}><Col span={12}><Form.Item name="company" label="公司名" rules={[{ required: true }]}><Input /></Form.Item></Col><Col span={12}><Form.Item name="role" label="岗位"><Input /></Form.Item></Col><Col span={8}><Form.Item name="salary" label="薪资"><Input /></Form.Item></Col><Col span={8}><Form.Item name="location" label="地点"><Input /></Form.Item></Col><Col span={8}><Form.Item name="url" label="岗位链接"><Input /></Form.Item></Col></Row><Form.Item name="jd" label="职位描述 JD" rules={[{ required: true }]}><TextArea rows={7} /></Form.Item><Space wrap style={{ marginBottom: 14 }}><Button disabled={!company} onClick={() => search('国家企业信用信息公示系统')}>查工商信息</Button><Button disabled={!company} onClick={() => search('裁判文书 劳动争议')}>查司法风险</Button><Button disabled={!company} onClick={() => search('招聘 评价 加班 欠薪')}>查用工口碑</Button></Space><Form.Item name="evidence" label="公开资料摘录" rules={[{ required: true, min: 30, message: '请至少粘贴30字公开资料，避免无依据生成' }]}><TextArea rows={9} placeholder="粘贴官网、工商公示、招聘页面、新闻或司法公开信息，并保留来源名称与日期" /></Form.Item><AiButton busy={busy} onClick={() => void run()}>生成岗位背调参考</AiButton></Form></Card>{result && <Card title="背调参考"><Paragraph>{result.summary}</Paragraph><Title level={5}>可核对事实</Title><ul>{result.verifiedFacts?.map((x: string) => <li key={x}>{x}</li>)}</ul><Title level={5}>风险提示</Title>{result.risks?.map((x: any, i: number) => <Alert key={i} style={{ marginBottom: 8 }} type={x.level === '高' ? 'error' : x.level === '中' ? 'warning' : 'info'} message={`${x.level}风险：${x.item}`} description={x.basis} />)}<Title level={5}>面试时核实</Title><ul>{result.questions?.map((x: string) => <li key={x}>{x}</li>)}</ul><Title level={5}>缺失证据</Title><ul>{result.missingEvidence?.map((x: string) => <li key={x}>{x}</li>)}</ul></Card>}</Space>;
}

export default function JobTools() {
  return <div className="page"><div className="page-head"><div><h1 className="page-title"><SafetyCertificateOutlined className="page-title-icon" />求职工具箱</h1><p className="page-sub">黑名单、AI招呼语、方向匹配、模拟面试、通勤地图和岗位背调集中处理。</p></div></div><Tabs items={[
    { key: 'blacklist', label: <span><SafetyCertificateOutlined /> 黑名单</span>, children: <BlacklistPanel /> },
    { key: 'greeting', label: <span><SoundOutlined /> 打招呼语</span>, children: <GreetingPanel /> },
    { key: 'direction', label: <span><AimOutlined /> 方向匹配</span>, children: <DirectionPanel /> },
    { key: 'interview', label: <span><CommentOutlined /> 模拟面试</span>, children: <InterviewPanel /> },
    { key: 'map', label: <span><EnvironmentOutlined /> 通勤地图</span>, children: <MapPanel /> },
    { key: 'background', label: <span><BankOutlined /> 岗位背调</span>, children: <BackgroundPanel /> },
  ]} /></div>;
}
