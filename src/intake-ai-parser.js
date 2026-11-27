import {
  DEFAULT_DEEPSEEK_MAX_TOKENS,
  DEFAULT_DEEPSEEK_RETRIES,
  DEFAULT_DEEPSEEK_TEMPERATURE,
  DEFAULT_MODEL,
  DEFAULT_PARSE_FALLBACK_MODELS,
  DEFAULT_PARSE_MAX_TOKENS,
  DEFAULT_PARSE_MODEL,
  DEFAULT_PARSE_RETRIES,
  DEFAULT_PARSE_TEMPERATURE,
  DEFAULT_PARSE_TIMEOUT_MS,
  deepseekChatCompletion
} from "./ai-workflow.js";
import { FIELD_LABELS, OPTIONAL_FIELDS, REQUIRED_FIELDS, sanitizeGeneratedPayload } from "./generator.js";

const INTAKE_FIELDS = [...REQUIRED_FIELDS, ...OPTIONAL_FIELDS];

function textOr(value, fallback = "") {
  const nextValue = String(value ?? "").replace(/\s+/g, " ").trim();
  return nextValue || fallback;
}

function objectOr(value, fallback = {}) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : fallback;
}

function listOr(value, fallback = []) {
  return Array.isArray(value) ? value : fallback;
}

function unique(list) {
  return [...new Set(list.filter(Boolean))];
}

function truncate(value, maxLength = 6000) {
  const nextValue = String(value ?? "").replace(/\s+/g, " ").trim();
  return nextValue.length > maxLength ? `${nextValue.slice(0, maxLength - 1)}…` : nextValue;
}

function mergeValue(current, nextValue) {
  const next = textOr(nextValue);
  if (!next) return textOr(current);
  const existing = textOr(current);
  if (!existing) return next;
  if (existing.includes(next)) return existing;
  if (next.includes(existing)) return next;
  return `${existing}；${next}`;
}

function numericConfig(value, fallback, { min = 0, max = Number.POSITIVE_INFINITY } = {}) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function parseJsonContent(content) {
  const text = String(content ?? "").trim();
  if (!text) {
    throw new Error("DeepSeek 解析返回空内容。");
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
        throw new Error(`DeepSeek 解析 JSON 片段不完整：${nestedError.message}`);
      }
    }
    throw new Error(`DeepSeek 解析内容不是合法 JSON：${error.message}`);
  }
}

function parseConfigList(value) {
  if (Array.isArray(value)) return value.map(textOr).filter(Boolean);
  const text = textOr(value);
  if (!text) return [];
  try {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) return parsed.map(textOr).filter(Boolean);
  } catch {
    // Comma separated config is convenient for environment variables.
  }
  return text.split(",").map(textOr).filter(Boolean);
}

function modelCandidates(env) {
  return unique([
    env.DEEPSEEK_PARSE_MODEL || DEFAULT_PARSE_MODEL,
    ...parseConfigList(env.DEEPSEEK_PARSE_FALLBACK_MODELS || DEFAULT_PARSE_FALLBACK_MODELS),
    env.DEEPSEEK_MODEL || DEFAULT_MODEL
  ]);
}

function buildFieldGuide() {
  return INTAKE_FIELDS.map((field) => `${field}: ${FIELD_LABELS[field] || field}`).join("\n");
}

function buildParsePrompt(text, localResult) {
  return JSON.stringify(
    {
      task: "把用户粘贴的乡产产品长文本解析成标准 ProductIntakeFormV2 字段。你负责语义理解、纠错和补全字段归类。",
      rules: [
        "只提取原文已经表达或能明确归类的信息，不要编造缺失事实。",
        "可以把同一句话拆到多个字段，例如一句话里同时有品类、产地、价格、渠道。",
        "如果多个片段属于同一字段，用中文分号合并。",
        "无法归类但对运营判断有用的信息，放入 intakeExtraNotes。",
        "敏感或合规内容不要删除，放入 complianceConstraints；后续系统会做风险清洗。",
        "输出只返回 JSON，不要 Markdown，不要解释文字。"
      ],
      fields: buildFieldGuide(),
      text: truncate(text),
      localRuleParsed: objectOr(localResult?.parsed),
      outputSchema: {
        parsed: Object.fromEntries(INTAKE_FIELDS.map((field) => [field, "string"])),
        notes: ["string，简短说明你修正或补充了什么"],
        fieldConfidence: Object.fromEntries(INTAKE_FIELDS.map((field) => [field, "high|medium|low|empty"]))
      }
    },
    null,
    2
  );
}

function buildRetryParsePrompt(text, localResult) {
  return `${buildParsePrompt(text, localResult)}

上一轮解析返回为空或不是完整 JSON。请只返回一个可被 JSON.parse 解析的完整 json object，不要输出解释、Markdown 或代码块。`;
}

