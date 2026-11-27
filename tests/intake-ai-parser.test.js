import test from "node:test";
import assert from "node:assert/strict";

import { parseIntakeWithAi } from "../src/intake-ai-parser.js";

test("未配置 DeepSeek Key 时使用本地解析结果兜底", async () => {
  const result = await parseIntakeWithAi("这是一段苹果介绍", {
    env: {},
    localResult: {
      parsed: {
        productName: "洛川苹果",
        category: "苹果"
      }
    }
  });

  assert.equal(result.source, "local-fallback");
  assert.equal(result.parsed.productName, "洛川苹果");
  assert.equal(result.parsed.category, "苹果");
  assert.match(result.fallbackReason, /DEEPSEEK_API_KEY/);
});

test("AI 解析会补充本地规则未识别字段并保留本地兜底字段", async () => {
  const calls = [];
  const result = await parseIntakeWithAi("老客经常问能不能开发票，预算大概2000元，适合社区团购。", {
    env: {
      DEEPSEEK_API_KEY: "ds-test",
      DEEPSEEK_MODEL: "deepseek-v4-pro",
      DEEPSEEK_PARSE_MAX_TOKENS: "1200",
      DEEPSEEK_PARSE_TEMPERATURE: "0"
    },
    localResult: {
      parsed: {
        budgetRange: "2000元"
      }
    },
    deepseekClient: async (body) => {
      calls.push(body);
      return {
        choices: [
          {
            message: {
              content: JSON.stringify({
                parsed: {
                  targetAudience: "社区团购客户、老客",
                  salesChannels: "社区团购",
                  customerQuestions: "能不能开发票"
                },
                notes: ["将客服问题和渠道从同一句话中拆分。"],
                fieldConfidence: {
                  targetAudience: "medium",
                  salesChannels: "high",
                  customerQuestions: "high"
                }
              })
            }
          }
        ]
      };
    }
  });

  assert.equal(result.source, "ai");
  assert.equal(result.model, "deepseek-v4-flash");
  assert.equal(result.parsed.budgetRange, "2000元");
  assert.equal(result.parsed.salesChannels, "社区团购");
  assert.equal(result.parsed.customerQuestions, "能不能开发票");
  assert.ok(result.notes.includes("将客服问题和渠道从同一句话中拆分。"));
  assert.equal(calls[0].model, "deepseek-v4-flash");
  assert.equal(calls[0].max_tokens, 1200);
  assert.equal(calls[0].temperature, 0);
  assert.deepEqual(calls[0].thinking, { type: "disabled" });
  assert.equal(calls[0].stream, false);
});

test("AI 解析默认用 Flash，空 JSON 会重试并切换到 Pro", async () => {
  const calls = [];
  const result = await parseIntakeWithAi("云岭古树红茶，适合企业团购，预算3000元。", {
    env: {
      DEEPSEEK_API_KEY: "ds-test",
      DEEPSEEK_PARSE_RETRIES: "0"
    },
    localResult: {
      parsed: {
        productName: "云岭古树红茶"
      }
    },
    deepseekClient: async (body) => {
      calls.push(body);
      if (body.model === "deepseek-v4-flash") {
        return {
          choices: [
            {
              message: {
                content: ""
              }
            }
          ]
        };
      }

      return {
        choices: [
          {
            message: {
              content: JSON.stringify({
                parsed: {
                  category: "古树红茶",
                  targetAudience: "企业团购客户",
                  budgetRange: "3000元"
                },
                fieldConfidence: {
                  category: "medium",
                  targetAudience: "high",
                  budgetRange: "high"
                }
              })
            }
          }
        ]
      };
    }
  });

  assert.equal(result.source, "ai");
  assert.equal(result.model, "deepseek-v4-pro");
  assert.deepEqual(calls.map((call) => call.model), ["deepseek-v4-flash", "deepseek-v4-pro"]);
  assert.equal(result.parsed.productName, "云岭古树红茶");
  assert.equal(result.parsed.targetAudience, "企业团购客户");
});
