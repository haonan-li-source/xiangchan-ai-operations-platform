/**
 * @typedef {Object} ProductIntakeForm
 * @property {string} productName
 * @property {string} category
 * @property {string} origin
 * @property {string} targetAudience
 * @property {string} priceRange
 * @property {string} salesChannels
 * @property {string} existingSellingPoints
 * @property {string} shelfLife
 * @property {string} traceability
 * @property {string} currentPackaging
 * @property {string} currentSalesProblems
 * @property {string} competitorInfo
 * @property {string} seasonality
 * @property {string} [skuSpec]
 * @property {string} [supplyCapacity]
 * @property {string} [costMargin]
 * @property {string} [logistics]
 * @property {string} [promotionGoal]
 * @property {string} [budgetRange]
 * @property {string} [campaignWindow]
 * @property {string} [materialAssets]
 * @property {string} [customerQuestions]
 * @property {string} [complianceConstraints]
 * @property {string} [intakeExtraNotes]
 * @property {string} [operatorRole]
 */

/**
 * @typedef {Object} ValidationRecord
 * @property {string} caseName
 * @property {string} inputCompleteness
 * @property {string} generatedAt
 * @property {string} manualEditRecord
 * @property {string[]} expectedValue
 * @property {string[]} simulatedMetrics
 */

/**
 * @typedef {Object} OpsPackage
 * @property {Array<{id: string, title: string}>} sections
 * @property {string} positioning
 * @property {string} slogan
 * @property {string[]} sellingPoints
 * @property {{title: string, subtitle: string, modules: Array<{heading: string, body: string}>}} detailPage
 * @property {Array<{title: string, opening: string, beats: string[], cta: string}>} videoScripts
 * @property {Array<{question: string, answer: string, status: string}>} faq
 * @property {Array<{day: string, objective: string, angle: string, deliverable: string, cta: string}>} calendar
 * @property {string[]} riskNotes
 * @property {{focus: string, metrics: string[], nextActions: string[]}} weeklyReview
 * @property {ValidationRecord} validationRecord
 * @property {Array<{title: string, finding: string, evidenceRefs: string[], confidence: string}>} [diagnosis]
 * @property {Array<{area: string, recommendation: string, reason: string, risk: string}>} [recommendations]
 * @property {Array<{field: string, label: string, value: string, confidence: string, source: string, action: string}>} [fieldConfidence]
 * @property {Array<{field: string, question: string, why: string, priority: string}>} [followUpQuestions]
 * @property {{role: string, focus: string, output: string}} [roleMode]
 * @property {{category: string, facts: string[], contentAngles: string[], platformGuidance: string[], metrics: string[]}} [knowledgeBrief]
 * @property {Array<{stage: string, owner: string, action: string, output: string, check: string}>} [sopPlan]
 * @property {{inputs: Array<{label: string, placeholder: string}>, diagnosis: string[], nextActions: string[]}} [reviewLab]
 * @property {{score: number, level: string, checks: Array<{item: string, status: string, detail: string}>}} [complianceReview]
 * @property {Array<{decision: string, basedOn: string[], whyNot: string, validation: string}>} [decisionRationale]
 * @property {Array<{label: string, format: string, scope: string}>} [exportOptions]
 * @property {string[]} [deploymentChecklist]
 * @property {Array<{id: string, title: string, url: string, snippet: string, sourceType: string, usedFor: string}>} [sources]
 * @property {Array<{step: string, label: string, status: string, detail: string}>} [workflowTrace]
 * @property {{removedClaims: string[], missingFields: string[], confidenceScore: number, confidenceLabel: string, source?: string, model?: string, recordId?: string, fallbackReason?: string}} meta
 */

export const SECTION_TITLES = [
  { id: "positioning", title: "定位与口号" },
  { id: "selling-points", title: "五个核心卖点" },
  { id: "detail-page", title: "详情页文案" },
  { id: "video-scripts", title: "短视频脚本" },
  { id: "faq", title: "客服 FAQ" },
  { id: "calendar", title: "7 天推广日历" },
  { id: "risk-review", title: "风险提示与周复盘" }
];
