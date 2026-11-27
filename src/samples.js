export const sampleCases = [
  {
    id: "honey",
    label: "蜂蜜样例输入",
    summary: "用于测试完整输入下的稳定输出，不代表真实合作客户。",
    form: {
      productName: "蜂蜜单品样例",
      category: "土蜂蜜",
      origin: "陕西省商洛市柞水县",
      targetAudience: "城市家庭、送礼客户、私域复购老客",
      priceRange: "98-128元/500g",
      salesChannels: "抖音短视频、微信社群、社区团购",
      existingSellingPoints: "合作社统一收蜜，原蜜灌装，支持批次溯源码查询",
      shelfLife: "18个月",
      traceability: "批次溯源码、蜂场采收记录",
      currentPackaging: "500g玻璃瓶，礼盒版2瓶装",
      currentSalesProblems: "线下熟人转介绍为主，线上详情页弱，短视频更新不稳定，复购提醒缺失",
      competitorInfo: "同价位成熟品牌更强调高颜值包装和礼赠场景，本品优势在真实产地和稳定供货",
      seasonality: "春夏主推日常饮用，秋冬可转向礼盒与家庭常备",
      skuSpec: "500g单瓶、2瓶礼盒、企业团购可定制外盒贴纸",
      supplyCapacity: "首月可稳定供货800瓶，补货周期7天",
      costMargin: "单瓶综合成本约52-60元，目标毛利35%以上（测算假设）",
      logistics: "常温快递，破损补发，48小时内发货",
      promotionGoal: "先验证短视频咨询率和私域复购提醒效果",
      budgetRange: "首轮素材和投流预算3000-5000元",
      campaignWindow: "端午、中秋、春节前45天重点预热",
      materialAssets: "蜂场照片、灌装短视频、溯源码截图、礼盒实拍",
      customerQuestions: "真假蜂蜜、结晶是否正常、儿童能否食用、礼盒是否可开发票",
      complianceConstraints: "不宣传疗效，不使用政府背书，不承诺包销增收",
      intakeExtraNotes: "",
      operatorRole: "founder"
    }
  },
  {
    id: "apple",
    label: "苹果样例输入",
    summary: "卖点偏弱的样例，用于验证系统不走泛化表达。",
    form: {
      productName: "苹果单品样例",
      category: "苹果",
      origin: "陕西省延安市洛川县",
      targetAudience: "通勤家庭、办公室分享用户、社区团购老客",
      priceRange: "59-79元/箱",
      salesChannels: "社区团购、微信私域、短视频同城",
      existingSellingPoints: "脆甜、多汁、新鲜采摘",
      shelfLife: "常温7-10天，冷藏更久",
      traceability: "",
      currentPackaging: "5kg牛皮纸箱，家庭装",
      currentSalesProblems: "同城直播间低价冲击明显，详情页没有差异化故事，复购主要靠降价刺激",
      competitorInfo: "同城果品直播间多以低价秒杀吸引成交，用户容易只比价格",
      seasonality: "秋季上新强，冬季适合家庭囤货和办公室分享",
      skuSpec: "5kg家庭装、10kg办公室分享装",
      supplyCapacity: "采收季日均可发200箱，非采收季库存需提前确认",
      costMargin: "家庭装目标毛利20%-28%（测算假设）",
      logistics: "泡沫网套+纸箱，省内次日达，省外2-3天",
      promotionGoal: "降低低价比价影响，提升办公室分享场景咨询",
      budgetRange: "首轮同城内容预算1000-3000元",
      campaignWindow: "秋季上新、双11前后、春节家庭囤货",
      materialAssets: "果园采摘视频、切面近景、装箱过程、办公室分享场景",
      customerQuestions: "甜度、脆度、坏果赔付、保存周期、是否包邮",
      complianceConstraints: "无溯源时不展示认证，不使用绝对化甜度和排名表达",
      intakeExtraNotes: "",
      operatorRole: "ecommerce"
    }
  },
  {
    id: "grains",
    label: "杂粮礼盒样例输入",
    summary: "高客单价样例，用于验证品质和礼赠路线。",
    form: {
      productName: "杂粮礼盒样例",
      category: "杂粮礼盒",
      origin: "黑龙江省绥化市北林区",
      targetAudience: "企业礼赠客户、健康消费家庭、节礼采购人群",
      priceRange: "168-238元/盒",
      salesChannels: "企业团购、微信私域、社区礼品渠道",
      existingSellingPoints: "礼盒组合包含黑米、黄豆、红豆、燕麦，统一包装",
      shelfLife: "12个月",
      traceability: "原粮批次台账",
      currentPackaging: "天地盖礼盒，内含6袋独立小包装",
      currentSalesProblems: "单价高，用户容易拿它和散装杂粮比价，节礼表达不足",
      competitorInfo: "低价竞品多走散装家庭囤货路线，高价礼盒更强调节庆与体面感",
      seasonality: "中秋、春节、企业慰问季表现更好",
      skuSpec: "6袋组合礼盒，每袋500g，可按企业慰问需求调整组合",
      supplyCapacity: "节前30天可备货1200盒，大单需提前15天确认",
      costMargin: "礼盒综合成本约95-120元，目标毛利30%左右（测算假设）",
      logistics: "礼盒外加运输箱，支持企业批量分地址发货",
      promotionGoal: "验证企业团购询盘和节礼场景转化",
      budgetRange: "首轮样品寄送和素材预算5000-8000元",
      campaignWindow: "中秋前60天、春节前75天、企业慰问季",
      materialAssets: "礼盒开箱图、原粮近景、组合清单、企业慰问场景图",
      customerQuestions: "能否定制贺卡、是否可开发票、起订量、发货周期",
      complianceConstraints: "不宣传保健疗效，不与散装低价竞品做绝对化对比",
      intakeExtraNotes: "",
      operatorRole: "government"
    }
  }
];

export const demoInputNotice = {
  title: "样例输入说明",
  description:
    "以下样例用于测试 ProductIntakeForm 与 OpsPackage 的输出结构，不代表真实签约客户资料。",
  rules: [
    "样例输入用于说明系统生成结构和稳定性，不作为真实合作案例。",
    "公开产业样本单独展示，并附官方来源链接。",
    "正式材料中，样例输入、公开资料事实与项目测算假设保持分层呈现。"
  ]
};
