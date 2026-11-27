import { readFile } from "node:fs/promises";

import {
  DEFAULT_DEEPSEEK_BASE_URL,
  DEFAULT_DEEPSEEK_MAX_TOKENS,
  DEFAULT_DEEPSEEK_RETRIES,
  DEFAULT_DEEPSEEK_PROGRESS_INTERVAL_MS,
  DEFAULT_DEEPSEEK_TEMPERATURE,
  DEFAULT_DEEPSEEK_TIMEOUT_MS,
  DEFAULT_MODEL,
  DEFAULT_PARSE_FALLBACK_MODELS,
  DEFAULT_PARSE_MAX_TOKENS,
  DEFAULT_PARSE_MODEL,
  DEFAULT_PARSE_RETRIES,
  DEFAULT_PARSE_TEMPERATURE,
  DEFAULT_PARSE_TIMEOUT_MS,
  DEFAULT_TAVILY_TIMEOUT_MS
} from "./ai-workflow.js";

const CONFIG_URL = new URL("../config/api.local.json", import.meta.url);

function normalizeConfig(rawConfig = {}) {
  const config = rawConfig.api || rawConfig;
  return {
    DEEPSEEK_API_KEY: config.deepseekApiKey || config.DEEPSEEK_API_KEY || "",
    TAVILY_API_KEY: config.tavilyApiKey || config.TAVILY_API_KEY || "",
    DEEPSEEK_BASE_URL: config.deepseekBaseUrl || config.DEEPSEEK_BASE_URL || "",
    DEEPSEEK_MODEL: config.deepseekModel || config.DEEPSEEK_MODEL || DEFAULT_MODEL,
    DEEPSEEK_FALLBACK_MODELS: config.deepseekFallbackModels || config.DEEPSEEK_FALLBACK_MODELS || "",
    DEEPSEEK_TIMEOUT_MS: config.deepseekTimeoutMs || config.DEEPSEEK_TIMEOUT_MS || "",
    DEEPSEEK_MAX_TOKENS: config.deepseekMaxTokens || config.DEEPSEEK_MAX_TOKENS || "",
    DEEPSEEK_TEMPERATURE: config.deepseekTemperature ?? config.DEEPSEEK_TEMPERATURE ?? "",
    DEEPSEEK_RETRIES: config.deepseekRetries ?? config.DEEPSEEK_RETRIES ?? "",
    DEEPSEEK_PROGRESS_INTERVAL_MS: config.deepseekProgressIntervalMs || config.DEEPSEEK_PROGRESS_INTERVAL_MS || "",
    DEEPSEEK_PARSE_MODEL: config.deepseekParseModel || config.DEEPSEEK_PARSE_MODEL || "",
    DEEPSEEK_PARSE_FALLBACK_MODELS: config.deepseekParseFallbackModels || config.DEEPSEEK_PARSE_FALLBACK_MODELS || "",
    DEEPSEEK_PARSE_RETRIES: config.deepseekParseRetries ?? config.DEEPSEEK_PARSE_RETRIES ?? "",
    DEEPSEEK_PARSE_TIMEOUT_MS: config.deepseekParseTimeoutMs || config.DEEPSEEK_PARSE_TIMEOUT_MS || "",
    DEEPSEEK_PARSE_MAX_TOKENS: config.deepseekParseMaxTokens || config.DEEPSEEK_PARSE_MAX_TOKENS || "",
    DEEPSEEK_PARSE_TEMPERATURE: config.deepseekParseTemperature ?? config.DEEPSEEK_PARSE_TEMPERATURE ?? "",
    TAVILY_TIMEOUT_MS: config.tavilyTimeoutMs || config.TAVILY_TIMEOUT_MS || "",
    PORT: config.port || config.PORT || "",
    HOST: config.host || config.HOST || ""
  };
}

