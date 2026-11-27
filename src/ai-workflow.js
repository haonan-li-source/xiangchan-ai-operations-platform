import { mkdir, writeFile } from "node:fs/promises";

import { generateOpsPackage, sanitizeGeneratedPayload } from "./generator.js";
import { SECTION_TITLES } from "./types.js";

export const DEFAULT_MODEL = "deepseek-v4-pro";
export const DEFAULT_PARSE_MODEL = "deepseek-v4-flash";
export const DEFAULT_PARSE_FALLBACK_MODELS = DEFAULT_MODEL;
export const DEFAULT_DEEPSEEK_BASE_URL = "https://api.deepseek.com";
export const DEFAULT_DEEPSEEK_TIMEOUT_MS = 240000;
export const DEFAULT_TAVILY_TIMEOUT_MS = 20000;
export const DEFAULT_DEEPSEEK_MAX_TOKENS = 4500;
export const DEFAULT_DEEPSEEK_TEMPERATURE = 0.2;
export const DEFAULT_DEEPSEEK_RETRIES = 1;
export const DEFAULT_DEEPSEEK_PROGRESS_INTERVAL_MS = 10000;
export const DEFAULT_PARSE_TIMEOUT_MS = 90000;
export const DEFAULT_PARSE_MAX_TOKENS = 2200;
export const DEFAULT_PARSE_TEMPERATURE = 0.1;
export const DEFAULT_PARSE_RETRIES = 2;

export const WORKFLOW_STEPS = [
  { step: "validate", label: "输入校验" },
  { step: "retrieve", label: "检索资料" },
  { step: "analyze", label: "模型分析" },
  { step: "review", label: "风险复核" },
  { step: "complete", label: "生成完成" }
];

const RUNS_DIR = new URL("../data/runs/", import.meta.url);

function unique(list) {
  return [...new Set(list.filter(Boolean))];
}

function textOr(value, fallback = "") {
  const nextValue = String(value ?? "").trim();
  return nextValue || fallback;
}

function listOr(value, fallback = []) {
  return Array.isArray(value) && value.length ? value : fallback;
}

function mergeList(value, fallback = [], limit = 5) {
  return unique([...listOr(value, []), ...fallback]).slice(0, limit);
}

function objectOr(value, fallback = {}) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : fallback;
}

function truncate(value, maxLength = 260) {
  const nextValue = String(value ?? "").replace(/\s+/g, " ").trim();
  return nextValue.length > maxLength ? `${nextValue.slice(0, maxLength - 1)}…` : nextValue;
}

function createRecordId() {
  const stamp = new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14);
  const random = Math.random().toString(36).slice(2, 8);
  return `run-${stamp}-${random}`;
}

function parseJsonContent(content) {
  const text = String(content ?? "").trim();
  if (!text) {
    throw new Error("DeepSeek 返回空内容，JSON Output 偶发空响应，已准备重试。");
  }
  const fenced = text.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const jsonText = fenced ? fenced[1].trim() : text;
  try {
    return JSON.parse(jsonText);
  } catch (error) {
    const start = jsonText.indexOf("{");
    const end = jsonText.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(jsonText.slice(start, end + 1));
      } catch (nestedError) {
        throw new Error(`DeepSeek 返回的 JSON 片段不完整或不可解析：${nestedError.message}`);
      }
    }
    throw new Error(`DeepSeek 返回内容不是合法 JSON：${error.message}`);
  }
}

function numericConfig(value, fallback, { min = 0, max = Number.POSITIVE_INFINITY } = {}) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function elapsedSeconds(startedAt) {
  return Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
}

function buildAnalyzeProgressDetail(progress, elapsedSec, timeoutSec) {
  const modelPart = progress.model ? `当前模型 ${progress.model}` : "当前模型待确认";
  const modelIndexPart = progress.modelCount > 1 ? `模型 ${progress.modelIndex}/${progress.modelCount}` : "主模型";
  const attemptPart = progress.maxAttempts > 1 ? `第 ${progress.attempt}/${progress.maxAttempts} 轮` : "第 1 轮";
  const elapsedPart = timeoutSec ? `已等待 ${elapsedSec}/${timeoutSec} 秒` : `已等待 ${elapsedSec} 秒`;
  const phase = progress.phase || "等待 DeepSeek 返回结构化 JSON";
  return `${modelIndexPart}，${modelPart}，${attemptPart}，${elapsedPart}。${phase}；如返回空 JSON、结构不完整或超时，会自动重试或切换备用模型。`;
}