function normalizeParsedFields(rawParsed, localParsed = {}) {
  const sanitized = sanitizeGeneratedPayload(objectOr(rawParsed)).payload;
  const parsed = {};

  for (const field of INTAKE_FIELDS) {
    parsed[field] = textOr(sanitized[field]);
  }

  for (const field of INTAKE_FIELDS) {
    if (!parsed[field] && localParsed[field]) parsed[field] = textOr(localParsed[field]);
  }

  parsed.intakeExtraNotes = mergeValue(parsed.intakeExtraNotes, localParsed.intakeExtraNotes);
  return parsed;
}

function normalizeParseResult(rawResult, text, localResult = {}, context = {}) {
  const raw = objectOr(rawResult);
  const localParsed = objectOr(localResult.parsed);
  const parsed = normalizeParsedFields(raw.parsed || raw.fields, localParsed);
  const rawExtra = listOr(raw.extraNotes).join("；");
  parsed.intakeExtraNotes = mergeValue(parsed.intakeExtraNotes, rawExtra);

  const missingFields = REQUIRED_FIELDS.filter((field) => !parsed[field]);
  const matchedFields = INTAKE_FIELDS.filter((field) => parsed[field]);
  const fieldConfidence = objectOr(raw.fieldConfidence);

  return {
    parsed,
    missingFields,
    matchedFields,
    sourceLength: textOr(text).length,
    source: context.source || "ai",
    model: context.model || "",
    fallbackReason: context.fallbackReason || "",
    notes: listOr(raw.notes).map(textOr).filter(Boolean).slice(0, 5),
    fieldConfidence: Object.fromEntries(INTAKE_FIELDS.map((field) => [field, textOr(fieldConfidence[field], parsed[field] ? "medium" : "empty")]))
  };
}

export async function parseIntakeWithAi(text, options = {}) {
  const env = options.env || process.env;
  const localResult = objectOr(options.localResult);

  if (!env.DEEPSEEK_API_KEY) {
    return normalizeParseResult({}, text, localResult, {
      source: "local-fallback",
      fallbackReason: "未配置 DEEPSEEK_API_KEY，已使用本地规则解析。"
    });
  }

  const deepseekClient = options.deepseekClient || deepseekChatCompletion;
  const candidates = modelCandidates(env);
  const maxTokens = Math.round(numericConfig(env.DEEPSEEK_PARSE_MAX_TOKENS, DEFAULT_PARSE_MAX_TOKENS, { min: 800, max: Number(env.DEEPSEEK_MAX_TOKENS || DEFAULT_DEEPSEEK_MAX_TOKENS) }));
  const temperature = numericConfig(env.DEEPSEEK_PARSE_TEMPERATURE, Math.min(Number(env.DEEPSEEK_TEMPERATURE || DEFAULT_DEEPSEEK_TEMPERATURE), DEFAULT_PARSE_TEMPERATURE), { min: 0, max: 0.4 });
  const parseRetries = Math.round(numericConfig(env.DEEPSEEK_PARSE_RETRIES, DEFAULT_PARSE_RETRIES, { min: 0, max: 3 }));
  const parseEnv = {
    ...env,
    DEEPSEEK_TIMEOUT_MS: env.DEEPSEEK_PARSE_TIMEOUT_MS || Math.min(Number(env.DEEPSEEK_TIMEOUT_MS || DEFAULT_PARSE_TIMEOUT_MS), DEFAULT_PARSE_TIMEOUT_MS),
    DEEPSEEK_RETRIES: env.DEEPSEEK_PARSE_TRANSPORT_RETRIES || env.DEEPSEEK_RETRIES || DEFAULT_DEEPSEEK_RETRIES
  };
  let lastError;

  for (const model of candidates) {
    for (let attempt = 0; attempt <= parseRetries; attempt += 1) {
      try {
        const response = await deepseekClient(
          {
            model,
            messages: [
              {
                role: "system",
                content: "你是产品运营信息录入助手。你只做结构化信息抽取，不写运营方案，不编造事实，只返回一个合法 json object。"
              },
              {
                role: "user",
                content: attempt === 0 ? buildParsePrompt(text, localResult) : buildRetryParsePrompt(text, localResult)
              }
            ],
            response_format: { type: "json_object" },
            thinking: { type: "disabled" },
            stream: false,
            temperature,
            max_tokens: maxTokens
          },
          parseEnv
        );
        const content = response.choices?.[0]?.message?.content || "";
        return normalizeParseResult(parseJsonContent(content), text, localResult, { source: "ai", model });
      } catch (error) {
        lastError = error;
        if (!/空内容|empty|JSON|json|Unexpected end/i.test(error.message || "")) break;
        await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
      }
    }
  }

  return normalizeParseResult({}, text, localResult, {
    source: "local-fallback",
    fallbackReason: `AI 解析失败，已使用本地规则解析：${lastError?.message || "无有效响应"}`
  });
}
