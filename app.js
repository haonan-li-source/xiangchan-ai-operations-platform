import { generateOpsPackage } from "./src/generator.js";
import {
  aiArchitecture,
  challengeAlignment,
  publicReferenceCase,
  publicReferenceCases,
  scoringCriteria,
  validationPlan
} from "./src/public-reference.js";
import { demoInputNotice, sampleCases } from "./src/samples.js";

const form = document.querySelector("#intake-form");
const sampleList = document.querySelector("#sample-list");
const outputRoot = document.querySelector("#output-root");
const confidenceTag = document.querySelector("#confidence-tag");
const readinessTag = document.querySelector("#readiness-tag");
const auditList = document.querySelector("#audit-list");
const validationList = document.querySelector("#validation-list");
const workflowList = document.querySelector("#workflow-list");
const serviceLoopList = document.querySelector("#service-loop");
const referenceNote = document.querySelector("#reference-note");
const referenceCaseTabs = document.querySelector("#reference-case-tabs");
const referenceFacts = document.querySelector("#reference-facts");
const referenceInterpretation = document.querySelector("#reference-interpretation");
const demoInputNoticeRoot = document.querySelector("#demo-input-notice");
const economicsList = document.querySelector("#economics-list");
const competitionList = document.querySelector("#competition-list");
const resourceList = document.querySelector("#resource-list");
const challengeAlignmentRoot = document.querySelector("#challenge-alignment");
const aiArchitectureRoot = document.querySelector("#ai-architecture");
const validationPlanRoot = document.querySelector("#validation-plan");
const scoringCriteriaRoot = document.querySelector("#scoring-criteria");
const fillDefaultButton = document.querySelector("#fill-default");
const clearButton = document.querySelector("#clear-form");
const offlineGenerateButton = document.querySelector("#offline-generate");
const aiGenerateButton = document.querySelector("#ai-generate");
const generationStatusRoot = document.querySelector("#generation-status");
const apiHealthRoot = document.querySelector("#api-health");
const sidebarLinks = document.querySelectorAll(".sidebar-link[href^='#']");
const pageLinks = document.querySelectorAll("a[href^='#']");
const contentPages = document.querySelectorAll(".content-page");
const aiConsoleRoot = document.querySelector(".ai-console");
const aiCurrentTitle = document.querySelector("#ai-current-title");
const aiCurrentDetail = document.querySelector("#ai-current-detail");
const aiProgressFill = document.querySelector("#ai-progress-fill");
const aiProgressText = document.querySelector("#ai-progress-text");
const aiProgressState = document.querySelector("#ai-progress-state");
const aiActivityLogRoot = document.querySelector("#ai-activity-log");
const smartIntakeText = document.querySelector("#smart-intake-text");
const parseIntakeButton = document.querySelector("#parse-intake");
const applyIntakeButton = document.querySelector("#apply-intake");
const clearSmartIntakeButton = document.querySelector("#clear-smart-intake");
const fillSmartDemoButton = document.querySelector("#fill-smart-demo");
const smartIntakeReportRoot = document.querySelector("#smart-intake-report");

let activeReferenceCaseId = publicReferenceCases[0].id;

const fieldNames = [
  "productName",
  "category",
  "origin",
  "targetAudience",
  "priceRange",
  "salesChannels",
  "existingSellingPoints",
  "shelfLife",
  "traceability",
  "currentPackaging",
  "currentSalesProblems",
  "competitorInfo",
  "seasonality",
  "skuSpec",
  "supplyCapacity",
  "costMargin",
  "logistics",
  "promotionGoal",
  "budgetRange",
  "campaignWindow",
  "materialAssets",
  "customerQuestions",
  "complianceConstraints",
  "intakeExtraNotes",
  "operatorRole"
];

const fieldLabels = {
  productName: "产品名称",
  category: "品类",
  origin: "产地",
  targetAudience: "目标客户",
  priceRange: "价格带",
  salesChannels: "销售渠道",
  existingSellingPoints: "现有卖点",
  shelfLife: "保质期",
  traceability: "认证/溯源",
  currentPackaging: "当前包装",
  currentSalesProblems: "现有销售问题",
  competitorInfo: "竞品信息",
  seasonality: "季节性说明",
  skuSpec: "规格/组合",
  supplyCapacity: "库存或供货能力",
  costMargin: "成本或毛利区间",
  logistics: "物流发货能力",
  promotionGoal: "推广目标",
  budgetRange: "预算区间",
  campaignWindow: "活动窗口",
  materialAssets: "可用素材",
  customerQuestions: "客服高频问题",
  complianceConstraints: "合规约束",
  intakeExtraNotes: "额外信息",
  operatorRole: "使用角色"
};

const generationSteps = [
  { step: "validate", label: "输入校验", work: "读取表单字段，空字段按暂未提供处理，并记录待补信息。" },
  { step: "retrieve", label: "检索资料", work: "调用 Tavily 检索公开产业、竞品、平台规则和合规资料。" },
  { step: "analyze", label: "模型分析", work: "显示当前模型、轮次、等待时长和自动重试/切换状态。" },
  { step: "review", label: "风险复核", work: "校验 JSON 结构，清洗绝对化、疗效、背书等风险表达。" },
  { step: "complete", label: "生成完成", work: "保存本次生成记录，并把运营包输出到结果页面。" }
];

let generationState = generationSteps.map((item) => ({
  ...item,
  status: "pending",
  detail: "等待执行"
}));
let aiActivityLog = [];
let latestSmartIntake = null;
let latestRenderedPackage = null;

function getFormData() {
  return Object.fromEntries(fieldNames.map((name) => [name, form.elements[name].value]));
}

function setFormData(data) {
  fieldNames.forEach((name) => {
    form.elements[name].value = data[name] || "";
  });
}

function cleanText(value) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .replace(/[，,、]{2,}/g, "、")
    .trim();
}

function mergeValue(current, nextValue) {
  const next = cleanText(nextValue);
  if (!next) return cleanText(current);
  const existing = cleanText(current);
  if (!existing) return next;
  if (existing.includes(next)) return existing;
  return `${existing}；${next}`;
}

function splitSmartSegments(text) {
  return String(text || "")
    .replace(/\n+/g, "。")
    .split(/[。；;！!？?\n]/)
    .map(cleanText)
    .filter(Boolean);
}

function extractAfterLabels(segment, labels) {
  const labelPattern = labels.join("|");
  const match = segment.match(new RegExp(`(?:${labelPattern})[:：是为]?\\s*([^。；;]+)`));
  return match ? cleanText(match[1]) : "";
}

function extractByRegex(text, regex) {
  const match = text.match(regex);
  return match ? cleanText(match[1] || match[0]) : "";
}

function addParsedValue(parsed, field, value) {
  parsed[field] = mergeValue(parsed[field], value);
}

function extractOriginValue(segment) {
  const match = segment.match(/(?:产地(?:在|是|为|[:：])|来自|源自|位于|基地(?:在|是|为|[:：]))\s*([^，,。；;！!？?]+)/);
  if (!match) return "";
  return cleanText(match[1].replace(/(?:但|不过|目前|现在|支持|可查询|品牌).*$/, ""));
}