function isRetryableDeepSeekError(error) {
  return /timeout|aborted|429|408|500|502|503|504|rate limit|temporarily/i.test(error.message || "");
}

function buildFallbackDiagnosis(basePackage) {
  return [
    {
      title: "输入完整度诊断",
      finding: `当前输入完整度为 ${basePackage.meta.confidenceScore}%，${basePackage.meta.confidenceLabel}。`,
      evidenceRefs: [],
      confidence: basePackage.meta.confidenceLabel
    },
    {
      title: "运营表达诊断",
      finding: "离线模板已按产地、价格带、渠道和目标客户生成基础运营包，适合作为现场兜底演示。",
      evidenceRefs: [],
      confidence: "中置信度"
    },
    {
      title: "合规风险诊断",
      finding: basePackage.riskNotes.join(" "),
      evidenceRefs: [],
      confidence: "高置信度"
    }
  ];
}

function buildFallbackRecommendations(basePackage) {
  return [
    {
      area: "产品定位",
      recommendation: basePackage.positioning,
      reason: "基于已填写产品事实和离线规则生成，优先保持传播口径清晰。",
      risk: "上线前仍需人工核验产地、规格、价格和认证信息。"
    },
    {
      area: "内容执行",
      recommendation: basePackage.calendar[0]?.deliverable || "先完成首条认知内容和详情页首屏。",
      reason: "先用低成本内容测试咨询率，再决定是否加大投放。",
      risk: "缺少真实素材时，不应虚构产地、认证或成交结果。"
    },
    {
      area: "客服复用",
      recommendation: "把 FAQ 作为私域客服统一口径，先降低重复解释成本。",
      reason: "统一回复能减少一人公司早期交付压力。",
      risk: "涉及售后承诺、发货时效和食品安全信息时必须人工确认。"
    }
  ];
}

function createWorkflowState() {
  const state = new Map(
    WORKFLOW_STEPS.map(({ step, label }) => [
      step,
      {
        step,
        label,
        status: "pending",
        detail: "等待执行"
      }
    ])
  );

  return {
    set(step, status, detail) {
      const current = state.get(step);
      if (!current) return current;
      const next = { ...current, status, detail };
      state.set(step, next);
      return next;
    },
    trace() {
      return WORKFLOW_STEPS.map(({ step }) => ({ ...state.get(step) }));
    }
  };
}

function makeFallbackPackage(rawForm, context) {
  const basePackage = generateOpsPackage(rawForm);
  return {
    ...basePackage,
    diagnosis: context.diagnosis || buildFallbackDiagnosis(basePackage),
    recommendations: context.recommendations || buildFallbackRecommendations(basePackage),
    sources: context.sources || [],
    workflowTrace: context.workflowTrace || [],
    meta: {
      ...basePackage.meta,
      source: "offline-fallback",
      model: context.model,
      recordId: context.recordId,
      fallbackReason: context.reason
    }
  };
}

function normalizeDetailPage(value, fallback) {
  const detailPage = objectOr(value, {});
  const modules = [...listOr(detailPage.modules, []), ...fallback.modules].slice(0, 3);
  return {
    title: textOr(detailPage.title, fallback.title),
    subtitle: textOr(detailPage.subtitle, fallback.subtitle),
    modules: modules.map((item, index) => {
      const module = objectOr(item, {});
      const fallbackModule = fallback.modules[index] || fallback.modules[0] || {};
      return {
        heading: textOr(module.heading, fallbackModule.heading || "详情模块"),
        body: textOr(module.body, fallbackModule.body || "待补充产品事实后完善。")
      };
    })
  };
}

function normalizeVideoScripts(value, fallback) {
  return [...listOr(value, []), ...fallback].slice(0, 3).map((item, index) => {
    const script = objectOr(item, {});
    const fallbackScript = fallback[index] || fallback[0] || {};
    return {
      title: textOr(script.title, fallbackScript.title || `脚本 ${index + 1}`),
      opening: textOr(script.opening, fallbackScript.opening || "先用真实产品事实开场。"),
      beats: listOr(script.beats, fallbackScript.beats || []).slice(0, 5).map((beat) => textOr(beat)),
      cta: textOr(script.cta, fallbackScript.cta || "引导用户咨询规格和价格。")
    };
  });
}

