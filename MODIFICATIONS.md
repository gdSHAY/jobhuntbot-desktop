# JobHuntBot desktop modifications

This desktop application is based on BossClaw at commit
`e43083381d82cd5aba3ced8d794e1e6788069890` and has been materially modified.

JobHuntBot changes include product branding, a six-part job-search toolbox,
per-platform Electron sessions, encrypted AI API key storage, public-HTTPS
request restrictions, and removal of automatic stealth-engine startup.
Version 0.2.1 also adds YuPao as a visible-browser collection platform and
adds Suzhou Talent, O-HR, WeChat/public-account discovery, government notices,
and session-approved HTTPS employer career sites as browser channels.
Version 0.3.0 adds city-and-keyword based public-channel discovery, automatic
classification and deduplication for local talent sites, public-account
articles, government/HRSS notices, NCSS pages and employer career sites. These
results are stored as unverified research leads and are blocked from approval
or automatic application until a user verifies the original posting.
The unused OpenClaw local bridge, its navigation page, status probes and
packaged service files were removed. Resume parsing remains in the renderer
through the built-in PDF parser and Mammoth-based DOCX parser.

The original Apache-2.0 license, attribution, and NOTICE are included beside
this file.

Public source snapshot 0.3.1 includes the locally adapted desktop application, channel search, review queue and the 0.3.1 guide. Local profiles, builds, credentials, browser sessions and job history are excluded. The public snapshot generates a fresh loopback token for each desktop process. It also updates the local getting-started guide and removes an unavailable image reference.