function parseSmartIntake(text) {
  const normalized = cleanText(text);
  const segments = splitSmartSegments(text);
  const parsed = {};
  const matchedSegments = new Set();

  const fieldRules = [
    { field: "productName", labels: ["产品名称", "产品名", "单品", "这款产品", "这款"], keywords: ["叫", "名为"] },
    { field: "category", labels: ["品类", "类别", "类型"], keywords: ["蜂蜜", "苹果", "杂粮", "礼盒", "茶叶", "食用菌", "水果", "农产品"] },
    { field: "origin", labels: ["产地", "来自", "位于", "基地"], keywords: ["省", "市", "县", "区", "镇", "村"] },
    { field: "targetAudience", labels: ["目标客户", "目标人群", "面向", "适合", "主要客户"], keywords: ["家庭", "客户", "人群", "企业", "老客", "采购"] },
    { field: "priceRange", labels: ["价格", "价格带", "售价", "客单价"], keywords: ["元", "¥", "￥"] },
    { field: "salesChannels", labels: ["销售渠道", "渠道", "通过", "平台"], keywords: ["抖音", "微信", "社群", "团购", "直播", "电商", "私域", "淘宝", "京东"] },
    { field: "existingSellingPoints", labels: ["卖点", "优势", "特点", "亮点"], keywords: ["支持", "统一", "真实", "口感", "原蜜", "新鲜", "溯源"] },
    { field: "shelfLife", labels: ["保质期", "保存期"], keywords: ["个月", "天", "冷藏", "常温"] },
    { field: "traceability", labels: ["认证", "溯源", "资质", "台账"], keywords: ["溯源码", "批次", "认证", "台账", "检测"] },
    { field: "currentPackaging", labels: ["包装", "当前包装", "礼盒", "外箱"], keywords: ["瓶", "盒", "箱", "袋", "玻璃", "防震", "礼盒"] },
    { field: "currentSalesProblems", labels: ["销售问题", "痛点", "问题", "困难", "现状"], keywords: ["缺少", "不稳定", "重复", "依靠", "弱", "低价"] },
    { field: "competitorInfo", labels: ["竞品", "对手", "同价位"], keywords: ["竞品", "同价位", "品牌", "低价", "成熟"] },
    { field: "seasonality", labels: ["季节", "季节性", "节点"], keywords: ["春", "夏", "秋", "冬", "中秋", "春节", "端午", "节前"] },
    { field: "skuSpec", labels: ["规格", "组合", "SKU"], keywords: ["500g", "kg", "单瓶", "双瓶", "组合", "定制"] },
    { field: "supplyCapacity", labels: ["库存", "供货", "产能", "补货"], keywords: ["供货", "库存", "补货", "瓶", "箱", "盒", "周期"] },
    { field: "costMargin", labels: ["成本", "毛利", "利润"], keywords: ["成本", "毛利", "%", "测算"] },
    { field: "logistics", labels: ["物流", "发货", "快递", "售后"], keywords: ["发货", "快递", "破损", "补发", "包邮", "时效"] },
    { field: "promotionGoal", labels: ["推广目标", "目标", "验证"], keywords: ["验证", "咨询率", "加微", "复购", "询盘", "放量"] },
    { field: "budgetRange", labels: ["预算", "投流"], keywords: ["预算", "投流", "拍摄", "元"] },
    { field: "campaignWindow", labels: ["活动窗口", "活动时间", "推广窗口"], keywords: ["前", "天", "预热", "节点", "采收季"] },
    { field: "materialAssets", labels: ["素材", "可用素材", "资料"], keywords: ["照片", "视频", "截图", "实拍", "报告"] },
    { field: "customerQuestions", labels: ["客服问题", "高频问题", "常问"], keywords: ["怎么", "是否", "能否", "如何", "发票", "儿童", "孕妇"] },
    { field: "complianceConstraints", labels: ["合规", "约束", "不能", "不宣传"], keywords: ["不宣传", "不能", "不得", "疗效", "治愈", "背书", "承诺"] }
  ];

  addParsedValue(parsed, "productName", extractByRegex(normalized, /(?:一款|产品名称[:：]?|产品名[:：]?|单品[:：]?)([^，。；;！!？?\s]{2,28})/));
  addParsedValue(parsed, "origin", extractOriginValue(normalized));

  for (const segment of segments) {
    for (const rule of fieldRules) {
      const labelValue = rule.field === "origin" ? extractOriginValue(segment) : extractAfterLabels(segment, rule.labels);
      const hasKeyword = rule.keywords?.some((keyword) => segment.includes(keyword));
      const shouldUseKeyword =
        rule.field === "category"
          ? hasKeyword && (/属于|品类|类别|类型/.test(segment) || segment.length <= 12)
          : rule.field === "origin"
            ? hasKeyword && /产地|来自|位于|基地/.test(segment)
          : hasKeyword;
      if (labelValue || hasKeyword) {
        if (!labelValue && !shouldUseKeyword) continue;
        const categoryMatch = rule.field === "category" ? segment.match(/属于([^，。；;]+)/) : null;
        const originMatch = rule.field === "origin" ? labelValue : null;
        addParsedValue(parsed, rule.field, labelValue || categoryMatch?.[1] || originMatch || segment);
        matchedSegments.add(segment);
        break;
      }
    }
  }

  addParsedValue(parsed, "priceRange", extractByRegex(normalized, /(?:¥|￥)?\d+(?:-\d+)?\s*元(?:\/?[0-9a-zA-Z\u4e00-\u9fa5]+)?/));
  addParsedValue(parsed, "shelfLife", extractByRegex(normalized, /保质期[:：是为]?\s*([0-9]+(?:个)?月|[0-9]+天|[0-9]+年)/));
  addParsedValue(parsed, "budgetRange", extractByRegex(normalized, /预算[:：是为]?\s*([0-9]+(?:-[0-9]+)?元|[0-9]+(?:-[0-9]+)?万元)/));

  const extras = segments.filter((segment) => !matchedSegments.has(segment));
  parsed.intakeExtraNotes = mergeValue(parsed.intakeExtraNotes, extras.join("；"));
  const requiredFields = ["productName", "category", "origin", "targetAudience", "priceRange", "salesChannels", "existingSellingPoints", "shelfLife"];
  const missingFields = requiredFields.filter((field) => !parsed[field]);

  return {
    parsed,
    missingFields,
    matchedFields: Object.keys(parsed).filter((field) => parsed[field]),
    sourceLength: normalized.length
  };
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function compactText(value, maxLength = 48) {
  const text = String(value ?? "").replace(/\s+/g, " ").trim();
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
}

function safeUrl(value) {
  try {
    const url = new URL(String(value));
    return ["http:", "https:"].includes(url.protocol) ? url.href : "#";
  } catch {
    return "#";
  }
}

function listItems(items) {
  return (items || []).map((item) => `<li>${escapeHtml(item)}</li>`).join("");
}

function downloadTextFile(filename, content, type = "text/plain") {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function packageToMarkdown(pkg) {
  return [
    `# ${pkg.detailPage?.title || "乡产运营包"}`,
    "",
    `## 定位`,
    pkg.positioning,
    "",
    `口号：${pkg.slogan}`,
    "",
    `## 核心卖点`,
    ...(pkg.sellingPoints || []).map((item, index) => `${index + 1}. ${item}`),
    "",
    `## 详情页模块`,
    ...(pkg.detailPage?.modules || []).map((item) => `### ${item.heading}\n${item.body}`),
    "",
    `## 短视频脚本`,
    ...(pkg.videoScripts || []).map((item) => `### ${item.title}\n${item.opening}\n${(item.beats || []).map((beat) => `- ${beat}`).join("\n")}\n${item.cta}`),
    "",
    `## FAQ`,
    ...(pkg.faq || []).map((item) => `- ${item.question}\n  ${item.answer}`),
    "",
    `## SOP`,
    ...(pkg.sopPlan || []).map((item) => `- ${item.stage}：${item.action}；产出：${item.output}`),
    "",
    `## 风险提示`,
    ...(pkg.riskNotes || []).map((item) => `- ${item}`)
  ].join("\n");
}

function renderValidation(record) {
  if (!record) {
    validationList.innerHTML = "<li>暂无生成记录。</li>";
    return;
  }

  const items = [
    `案例名称：${record.caseName || "待命名单品"}`,
    `输入完整度：${record.inputCompleteness || "待计算"}`,
    `生成时间：${record.generatedAt || "待生成"}`,
    `人工编辑建议：${record.manualEditRecord || "建议发布前做一次事实核对"}`
  ];

  validationList.innerHTML = `
    ${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
    ${(record.expectedValue || [])
      .map((item) => `<li><strong>预期价值</strong>${escapeHtml(item)}</li>`)
      .join("")}
    ${(record.simulatedMetrics || [])
      .map((item) => `<li><strong>观察指标</strong>${escapeHtml(item)}</li>`)
      .join("")}
  `;
}

function renderSmartIntakeReport(result) {
  if (!result) {
    smartIntakeReportRoot.innerHTML = "<p>等待粘贴产品介绍。</p>";
    return;
  }

  const sourceLabel = result.source === "ai" ? `AI 语义解析${result.model ? ` · ${result.model}` : ""}` : "本地规则解析";
  const matchedItems = result.matchedFields
    .map((field) => {
      const confidence = result.fieldConfidence?.[field] || (result.source === "ai" ? "medium" : "local");
      return `<li><strong>${escapeHtml(fieldLabels[field] || field)}<em>${escapeHtml(confidence)}</em></strong><span>${escapeHtml(result.parsed[field])}</span></li>`;
    })
    .join("");
  const missingItems = result.missingFields
    .map((field) => `<span>${escapeHtml(fieldLabels[field] || field)}</span>`)
    .join("");
  const notes = [
    ...(result.notes || []),
    result.fallbackReason
  ].filter(Boolean);

  smartIntakeReportRoot.innerHTML = `
    <div class="smart-report-summary">
      <strong>已识别 ${result.matchedFields.length} 个字段</strong>
      <span>${escapeHtml(sourceLabel)} · 原文 ${result.sourceLength} 字</span>
    </div>
    <ul class="smart-report-list">${matchedItems || "<li><span>暂未识别到可匹配字段</span></li>"}</ul>
    ${notes.length ? `<div class="smart-report-notes">${notes.map((item) => `<p>${escapeHtml(item)}</p>`).join("")}</div>` : ""}
    <div class="smart-report-missing">
      <strong>建议补充</strong>
      <div>${missingItems || "<span>核心字段基本完整</span>"}</div>
    </div>
  `;
}

function renderSmartIntakeLoading(localResult) {
  smartIntakeReportRoot.innerHTML = `
    <div class="smart-report-summary">
      <strong>本地预解析完成，正在调用 AI 语义解析</strong>
      <span>已初步识别 ${localResult.matchedFields.length} 个字段</span>
    </div>
    <p>DeepSeek Flash 正在先做快速语义切片；如果返回为空或结构不完整，系统会自动重试并切换到 Pro 复核。</p>
  `;
}

async function parseSmartIntakeWithAi(text) {
  const localResult = parseSmartIntake(text);
  renderSmartIntakeLoading(localResult);

  try {
    const response = await fetch("/api/parse-intake", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        text,
        localResult
      })
    });

    if (!response.ok) {
      throw new Error(`AI 解析接口不可用：${response.status}`);
    }

    return await response.json();
  } catch (error) {
    return {
      ...localResult,
      source: "local-fallback",
      fallbackReason: error.message || "AI 解析失败，已使用本地规则结果。"
    };
  }
}