function normalizeFaq(value, fallback) {
  return [...listOr(value, []), ...fallback].slice(0, 10).map((item, index) => {
    const faq = objectOr(item, {});
    const fallbackFaq = fallback[index] || fallback[0] || {};
    const status = ["ready", "review", "pending"].includes(faq.status) ? faq.status : fallbackFaq.status || "review";
    return {
      question: textOr(faq.question, fallbackFaq.question || "需要确认什么？"),
      answer: textOr(faq.answer, fallbackFaq.answer || "待人工确认后再对外统一回复。"),
      status
    };
  });
}

function normalizeCalendar(value, fallback) {
  return [...listOr(value, []), ...fallback].slice(0, 7).map((item, index) => {
    const dayPlan = objectOr(item, {});
    const fallbackDay = fallback[index] || fallback[0] || {};
    return {
      day: textOr(dayPlan.day, fallbackDay.day || `Day ${index + 1}`),
      objective: textOr(dayPlan.objective, fallbackDay.objective || "完成阶段动作"),
      angle: textOr(dayPlan.angle, fallbackDay.angle || "围绕产品事实组织内容"),
      deliverable: textOr(dayPlan.deliverable, fallbackDay.deliverable || "内容初稿"),
      cta: textOr(dayPlan.cta, fallbackDay.cta || "引导咨询")
    };
  });
}

function normalizeWeeklyReview(value, fallback) {
  const weeklyReview = objectOr(value, {});
  return {
    focus: textOr(weeklyReview.focus, fallback.focus),
    metrics: mergeList(weeklyReview.metrics, fallback.metrics, 5).map((item) => textOr(item)),
    nextActions: mergeList(weeklyReview.nextActions, fallback.nextActions, 5).map((item) => textOr(item))
  };
}

function normalizeValidationRecord(value, fallback) {
  const record = objectOr(value, {});
  return {
    caseName: textOr(record.caseName, fallback.caseName),
    inputCompleteness: textOr(record.inputCompleteness, fallback.inputCompleteness),
    generatedAt: textOr(record.generatedAt, fallback.generatedAt),
    manualEditRecord: textOr(record.manualEditRecord, fallback.manualEditRecord),
    expectedValue: listOr(record.expectedValue, fallback.expectedValue).slice(0, 5).map((item) => textOr(item)),
    simulatedMetrics: listOr(record.simulatedMetrics, fallback.simulatedMetrics).slice(0, 5).map((item) => textOr(item))
  };
}

function normalizeDiagnosis(value, fallback) {
  return [...listOr(value, []), ...buildFallbackDiagnosis(fallback)].slice(0, 5).map((item, index) => {
    const diagnosis = objectOr(item, {});
    return {
      title: textOr(diagnosis.title, `诊断 ${index + 1}`),
      finding: textOr(diagnosis.finding, "待补充更多资料后完善判断。"),
      evidenceRefs: listOr(diagnosis.evidenceRefs, []).slice(0, 4).map((ref) => textOr(ref)),
      confidence: textOr(diagnosis.confidence, fallback.meta.confidenceLabel)
    };
  });
}

function normalizeRecommendations(value, fallbackPackage) {
  return [...listOr(value, []), ...buildFallbackRecommendations(fallbackPackage)].slice(0, 6).map((item, index) => {
    const recommendation = objectOr(item, {});
    return {
      area: textOr(recommendation.area, `建议 ${index + 1}`),
      recommendation: textOr(recommendation.recommendation, "先补齐产品事实，再进入正式发布。"),
      reason: textOr(recommendation.reason, "当前建议基于输入信息和公开资料综合生成。"),
      risk: textOr(recommendation.risk, "上线前需要人工复核。")
    };
  });
}

