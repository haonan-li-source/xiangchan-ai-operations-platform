export const roleModes = {
  cooperative: {
    label: "合作社模式",
    focus: "把产地、供货、包装、资质和交付事实先说清楚。",
    output: "优先输出产品事实清单、基础详情页和客服统一口径。"
  },
  founder: {
    label: "创业者模式",
    focus: "低预算验证、快速内容测试和私域沉淀。",
    output: "优先输出一周执行节奏、低成本素材清单和复盘指标。"
  },
  ecommerce: {
    label: "电商运营模式",
    focus: "详情页转化、价格表达、竞品差异和平台合规。",
    output: "优先输出详情页结构、短视频脚本和价格测试动作。"
  },
  government: {
    label: "管理汇报模式",
    focus: "产业价值、可复制性、社会效益和风险边界。",
    output: "优先输出模式说明、验证指标和可复用 SOP。"
  }
};

export const categoryKnowledge = [
  {
    match: /蜂蜜|蜜/i,
    category: "蜂蜜",
    facts: ["避免医疗功效表达", "重点核验产地、批次、检测或溯源信息", "结晶、保存、真假辨别是高频客服问题"],
    contentAngles: ["源产地真实感", "家庭常备", "节礼礼盒", "批次可查询"],
    compliance: ["不得宣传治愈、降三高、减肥等功效", "无检测或认证时不要暗示权威背书"]
  },
  {
    match: /苹果|水果|梨|橙|橘|桃/i,
    category: "水果",
    facts: ["新鲜度、分级、发货保护和售后规则影响转化", "办公室分享和家庭果盘是常见消费场景"],
    contentAngles: ["当季新鲜", "家庭果盘", "办公室分享", "礼盒送达"],
    compliance: ["不要承诺绝对甜度或无损到货", "产地和等级需要按实际批次说明"]
  },
  {
    match: /杂粮|米|豆|粮|礼盒/i,
    category: "杂粮/礼盒",
    facts: ["组合规格、包装完整度和节庆节点影响客单价", "企业团购关注发票、交付周期和定制能力"],
    contentAngles: ["健康餐桌", "节礼体面", "企业福利", "家庭囤货"],
    compliance: ["不要宣传保健疗效", "团购交付承诺必须和供货能力一致"]
  },
  {
    match: /茶|食用菌|菌菇|木耳|香菇/i,
    category: "泛乡产",
    facts: ["需要明确等级、产地、保存和适用场景", "素材真实性比空泛品牌故事更重要"],
    contentAngles: ["源产地", "日常使用", "礼赠", "复购"],
    compliance: ["资质缺失时不要虚构认证", "不要夸大营养或健康收益"]
  }
];

export const platformKnowledge = [
  {
    match: /抖音|短视频|直播/i,
    platform: "短视频/直播",
    guidance: ["前三秒讲清产品差异", "素材优先用产地、开箱、客服问题", "不要在视频口播中出现功效承诺"],
    metrics: ["3 秒完播率", "评论咨询率", "私信率", "加微率"]
  },
  {
    match: /微信|私域|社群|朋友圈/i,
    platform: "微信私域",
    guidance: ["用 FAQ 降低重复解释", "用老客复购提醒验证需求", "把规格、售后、发货统一成固定话术"],
    metrics: ["老客响应率", "咨询转化率", "复购提醒回复率"]
  },
  {
    match: /团购|企业|福利/i,
    platform: "团购/企业采购",
    guidance: ["优先说明规格、发票、定制和交付周期", "用样品和报价单推动询盘", "不要承诺超出库存能力的大单"],
    metrics: ["询盘数", "报价单索取数", "样品转化率"]
  },
  {
    match: /淘宝|天猫|京东|拼多多|电商/i,
    platform: "电商平台",
    guidance: ["详情页先讲购买理由，再讲规格和售后", "标题避免夸大词和极限词", "评价问题要反哺详情页"],
    metrics: ["详情页停留", "收藏加购率", "客服咨询率", "退款原因"]
  }
];

export const deploymentChecklist = [
  "本地演示：npm install 后 npm start，访问 127.0.0.1:4173。",
  "局域网演示：把 host 改成 0.0.0.0，用同一 Wi-Fi 下的电脑或手机访问本机 IP。",
  "可移植压缩包：不携带 config/api.local.json、node_modules 和生成记录，避免泄露密钥。",
  "云端部署：API Key 只放服务端环境变量，前端不能暴露 DeepSeek 或 Tavily Key。",
  "多人使用：后续需要账号、项目空间、权限、配额和生成记录隔离。"
];

export function resolveRoleMode(value) {
  return roleModes[value] ? value : "founder";
}

export function getRoleMode(value) {
  return roleModes[resolveRoleMode(value)];
}

export function getCategoryKnowledge(category = "", productName = "") {
  const text = `${category} ${productName}`;
  return categoryKnowledge.find((item) => item.match.test(text)) || categoryKnowledge[categoryKnowledge.length - 1];
}

export function getPlatformKnowledge(channels = "") {
  const matched = platformKnowledge.filter((item) => item.match.test(channels));
  return matched.length ? matched : [platformKnowledge[0]];
}
