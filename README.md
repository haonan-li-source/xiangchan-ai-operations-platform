[English](README.md) | [简体中文](README.zh-CN.md)

# Xiangchan AI Operations Platform

Xiangchan is a local-first operations prototype for cooperatives, family farms, and rural businesses that need to turn fragmented product information into a reviewable online-promotion plan. Its design follows a **One Person Company** idea: one operator can move from product intake to positioning, content drafting, risk review, and export through a guided workflow without assembling a full e-commerce team. Structured forms, assisted text parsing, plain-language review prompts, and offline fallback reduce the technical barrier for rural entrepreneurs with limited experience using advanced AI tools.

The system structures product facts, retrieves public references, drafts channel-specific materials, records source and confidence information, and keeps a human confirmation step before export. “One Person Company” describes the prototype's operating model; it is not a claim that the software establishes a legal company or replaces every business function.

The prototype was developed by a five-person project team and received **First Prize** in the **"Qingzhi Future" New Quality Productive Forces Special Track** of the **"Qingchuang Beijing" 2026 "Challenge Cup" Beijing College Student Entrepreneurship Plan Competition**. I served as project lead and full-stack developer. The official certificate preserves the formal entrant attribution.

[View the official award certificate issued in Chinese](docs/challenge-cup-beijing-first-prize-certificate-zh-CN.pdf). The English paragraph above identifies the competition, track, and award level; a duplicate full-certificate translation is not included.

![Xiangchan local prototype interface](docs/prototype-screenshot.png)

The working interface is in Chinese because the intended users are Chinese agricultural cooperatives and rural businesses. An [English interface guide](docs/interface-guide.md) explains the main panels and workflow for international reviewers.

## Workflow

1. Capture product facts through a structured form or assisted text parsing.
2. Mark missing fields, confidence levels, and items requiring confirmation.
3. Match the product to a small local knowledge base and optional public-source retrieval.
4. Generate positioning, selling points, product-page copy, short-video scripts, a seven-day calendar, and a risk review.
5. Export the reviewed result as JSON, Markdown, or a printable page.

Together, these steps package specialist tasks into one continuous operating path so a small producer can complete a first reviewable campaign draft without switching among multiple technical tools.

## Engineering choices

- Node.js server with a dependency-light browser interface.
- Optional DeepSeek and Tavily integrations configured outside source control.
- Stable offline fallback when API keys are absent or an external request fails.
- Source records, field-level confidence, and manual confirmation in the generation workflow.
- Guardrails for exaggerated claims and unsupported product facts.
- **22 automated tests** covering configuration, intake, retrieval, generation, fallback behavior, risk handling, and export assumptions.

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

Current release check: **22 tests passed**.

## Repository structure

| Path | Contents |
|---|---|
| `src/` | Parsing, retrieval, content generation, configuration helpers, and shared data types |
| `tests/` | Automated release checks for the end-to-end workflow and failure handling |
| `config/` | Key-free configuration example; private API settings remain outside version control |
| `app.js` | Browser interaction and workflow-state logic |
| `server.js` | Local web server and API endpoints |
| `index.html` | Single-page application structure |
| `styles.css` | Interface layout and visual styling |

## Evaluation scope

Five simulated agricultural-product cases were used to exercise the complete intake-to-export workflow. Processing time, output completeness, and revision counts were defined as the evaluation measures for a future comparative pilot; no numerical manual-versus-platform advantage is claimed from the current archive. The prototype also does not claim production integrations for payment, ordering, livestreaming, or real customer operations.

## Conclusion

**The project demonstrates that one operator can convert fragmented product facts into a complete, reviewable operating package while preserving sources, uncertainty, and a human approval step.** All 22 release tests pass, and the five simulated cases exercise the full intake-to-export workflow. The evidence supports prototype completeness and failure handling; it does not yet establish time savings, ease of use for real operators, sales uplift, or adoption in cooperatives. Those outcomes require a field pilot with consented users and predefined evaluation measures.