function normalizeEnhancedPackage(rawPackage, context) {
  const fallback = generateOpsPackage(context.rawForm);
  const raw = objectOr(rawPackage, {});
  const candidate = {
    sections: SECTION_TITLES,
    positioning: textOr(raw.positioning, fallback.positioning),
    slogan: textOr(raw.slogan, fallback.slogan),
    sellingPoints: mergeList(raw.sellingPoints, fallback.sellingPoints, 5).map((item) => textOr(item)),
    detailPage: normalizeDetailPage(raw.detailPage, fallback.detailPage),
    videoScripts: normalizeVideoScripts(raw.videoScripts, fallback.videoScripts),
    faq: normalizeFaq(raw.faq, fallback.faq),
    calendar: normalizeCalendar(raw.calendar, fallback.calendar),
    riskNotes: mergeList(raw.riskNotes, fallback.riskNotes, 6).map((item) => textOr(item)),
    weeklyReview: normalizeWeeklyReview(raw.weeklyReview, fallback.weeklyReview),
    validationRecord: normalizeValidationRecord(raw.validationRecord, fallback.validationRecord),
    diagnosis: normalizeDiagnosis(raw.diagnosis, fallback),
    recommendations: normalizeRecommendations(raw.recommendations, fallback),
    fieldConfidence: listOr(raw.fieldConfidence, fallback.fieldConfidence),
    followUpQuestions: listOr(raw.followUpQuestions, fallback.followUpQuestions),
    roleMode: objectOr(raw.roleMode, fallback.roleMode),
    knowledgeBrief: objectOr(raw.knowledgeBrief, fallback.knowledgeBrief),
    sopPlan: listOr(raw.sopPlan, fallback.sopPlan),
    reviewLab: objectOr(raw.reviewLab, fallback.reviewLab),
    complianceReview: objectOr(raw.complianceReview, fallback.complianceReview),
    decisionRationale: listOr(raw.decisionRationale, fallback.decisionRationale),
    exportOptions: listOr(raw.exportOptions, fallback.exportOptions),
    deploymentChecklist: listOr(raw.deploymentChecklist, fallback.deploymentChecklist),
    sources: context.sources,
    workflowTrace: context.workflowTrace,
    meta: {
      ...fallback.meta,
      ...objectOr(raw.meta, {}),
      source: "ai",
      model: context.model,
      recordId: context.recordId,
      fallbackReason: ""
    }
  };

  const sanitized = sanitizeGeneratedPayload(candidate);
  const nextPackage = sanitized.payload;
  nextPackage.meta = {
    ...nextPackage.meta,
    removedClaims: unique([...(fallback.meta.removedClaims || []), ...(nextPackage.meta.removedClaims || []), ...sanitized.removedClaims])
  };

  if (sanitized.removedClaims.length) {
    nextPackage.riskNotes = unique([
      ...nextPackage.riskNotes,
      `已自动删除模型输出中的风险表达：${sanitized.removedClaims.join("、")}。`
    ]);
  }

  return nextPackage;
}

function classifySource(url, title = "") {
  const value = `${url} ${title}`.toLowerCase();
  if (/\.gov\.cn|政府|农业农村|商务部|市场监管/.test(value)) return "official-government";
  if (/协会|学会|联盟|\.org\.cn/.test(value)) return "association";
  if (/jd\.com|taobao|tmall|douyin|kuaishou|pinduoduo|1688|平台|规则/.test(value)) return "platform";
  if (/官网|official|brand/.test(value)) return "brand-official";
  return "public-web";
}

function isHigherPrioritySource(source) {
  return ["official-government", "association", "platform", "brand-official"].includes(source.sourceType);
}

function buildSearchQuery(args, rawForm) {
  const query = textOr(args.query);
  const origin = textOr(rawForm.origin);
  const category = textOr(rawForm.category);
  const productName = textOr(rawForm.productName);
  const base = [query, origin, category, productName].filter(Boolean).join(" ");
  return `${base} 官方 政府 协会 平台规则 产业 电商 竞品`;
}

function createSourceRegistry() {
  const byUrl = new Map();

  return {
    register(results, usedFor) {
      const registered = [];
      for (const result of results) {
        const url = textOr(result.url);
        if (!url || byUrl.has(url)) {
          if (byUrl.has(url)) registered.push(byUrl.get(url));
          continue;
        }

        const source = {
          id: `S${byUrl.size + 1}`,
          title: truncate(result.title || url, 120),
          url,
          snippet: truncate(result.content || result.snippet || result.description || "", 120),
          sourceType: classifySource(url, result.title),
          usedFor: truncate(usedFor || result.query || "公开资料参考", 120)
        };
        byUrl.set(url, source);
        registered.push(source);
      }
      return registered;
    },
    all() {
      return [...byUrl.values()]
        .sort((a, b) => Number(isHigherPrioritySource(b)) - Number(isHigherPrioritySource(a)))
        .slice(0, 6);
    }
  };
}

