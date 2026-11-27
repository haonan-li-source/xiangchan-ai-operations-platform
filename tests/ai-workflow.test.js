import test from "node:test";
import assert from "node:assert/strict";

import { flattenPackageText } from "../src/generator.js";
import { generateEnhancedOpsPackage } from "../src/ai-workflow.js";
import { sampleCases } from "../src/samples.js";

const fixedNow = () => new Date("2026-05-29T08:00:00.000Z");

function createRecordSink() {
  const records = [];
  return {
    records,
    writer: async (record) => {
      records.push(record);
      return `/tmp/${record.recordId}.json`;
    }
  };
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

test("缺少 API Key 时返回离线兜底结果", async () => {
  const sink = createRecordSink();
  const result = await generateEnhancedOpsPackage(sampleCases[0].form, {
    env: {},
    now: fixedNow,
    recordId: "run-test-missing-key",
    recordWriter: sink.writer
  });

  assert.equal(result.type, "fallback");
  assert.equal(result.package.meta.source, "offline-fallback");
  assert.match(result.package.meta.fallbackReason, /DEEPSEEK_API_KEY/);
  assert.equal(result.package.sections.length, 7);
  assert.equal(sink.records.length, 1);
});

test("Tavily 或 DeepSeek 异常时回退模板", async () => {
  const sink = createRecordSink();
  const result = await generateEnhancedOpsPackage(sampleCases[0].form, {
    env: {
      DEEPSEEK_API_KEY: "ds-test",
      TAVILY_API_KEY: "tvly-test"
    },
    now: fixedNow,
    recordId: "run-test-provider-error",
    recordWriter: sink.writer,
    deepseekClient: async () => ({ choices: [] }),
    tavilyClient: async () => {
      throw new Error("检索服务超时");
    }
  });

  assert.equal(result.type, "fallback");
  assert.equal(result.package.meta.source, "offline-fallback");
  assert.match(result.package.meta.fallbackReason, /检索服务超时/);
});

test("DeepSeek 非 JSON 输出时回退模板", async () => {
  const sink = createRecordSink();
  const result = await generateEnhancedOpsPackage(sampleCases[0].form, {
    env: {
      DEEPSEEK_API_KEY: "ds-test",
      TAVILY_API_KEY: "tvly-test"
    },
    now: fixedNow,
    recordId: "run-test-invalid-json",
    recordWriter: sink.writer,
    deepseekClient: async () => ({
      choices: [
        {
          message: {
            role: "assistant",
            content: "这不是 JSON"
          }
        }
      ]
    }),
    tavilyClient: async () => [
      {
        title: "官方产业资料",
        url: "https://example.gov.cn/article",
        content: "公开资料摘要"
      }
    ]
  });

  assert.equal(result.type, "fallback");
  assert.match(result.package.meta.fallbackReason, /JSON/);
});

test("DeepSeek 支持备用模型和可调生成参数", async () => {
  const sink = createRecordSink();
  const calls = [];
  const result = await generateEnhancedOpsPackage(sampleCases[0].form, {
    env: {
      DEEPSEEK_API_KEY: "ds-test",
      TAVILY_API_KEY: "tvly-test",
      DEEPSEEK_MODEL: "deepseek-v4-pro",
      DEEPSEEK_FALLBACK_MODELS: "deepseek-chat",
      DEEPSEEK_MAX_TOKENS: "3200",
      DEEPSEEK_TEMPERATURE: "0.1"
    },
    now: fixedNow,
    recordId: "run-test-model-fallback",
    recordWriter: sink.writer,
    deepseekClient: async (body) => {
      calls.push(body);
      if (body.model === "deepseek-v4-pro") {
        throw new Error("The operation was aborted due to timeout");
      }
      return {
        choices: [
          {
            message: {
              content: JSON.stringify({
                positioning: "围绕真实产地和礼赠场景生成运营建议",
                slogan: "源产清楚，送礼体面",
                sellingPoints: ["源产地表达清楚", "适合家庭常备"],
                diagnosis: [{ title: "输入判断", finding: "产品事实较完整。", evidenceRefs: ["S1"], confidence: "中置信度" }],
                recommendations: [{ area: "内容", recommendation: "先做产地短视频。", reason: "能降低理解成本。", risk: "素材需人工核验。" }]
              })
            }
          }
        ]
      };
    },
    tavilyClient: async () => [
      {
        title: "官方产业资料",
        url: "https://example.gov.cn/article",
        content: "公开资料摘要"
      }
    ]
  });

  assert.equal(result.type, "result");
  assert.equal(result.package.meta.model, "deepseek-chat");
  assert.deepEqual(calls.map((call) => call.model), ["deepseek-v4-pro", "deepseek-chat"]);
  assert.equal(calls[0].max_tokens, 3200);
  assert.equal(calls[0].temperature, 0.1);
  assert.deepEqual(calls[0].thinking, { type: "disabled" });
  assert.equal(calls[0].stream, false);
  assert.equal(result.package.sellingPoints.length, 5);
});

test("DeepSeek JSON 输出空内容时会自动重试", async () => {
  const sink = createRecordSink();
  const calls = [];
  const result = await generateEnhancedOpsPackage(sampleCases[0].form, {
    env: {
      DEEPSEEK_API_KEY: "ds-test",
      TAVILY_API_KEY: "tvly-test",
      DEEPSEEK_MODEL: "deepseek-v4-pro",
      DEEPSEEK_RETRIES: "1"
    },
    now: fixedNow,
    recordId: "run-test-empty-json-retry",
    recordWriter: sink.writer,
    deepseekClient: async (body) => {
      calls.push(body);
      if (calls.length === 1) {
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
                positioning: "以源产地和礼赠场景做标准化运营",
                slogan: "源产清楚，送礼省心",
                sellingPoints: ["源产地清楚", "礼盒规格明确"],
                diagnosis: [{ title: "资料判断", finding: "已结合公开资料。", evidenceRefs: ["S1"], confidence: "中置信度" }],
                recommendations: [{ area: "内容", recommendation: "先做产地和规格说明。", reason: "降低首次理解成本。", risk: "批次信息需复核。" }]
              })
            }
          }
        ]
      };
    },
    tavilyClient: async () => [
      {
        title: "官方产业资料",
        url: "https://example.gov.cn/article",
        content: "公开资料摘要"
      }
    ]
  });

  assert.equal(result.type, "result");
  assert.equal(result.package.meta.model, "deepseek-v4-pro");
  assert.equal(calls.length, 2);
  assert.match(calls[1].messages[1].content, /上一轮返回为空/);
});