function applySmartIntakeResult(result) {
  if (!result) return;
  fieldNames.forEach((field) => {
    form.elements[field].value = result.parsed[field] || "";
  });
  renderPackage(generateOpsPackage(getFormData()));
}

function renderGenerationStatus() {
  const doneCount = generationState.filter((item) => item.status === "done").length;
  const runningStep = generationState.find((item) => item.status === "running");
  const failedStep = generationState.find((item) => item.status === "failed");
  const fallbackStep = generationState.find((item) => item.status === "fallback");
  const activeStep = runningStep || failedStep || fallbackStep || generationState.find((item) => item.status === "done") || generationState[0];
  const progressPercent = Math.round((doneCount / generationSteps.length) * 100);

  aiConsoleRoot.dataset.active = runningStep ? "true" : "false";
  aiCurrentTitle.textContent = runningStep
    ? `正在执行：${runningStep.label}`
    : failedStep
      ? `执行失败：${failedStep.label}`
      : fallbackStep
        ? "已进入离线兜底"
        : doneCount === generationSteps.length
          ? "AI 运营包已完成"
          : "等待启动";
  aiCurrentDetail.textContent = activeStep?.detail || "填写产品信息后点击 AI 生成运营包。";
  aiProgressFill.style.width = `${progressPercent}%`;
  aiProgressText.textContent = `${doneCount}/${generationSteps.length} 已完成`;
  aiProgressState.textContent = runningStep ? "AI 正在工作" : failedStep ? "遇到问题" : fallbackStep ? "兜底完成" : doneCount ? "阶段完成" : "待命";

  generationStatusRoot.innerHTML = generationState
    .map((item) => {
      const shouldShowDetail = ["running", "failed", "fallback"].includes(item.status);
      const detail = shouldShowDetail ? compactText(item.detail, item.status === "running" ? 72 : 92) : "";
      return `
        <article class="generation-step" data-status="${escapeHtml(item.status)}">
          <span>${escapeHtml(item.label)}</span>
          <strong>${escapeHtml(statusText(item.status))}</strong>
          ${detail ? `<p>${escapeHtml(detail)}</p>` : ""}
        </article>
      `;
    })
    .join("");

  renderActivityLog();
}

