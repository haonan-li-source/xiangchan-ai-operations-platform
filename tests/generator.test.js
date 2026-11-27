import test from "node:test";
import assert from "node:assert/strict";

import { flattenPackageText, generateOpsPackage } from "../src/generator.js";
import { sampleCases } from "../src/samples.js";

test("蜂蜜案例一次生成完整运营包", () => {
  const pkg = generateOpsPackage(sampleCases.find((item) => item.id === "honey").form);

  assert.equal(pkg.sections.length, 7);
  assert.equal(pkg.sellingPoints.length, 5);
  assert.equal(pkg.videoScripts.length, 3);
  assert.equal(pkg.faq.length, 10);
  assert.equal(pkg.calendar.length, 7);
  assert.match(pkg.positioning, /秦岭百花蜜|产地真实感|家庭常备/);
  assert.equal(pkg.meta.confidenceLabel, "高置信度");
});

test("苹果案例在卖点偏弱时仍给出非泛化角度", () => {
  const pkg = generateOpsPackage(sampleCases.find((item) => item.id === "apple").form);
  const text = flattenPackageText(pkg);

  assert.match(pkg.positioning, /家庭果盘与办公室分享/);
  assert.match(text, /洛川县|办公室分享|家庭果盘/);
  assert.doesNotMatch(text, /高品质水果一键热销/);
});

test("高客单杂粮礼盒不走低价路线", () => {
  const pkg = generateOpsPackage(sampleCases.find((item) => item.id === "grains").form);
  const coreText = [
    pkg.positioning,
    pkg.detailPage.subtitle,
    ...pkg.detailPage.modules.map((item) => item.body),
    ...pkg.faq.map((item) => item.answer)
  ].join("\n");

  assert.match(pkg.positioning, /节礼品质与体面表达/);
  assert.match(coreText, /礼赠|体面感|礼盒/);
  assert.doesNotMatch(coreText, /便宜|秒杀/);
  assert.ok(pkg.calendar.some((item) => item.angle.includes("不走散装比价路线")));
});

test("缺少产地和溯源时自动降级并提示待人工确认", () => {
  const pkg = generateOpsPackage({
    productName: "试吃装苹果",
    category: "苹果",
    origin: "",
    targetAudience: "社区用户",
    priceRange: "39元/箱",
    salesChannels: "微信社群",
    existingSellingPoints: "新鲜采摘",
    shelfLife: "7天",
    traceability: "",
    currentPackaging: "",
    currentSalesProblems: "",
    competitorInfo: "",
    seasonality: ""
  });

  const text = flattenPackageText(pkg);
  assert.match(text, /待人工确认/);
  assert.ok(pkg.riskNotes.some((note) => note.includes("产地缺失")));
  assert.ok(pkg.riskNotes.some((note) => note.includes("未提供认证或溯源信息")));
});

test("夸大宣传会被清洗并记录风险", () => {
  const pkg = generateOpsPackage({
    productName: "冠军蜂蜜",
    category: "蜂蜜",
    origin: "某地",
    targetAudience: "家庭",
    priceRange: "88元",
    salesChannels: "微信社群",
    existingSellingPoints: "国家级第一，100%治愈，官方指定",
    shelfLife: "12个月",
    traceability: "",
    currentPackaging: "",
    currentSalesProblems: "",
    competitorInfo: "",
    seasonality: ""
  });

  const customerFacingText = [
    pkg.positioning,
    pkg.slogan,
    ...pkg.sellingPoints,
    pkg.detailPage.subtitle,
    ...pkg.detailPage.modules.map((item) => item.body),
    ...pkg.faq.map((item) => item.answer)
  ].join("\n");

  assert.ok(pkg.meta.removedClaims.length > 0);
  assert.doesNotMatch(customerFacingText, /100%|国家级|第一|官方指定|治愈/);
  assert.match(pkg.faq[3].answer, /待人工确认/);
});

test("极少输入时仍给出最小输出和低置信度", () => {
  const pkg = generateOpsPackage({
    productName: "",
    category: "杂粮",
    origin: "",
    targetAudience: "",
    priceRange: "",
    salesChannels: "",
    existingSellingPoints: "",
    shelfLife: "",
    traceability: "",
    currentPackaging: "",
    currentSalesProblems: "",
    competitorInfo: "",
    seasonality: ""
  });

  assert.equal(pkg.sections.length, 7);
  assert.equal(pkg.meta.confidenceLabel, "低置信度");
  assert.ok(pkg.riskNotes.some((note) => note.includes("当前输入较少")));
});
