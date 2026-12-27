# JobHuntBot Desktop 0.3.1

[简体中文](README.md)

A desktop workspace for discovering jobs, preparing tailored applications and reviewing each submission. This version builds on BossClaw.

- Search by city and keyword. Group duplicates and keep public-channel leads out of the application queue until the posting has been verified.
- Compare your resume with each job description, review fit and commuting options, and prepare a tailored resume and greeting.
- Run a simulation and approve individual jobs. Handle verification prompts, external application forms and uncertain outcomes manually.
- Track responses and refine search filters.

[Chinese user guide](GUIDE.zh-CN.md) · [Changes](MODIFICATIONS.md)

## Build from source

Recommended environment is Windows, Node.js 22.12+ (22.x) and npm 10+. Run from the repository root.

```powershell
npm ci
npm run build
npm start
```

Use `npm run package:portable` to build a Windows portable executable. Installation and packaging may download Electron components.

## Local checks

```powershell
npm run test:channel-search
npm run test:context-budget
npm run test:theme-vars
```

AI features send relevant information to your configured provider. Remove unnecessary personal data first. Respect the rules of each service and verify recipients before approving real applications. Never commit credentials, browser sessions or application history.

## Attribution

Based on [BossClaw by YanQuan-dozzy](https://github.com/YanQuan-dozzy/Boss-Claw/tree/e43083381d82cd5aba3ced8d794e1e6788069890). [Apache-2.0](LICENSE) · [NOTICE](NOTICE-BossClaw.txt) · [Attribution](ATTRIBUTION-BossClaw.md).