function renderActivityLog() {
  if (!aiActivityLog.length) {
    aiActivityLogRoot.innerHTML = `<li><time>待命</time><span>等待点击 AI 生成运营包。</span></li>`;
    return;
  }

  aiActivityLogRoot.innerHTML = aiActivityLog
    .slice(-5)
    .reverse()
    .map((item) => `<li><time>${escapeHtml(item.time)}</time><span>${escapeHtml(item.text)}</span></li>`)
    .join("");
}

function appendActivity(text) {
  aiActivityLog.push({
    time: new Date().toLocaleTimeString("zh-CN", { hour12: false }),
    text
  });
  renderActivityLog();
}

function statusText(status) {
  const labels = {
    pending: "等待",
    running: "进行中",
    done: "完成",
    failed: "失败",
    fallback: "兜底"
  };
  return labels[status] || status;
}

function resetGenerationStatus(detail = "等待点击 AI 生成") {
  generationState = generationSteps.map((item) => ({
    ...item,
    status: "pending",
    detail
  }));
  aiActivityLog = [];
  renderGenerationStatus();
}

function updateGenerationStep(event) {
  const before = generationState.find((item) => item.step === event.step);
  generationState = generationState.map((item) =>
    item.step === event.step
      ? {
          ...item,
          status: event.status || item.status,
          detail: event.detail || item.detail
        }
      : item
  );
  if (before?.status !== event.status || before?.detail !== event.detail) {
    const label = before?.label || event.label || event.step;
    appendActivity(`${label}：${statusText(event.status || before?.status)}，${event.detail || before?.detail || ""}`);
  }
  renderGenerationStatus();
}

function scrollToResults() {
  activatePage("result");
}

function resolvePageId(targetId) {
  const targetElement = targetId ? document.getElementById(targetId) : null;
  return targetElement?.closest(".content-page")?.id || targetElement?.id || "overview";
}

function activatePage(targetId, options = {}) {
  const pageId = resolvePageId(targetId);
  const page = document.getElementById(pageId) || document.querySelector("#overview");
  if (!page) return;

  contentPages.forEach((item) => {
    item.classList.toggle("is-active", item === page);
  });

  sidebarLinks.forEach((link) => {
    const linkTarget = link.getAttribute("href")?.slice(1);
    link.classList.toggle("is-active", resolvePageId(linkTarget) === page.id);
  });

  page.scrollTop = 0;
  if (targetId && targetId !== page.id) {
    window.requestAnimationFrame(() => {
      document.getElementById(targetId)?.scrollIntoView({ block: "start" });
    });
  }

  if (!options.silentHash) {
    history.replaceState(null, "", `#${targetId || page.id}`);
  }
}

function initSectionNav() {
  pageLinks.forEach((link) => {
    link.addEventListener("click", (event) => {
      const targetId = link.getAttribute("href")?.slice(1);
      if (!targetId || !document.getElementById(targetId)) return;
      event.preventDefault();
      activatePage(targetId);
    });
  });

  const initialTarget = window.location.hash?.slice(1) || "overview";
  activatePage(initialTarget, { silentHash: true });

  window.addEventListener("hashchange", () => {
    activatePage(window.location.hash?.slice(1) || "overview", { silentHash: true });
  });
}

function renderWorkflow() {
  workflowList.innerHTML = publicReferenceCase.workflow
    .map(
      (item, index) => `
        <article class="mini-card">
          <span class="mini-card__index">0${index + 1}</span>
          <h3>${item.title}</h3>
          <p>${item.body}</p>
        </article>
      `
    )
    .join("");
}

function renderServiceLoop() {
  serviceLoopList.innerHTML = publicReferenceCase.serviceLoop
    .map((item) => `<li>${item}</li>`)
    .join("");
}

function getActiveReferenceCase() {
  return publicReferenceCases.find((item) => item.id === activeReferenceCaseId) || publicReferenceCases[0];
}

function renderReferenceTabs() {
  referenceCaseTabs.innerHTML = publicReferenceCases
    .map(
      (item) => `
        <button class="case-tab" type="button" data-case="${item.id}" aria-pressed="${item.id === activeReferenceCaseId}">
          <span>${item.productTag}</span>
          <strong>${item.location}</strong>
        </button>
      `
    )
    .join("");
}

function renderReferenceCase() {
  const activeCase = getActiveReferenceCase();

  renderReferenceTabs();

  referenceNote.innerHTML = `
    <div class="reference-note__title">
      <span>${activeCase.productTag}</span>
      <strong>${activeCase.title}</strong>
    </div>
    <p>${activeCase.summary}</p>
    <dl class="case-meta">
      <div><dt>地区</dt><dd>${activeCase.location}</dd></div>
      <div><dt>产业阶段</dt><dd>${activeCase.stage}</dd></div>
      <div><dt>资料口径</dt><dd>${activeCase.disclosure}</dd></div>
    </dl>
  `;

  referenceFacts.innerHTML = activeCase.factTags
    .map(
      (fact) => `
        <article class="reference-fact-card">
          <div class="reference-fact-card__top">
            <span class="fact-tag">${fact.id}</span>
            <span class="fact-kind">公开资料事实</span>
          </div>
          <h3>${fact.title}</h3>
          <p>${fact.value}</p>
          <a href="${fact.sourceUrl}" target="_blank" rel="noreferrer">${fact.sourceName}</a>
        </article>
      `
    )
    .join("");

  referenceInterpretation.innerHTML = `
    <div>
      <h3>为什么适合本项目</h3>
      <ul>
        ${activeCase.serviceFit.map((item) => `<li>${item}</li>`).join("")}
      </ul>
    </div>
    <div>
      <h3>使用边界</h3>
      <ul>
        ${activeCase.interpretation.map((item) => `<li>${item}</li>`).join("")}
      </ul>
    </div>
  `;
}

function renderSimpleCards(root, items, className = "insight-card") {
  if (!root) return;
  root.innerHTML = items
    .map(
      (item) => `
        <article class="${className}">
          ${item.score ? `<span class="score-pill">${item.score}</span>` : ""}
          ${item.weight ? `<span class="score-pill">${item.weight}</span>` : ""}
          <h3>${item.title}</h3>
          <p>${item.body}</p>
        </article>
      `
    )
    .join("");
}

function renderDemoInputNotice() {
  demoInputNoticeRoot.innerHTML = `
    <strong>${demoInputNotice.title}</strong>
    <p>${demoInputNotice.description}</p>
    <ul>
      ${demoInputNotice.rules.map((item) => `<li>${item}</li>`).join("")}
    </ul>
  `;
}

function renderEconomics() {
  economicsList.innerHTML = publicReferenceCase.unitEconomics
    .map(
      (item) => `
        <li>
          <strong>${item.id} · ${item.label}</strong>
          <span>${item.value}</span>
          <em>${item.kind}</em>
        </li>
      `
    )
    .join("");
}

function renderCompetition() {
  competitionList.innerHTML = publicReferenceCase.competitionMatrix
    .map(
      (item) => `
        <article class="matrix-card">
          <h3>${item.name}</h3>
          <p><strong>优势：</strong>${item.strengths}</p>
          <p><strong>短板：</strong>${item.weaknesses}</p>
          <p><strong>适配性：</strong>${item.fit}</p>
        </article>
      `
    )
    .join("");
}