test("模型分析等待期间会发送可见进度", async () => {
  const sink = createRecordSink();
  const result = await generateEnhancedOpsPackage(sampleCases[0].form, {
    env: {
      DEEPSEEK_API_KEY: "ds-test",
      TAVILY_API_KEY: "tvly-test",
      DEEPSEEK_MODEL: "deepseek-v4-pro",
      DEEPSEEK_TIMEOUT_MS: "300000",
      DEEPSEEK_RETRIES: "1"
    },
    now: fixedNow,
    recordId: "run-test-analyze-progress",
    recordWriter: sink.writer,
    progressIntervalMs: 5,
    deepseekClient: async () => {
      await delay(20);
      return {
        choices: [
          {
            message: {
              content: JSON.stringify({
                positioning: "以源产地和礼赠场景做标准化运营",
                slogan: "源产清楚，送礼省心",
                sellingPoints: ["源产地清楚", "礼盒规格明确"],
                diagnosis: [{ title: "资料判断", finding: "已结合公开资料。", evidenceRefs: ["S1"], confidence: "中置信度" }],
                recommendations: [{ area: "内容", recommendation: "先做产地和规格说明。", reason: "降低首次理解成本。", risk: "批次信息需复核。" }]
              })
            }
          }
        ]
      };
    },
    tavilyClient: async () => [
      {
        title: "官方产业资料",
        url: "https://example.gov.cn/article",
        content: "公开资料摘要"
      }
    ]
  });

  const analyzeEvents = result.events.filter((event) => event.type === "step" && event.step === "analyze" && event.status === "running");
  assert.ok(analyzeEvents.length >= 2);
  assert.ok(analyzeEvents.some((event) => /当前模型 deepseek-v4-pro/.test(event.detail)));
  assert.ok(analyzeEvents.some((event) => /已等待 0\/300 秒/.test(event.detail)));
  assert.ok(analyzeEvents.some((event) => /自动重试或切换备用模型/.test(event.detail)));
});

test("模型输出含风险表达时会被二次清洗", async () => {
  const sink = createRecordSink();
  const result = await generateEnhancedOpsPackage(sampleCases[0].form, {
    env: {
      DEEPSEEK_API_KEY: "ds-test",
      TAVILY_API_KEY: "tvly-test"
    },
    now: fixedNow,
    recordId: "run-test-risk-clean",
    recordWriter: sink.writer,
    deepseekClient: async () => ({
      choices: [
        {
          message: {
            role: "assistant",
            content: JSON.stringify({
              positioning: "国家级第一蜂蜜，100%治愈家庭困扰",
              slogan: "官方指定顶级好蜜",
              sellingPoints: ["第一好喝", "源产地真实", "适合礼赠", "支持溯源", "客服统一"],
              diagnosis: [
                {
                  title: "产业资料",
                  finding: "参考公开资料形成判断。",
                  evidenceRefs: ["S1"],
                  confidence: "中置信度"
                }
              ],
              recommendations: [
                {
                  area: "合规表达",
                  recommendation: "避免疗效和排名表达。",
                  reason: "食品类产品不应宣传治愈效果。",
                  risk: "上线前复核资质。"
                }
              ]
            })
          }
        }
      ]
    }),
    tavilyClient: async () => [
      {
        title: "官方产业资料",
        url: "https://example.gov.cn/article",
        content: "公开资料摘要"
      }
    ]
  });

  assert.equal(result.type, "result");
  assert.equal(result.package.meta.source, "ai");
  assert.ok(result.package.meta.removedClaims.length > 0);
  assert.doesNotMatch(flattenPackageText(result.package), /100%|国家级|第一|官方指定|治愈|顶级/);
  assert.equal(result.package.sources[0].id, "S1");
});

test("生成记录不保存密钥或原始模型响应", async () => {
  const sink = createRecordSink();
  await generateEnhancedOpsPackage(sampleCases[0].form, {
    env: {
      DEEPSEEK_API_KEY: "ds-secret-value",
      TAVILY_API_KEY: "tvly-secret-value"
    },
    now: fixedNow,
    recordId: "run-test-record-safe",
    recordWriter: sink.writer,
    deepseekClient: async () => {
      throw new Error("模拟失败");
    },
    tavilyClient: async () => []
  });

  const saved = JSON.stringify(sink.records[0]);
  assert.doesNotMatch(saved, /ds-secret-value|tvly-secret-value/);
  assert.doesNotMatch(saved, /rawResponse|prompt|messages|tool_calls/);
});