export async function loadApiConfig(processEnv = process.env) {
  let fileConfig = {};
  let configSource = "environment";

  try {
    const raw = await readFile(CONFIG_URL, "utf8");
    fileConfig = normalizeConfig(JSON.parse(raw));
    configSource = "config/api.local.json";
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.warn(`API 配置文件读取失败：${error.message}`);
    }
  }

  return {
    ...fileConfig,
    DEEPSEEK_API_KEY: processEnv.DEEPSEEK_API_KEY || fileConfig.DEEPSEEK_API_KEY || "",
    TAVILY_API_KEY: processEnv.TAVILY_API_KEY || fileConfig.TAVILY_API_KEY || "",
    DEEPSEEK_BASE_URL: processEnv.DEEPSEEK_BASE_URL || fileConfig.DEEPSEEK_BASE_URL || DEFAULT_DEEPSEEK_BASE_URL,
    DEEPSEEK_MODEL: processEnv.DEEPSEEK_MODEL || fileConfig.DEEPSEEK_MODEL || DEFAULT_MODEL,
    DEEPSEEK_FALLBACK_MODELS: processEnv.DEEPSEEK_FALLBACK_MODELS || fileConfig.DEEPSEEK_FALLBACK_MODELS || "",
    DEEPSEEK_TIMEOUT_MS: processEnv.DEEPSEEK_TIMEOUT_MS || fileConfig.DEEPSEEK_TIMEOUT_MS || DEFAULT_DEEPSEEK_TIMEOUT_MS,
    DEEPSEEK_MAX_TOKENS: processEnv.DEEPSEEK_MAX_TOKENS || fileConfig.DEEPSEEK_MAX_TOKENS || DEFAULT_DEEPSEEK_MAX_TOKENS,
    DEEPSEEK_TEMPERATURE: processEnv.DEEPSEEK_TEMPERATURE || fileConfig.DEEPSEEK_TEMPERATURE || DEFAULT_DEEPSEEK_TEMPERATURE,
    DEEPSEEK_RETRIES: processEnv.DEEPSEEK_RETRIES || fileConfig.DEEPSEEK_RETRIES || DEFAULT_DEEPSEEK_RETRIES,
    DEEPSEEK_PROGRESS_INTERVAL_MS: processEnv.DEEPSEEK_PROGRESS_INTERVAL_MS || fileConfig.DEEPSEEK_PROGRESS_INTERVAL_MS || DEFAULT_DEEPSEEK_PROGRESS_INTERVAL_MS,
    DEEPSEEK_PARSE_MODEL: processEnv.DEEPSEEK_PARSE_MODEL || fileConfig.DEEPSEEK_PARSE_MODEL || DEFAULT_PARSE_MODEL,
    DEEPSEEK_PARSE_FALLBACK_MODELS: processEnv.DEEPSEEK_PARSE_FALLBACK_MODELS || fileConfig.DEEPSEEK_PARSE_FALLBACK_MODELS || DEFAULT_PARSE_FALLBACK_MODELS,
    DEEPSEEK_PARSE_RETRIES: processEnv.DEEPSEEK_PARSE_RETRIES || fileConfig.DEEPSEEK_PARSE_RETRIES || DEFAULT_PARSE_RETRIES,
    DEEPSEEK_PARSE_TIMEOUT_MS: processEnv.DEEPSEEK_PARSE_TIMEOUT_MS || fileConfig.DEEPSEEK_PARSE_TIMEOUT_MS || DEFAULT_PARSE_TIMEOUT_MS,
    DEEPSEEK_PARSE_MAX_TOKENS: processEnv.DEEPSEEK_PARSE_MAX_TOKENS || fileConfig.DEEPSEEK_PARSE_MAX_TOKENS || DEFAULT_PARSE_MAX_TOKENS,
    DEEPSEEK_PARSE_TEMPERATURE: processEnv.DEEPSEEK_PARSE_TEMPERATURE || fileConfig.DEEPSEEK_PARSE_TEMPERATURE || DEFAULT_PARSE_TEMPERATURE,
    TAVILY_TIMEOUT_MS: processEnv.TAVILY_TIMEOUT_MS || fileConfig.TAVILY_TIMEOUT_MS || DEFAULT_TAVILY_TIMEOUT_MS,
    PORT: processEnv.PORT || fileConfig.PORT || 4173,
    HOST: processEnv.HOST || fileConfig.HOST || "127.0.0.1",
    configSource
  };
}