function renderResources() {
  resourceList.innerHTML = publicReferenceCase.resourceNeeds.map((item) => `<li>${item}</li>`).join("");
}

function renderSamples() {
  sampleList.innerHTML = sampleCases
    .map(
      (sample) => `
        <button class="sample-card" type="button" data-sample="${sample.id}">
          <span class="sample-card__label">${sample.label}</span>
          <span class="sample-card__summary">${sample.summary}</span>
        </button>
      `
    )
    .join("");

sampleList.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-sample]");
    if (!trigger) return;
    const selected = sampleCases.find((item) => item.id === trigger.dataset.sample);
    if (!selected) return;
    setFormData(selected.form);
    resetGenerationStatus("样例已载入，等待点击 AI 生成");
    renderPackage(generateOpsPackage(selected.form));
  });
}

function renderAudit(meta) {
  const missingFields = meta.missingFields || [];
  const removedClaims = meta.removedClaims || [];
  const auditItems = [
    `输入完整度：${meta.confidenceScore}%`,
    `当前状态：${meta.confidenceLabel}`,
    missingFields.length ? `待补字段：${missingFields.join("、")}` : "待补字段：无",
    removedClaims.length ? `已删除风险表达：${removedClaims.join("、")}` : "已删除风险表达：无",
    meta.source ? `生成来源：${meta.source === "ai" ? "DeepSeek V4 Pro" : "离线模板兜底"}` : "",
    meta.model ? `模型：${meta.model}` : "",
    meta.recordId ? `记录编号：${meta.recordId}` : "",
    meta.fallbackReason ? `兜底原因：${meta.fallbackReason}` : ""
  ];

  auditList.innerHTML = `
    ${auditItems.filter(Boolean).map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
    <div class="data-bar">
      <div class="data-bar__fill ${meta.confidenceScore >= 80 ? "data-bar__fill--green" : ""}" style="width: ${meta.confidenceScore}%"></div>
    </div>
  `;
  confidenceTag.textContent = meta.confidenceLabel;
  confidenceTag.dataset.tone = meta.confidenceScore >= 80 ? "high" : meta.confidenceScore >= 55 ? "mid" : "low";
  readinessTag.textContent = meta.source === "offline-fallback" ? "离线兜底" : missingFields.length ? "需人工补充" : "输出完整";
}

function handleCopy(event) {
  const btn = event.target.closest(".copy-btn");
  if (!btn) return;
  
  const card = btn.closest("section");
  const title = card.querySelector("h3")?.innerText || "";
  const content = Array.from(card.querySelectorAll("p, li, .detail-hero"))
    .map(el => el.innerText)
    .join("\n");
  
  const fullText = `${title}\n${content}`;
  
  navigator.clipboard.writeText(fullText).then(() => {
    const originalHTML = btn.innerHTML;
    btn.innerHTML = `<i data-lucide="check"></i> <span>已复制</span>`;
    lucide.createIcons();
    setTimeout(() => {
      btn.innerHTML = originalHTML;
      lucide.createIcons();
    }, 2000);
  });
}

function handleOutputAction(event) {
  const exportButton = event.target.closest("[data-export]");
  if (exportButton && latestRenderedPackage) {
    const mode = exportButton.dataset.export;
    const recordId = latestRenderedPackage.meta?.recordId || "local";
    if (mode === "json") {
      downloadTextFile(`xiangchan-ops-${recordId}.json`, JSON.stringify(latestRenderedPackage, null, 2), "application/json");
    } else if (mode === "markdown") {
      downloadTextFile(`xiangchan-ops-${recordId}.md`, packageToMarkdown(latestRenderedPackage), "text/markdown");
    } else if (mode === "print") {
      window.print();
    }
    return;
  }

  handleCopy(event);
}

