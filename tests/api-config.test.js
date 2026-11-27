import test from "node:test";
import assert from "node:assert/strict";

import { loadApiConfig } from "../src/api-config.js";

test("未提供本地密钥文件时使用安全默认配置", async () => {
  const config = await loadApiConfig({});

  assert.equal(config.DEEPSEEK_MODEL, "deepseek-v4-pro");
  assert.equal(config.DEEPSEEK_BASE_URL, "https://api.deepseek.com");
  assert.equal(config.DEEPSEEK_FALLBACK_MODELS, "");
  assert.equal(Number(config.DEEPSEEK_TIMEOUT_MS), 240000);
  assert.equal(Number(config.DEEPSEEK_MAX_TOKENS), 4500);
  assert.equal(Number(config.DEEPSEEK_TEMPERATURE), 0.2);
  assert.equal(Number(config.DEEPSEEK_RETRIES), 1);
  assert.equal(Number(config.DEEPSEEK_PROGRESS_INTERVAL_MS), 10000);
  assert.equal(config.DEEPSEEK_PARSE_MODEL, "deepseek-v4-flash");
  assert.deepEqual([].concat(config.DEEPSEEK_PARSE_FALLBACK_MODELS), ["deepseek-v4-pro"]);
  assert.equal(Number(config.DEEPSEEK_PARSE_RETRIES), 2);
  assert.equal(Number(config.DEEPSEEK_PARSE_TIMEOUT_MS), 90000);
  assert.equal(Number(config.DEEPSEEK_PARSE_MAX_TOKENS), 2200);
  assert.equal(Number(config.DEEPSEEK_PARSE_TEMPERATURE), 0.1);
  assert.equal(Number(config.TAVILY_TIMEOUT_MS), 20000);
  assert.equal(config.HOST, "127.0.0.1");
  assert.equal(Number(config.PORT), 4173);
  assert.equal(config.configSource, "environment");
});

test("环境变量优先级高于配置文件", async () => {
  const config = await loadApiConfig({
    DEEPSEEK_API_KEY: "env-deepseek",
    TAVILY_API_KEY: "env-tavily",
    DEEPSEEK_BASE_URL: "https://example.test",
    DEEPSEEK_MODEL: "deepseek-v4-flash",
    DEEPSEEK_FALLBACK_MODELS: "deepseek-chat",
    DEEPSEEK_TIMEOUT_MS: "90000",
    DEEPSEEK_MAX_TOKENS: "3000",
    DEEPSEEK_TEMPERATURE: "0.1",
    DEEPSEEK_RETRIES: "2",
    DEEPSEEK_PROGRESS_INTERVAL_MS: "5000",
    DEEPSEEK_PARSE_MODEL: "deepseek-v4-flash",
    DEEPSEEK_PARSE_FALLBACK_MODELS: "deepseek-v4-pro,deepseek-chat",
    DEEPSEEK_PARSE_RETRIES: "3",
    DEEPSEEK_PARSE_TIMEOUT_MS: "60000",
    DEEPSEEK_PARSE_MAX_TOKENS: "1500",
    DEEPSEEK_PARSE_TEMPERATURE: "0",
    TAVILY_TIMEOUT_MS: "10000",
    HOST: "0.0.0.0",
    PORT: "5173"
  });

  assert.equal(config.DEEPSEEK_API_KEY, "env-deepseek");
  assert.equal(config.TAVILY_API_KEY, "env-tavily");
  assert.equal(config.DEEPSEEK_BASE_URL, "https://example.test");
  assert.equal(config.DEEPSEEK_MODEL, "deepseek-v4-flash");
  assert.equal(config.DEEPSEEK_FALLBACK_MODELS, "deepseek-chat");
  assert.equal(config.DEEPSEEK_TIMEOUT_MS, "90000");
  assert.equal(config.DEEPSEEK_MAX_TOKENS, "3000");
  assert.equal(config.DEEPSEEK_TEMPERATURE, "0.1");
  assert.equal(config.DEEPSEEK_RETRIES, "2");
  assert.equal(config.DEEPSEEK_PROGRESS_INTERVAL_MS, "5000");
  assert.equal(config.DEEPSEEK_PARSE_MODEL, "deepseek-v4-flash");
  assert.equal(config.DEEPSEEK_PARSE_FALLBACK_MODELS, "deepseek-v4-pro,deepseek-chat");
  assert.equal(config.DEEPSEEK_PARSE_RETRIES, "3");
  assert.equal(config.DEEPSEEK_PARSE_TIMEOUT_MS, "60000");
  assert.equal(config.DEEPSEEK_PARSE_MAX_TOKENS, "1500");
  assert.equal(config.DEEPSEEK_PARSE_TEMPERATURE, "0");
  assert.equal(config.TAVILY_TIMEOUT_MS, "10000");
  assert.equal(config.HOST, "0.0.0.0");
  assert.equal(config.PORT, "5173");
});