export async function tavilySearchClient(args, env) {
  const response = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.TAVILY_API_KEY}`
    },
    body: JSON.stringify({
      query: args.query,
      search_depth: "advanced",
      max_results: 3,
      include_answer: false,
      include_raw_content: false
    }),
    signal: AbortSignal.timeout(Number(env.TAVILY_TIMEOUT_MS || 20000))
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Tavily 检索失败：${response.status} ${truncate(detail, 160)}`);
  }

  const data = await response.json();
  return Array.isArray(data.results) ? data.results : [];
}

export async function deepseekChatCompletion(body, env) {
  const baseUrl = textOr(env.DEEPSEEK_BASE_URL, DEFAULT_DEEPSEEK_BASE_URL).replace(/\/+$/, "");
  const timeoutMs = numericConfig(env.DEEPSEEK_TIMEOUT_MS, DEFAULT_DEEPSEEK_TIMEOUT_MS, { min: 30000 });
  const retries = Math.round(numericConfig(env.DEEPSEEK_RETRIES, DEFAULT_DEEPSEEK_RETRIES, { min: 0, max: 3 }));
  let lastError;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${env.DEEPSEEK_API_KEY}`
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs)
      });

      if (!response.ok) {
        const detail = await response.text();
        throw new Error(`DeepSeek 调用失败：${response.status} ${truncate(detail, 160)}`);
      }

      const rawText = await response.text();
      if (!rawText.trim()) {
        throw new Error("DeepSeek API 返回空响应体。");
      }

      try {
        return JSON.parse(rawText);
      } catch (error) {
        throw new Error(`DeepSeek API 响应不是合法 JSON：${error.message}；响应片段：${truncate(rawText, 160)}`);
      }
    } catch (error) {
      lastError = error;
      if (attempt >= retries || !isRetryableDeepSeekError(error)) break;
      await sleep(800 * (attempt + 1));
    }
  }

  throw lastError;
}

function compactSourcesForPrompt(sources = []) {
  return sources.slice(0, 6).map((source) => ({
    id: source.id,
    title: truncate(source.title, 80),
    url: source.url,
    snippet: truncate(source.snippet, 90),
    sourceType: source.sourceType,
    usedFor: truncate(source.usedFor, 80)
  }));
}

function parseConfigList(value) {
  if (Array.isArray(value)) return value.map(textOr).filter(Boolean);
  const text = textOr(value);
  if (!text) return [];
  try {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) return parsed.map(textOr).filter(Boolean);
  } catch {
    // Comma separated config is supported for simple environment variables.
  }
  return text.split(",").map(textOr).filter(Boolean);
}

function deepSeekModelCandidates(env, primaryModel) {
  return unique([primaryModel, ...parseConfigList(env.DEEPSEEK_FALLBACK_MODELS)]);
}

function buildSystemPrompt() {
  return `你是“乡产AI操盘手”的县域农产品运营专家。你必须基于用户填写事实和后端检索到的公开资料，输出可复核、可执行、不过度承诺的运营推荐。最终必须输出一个合法 json object。

硬性要求：
1. 必须基于 providedSources 中的公开资料和用户填写事实生成。
2. 不得编造认证、政府背书、销量、疗效、收益承诺或合作关系。
3. 引用资料时只使用 providedSources 中的 source id，例如 S1、S2。
4. 最终回复只返回 json，不要 Markdown，不要解释文字。
5. 输出必须具体到当前产品，不能写“建议优化卖点”这类空话；每条建议都要说明原因和风险。
6. 如果字段缺失，明确写“待补充/待人工确认”，不要自行补全事实。
7. JSON 必须兼容当前页面结构，字段包括：
{
  "positioning": "string",
  "slogan": "string",
  "sellingPoints": ["5条"],
  "detailPage": { "title": "string", "subtitle": "string", "modules": [{ "heading": "string", "body": "string" }] },
  "videoScripts": [{ "title": "string", "opening": "string", "beats": ["string"], "cta": "string" }],
  "faq": [{ "question": "string", "answer": "string", "status": "ready|review|pending" }],
  "calendar": [{ "day": "Day 1", "objective": "string", "angle": "string", "deliverable": "string", "cta": "string" }],
  "riskNotes": ["string"],
  "weeklyReview": { "focus": "string", "metrics": ["string"], "nextActions": ["string"] },
  "validationRecord": { "caseName": "string", "inputCompleteness": "string", "generatedAt": "string", "manualEditRecord": "string", "expectedValue": ["string"], "simulatedMetrics": ["string"] },
  "diagnosis": [{ "title": "string", "finding": "string", "evidenceRefs": ["S1"], "confidence": "高置信度|中置信度|低置信度" }],
  "recommendations": [{ "area": "string", "recommendation": "string", "reason": "string", "risk": "string" }],
  "followUpQuestions": [{ "field": "string", "question": "string", "why": "string", "priority": "高|中|低" }],
  "sopPlan": [{ "stage": "string", "owner": "string", "action": "string", "output": "string", "check": "string" }],
  "decisionRationale": [{ "decision": "string", "basedOn": ["string"], "whyNot": "string", "validation": "string" }]
}`;
}

function buildUserPrompt(rawForm, baselinePackage, sources = []) {
  return JSON.stringify(
    {
      task: "为当前乡产单品生成标准化运营推荐包。保留 7 大板块，并额外输出市场诊断、推荐理由和风险说明。空字段视为“暂未提供”，不要中止分析，需要在诊断、FAQ 或风险说明里提示后续补充。",
      productIntake: rawForm,
      providedSources: compactSourcesForPrompt(sources),
      baselineOfflinePackage: {
        positioning: baselinePackage.positioning,
        slogan: baselinePackage.slogan,
        sellingPoints: baselinePackage.sellingPoints,
        riskNotes: baselinePackage.riskNotes,
        meta: baselinePackage.meta
      },
      searchGuidance: [
        "优先检索产地产业、品类趋势、平台规则、竞品表达和合规约束。",
        "公开资料只作为参考，不得声明本项目已和资料中的主体合作。",
        "用户未填写的信息不能编造，可给出待确认项、建议补充材料和低置信度判断。",
        "输出要适合真实产品落地和团队执行，语言具体，避免空泛营销词。"
      ]
    },
    null,
    2
  );
}

async function runSearchQuery(args, context) {
  const query = buildSearchQuery(args, context.rawForm);
  const rawResults = await context.tavilyClient({ query }, context.env);
  const prioritized = rawResults
    .map((result) => ({
      ...result,
      sourceType: classifySource(result.url, result.title)
    }))
    .sort((a, b) => Number(isHigherPrioritySource(b)) - Number(isHigherPrioritySource(a)))
    .slice(0, 5);

  return context.sourceRegistry.register(prioritized, args.usedFor);
}

function buildPlannedSearches(rawForm) {
  const origin = textOr(rawForm.origin, "县域产地");
  const category = textOr(rawForm.category, "农产品");
  const productName = textOr(rawForm.productName, category);
  const channels = textOr(rawForm.salesChannels, "电商 短视频 私域");

  return [
    {
      query: `${origin} ${category} 产业 政府 公开资料`,
      usedFor: "产地产业与公开事实依据"
    },
    {
      query: `${productName} ${category} ${channels} 竞品 平台规则 合规 宣传`,
      usedFor: "渠道规则、品类竞品与合规风险参考"
    }
  ];
}

async function retrievePublicSources(rawForm, context) {
  const sourceRegistry = createSourceRegistry();
  const searches = buildPlannedSearches(rawForm);

  for (const search of searches) {
    await runSearchQuery(search, {
      ...context,
      rawForm,
      sourceRegistry
    });
  }

  const sources = sourceRegistry.all();
  if (!sources.length) {
    throw new Error("Tavily 未返回可用公开资料来源。");
  }

  return sources;
}

async function runDeepSeekGeneration(rawForm, context, sources) {
  const baselinePackage = generateOpsPackage(rawForm);
  const candidates = deepSeekModelCandidates(context.env, context.model);
  const temperature = numericConfig(context.env.DEEPSEEK_TEMPERATURE, DEFAULT_DEEPSEEK_TEMPERATURE, { min: 0, max: 1 });
  const maxTokens = Math.round(numericConfig(context.env.DEEPSEEK_MAX_TOKENS, DEFAULT_DEEPSEEK_MAX_TOKENS, { min: 1800, max: 8000 }));
  const contentRetries = Math.round(numericConfig(context.env.DEEPSEEK_RETRIES, DEFAULT_DEEPSEEK_RETRIES, { min: 0, max: 3 }));
  let lastError;

  for (const [modelIndex, model] of candidates.entries()) {
    for (let attempt = 0; attempt <= contentRetries; attempt += 1) {
      try {
        context.onProgress?.({
          model,
          modelIndex: modelIndex + 1,
          modelCount: candidates.length,
          attempt: attempt + 1,
          maxAttempts: contentRetries + 1,
          phase: attempt === 0 ? "已提交请求，等待 DeepSeek 生成运营包" : "已提交重试请求，等待 DeepSeek 返回完整 JSON"
        });
        const response = await context.deepseekClient(
          {
            model,
            messages: [
              { role: "system", content: buildSystemPrompt() },
              {
                role: "user",
                content:
                  attempt === 0
                    ? buildUserPrompt(rawForm, baselinePackage, sources)
                    : `${buildUserPrompt(rawForm, baselinePackage, sources)}\n\n上一轮返回为空或不是完整 json。请只返回一个可被 JSON.parse 解析的完整 json object，不要输出解释。`
              }
            ],
            response_format: { type: "json_object" },
            thinking: { type: "disabled" },
            stream: false,
            temperature,
            max_tokens: maxTokens
          },
          context.env
        );
        context.onProgress?.({
          model,
          modelIndex: modelIndex + 1,
          modelCount: candidates.length,
          attempt: attempt + 1,
          maxAttempts: contentRetries + 1,
          phase: "DeepSeek 已返回响应，正在解析和校验 JSON"
        });
        const finalContent = response.choices?.[0]?.message?.content || "";

        return {
          model,
          rawPackage: parseJsonContent(finalContent)
        };
      } catch (error) {
        lastError = error;
        const canRetryContent = /空内容|empty|JSON|json|Unexpected end/i.test(error.message || "");
        context.onProgress?.({
          model,
          modelIndex: modelIndex + 1,
          modelCount: candidates.length,
          attempt: attempt + 1,
          maxAttempts: contentRetries + 1,
          phase: canRetryContent
            ? `本轮返回未通过 JSON 校验：${truncate(error.message, 90)}`
            : `本轮调用失败：${truncate(error.message, 90)}`
        });
        if (!canRetryContent) break;
        await sleep(600 * (attempt + 1));
      }
    }
  }

  throw new Error(`DeepSeek 生成失败（已尝试 ${candidates.join("、")}）：${lastError?.message || "无有效响应"}`);
}

export async function saveRunRecord(record) {
  await mkdir(RUNS_DIR, { recursive: true });
  const fileUrl = new URL(`${record.recordId}.json`, RUNS_DIR);
  await writeFile(fileUrl, `${JSON.stringify(record, null, 2)}\n`, "utf8");
  return fileUrl.pathname;
}

export async function generateEnhancedOpsPackage(rawForm, options = {}) {
  const env = options.env || process.env;
  const model = env.DEEPSEEK_MODEL || DEFAULT_MODEL;
  const recordId = options.recordId || createRecordId();
  const now = options.now || (() => new Date());
  const createdAt = now().toISOString();
  const workflowState = createWorkflowState();
  const events = [];
  const recordWriter = options.recordWriter || saveRunRecord;
  const deepseekClient = options.deepseekClient || deepseekChatCompletion;
  const tavilyClient = options.tavilyClient || tavilySearchClient;

  function emit(event) {
    events.push(event);
    options.onEvent?.(event);
  }

  function setStep(step, status, detail) {
    const event = workflowState.set(step, status, detail);
    if (event) emit({ type: "step", ...event });
  }

  async function finalize(type, pkg, status) {
    const record = {
      recordId,
      createdAt,
      status,
      model: pkg.meta?.model || model,
      input: rawForm,
      result: pkg,
      sources: pkg.sources || [],
      workflowTrace: pkg.workflowTrace || []
    };
    await recordWriter(record);
    emit({ type, package: pkg });
    return { type, package: pkg, events, recordId };
  }

  async function fallback(reason, failedStep = "analyze", sources = []) {
    setStep(failedStep, "failed", reason);
    setStep("complete", "fallback", "已返回离线模板结果，页面仍可完成演示。");
    const pkg = makeFallbackPackage(rawForm, {
      model,
      recordId,
      reason,
      sources,
      workflowTrace: workflowState.trace()
    });
    return finalize("fallback", pkg, "fallback");
  }

  setStep("validate", "running", "正在检查产品事实完整度，空字段将按暂未提供处理。");
  const offlinePackage = generateOpsPackage(rawForm);
  setStep("validate", "done", `输入完整度 ${offlinePackage.meta.confidenceScore}%，${offlinePackage.meta.confidenceLabel}。`);

  if (!env.DEEPSEEK_API_KEY) {
    return fallback("未配置 DEEPSEEK_API_KEY，无法调用 DeepSeek V4 Pro。", "analyze");
  }

  if (!env.TAVILY_API_KEY) {
    return fallback("未配置 TAVILY_API_KEY，无法执行实时公开资料检索。", "retrieve");
  }

  let retrievedSources = [];
  let activeStep = "retrieve";
  let analyzeTimer;

  try {
    activeStep = "retrieve";
    setStep("retrieve", "running", "正在通过 Tavily 检索公开资料。");
    retrievedSources = await retrievePublicSources(rawForm, {
      env,
      tavilyClient
    });
    setStep("retrieve", "done", `已获取 ${retrievedSources.length} 条公开资料来源。`);

    activeStep = "analyze";
    const analyzeStartedAt = Date.now();
    const timeoutSec = Math.round(Number(env.DEEPSEEK_TIMEOUT_MS || DEFAULT_DEEPSEEK_TIMEOUT_MS) / 1000);
    const progressIntervalMs = options.progressIntervalMs ?? numericConfig(env.DEEPSEEK_PROGRESS_INTERVAL_MS, DEFAULT_DEEPSEEK_PROGRESS_INTERVAL_MS, { min: 3000, max: 30000 });
    let analyzeProgress = {
      model,
      modelIndex: 1,
      modelCount: deepSeekModelCandidates(env, model).length,
      attempt: 1,
      maxAttempts: Math.round(numericConfig(env.DEEPSEEK_RETRIES, DEFAULT_DEEPSEEK_RETRIES, { min: 0, max: 3 })) + 1,
      phase: "正在把产品事实、离线基线和公开资料组装成模型输入"
    };
    const emitAnalyzeProgress = () => {
      setStep("analyze", "running", buildAnalyzeProgressDetail(analyzeProgress, elapsedSeconds(analyzeStartedAt), timeoutSec));
    };
    emitAnalyzeProgress();
    analyzeTimer = setInterval(emitAnalyzeProgress, progressIntervalMs);
    analyzeTimer.unref?.();
    const result = await runDeepSeekGeneration(rawForm, {
      env,
      model,
      deepseekClient,
      onProgress(progress) {
        analyzeProgress = {
          ...analyzeProgress,
          ...progress
        };
        emitAnalyzeProgress();
      }
    }, retrievedSources);
    clearInterval(analyzeTimer);
    analyzeTimer = undefined;
    setStep("analyze", "done", `模型已返回结构化运营建议（${result.model}）。`);

    setStep("review", "running", "正在校验 JSON 结构并二次清洗风险表达。");
    const pkg = normalizeEnhancedPackage(result.rawPackage, {
      rawForm,
      sources: retrievedSources,
      model: result.model,
      recordId,
      workflowTrace: workflowState.trace()
    });
    setStep("review", "done", pkg.meta.removedClaims.length ? "已完成结构校验，并记录风险表达清洗结果。" : "已完成结构校验，未发现需删除的风险表达。");
    setStep("complete", "done", "AI 运营包已生成并保存记录。");
    pkg.workflowTrace = workflowState.trace();

    return finalize("result", pkg, "success");
  } catch (error) {
    if (analyzeTimer) clearInterval(analyzeTimer);
    return fallback(error.message || "AI 生成流程失败。", activeStep, retrievedSources);
  }
}