function renderPackage(pkg) {
  latestRenderedPackage = pkg;
  renderAudit(pkg.meta);
  renderValidation(pkg.validationRecord);

  const diagnosisHtml = (pkg.diagnosis || []).length
    ? `
      <section class="output-card output-card--ai" style="animation-delay: 0.05s">
        <button class="copy-btn" title="复制此段落"><i data-lucide="copy"></i><span>复制</span></button>
        <div class="output-card__header">
          <span class="section-index">AI</span>
          <div>
            <h3>市场诊断</h3>
            <p>结合产品事实和公开资料，先判断当前单品最需要解决的问题。</p>
          </div>
        </div>
        <div class="insight-grid">
          ${pkg.diagnosis
            .map(
              (item) => `
                <article class="insight-card">
                  <span class="score-pill">${escapeHtml(item.confidence || "待确认")}</span>
                  <h3>${escapeHtml(item.title)}</h3>
                  <p>${escapeHtml(item.finding)}</p>
                  ${(item.evidenceRefs || []).length ? `<em>来源：${escapeHtml(item.evidenceRefs.join("、"))}</em>` : ""}
                </article>
              `
            )
            .join("")}
        </div>
      </section>
    `
    : "";

  const recommendationHtml = (pkg.recommendations || []).length
    ? `
      <section class="output-card output-card--ai" style="animation-delay: 0.08s">
        <button class="copy-btn" title="复制此段落"><i data-lucide="copy"></i><span>复制</span></button>
        <div class="output-card__header">
          <span class="section-index">AI</span>
          <div>
            <h3>定向推荐理由</h3>
            <p>每条建议同时展示推荐动作、依据和需要人工复核的风险。</p>
          </div>
        </div>
        <div class="recommendation-list">
          ${pkg.recommendations
            .map(
              (item) => `
                <article class="recommendation-card">
                  <h4>${escapeHtml(item.area)}</h4>
                  <p><strong>建议：</strong>${escapeHtml(item.recommendation)}</p>
                  <p><strong>理由：</strong>${escapeHtml(item.reason)}</p>
                  <p><strong>风险：</strong>${escapeHtml(item.risk)}</p>
                </article>
              `
            )
            .join("")}
        </div>
      </section>
    `
    : "";

  const sourcesHtml = (pkg.sources || []).length
    ? `
      <section class="output-card" style="animation-delay: 0.8s">
        <button class="copy-btn" title="复制此段落"><i data-lucide="copy"></i><span>复制</span></button>
        <div class="output-card__header">
          <span class="section-index">SRC</span>
          <div>
            <h3>引用来源</h3>
            <p>本次 AI 推荐使用的公开资料，优先保留官方、协会、平台规则和品牌官网来源。</p>
          </div>
        </div>
        <div class="source-list">
          ${pkg.sources
            .map(
              (source) => `
                <article class="source-card">
                  <div class="source-card__top">
                    <span>${escapeHtml(source.id)}</span>
                    <em>${escapeHtml(source.sourceType)}</em>
                  </div>
                  <h4>${escapeHtml(source.title)}</h4>
                  <p>${escapeHtml(source.snippet)}</p>
                  <p><strong>用途：</strong>${escapeHtml(source.usedFor)}</p>
                  <a href="${safeUrl(source.url)}" target="_blank" rel="noreferrer">查看来源</a>
                </article>
              `
            )
            .join("")}
        </div>
      </section>
    `
    : "";

  const confidenceHtml = (pkg.fieldConfidence || []).length
    ? `
      <section class="output-card output-card--ai" style="animation-delay: 0.09s">
        <button class="copy-btn" title="复制此段落"><i data-lucide="copy"></i><span>复制</span></button>
        <div class="output-card__header">
          <span class="section-index">QA</span>
          <div>
            <h3>字段置信度与补问</h3>
            <p>区分已确认、待补充和低置信字段，辅助人工确认。</p>
          </div>
        </div>
        <div class="confidence-grid">
          ${pkg.fieldConfidence
            .slice(0, 12)
            .map(
              (item) => `
                <article class="confidence-card">
                  <div><strong>${escapeHtml(item.label)}</strong><span>${escapeHtml(item.confidence)}</span></div>
                  <p>${escapeHtml(item.value)}</p>
                  <em>${escapeHtml(item.action)}</em>
                </article>
              `
            )
            .join("")}
        </div>
        ${(pkg.followUpQuestions || []).length ? `
          <div class="follow-up-list">
            ${(pkg.followUpQuestions || []).map((item) => `
              <article>
                <span>${escapeHtml(item.priority)}优先级</span>
                <h4>${escapeHtml(item.question)}</h4>
                <p>${escapeHtml(item.why)}</p>
              </article>
            `).join("")}
          </div>
        ` : ""}
      </section>
    `
    : "";

  const knowledgeHtml = pkg.knowledgeBrief
    ? `
      <section class="output-card output-card--ai" style="animation-delay: 0.11s">
        <button class="copy-btn" title="复制此段落"><i data-lucide="copy"></i><span>复制</span></button>
        <div class="output-card__header">
          <span class="section-index">KB</span>
          <div>
            <h3>内置知识库匹配</h3>
            <p>把品类知识、平台规则和角色模式作为本地稳定底座。</p>
          </div>
        </div>
        <div class="module-grid">
          <article class="module-card">
            <h4>${escapeHtml(pkg.knowledgeBrief.category || "品类知识")}</h4>
            <ul>${listItems(pkg.knowledgeBrief.facts || [])}</ul>
          </article>
          <article class="module-card">
            <h4>内容角度</h4>
            <ul>${listItems(pkg.knowledgeBrief.contentAngles || [])}</ul>
          </article>
          <article class="module-card">
            <h4>平台执行建议</h4>
            <ul>${listItems(pkg.knowledgeBrief.platformGuidance || [])}</ul>
          </article>
        </div>
      </section>
    `
    : "";

  const sopHtml = (pkg.sopPlan || []).length
    ? `
      <section class="output-card" style="animation-delay: 0.72s">
        <button class="copy-btn" title="复制此段落"><i data-lucide="copy"></i><span>复制</span></button>
        <div class="output-card__header">
          <span class="section-index">SOP</span>
          <div>
            <h3>连续运营 SOP 工作台</h3>
            <p>${escapeHtml(pkg.roleMode?.role || "角色模式")}：${escapeHtml(pkg.roleMode?.focus || "按阶段推进运营")}</p>
          </div>
        </div>
        <div class="sop-timeline">
          ${pkg.sopPlan.map((item) => `
            <article>
              <span>${escapeHtml(item.stage)}</span>
              <h4>${escapeHtml(item.action)}</h4>
              <p><strong>负责人：</strong>${escapeHtml(item.owner)}</p>
              <p><strong>产出：</strong>${escapeHtml(item.output)}</p>
              <p><strong>检查：</strong>${escapeHtml(item.check)}</p>
            </article>
          `).join("")}
        </div>
      </section>
    `
    : "";

  const complianceHtml = pkg.complianceReview
    ? `
      <section class="output-card output-card--ai" style="animation-delay: 0.74s">
        <button class="copy-btn" title="复制此段落"><i data-lucide="copy"></i><span>复制</span></button>
        <div class="output-card__header">
          <span class="section-index">SAFE</span>
          <div>
            <h3>合规风控结果</h3>
            <p>${escapeHtml(pkg.complianceReview.level)} · ${Number(pkg.complianceReview.score || 0)} 分</p>
          </div>
        </div>
        <div class="compliance-list">
          ${(pkg.complianceReview.checks || []).map((item) => `
            <article>
              <span>${escapeHtml(item.status)}</span>
              <h4>${escapeHtml(item.item)}</h4>
              <p>${escapeHtml(item.detail)}</p>
            </article>
          `).join("")}
        </div>
      </section>
    `
    : "";

  const rationaleHtml = (pkg.decisionRationale || []).length
    ? `
      <section class="output-card output-card--ai" style="animation-delay: 0.76s">
        <button class="copy-btn" title="复制此段落"><i data-lucide="copy"></i><span>复制</span></button>
        <div class="output-card__header">
          <span class="section-index">WHY</span>
          <div>
            <h3>推荐解释链</h3>
            <p>说明为什么这么推荐、为什么不选另一条路，以及下一步怎么验证。</p>
          </div>
        </div>
        <div class="recommendation-list">
          ${pkg.decisionRationale.map((item) => `
            <article class="recommendation-card">
              <h4>${escapeHtml(item.decision)}</h4>
              <p><strong>依据：</strong>${escapeHtml((item.basedOn || []).join("、"))}</p>
              <p><strong>不这么做：</strong>${escapeHtml(item.whyNot)}</p>
              <p><strong>验证：</strong>${escapeHtml(item.validation)}</p>
            </article>
          `).join("")}
        </div>
      </section>
    `
    : "";

  const reviewLabHtml = pkg.reviewLab
    ? `
      <section class="output-card" style="animation-delay: 0.78s">
        <button class="copy-btn" title="复制此段落"><i data-lucide="copy"></i><span>复制</span></button>
        <div class="output-card__header">
          <span class="section-index">DATA</span>
          <div>
            <h3>数据复盘入口</h3>
            <p>首轮运营后录入关键数据，判断下一轮该改内容、价格还是渠道。</p>
          </div>
        </div>
        <div class="review-lab">
          <div class="review-lab__inputs">
            ${(pkg.reviewLab.inputs || []).map((item) => `
              <label><span>${escapeHtml(item.label)}</span><input placeholder="${escapeHtml(item.placeholder)}" /></label>
            `).join("")}
          </div>
          <div class="module-grid">
            <article class="module-card"><h4>诊断逻辑</h4><ul>${listItems(pkg.reviewLab.diagnosis || [])}</ul></article>
            <article class="module-card"><h4>下一轮动作</h4><ul>${listItems(pkg.reviewLab.nextActions || [])}</ul></article>
          </div>
        </div>
      </section>
    `
    : "";

  const exportHtml = `
    <section class="output-card" style="animation-delay: 0.82s">
      <div class="output-card__header">
        <span class="section-index">OUT</span>
        <div>
          <h3>导出与跨平台使用</h3>
          <p>把本次运营包导出为结构化文件、文档草稿或打印 PDF。</p>
        </div>
      </div>
      <div class="export-actions">
        <button class="btn btn--secondary" type="button" data-export="json"><i data-lucide="download"></i>导出 JSON</button>
        <button class="btn btn--secondary" type="button" data-export="markdown"><i data-lucide="file-text"></i>导出 Markdown</button>
        <button class="btn btn--secondary" type="button" data-export="print"><i data-lucide="printer"></i>打印/PDF</button>
      </div>
      <ul class="audit-list">${listItems(pkg.deploymentChecklist || [])}</ul>
    </section>
  `;

  outputRoot.innerHTML = `
    ${diagnosisHtml}
    ${recommendationHtml}
    ${confidenceHtml}
    ${knowledgeHtml}
    <section class="output-card" style="animation-delay: 0.1s">
      <button class="copy-btn" title="复制此段落"><i data-lucide="copy"></i><span>复制</span></button>
      <div class="output-card__header">
        <span class="section-index">01</span>
        <div>
          <h3>定位与口号</h3>
          <p>${escapeHtml(pkg.positioning)}</p>
        </div>
      </div>
      <div class="slogan-badge">${escapeHtml(pkg.slogan)}</div>
    </section>

    <section class="output-card" style="animation-delay: 0.2s">
      <button class="copy-btn" title="复制此段落"><i data-lucide="copy"></i><span>复制</span></button>
      <div class="output-card__header">
        <span class="section-index">02</span>
        <div>
          <h3>五个核心卖点</h3>
          <p>统一详情页、短视频与客服口径，避免每个渠道各说各话。</p>
        </div>
      </div>
      <ol class="number-list">
        ${listItems(pkg.sellingPoints)}
      </ol>
    </section>

    <section class="output-card" style="animation-delay: 0.3s">
      <button class="copy-btn" title="复制此段落"><i data-lucide="copy"></i><span>复制</span></button>
      <div class="output-card__header">
        <span class="section-index">03</span>
        <div>
          <h3>详情页文案</h3>
          <p>${escapeHtml(pkg.detailPage.title)}</p>
        </div>
      </div>
      <div class="detail-hero">
        <strong>${escapeHtml(pkg.detailPage.title)}</strong>
        <span>${escapeHtml(pkg.detailPage.subtitle)}</span>
      </div>
      <div class="module-grid">
        ${pkg.detailPage.modules
          .map(
            (module) => `
              <article class="module-card">
                <h4>${escapeHtml(module.heading)}</h4>
                <p>${escapeHtml(module.body)}</p>
              </article>
            `
          )
          .join("")}
      </div>
    </section>

    <section class="output-card" style="animation-delay: 0.4s">
      <button class="copy-btn" title="复制此段落"><i data-lucide="copy"></i><span>复制</span></button>
      <div class="output-card__header">
        <span class="section-index">04</span>
        <div>
          <h3>短视频脚本</h3>
          <p>围绕认知、转化、复购三个阶段，各给一套可直接开拍的结构。</p>
        </div>
      </div>
      <div class="script-grid">
        ${pkg.videoScripts
          .map(
            (script) => `
              <article class="script-card">
                <h4>${escapeHtml(script.title)}</h4>
                <p class="script-opening">${escapeHtml(script.opening)}</p>
                <ul>
                  ${listItems(script.beats)}
                </ul>
                <p class="script-cta">${escapeHtml(script.cta)}</p>
              </article>
            `
          )
          .join("")}
      </div>
    </section>

    <section class="output-card" style="animation-delay: 0.5s">
      <button class="copy-btn" title="复制此段落"><i data-lucide="copy"></i><span>复制</span></button>
      <div class="output-card__header">
        <span class="section-index">05</span>
        <div>
          <h3>客服 FAQ</h3>
          <p>把重复解释成本压缩成统一话术，便于私域复用。</p>
        </div>
      </div>
      <div class="faq-list">
        ${pkg.faq
          .map(
            (item) => `
              <article class="faq-item">
                <div class="faq-item__top">
                  <h4>${escapeHtml(item.question)}</h4>
                  <span data-status="${escapeHtml(item.status)}">${item.status === "ready" ? "可直接用" : item.status === "review" ? "需复核" : "待补充"}</span>
                </div>
                <p>${escapeHtml(item.answer)}</p>
              </article>
            `
          )
          .join("")}
      </div>
    </section>

    <section class="output-card" style="animation-delay: 0.6s">
      <button class="copy-btn" title="复制此段落"><i data-lucide="copy"></i><span>复制</span></button>
      <div class="output-card__header">
        <span class="section-index">06</span>
        <div>
          <h3>7 天推广日历</h3>
          <p>一周内先跑清内容节奏与咨询闭环，再决定是否放量。</p>
        </div>
      </div>
      <div class="calendar-grid">
        ${pkg.calendar
          .map(
            (item) => `
              <article class="calendar-card">
                <span class="calendar-day">${escapeHtml(item.day)}</span>
                <h4>${escapeHtml(item.objective)}</h4>
                <p><strong>内容角度：</strong>${escapeHtml(item.angle)}</p>
                <p><strong>交付物：</strong>${escapeHtml(item.deliverable)}</p>
                <p><strong>CTA：</strong>${escapeHtml(item.cta)}</p>
              </article>
            `
          )
          .join("")}
      </div>
    </section>

    <section class="output-card output-card--accent" style="animation-delay: 0.7s">
      <button class="copy-btn" title="复制此段落"><i data-lucide="copy"></i><span>复制</span></button>
      <div class="output-card__header">
        <span class="section-index">07</span>
        <div>
          <h3>风险提示与周复盘</h3>
          <p>发布前先完成风险复核，再根据一周反馈调整下一轮内容。</p>
        </div>
      </div>
      <div class="risk-review-grid">
        <article class="module-card">
          <h4>风险提示</h4>
          <ul>
            ${listItems(pkg.riskNotes)}
          </ul>
        </article>
        <article class="module-card">
          <h4>周复盘重点</h4>
          <p>${escapeHtml(pkg.weeklyReview.focus)}</p>
          <ul>
            ${listItems(pkg.weeklyReview.metrics)}
          </ul>
          <p class="next-actions-title">下周动作</p>
          <ul>
            ${listItems(pkg.weeklyReview.nextActions)}
          </ul>
        </article>
      </div>
    </section>
    ${sopHtml}
    ${complianceHtml}
    ${rationaleHtml}
    ${reviewLabHtml}
    ${sourcesHtml}
    ${exportHtml}
  `;
  
  lucide.createIcons();
}

