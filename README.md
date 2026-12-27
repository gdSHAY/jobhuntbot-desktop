# JobHuntBot Desktop 0.3.1

[English](README.en.md)

求职时，同一个岗位会出现在好几个渠道。筛完岗位，还要逐条核对要求、改简历、写开场白、记住上一次联系的进度。我在 BossClaw 的基础上把这些步骤接进一个可复核的桌面工作台。

## 从一条招聘信息到一条投递记录

1. 设定城市和方向，用关键词搜索招聘平台和公开渠道，汇总并去重。地方人才网、公众号和招聘公告等线索先核实原文。
2. 对照简历和岗位要求，检查匹配点、缺口和通勤。按岗位准备简历与沟通文案，发出前逐条核对。
3. 先模拟，再把确认过的岗位加入投递队列。登录失效、出现验证码、跳转外部申请或结果不明时，转人工处理。
4. 在任务进度里跟进回复，用统计结果调整下一轮搜索条件。

[完整使用说明](GUIDE.zh-CN.md) · [修改记录](MODIFICATIONS.md)

## 从源码启动

推荐 Windows、Node.js 22.12+ (22.x) 和 npm 10+。以下命令在仓库根目录运行。

```powershell
npm ci
npm run build
npm start
```

可选的 Windows 便携包构建命令为 `npm run package:portable`。安装及打包可能需要下载 Electron 组件。此仓库只提供源代码。

## 本地检查

```powershell
npm run test:channel-search
npm run test:context-budget
npm run test:theme-vars
```

启用 AI 后，所需资料会发送至你配置的服务。请先删除简历中的无关个人信息，遵守各平台规则，核对接收方再批准真实投递。不要提交密钥、会话和求职记录。

## 来源

基于 [BossClaw](https://github.com/YanQuan-dozzy/Boss-Claw/tree/e43083381d82cd5aba3ced8d794e1e6788069890) 二次开发，原作者 YanQuan-dozzy。保留 [Apache-2.0](LICENSE)、[NOTICE](NOTICE-BossClaw.txt) 和 [署名](ATTRIBUTION-BossClaw.md)。