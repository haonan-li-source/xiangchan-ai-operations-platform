import {
  deploymentChecklist,
  getCategoryKnowledge,
  getPlatformKnowledge,
  getRoleMode,
  resolveRoleMode
} from "./knowledge-base.js";
import { SECTION_TITLES } from "./types.js";

export const REQUIRED_FIELDS = [
  "productName",
  "category",
  "origin",
  "targetAudience",
  "priceRange",
  "salesChannels",
  "existingSellingPoints",
  "shelfLife"
];

export const OPTIONAL_FIELDS = [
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

export const FIELD_LABELS = {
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

const RISK_PATTERNS = [
  { pattern: /100%|百分之百/g, reason: "去除绝对化承诺" },
  { pattern: /国家级|官方指定|政府背书|唯一/g, reason: "去除无依据权威背书" },
  { pattern: /第一|最好|顶级|秒杀一切/g, reason: "去除无依据排名表达" },
  { pattern: /治愈|疗效|降三高|减肥|药效/g, reason: "去除医疗功效暗示" },
  { pattern: /稳赚|包销|保赚|保证增收/g, reason: "去除收益承诺" }
];

function normalizeText(value) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .replace(/[，,、]{2,}/g, "、")
    .replace(/\s*([，。；：])/g, "$1")
    .trim();
}

function sanitizeField(value, removedClaims) {
  let nextValue = normalizeText(value);

  for (const risk of RISK_PATTERNS) {
    const matcher = new RegExp(risk.pattern.source, risk.pattern.flags);
    if (matcher.test(nextValue)) {
      nextValue = nextValue.replace(matcher, "").replace(/\s+/g, " ").trim();
      removedClaims.push(risk.reason);
    }
  }

  nextValue = nextValue
    .replace(/[，、]{2,}/g, "、")
    .replace(/[。]{2,}/g, "。")
    .trim();

  if (/^[，。、；：,. ]+$/.test(nextValue)) {
    return "";
  }

  return nextValue;
}

export function sanitizeGeneratedPayload(payload) {
  const removedClaims = [];

  function sanitizeNode(value) {
    if (typeof value === "string") {
      return sanitizeField(value, removedClaims);
    }

    if (Array.isArray(value)) {
      return value.map(sanitizeNode);
    }

    if (value && typeof value === "object") {
      return Object.fromEntries(
        Object.entries(value).map(([key, item]) => [key, sanitizeNode(item)])
      );
    }

    return value;
  }

  return {
    payload: sanitizeNode(payload),
    removedClaims: [...new Set(removedClaims)]
  };
}

export function sanitizeProductIntake(rawForm) {
  const removedClaims = [];
  const sanitizedForm = {};

  for (const key of [...REQUIRED_FIELDS, ...OPTIONAL_FIELDS]) {
    if (key === "complianceConstraints") {
      sanitizedForm[key] = normalizeText(rawForm[key]);
      continue;
    }
    sanitizedForm[key] = sanitizeField(rawForm[key], removedClaims);
  }

  sanitizedForm.productName ||= sanitizedForm.category || "待命名单品";
  sanitizedForm.category ||= "待确认品类";

  return {
    sanitizedForm,
    removedClaims: [...new Set(removedClaims)]
  };
}

export function evaluateCompleteness(form) {
  const requiredFilled = REQUIRED_FIELDS.filter((key) => form[key]);
  const optionalFilled = OPTIONAL_FIELDS.filter((key) => form[key]);
  const confidenceScore = Math.round(
    (requiredFilled.length / REQUIRED_FIELDS.length) * 75 +
      (optionalFilled.length / OPTIONAL_FIELDS.length) * 25
  );

  let confidenceLabel = "高置信度";
  if (confidenceScore < 80) confidenceLabel = "中置信度";
  if (confidenceScore < 55) confidenceLabel = "低置信度";

  const missingFields = [...REQUIRED_FIELDS, ...OPTIONAL_FIELDS]
    .filter((key) => !form[key])
    .map((key) => FIELD_LABELS[key]);

  return {
    confidenceScore,
    confidenceLabel,
    missingFields
  };
}

function extractMaxPrice(priceRange) {
  const matches = priceRange.match(/\d+(?:\.\d+)?/g) || [];
  const values = matches.map(Number).filter((num) => Number.isFinite(num));
  return values.length ? Math.max(...values) : 0;
}

function inferPriceTier(form) {
  const maxPrice = extractMaxPrice(form.priceRange);
  if (/礼盒/.test(form.category) || maxPrice >= 120) return "premium";
  if (maxPrice > 0 && maxPrice <= 80) return "value";
  return "mid";
}

function inferPrimaryChannel(form) {
  const channels = form.salesChannels || "";
  if (channels.includes("抖音")) return "短视频";
  if (channels.includes("微信")) return "私域";
  if (channels.includes("团购")) return "团购";
  return "多渠道";
}

function inferAngle(form) {
  const priceTier = inferPriceTier(form);

  if (/蜂蜜/.test(form.category)) {
    return {
      title: "产地真实感与家庭常备",
      pitch: "先讲真实产地与稳定供货，再讲家庭常备和礼赠两用",
      priceTier
    };
  }

  if (/苹果/.test(form.category)) {
    return {
      title: "家庭果盘与办公室分享",
      pitch: "避开纯价格刺激心智，转向当季新鲜、家庭果盘和办公室分享场景",
      priceTier
    };
  }

  if (/杂粮|礼盒|米|豆/.test(form.category)) {
    return {
      title: priceTier === "premium" ? "节礼品质与体面表达" : "健康囤货与家庭餐桌",
      pitch:
        priceTier === "premium"
          ? "不走散装比价路线，突出礼盒完整度、节庆体面感和品质表达"
          : "突出厨房常备、营养搭配和家庭复购",
      priceTier
    };
  }

  if (priceTier === "premium") {
    return {
      title: "品质礼赠与高客单表达",
      pitch: "围绕体面感、包装和稳定交付构建溢价",
      priceTier
    };
  }

  return {
    title: "县域源产与场景化成交",
    pitch: "用源产地和购买场景替代空泛的大词",
    priceTier
  };
}

function joinFacts(parts) {
  return parts.filter(Boolean).join("，");
}

function unique(list) {
  return [...new Set(list.filter(Boolean))];
}

function fieldConfidenceStatus(field, form, requiredFields = REQUIRED_FIELDS) {
  if (form[field]) {
    if (["traceability", "costMargin", "supplyCapacity", "logistics"].includes(field)) return "中置信度";
    return "高置信度";
  }
  return requiredFields.includes(field) ? "低置信度" : "待补充";
}

function buildFieldConfidence(form) {
  return [...REQUIRED_FIELDS, ...OPTIONAL_FIELDS]
    .filter((field) => field !== "operatorRole")
    .map((field) => ({
      field,
      label: FIELD_LABELS[field],
      value: form[field] || "暂未提供",
      confidence: fieldConfidenceStatus(field, form),
      source: form[field] ? "用户输入/智能录入" : "未提供",
      action: form[field] ? "发布前做事实复核" : "建议在下一轮补问中确认"
    }));
}

function buildFollowUpQuestions(form, completeness) {
  const questions = [
    {
      field: "origin",
      question: "这个产品的具体产地到县/镇/村是哪一级？是否能对外展示？",
      why: "产地是源产地表达和公开资料检索的基础。",
      priority: "高"
    },
    {
      field: "priceRange",
      question: "当前零售价、团购价或礼盒价分别是多少？",
      why: "价格带决定详情页表达和是否走礼赠溢价路线。",
      priority: "高"
    },
    {
      field: "supplyCapacity",
      question: "首月可供货数量、补货周期和大单提前期分别是多少？",
      why: "供货能力会影响推广节奏和团购承诺边界。",
      priority: "高"
    },
    {
      field: "materialAssets",
      question: "目前有哪些可用素材？例如产地照片、开箱视频、检测报告或客服截图。",
      why: "素材决定短视频和详情页能否快速落地。",
      priority: "中"
    },
    {
      field: "customerQuestions",
      question: "客户最常问的 3 个问题是什么？",
      why: "高频问题可以直接转成 FAQ、短视频选题和详情页模块。",
      priority: "中"
    },
    {
      field: "complianceConstraints",
      question: "有哪些不能说、暂未认证或必须人工确认的表达？",
      why: "合规边界越清楚，AI 输出越不容易越界。",
      priority: "高"
    }
  ];

  const missing = new Set(completeness.missingFields);
  return questions
    .filter((item) => !form[item.field] || missing.has(FIELD_LABELS[item.field]))
    .slice(0, 5);
}

function buildKnowledgeBrief(form) {
  const category = getCategoryKnowledge(form.category, form.productName);
  const platforms = getPlatformKnowledge(form.salesChannels);
  return {
    category: category.category,
    facts: category.facts,
    contentAngles: category.contentAngles,
    platformGuidance: unique(platforms.flatMap((item) => item.guidance)).slice(0, 6),
    metrics: unique(platforms.flatMap((item) => item.metrics)).slice(0, 6)
  };
}

function buildSopPlan(form, roleMode, knowledgeBrief) {
  const primaryChannel = inferPrimaryChannel(form);
  return [
    {
      stage: "录入与补问",
      owner: roleMode.role,
      action: "粘贴产品长文本，AI 自动切片，优先补齐高优先级缺失字段。",
      output: "结构化产品事实表 + 字段置信度",
      check: "低置信字段必须人工确认"
    },
    {
      stage: "资料检索",
      owner: "AI 检索助手",
      action: `围绕${form.origin || "产地"}、${knowledgeBrief.category}和${primaryChannel}查公开资料。`,
      output: "公开资料来源清单",
      check: "优先使用官方、协会、平台规则和品牌官网"
    },
    {
      stage: "内容生成",
      owner: "运营生成助手",
      action: `根据${roleMode.focus}生成详情页、短视频、FAQ 和 7 天日历。`,
      output: "标准运营包",
      check: "每条建议必须有理由和风险"
    },
    {
      stage: "发布复核",
      owner: "人工负责人",
      action: "检查认证、产地、价格、发货、售后和功效表达。",
      output: "可发布版本/需修改清单",
      check: "风险状态达到可发布或需复核标准"
    },
    {
      stage: "数据复盘",
      owner: "复盘助手",
      action: "录入曝光、咨询、加微、成交和客服问题，生成下一轮动作。",
      output: "复盘诊断 + 下周策略",
      check: "至少保留 2 个可验证指标"
    }
  ];
}

function buildReviewLab(form, knowledgeBrief) {
  const primaryChannel = inferPrimaryChannel(form);
  return {
    inputs: [
      { label: "曝光量", placeholder: "例如 3000" },
      { label: "咨询数", placeholder: "例如 42" },
      { label: "加微/留资数", placeholder: "例如 18" },
      { label: "成交数", placeholder: "例如 6" },
      { label: "客服高频问题", placeholder: form.customerQuestions || "例如 价格、发货、真假、保存" }
    ],
    diagnosis: [
      `先看${primaryChannel}的咨询率，再决定是否放大投放。`,
      `如果咨询多但成交少，优先复查价格、规格、运费和信任模块。`,
      `如果咨询少，优先重做前三秒卖点和${knowledgeBrief.contentAngles[0] || "源产地"}内容角度。`
    ],
    nextActions: [
      "保留咨询率最高的一条内容，改写成详情页首屏。",
      "把客服重复问题补进 FAQ 和短视频选题。",
      "下轮只测试一个变量：价格表达、素材角度或 CTA。"
    ]
  };
}

function buildComplianceReview(form, removedClaims) {
  const checks = [
    {
      item: "功效与医疗表达",
      status: /(^|[^不勿禁])(?:宣传|具有|可以|能够|改善|治疗).*(疗效|治愈|降三高|减肥|药效)/.test(form.complianceConstraints + form.existingSellingPoints) ? "需复核" : "通过",
      detail: "食品类表达不能暗示治疗、减肥或疾病改善。"
    },
    {
      item: "认证与权威背书",
      status: form.traceability ? "需复核" : "待补充",
      detail: form.traceability ? "已提供溯源/认证信息，发布前核对凭证。" : "未提供认证或溯源，不能生成背书。"
    },
    {
      item: "价格与交付承诺",
      status: form.priceRange && form.logistics ? "通过" : "待补充",
      detail: "价格、运费、发货、破损补发必须和实际能力一致。"
    },
    {
      item: "极限词与收益承诺",
      status: removedClaims.length ? "已清洗" : "通过",
      detail: removedClaims.length ? `已清洗：${removedClaims.join("、")}` : "未发现明显极限词或收益承诺。"
    }
  ];
  const riskCount = checks.filter((item) => item.status !== "通过").length;
  const score = Math.max(40, 100 - riskCount * 18 - removedClaims.length * 8);
  return {
    score,
    level: score >= 80 ? "可发布前复核" : score >= 60 ? "需人工复核" : "不建议直接发布",
    checks
  };
}

function buildDecisionRationale(form, angle, knowledgeBrief, roleMode) {
  return [
    {
      decision: `主定位选择“${angle.title}”`,
      basedOn: unique([form.category, form.origin, form.targetAudience, knowledgeBrief.contentAngles[0]]),
      whyNot: "不优先走泛泛低价路线，因为乡产单品更需要先建立事实可信度和购买场景。",
      validation: "用两版详情页首屏或两条短视频测试咨询率。"
    },
    {
      decision: `执行模式采用“${roleMode.role}”`,
      basedOn: [roleMode.focus, roleMode.output],
      whyNot: "不直接生成大而全方案，避免一人团队执行成本过高。",
      validation: "一周内只追踪内容咨询率、客服重复问题和加微/留资。"
    },
    {
      decision: "先输出标准运营包，再进入数据复盘",
      basedOn: unique([form.salesChannels || "多渠道", form.materialAssets || "素材待确认", knowledgeBrief.metrics[0]]),
      whyNot: "不一次性承诺销量或投放结果，因为缺少真实转化数据。",
      validation: "录入首轮曝光、咨询、成交后生成下一轮优化动作。"
    }
  ];
}

function buildExportOptions() {
  return [
    { label: "导出 JSON", format: "json", scope: "完整结构化运营包和记录编号" },
    { label: "导出 Markdown", format: "markdown", scope: "适合复制进文档、飞书或交付材料" },
    { label: "打印/PDF", format: "print", scope: "使用浏览器打印为 PDF" }
  ];
}

function buildPositioning(form, completeness, angle) {
  const originLead = form.origin ? `${form.origin}的` : "";
  const audienceLead = form.targetAudience || "目标用户";
  const priceTier = inferPriceTier(form);
  const pricePhrase =
    priceTier === "premium"
      ? "走品质溢价与礼赠表达"
      : priceTier === "value"
        ? "强调稳定品质与高频成交"
        : "走兼顾转化与复购的中客单路线";

  const positioning = `${originLead}${form.productName}面向${audienceLead}，建议围绕“${angle.title}”建立单品表达，${pricePhrase}，避免陷入纯低价竞争。`;
  const finalPositioning = positioning.replace("避免陷入纯低价竞争", "避免陷入纯价格竞争");
  const slogan = unique([
    form.origin && form.origin.replace(/省|市|区|县/g, ""),
    form.category.replace(/礼盒/g, ""),
    angle.title.split("与")[0]
  ])
    .join("，")
    .slice(0, 18);

  return {
    positioning: finalPositioning,
    slogan: slogan || "一地一味，先卖清楚"
  };
}

function buildSellingPoints(form, angle, completeness) {
  const candidates = [
    form.origin && `先用“${form.origin}”做源产地表达，提升真实感与记忆点。`,
    form.existingSellingPoints && `把“${form.existingSellingPoints}”拆成可上架的短句，而不是堆成原始描述。`,
    form.currentPackaging && `围绕“${form.currentPackaging}”重写包装价值，解释它服务于哪类购买场景。`,
    form.targetAudience && `明确服务“${form.targetAudience}”，文案优先围绕使用场景与购买理由展开。`,
    form.salesChannels && `针对“${form.salesChannels}”统一口径，让短视频、详情页和私域客服说同一种语言。`,
    form.seasonality && `把“${form.seasonality}”写进促销节奏，避免全年同一套表达。`,
    form.intakeExtraNotes && `把智能录入保留的“${form.intakeExtraNotes}”作为补充事实，供人工复核后进入正式话术。`,
    form.traceability
      ? `把“${form.traceability}”放进信任模块，作为成交后的放心理由。`
      : "溯源信息不足时，不虚构认证，统一标注“待人工确认”。",
    `整体策略围绕“${angle.pitch}”展开，让表达先有主线再谈素材。`
  ];

  const points = unique(candidates).slice(0, 5);

  while (points.length < 5) {
    points.push(`补充第 ${points.length + 1} 个卖点前，先确认更多一手产品事实。`);
  }

  if (completeness.confidenceScore < 55) {
    points[points.length - 1] = "当前输入较少，先输出最小版本卖点，再由人工补足产品事实。";
  }

  return points;
}

function buildDetailPage(form, angle, completeness) {
  const title = joinFacts([form.origin, form.productName]);
  const subtitle = joinFacts([
    `主打${angle.title}`,
    form.priceRange && `建议价格带 ${form.priceRange}`,
    form.targetAudience && `面向 ${form.targetAudience}`
  ]);

  const modules = [
    {
      heading: "一口看懂这个产品",
      body: joinFacts([
        `${form.productName}当前建议主打“${angle.title}”`,
        form.origin && `重点讲清楚来自 ${form.origin}`,
        form.salesChannels && `适配 ${form.salesChannels} 的统一表达`
      ])
    },
    {
      heading: "为什么现在值得买",
      body: joinFacts([
        form.existingSellingPoints || "现有卖点待补充",
        form.seasonality && `结合 ${form.seasonality} 组织节奏`,
        form.intakeExtraNotes && `补充信息：${form.intakeExtraNotes}`,
        inferPriceTier(form) === "premium"
          ? "详情页强调品质、礼赠和完整包装，不与散装价格做正面比较"
          : "详情页强调场景与稳定供货，不只靠价格刺激下单"
      ])
    },
    {
      heading: "购买与使用提示",
      body: joinFacts([
        form.currentPackaging && `包装形式：${form.currentPackaging}`,
        form.shelfLife ? `保质期：${form.shelfLife}` : "保质期待人工确认",
        form.traceability ? `可展示：${form.traceability}` : "认证或溯源信息待人工确认后再发布"
      ])
    }
  ];

  if (completeness.confidenceScore < 55) {
    modules.push({
      heading: "待补充资料",
      body: "当前输入不足，建议优先补齐产地、包装、渠道和竞品信息后再正式发布。"
    });
  }

  return { title, subtitle, modules };
}

function buildVideoScripts(form, angle) {
  const primaryChannel = inferPrimaryChannel(form);
  const scripts = [
    {
      title: "产地切入版",
      opening: `开场 3 秒先抛出“这款${form.productName}到底凭什么卖得清楚？”`,
      beats: [
        form.origin ? `镜头一：先拍${form.origin}与产品近景，强调从哪里来。` : "镜头一：先拍产品近景，产地待补充后替换。",
        `镜头二：一句话讲清主线“${angle.title}”。`,
        form.existingSellingPoints
          ? `镜头三：把“${form.existingSellingPoints}”拆成 2 个简短卖点。`
          : "镜头三：先展示产品状态，再补录真实卖点。",
        `镜头四：引导用户到${primaryChannel}完成咨询或下单。`
      ],
      cta: "适合做第一条认知视频，目标是把产品说清楚。"
    },
    {
      title: "场景转化版",
      opening: `从“谁会买这款${form.category}”开头，直接进入目标用户场景。`,
      beats: [
        form.targetAudience
          ? `镜头一：点名“${form.targetAudience}”对应的购买场景。`
          : "镜头一：先补充目标客户，再做场景化拍摄。",
        inferPriceTier(form) === "premium"
          ? "镜头二：强调礼赠、体面感和成套包装，不讨论低价。"
          : "镜头二：强调日常使用、家庭果盘或高频复购场景。",
        form.currentPackaging
          ? `镜头三：展示${form.currentPackaging}如何提升交付体验。`
          : "镜头三：包装形式待补充时，不做夸张演绎。",
        "镜头四：引导用户留言“要规格/要团购/要礼盒”。"
      ],
      cta: "适合做成交前一脚，把“为什么买”说清。"
    },
    {
      title: "复购维护版",
      opening: "以客服常见问题为开头，降低复购沟通成本。",
      beats: [
        form.shelfLife ? `镜头一：直接讲保存与食用节奏，保质期为${form.shelfLife}。` : "镜头一：先讲保存提示，保质期待确认。",
        form.traceability
          ? `镜头二：展示${form.traceability}，增强放心感。`
          : "镜头二：如无溯源信息，仅提示“详情可私聊确认”。",
        form.seasonality
          ? `镜头三：结合${form.seasonality}提醒复购或节礼补货。`
          : "镜头三：提醒用户根据家庭消耗节奏补货。",
        "镜头四：引导加入私域，形成统一复购话术。"
      ],
      cta: "适合私域和老客维护，目标是降低解释成本。"
    }
  ];

  return scripts;
}

function answerOrPending(value, prefix) {
  return value ? `${prefix}${value}` : "待人工确认后再对外统一回复。";
}

function summarizeCompetitorInfo(info, priceTier) {
  if (!info) {
    return "待人工确认后再对外统一回复。";
  }

  if (priceTier === "premium") {
    return "竞品更多依赖价格刺激或散装对比，本品应坚持礼赠、完整包装和品质表达。";
  }

  return "竞品普遍使用价格刺激抢成交，本品更适合强调场景、源产地和稳定供货。";
}

function buildFaq(form) {
  const priceTier = inferPriceTier(form);
  return [
    {
      question: "这款产品来自哪里？",
      answer: answerOrPending(form.origin, "当前产地信息为："),
      status: form.origin ? "ready" : "pending"
    },
    {
      question: "适合什么人群购买？",
      answer: answerOrPending(form.targetAudience, "当前建议重点触达："),
      status: form.targetAudience ? "ready" : "pending"
    },
    {
      question: "价格带怎么理解？",
      answer: answerOrPending(form.priceRange, "当前建议零售价格带为："),
      status: form.priceRange ? "ready" : "pending"
    },
    {
      question: "有什么卖点可以一句话说清？",
      answer: answerOrPending(form.existingSellingPoints, "建议优先表达："),
      status: form.existingSellingPoints ? "ready" : "pending"
    },
    {
      question: "保质期和保存方式是什么？",
      answer: answerOrPending(form.shelfLife, "保质期信息为："),
      status: form.shelfLife ? "ready" : "pending"
    },
    {
      question: "有没有溯源或认证信息？",
      answer: answerOrPending(form.traceability, "当前可展示信息为："),
      status: form.traceability ? "ready" : "pending"
    },
    {
      question: "包装是什么样的？",
      answer: answerOrPending(form.currentPackaging, "当前包装形式为："),
      status: form.currentPackaging ? "ready" : "pending"
    },
    {
      question: "适合走哪些销售渠道？",
      answer: answerOrPending(form.salesChannels, "建议优先匹配渠道："),
      status: form.salesChannels ? "ready" : "pending"
    },
    {
      question: "跟竞品相比，应该怎么说差异？",
      answer: summarizeCompetitorInfo(form.competitorInfo, priceTier),
      status: form.competitorInfo ? "ready" : "pending"
    },
    {
      question: "现在最需要人工确认的是什么？",
      answer:
        !form.origin || !form.traceability
          ? "优先核对产地、认证或溯源信息，确认后再大范围对外传播。"
          : "优先核对包装细节与客服统一口径，再进入大规模推广。",
      status: "review"
    }
  ];
}

function buildCalendar(form, angle) {
  const primaryChannel = inferPrimaryChannel(form);
  return [
    {
      day: "Day 1",
      objective: "先把单品讲清楚",
      angle: `围绕“${angle.title}”发布第一条认知内容`,
      deliverable: "一条产地/单品说明短视频 + 详情页首屏标题",
      cta: `引导到${primaryChannel}咨询规格与价格`
    },
    {
      day: "Day 2",
      objective: "拆解 2 个最容易成交的卖点",
      angle: "把现有卖点改写成短句，不堆砌形容词",
      deliverable: "卖点图文 1 组 + 私域问答模板",
      cta: "引导用户留言“想看更多细节”"
    },
    {
      day: "Day 3",
      objective: "加入使用场景",
      angle: form.targetAudience ? `围绕${form.targetAudience}设计内容` : "围绕典型使用场景设计内容",
      deliverable: "场景化短视频 1 条",
      cta: "引导用户收藏或转发给目标购买人群"
    },
    {
      day: "Day 4",
      objective: "补足信任模块",
      angle: form.traceability ? "展示溯源或批次信息" : "明确哪些信息仍待核对",
      deliverable: "客服 FAQ 版本 1 + 风险提示卡片",
      cta: "引导用户私信获取完整信息"
    },
    {
      day: "Day 5",
      objective: "做一次价格表达测试",
      angle:
        inferPriceTier(form) === "premium"
          ? "测试礼赠和品质表达，不走散装比价路线"
          : "测试套餐或囤货表达，不直接打价格战",
      deliverable: "详情页第二屏 + 两版文案 A/B",
      cta: "比较咨询率和收藏率"
    },
    {
      day: "Day 6",
      objective: "推动私域沉淀",
      angle: "把咨询人群导入统一口径的私域触达流程",
      deliverable: "加微话术 + 复购提醒脚本",
      cta: "引导领取规格表或团购清单"
    },
    {
      day: "Day 7",
      objective: "完成一周复盘",
      angle: "看清哪种表达更有效，再决定下周放量方向",
      deliverable: "复盘表 + 下周选题清单",
      cta: "保留高转化内容模板，淘汰低效表达"
    }
  ];
}

function buildRiskNotes(form, removedClaims, completeness) {
  const notes = [];

  if (removedClaims.length) {
    notes.push(`已自动删除风险表达：${removedClaims.join("、")}。`);
  }

  if (!form.origin) {
    notes.push("产地缺失，外部传播时只能写“待人工确认”，不能自行补写。");
  }

  if (!form.traceability) {
    notes.push("未提供认证或溯源信息，不能生成任何未经核验的背书或认证表述。");
  }

  if (completeness.confidenceScore < 55) {
    notes.push("当前输入较少，仅适合内部测试，不建议直接外发。");
  }

  notes.push("发布前必须人工复核规格、包装、发货和客服承诺，避免夸大。");
  return unique(notes);
}

function buildWeeklyReview(form) {
  const primaryChannel = inferPrimaryChannel(form);
  return {
    focus: `第一周先盯住${primaryChannel}渠道的内容清晰度与咨询转化。`,
    metrics: [
      "单条内容咨询率",
      "详情页停留与加微率",
      "客服 FAQ 重复提问次数",
      "老客复购提醒后的响应率"
    ],
    nextActions: [
      "保留转化最高的 2 条表达模板",
      "补齐用户最常追问的事实信息",
      "把一条高转化内容重写成详情页和私域话术"
    ]
  };
}

function buildValidationRecord(form, completeness) {
  return {
    caseName: form.productName,
    inputCompleteness: `${completeness.confidenceScore}%`,
    generatedAt: new Date().toLocaleString("zh-CN", { hour12: false }),
    manualEditRecord: completeness.confidenceScore < 80 ? "建议人工二次校对后发布" : "建议发布前做一次事实核对",
    expectedValue: [
      "把单品启动包初稿时间从半天压缩到 20 分钟以内",
      "让详情页、短视频、私域客服先用同一套表达",
      "便于一名创业者同时服务多个合作社单品"
    ],
    simulatedMetrics: [
      "详情页初稿输出耗时低于 2 分钟",
      "7 个固定板块结构稳定输出",
      "风险项在页面上默认显示，不被隐藏"
    ]
  };
}

export function generateOpsPackage(rawForm) {
  const { sanitizedForm, removedClaims } = sanitizeProductIntake(rawForm);
  const completeness = evaluateCompleteness(sanitizedForm);
  const angle = inferAngle(sanitizedForm);
  const roleMode = {
    role: getRoleMode(sanitizedForm.operatorRole).label,
    focus: getRoleMode(sanitizedForm.operatorRole).focus,
    output: getRoleMode(sanitizedForm.operatorRole).output
  };
  const knowledgeBrief = buildKnowledgeBrief(sanitizedForm);
  const { positioning, slogan } = buildPositioning(sanitizedForm, completeness, angle);
  const sellingPoints = buildSellingPoints(sanitizedForm, angle, completeness);
  const detailPage = buildDetailPage(sanitizedForm, angle, completeness);
  const videoScripts = buildVideoScripts(sanitizedForm, angle);
  const faq = buildFaq(sanitizedForm);
  const calendar = buildCalendar(sanitizedForm, angle);
  const riskNotes = buildRiskNotes(sanitizedForm, removedClaims, completeness);
  const weeklyReview = buildWeeklyReview(sanitizedForm);
  const validationRecord = buildValidationRecord(sanitizedForm, completeness);
  const complianceReview = buildComplianceReview(sanitizedForm, removedClaims);

  return {
    sections: SECTION_TITLES,
    positioning,
    slogan,
    sellingPoints,
    detailPage,
    videoScripts,
    faq,
    calendar,
    riskNotes,
    weeklyReview,
    validationRecord,
    fieldConfidence: buildFieldConfidence(sanitizedForm),
    followUpQuestions: buildFollowUpQuestions(sanitizedForm, completeness),
    roleMode,
    knowledgeBrief,
    sopPlan: buildSopPlan(sanitizedForm, roleMode, knowledgeBrief),
    reviewLab: buildReviewLab(sanitizedForm, knowledgeBrief),
    complianceReview,
    decisionRationale: buildDecisionRationale(sanitizedForm, angle, knowledgeBrief, roleMode),
    exportOptions: buildExportOptions(),
    deploymentChecklist,
    meta: {
      removedClaims,
      missingFields: completeness.missingFields,
      confidenceScore: completeness.confidenceScore,
      confidenceLabel: completeness.confidenceLabel
    }
  };
}

export function flattenPackageText(pkg) {
  return [
    pkg.positioning,
    pkg.slogan,
    ...pkg.sellingPoints,
    pkg.detailPage.title,
    pkg.detailPage.subtitle,
    ...pkg.detailPage.modules.map((item) => `${item.heading}${item.body}`),
    ...pkg.videoScripts.flatMap((item) => [item.title, item.opening, ...item.beats, item.cta]),
    ...pkg.faq.map((item) => `${item.question}${item.answer}`),
    ...pkg.calendar.flatMap((item) => [item.day, item.objective, item.angle, item.deliverable, item.cta]),
    ...pkg.riskNotes,
    pkg.weeklyReview.focus,
    ...pkg.weeklyReview.metrics,
    ...pkg.weeklyReview.nextActions,
    ...(pkg.followUpQuestions || []).flatMap((item) => [item.question, item.why]),
    ...(pkg.sopPlan || []).flatMap((item) => [item.stage, item.action, item.output, item.check]),
    ...(pkg.decisionRationale || []).flatMap((item) => [item.decision, item.whyNot, item.validation])
  ].join("\n");
}