outputRoot.addEventListener("click", handleOutputAction);

document.querySelector("#scroll-to-top").addEventListener("click", () => {
  activatePage("overview");
});

function setGenerating(isGenerating) {
  aiGenerateButton.disabled = isGenerating;
  offlineGenerateButton.disabled = isGenerating;
  fillDefaultButton.disabled = isGenerating;
  clearButton.disabled = isGenerating;
  aiGenerateButton.textContent = isGenerating ? "AI 生成中..." : "AI 生成运营包";
}

function renderClientFallback(reason) {
  const pkg = generateOpsPackage(getFormData());
  pkg.diagnosis = [
    {
      title: "本地兜底",
      finding: reason,
      evidenceRefs: [],
      confidence: "中置信度"
    }
  ];
  pkg.recommendations = [
    {
      area: "演示兜底",
      recommendation: pkg.positioning,
      reason: "浏览器未能连接本地 Node API，已使用现有离线生成器保持演示完整。",
      risk: "此结果未调用 DeepSeek，也未进行实时公开资料检索。"
    }
  ];
  pkg.sources = [];
  pkg.meta = {
    ...pkg.meta,
    source: "offline-fallback",
    model: "browser-offline",
    fallbackReason: reason
  };
  updateGenerationStep({
    step: "complete",
    status: "fallback",
    detail: "浏览器端已返回离线模板结果。"
  });
  renderPackage(pkg);
  scrollToResults();
}

