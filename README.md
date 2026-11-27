[English](README.md) | [简体中文](README.zh-CN.md)

# Xiangchan AI Operations Platform

Xiangchan is a local-first operations prototype for cooperatives, family farms, and rural businesses that need to turn fragmented product information into a reviewable online-promotion plan. The system structures product facts, retrieves public references, drafts channel-specific materials, records source and confidence information, and keeps a human confirmation step before export.

The prototype was developed by a five-person project team. The official competition entry names **Jiawei Guo, Haonan Li, and Chaoran Chen** and received **First Prize** in the **"Qingzhi Future" New Quality Productive Forces Special Track** of the **"Qingchuang Beijing" 2026 "Challenge Cup" Capital University Student Entrepreneurship Plan Competition**. I served as project lead and full-stack developer.

[View the original Chinese award certificate and its English translation](docs/challenge-cup-first-prize-certificate-bilingual.pdf).

![Xiangchan local prototype interface](docs/prototype-screenshot.png)

The working interface is in Chinese because the intended users are Chinese agricultural cooperatives and rural businesses. An [English interface guide](docs/interface-guide.md) explains the main panels and workflow for international reviewers.

## Workflow

1. Capture product facts through a structured form or assisted text parsing.
2. Mark missing fields, confidence levels, and items requiring confirmation.
3. Match the product to a small local knowledge base and optional public-source retrieval.
4. Generate positioning, selling points, product-page copy, short-video scripts, a seven-day calendar, and a risk review.
5. Export the reviewed result as JSON, Markdown, or a printable page.

## Engineering choices

- Node.js server with a dependency-light browser interface.
- Optional DeepSeek and Tavily integrations configured outside source control.
- Stable offline fallback when API keys are absent or an external request fails.
- Source records, field-level confidence, and manual confirmation in the generation workflow.
- Guardrails for exaggerated claims and unsupported product facts.
- 22 automated tests covering configuration, intake, retrieval, generation, fallback behavior, risk handling, and export assumptions.

## Run locally

```bash
npm install
npm start
```

Open `http://127.0.0.1:4173`.

To enable optional external services, copy the example configuration and add your own keys locally:

```bash
cp config/api.example.json config/api.local.json
```

`config/api.local.json` is excluded from version control. Without it, the application remains usable through the offline workflow.

## Tests

```bash
npm test
```

Current release check: 22 tests passed.

## Repository structure

```text
src/        parsing, retrieval, generation, configuration, and shared types
tests/      automated tests
config/     key-free configuration example
app.js      browser interaction layer
server.js   local server and API endpoints
index.html  single-page interface
styles.css  interface styling
```

## Evaluation scope

The prototype was evaluated on five simulated agricultural-product cases using processing time, output completeness, and revision counts. It does not claim production integrations for payment, ordering, livestreaming, or real customer operations.