function handleStreamEvent(event) {
  if (event.type === "step") {
    updateGenerationStep(event);
    return;
  }

  if (event.type === "result" || event.type === "fallback") {
    renderPackage(event.package);
    scrollToResults();
    return;
  }

  if (event.type === "error") {
    renderClientFallback(event.message || "本地 API 返回错误。");
  }
}

async function generateWithApi() {
  resetGenerationStatus("准备调用 DeepSeek V4 Pro");
  appendActivity("已向本地后端提交产品事实，准备启动 AI 流程。");
  setGenerating(true);

  try {
    const response = await fetch("/api/generate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(getFormData())
    });

    if (!response.ok || !response.body) {
      throw new Error(`本地 API 不可用：${response.status}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        if (!line.trim()) continue;
        handleStreamEvent(JSON.parse(line));
      }
    }

    if (buffer.trim()) {
      handleStreamEvent(JSON.parse(buffer));
    }
  } catch (error) {
    renderClientFallback(error.message || "无法连接本地 API。");
  } finally {
    setGenerating(false);
  }
}

async function checkApiHealth() {
  try {
    const response = await fetch("/api/health");
    if (!response.ok) throw new Error("health check failed");
    const health = await response.json();
    apiHealthRoot.textContent = health.deepseekConfigured && health.tavilyConfigured
      ? `API 已就绪 · 生成 ${health.model} / 录入 ${health.parseModel || health.model}`
      : `API 未完整配置 · 生成 ${health.model} / 录入 ${health.parseModel || health.model}`;
    apiHealthRoot.dataset.status = health.deepseekConfigured && health.tavilyConfigured ? "ready" : "partial";
  } catch {
    apiHealthRoot.textContent = "本地 API 未启动 · 可用离线模板";
    apiHealthRoot.dataset.status = "offline";
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  generateWithApi();
});

referenceCaseTabs.addEventListener("click", (event) => {
  const trigger = event.target.closest("[data-case]");
  if (!trigger) return;
  activeReferenceCaseId = trigger.dataset.case;
  renderReferenceCase();
});

fillDefaultButton.addEventListener("click", () => {
  const defaultSample = sampleCases[0];
  setFormData(defaultSample.form);
  resetGenerationStatus("默认样例已载入，等待点击 AI 生成");
  renderPackage(generateOpsPackage(defaultSample.form));
});

offlineGenerateButton.addEventListener("click", () => {
  resetGenerationStatus("已使用离线模板生成");
  updateGenerationStep({
    step: "complete",
    status: "fallback",
    detail: "离线模板结果已生成，未调用 DeepSeek 和 Tavily。"
  });
  renderPackage(generateOpsPackage(getFormData()));
  scrollToResults();
});

clearButton.addEventListener("click", () => {
  form.reset();
  resetGenerationStatus("表单已清空，当前显示最小离线输出");
  renderPackage(generateOpsPackage(getFormData()));
});

parseIntakeButton.addEventListener("click", async () => {
  const originalText = parseIntakeButton.textContent;
  parseIntakeButton.disabled = true;
  applyIntakeButton.disabled = true;
  parseIntakeButton.textContent = "AI 解析中...";
  latestSmartIntake = await parseSmartIntakeWithAi(smartIntakeText.value);
  renderSmartIntakeReport(latestSmartIntake);
  applyIntakeButton.disabled = !latestSmartIntake.matchedFields.length;
  parseIntakeButton.disabled = false;
  parseIntakeButton.textContent = originalText;
});

applyIntakeButton.addEventListener("click", () => {
  applySmartIntakeResult(latestSmartIntake);
  appendActivity(`智能录入已应用 ${latestSmartIntake?.matchedFields.length || 0} 个字段。`);
});

clearSmartIntakeButton.addEventListener("click", () => {
  smartIntakeText.value = "";
  latestSmartIntake = null;
  applyIntakeButton.disabled = true;
  renderSmartIntakeReport(null);
});

fillSmartDemoButton.addEventListener("click", () => {
  smartIntakeText.value = "我们有一款秦岭山野百花蜜，产品来自陕西省商洛市柞水县，属于土蜂蜜。主要面向城市家庭、送礼客户、私域复购老客和企业福利采购人群。500g单瓶售价98-128元，双瓶礼盒198-238元。现在主要通过抖音短视频、微信社群、社区团购和企业团购销售。卖点是合作社统一收蜜、原蜜灌装、支持批次溯源码查询，蜂场在秦岭山区，口感清甜，适合家庭日常冲饮和节礼赠送。保质期18个月。包装有500g玻璃瓶、2瓶装礼盒和防震外箱。现在销售问题是线下熟人转介绍为主，线上详情页表达不统一，短视频更新不稳定，客服经常重复解释真假蜂蜜、结晶、保存方式等问题。竞品方面，同价位成熟品牌更强调高颜值包装和礼赠，低价竞品多靠价格刺激。本品优势是真实产地和可查询批次，但品牌认知较弱。春夏主推家庭日常冲饮，秋冬转向家庭常备和节礼礼盒，中秋、春节前45天适合重点推广。首月可供货800瓶，补货周期7天，节礼大单提前15天确认。单瓶综合成本52-60元，目标毛利35%以上。48小时内发货，破损可补发。首轮推广目标是验证短视频咨询率、详情页加微率和私域复购提醒效果，预算3000-5000元。可用素材包括蜂场照片、采蜜短视频、灌装过程视频、礼盒实拍图、溯源码截图。合规要求是不宣传疗效，不使用治愈、降三高、减肥等医疗功效表达，不使用政府背书，不承诺包销或保证增收。";
});

renderWorkflow();
renderSimpleCards(challengeAlignmentRoot, challengeAlignment);
renderSimpleCards(aiArchitectureRoot, aiArchitecture, "architecture-card");
renderSimpleCards(validationPlanRoot, validationPlan);
renderSimpleCards(scoringCriteriaRoot, scoringCriteria, "score-card");
renderServiceLoop();
renderReferenceCase();
renderDemoInputNotice();
renderEconomics();
renderCompetition();
renderResources();
renderSamples();
setFormData(sampleCases[0].form);
resetGenerationStatus();
renderPackage(generateOpsPackage(sampleCases[0].form));
checkApiHealth();
initSectionNav();
lucide.createIcons();
