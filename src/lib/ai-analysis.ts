import OpenAI from "openai";
import type {
  SiteData,
  SWOTAnalysis,
  ScoreData,
  FeatureDiff,
  MonetizationAnalysis,
  GrowthAnalysis,
  ActionItem,
  SeoAudit,
  TechStackAnalysis,
  UserPersonas,
  ActionRoadmap30Days,
  Industry,
  Market,
} from "@/types/analysis";
import {
  SCORE_DIMENSIONS,
  SCORE_DIMENSIONS_MANUFACTURING,
  SCORE_DIMENSIONS_OVERSEAS,
} from "@/types/analysis";
import { extractDomain } from "./utils";

// 惰性初始化：仅在首次请求时构造客户端，避免在 build/import 阶段因缺少
// DEEPSEEK_API_KEY 而报错（容器构建时密钥尚不存在，由平台运行时注入）。
let client: OpenAI | null = null;
function getClient(): OpenAI {
  if (!client) {
    const apiKey = process.env.DEEPSEEK_API_KEY;
    if (!apiKey) throw new Error("服务端未配置 DEEPSEEK_API_KEY，请在部署平台设置环境变量");
    client = new OpenAI({ apiKey, baseURL: "https://api.deepseek.com" });
  }
  return client;
}

export async function generateAnalysis(
  mySite: SiteData,
  competitors: SiteData[],
  industry: Industry,
  market: Market = "domestic"
): Promise<{
  swot: SWOTAnalysis;
  summary: string;
  featureDiff: FeatureDiff;
  monetization: MonetizationAnalysis;
  growth: GrowthAnalysis;
  actions: ActionItem[];
  seo_audit: SeoAudit;
  tech_stack_analysis: TechStackAnalysis;
  user_personas: UserPersonas;
  action_roadmap_30days: ActionRoadmap30Days;
  scores: ScoreData;
}> {
  const allSites = [mySite, ...competitors];

  // ── Build site context block ─────────────────────────────────────────────
  const siteSummary = (site: SiteData, index: number): string => {
    const label = index === 0 ? "【我的产品】" : `【竞品${index}】`;
    const lines: string[] = [`${label} ${extractDomain(site.url)}`];

    if (site.dataSource === "failed") {
      lines.push(
        `  ⚠️ 抓取失败（${site.error || "未知"}）——请用 AI 知识库推断，在 summary 中注明预测`
      );
    }

    // 非 200 状态码提示（403/503 多为 Cloudflare 或地理屏蔽，渲染数据可能不完整）
    if (site.httpStatus && site.httpStatus !== 200) {
      lines.push(
        `  ⚠️ HTTP 状态码: ${site.httpStatus}（可能存在 Cloudflare/地理屏蔽，抓取数据或不完整）`
      );
    }

    if (site.title) lines.push(`  标题: ${site.title}`);
    if (site.description) lines.push(`  描述: ${site.description}`);
    if (site.keywords) lines.push(`  关键词: ${site.keywords}`);

    if (site.headings.length > 0) {
      lines.push(
        `  H1/H2:\n${site.headings.slice(0, 10).map((h) => `    · ${h}`).join("\n")}`
      );
    }
    if (site.features.length > 0) {
      lines.push(
        `  功能点:\n${site.features.slice(0, 8).map((f) => `    · ${f}`).join("\n")}`
      );
    }
    if (site.pricing.length > 0) {
      lines.push(`  定价: ${site.pricing.map((p) => `${p.plan}(${p.price})`).join("、")}`);
    }
    if (site.techStack.length > 0) {
      lines.push(`  技术栈: ${site.techStack.join("、")}`);
    }
    if (site.marketingTools && site.marketingTools.length > 0) {
      lines.push(`  营销工具: ${site.marketingTools.join("、")}`);
    } else {
      lines.push(`  营销工具: 未检测到常见第三方营销工具`);
    }

    if (market === "overseas" && site.overseasData) {
      const ovs = site.overseasData;
      lines.push(
        `  建站系统: ${ovs.cms || "未识别到常见建站系统"}`
      );
      lines.push(
        `  海外社媒矩阵: ${ovs.socialPlatforms.length > 0 ? ovs.socialPlatforms.join("、") : "页面未发现社媒外链（严重缺陷）"}`
      );
      lines.push(
        `  询盘留存通道: ${ovs.inquiryChannels.length > 0 ? ovs.inquiryChannels.join("、") : "未发现 WhatsApp/Email Form 等询盘入口（严重缺陷）"}`
      );
      lines.push(
        `  多语种 hreflang: ${ovs.languages.length > 0 ? ovs.languages.join("、") : "未配置 hreflang 多语言标记"}`
      );
      lines.push(
        `  Schema 结构化数据: ${ovs.hasSchemaMarkup ? "已检测到 JSON-LD / microdata" : "未检测到（影响 Rich Snippets 展示）"}`
      );
    }

    if (industry === "manufacturing" && site.manufacturingData) {
      const mfg = site.manufacturingData;
      lines.push(
        `  认证信息: ${mfg.certifications.length > 0 ? mfg.certifications.join("、") : "页面未发现认证关键词"}`
      );
      lines.push(
        `  技术文档: ${
          mfg.hasDocuments
            ? `发现 ${mfg.documentLinks.length} 个文档链接（PDF/DWG/规格书等）`
            : "未发现可下载的图纸或规格书"
        }`
      );
    }

    return lines.join("\n");
  };

  const contextBlock = allSites.map((s, i) => siteSummary(s, i)).join("\n\n");

  // ── Build score template ─────────────────────────────────────────────────
  // Overseas market overrides industry-specific dimensions
  const dims =
    market === "overseas"
      ? [...SCORE_DIMENSIONS_OVERSEAS]
      : industry === "manufacturing"
      ? [...SCORE_DIMENSIONS_MANUFACTURING]
      : [...SCORE_DIMENSIONS];

  const scoreTemplate = allSites
    .map(
      (s, i) =>
        `{ "name": "${extractDomain(s.url)}", "isMySite": ${i === 0}, "values": [${dims.map(() => 0).join(", ")}] }`
    )
    .join(",\n      ");

  // Build per-site SEO / persona templates
  const seoSiteTemplate = allSites
    .map(
      (s, i) =>
        `{ "url": "${extractDomain(s.url)}", "isMySite": ${i === 0}, "titleDiagnosis": "...", "descDiagnosis": "...", "headingsDiagnosis": "...", "overallScore": 0, "suggestions": ["..."] }`
    )
    .join(",\n      ");

  const personaTemplate = allSites
    .map(
      (s, i) =>
        `{ "site": "${extractDomain(s.url)}", "isMySite": ${i === 0}, "targetBuyer": "...", "corePainPoints": ["..."], "applicationScenarios": ["..."], "decisionFactors": ["..."] }`
    )
    .join(",\n      ");

  // ── Build prompt ─────────────────────────────────────────────────────────
  const prompt =
    market === "overseas"
      ? buildOverseasPrompt(contextBlock, scoreTemplate, seoSiteTemplate, personaTemplate, dims, industry)
      : industry === "manufacturing"
      ? buildManufacturingPrompt(contextBlock, scoreTemplate, seoSiteTemplate, personaTemplate, dims)
      : buildGeneralPrompt(contextBlock, scoreTemplate, seoSiteTemplate, personaTemplate, dims);

  const response = await getClient().chat.completions.create({
    model: "deepseek-chat",
    max_tokens: 8000,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content:
          "你是一位严格遵循 JSON 输出格式的专业分析师。无论任何情况，只输出合法的 JSON 对象，不添加任何 markdown 代码块、前缀文字或后缀说明。",
      },
      { role: "user", content: prompt },
    ],
  });

  const text = response.choices[0]?.message?.content;
  if (!text) throw new Error("AI 返回格式异常");

  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error("无法解析 AI 分析结果");

  return JSON.parse(jsonMatch[0]);
}

// ── General / Internet prompt ─────────────────────────────────────────────────
function buildGeneralPrompt(
  contextBlock: string,
  scoreTemplate: string,
  seoSiteTemplate: string,
  personaTemplate: string,
  dims: readonly string[]
): string {
  return `你是一位拥有 10 年经验的顶级产品经理和市场战略分析师，分析以"干货密度高、直击要害、可立刻落地"著称。

━━━ 分析原则 ━━━
1. 网页抓取数据是现状快照，仅作参考。你必须充分调用行业知识库进行全面分析，不要只复述抓取内容。
2. 拒绝套话废话。每个观点必须包含：具体场景 + 判断依据 + 可执行方向。
3. SWOT 每条 ≥20 字；分析段落每段 ≥150 字；行动建议每条 ≥80 字。
4. 利用营销工具清单分析对方增长飞轮：用了 Pixel 说明投放打法，用了 HubSpot 说明 Inbound 策略。

━━━ 网页抓取数据（含营销工具检测结果）━━━
${contextBlock}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

${jsonTemplate(scoreTemplate, seoSiteTemplate, personaTemplate, dims, {
  featureDiffTitle: "核心功能差异化分析",
  monetizationTitle: "商业化与变现模式分析",
  growthTitle: "用户痛点与流量增长策略",
  scoreDimDesc: `评分说明（1-10 整数，禁止全部得分相差≤2分）：
- ${dims[0]}：H2标题数量和功能点覆盖广度
- ${dims[1]}：有免费套餐/低价计划得高分
- ${dims[2]}：落地页信息架构清晰度、价值主张
- ${dims[3]}：SEO关键词覆盖、品牌认知度
- ${dims[4]}：AI/LLM使用程度、技术栈先进性`,
  seoInstructions: `SEO 诊断说明（互联网/SaaS）：
- titleDiagnosis：Title 标签是否包含核心关键词、长度是否合适（45-65字符）、品牌与功能是否清晰
- descDiagnosis：Meta Description 是否有行动号召、是否覆盖核心卖点、长度是否 120-160 字符
- headingsDiagnosis：H1/H2 的关键词密度、内容架构逻辑、是否有内容营销信号
- overallScore：SEO综合健康度，1-10分`,
  personaInstructions: `用户画像说明（互联网/SaaS）：
- targetBuyer：20字内精准描述核心目标用户（职位/规模/场景）
- corePainPoints：3个最尖锐的痛点（直接影响决策的问题）
- applicationScenarios：2-3个核心使用场景
- decisionFactors：影响购买决策的3个关键因素`,
  roadmapInstructions: `30天路线图说明：
- 分3个阶段：第1-7天（快速诊断与低成本改变）/ 第8-20天（核心优化落地）/ 第21-30天（测效与扩张）
- 每阶段 2-3 个任务，每个任务 priority 必须填 "high"/"medium"/"low"
- detail 每条 ≥ 80 字，包含：具体步骤、工具推荐、预期指标`,
})}`;
}

// ── Manufacturing prompt ───────────────────────────────────────────────────────
function buildManufacturingPrompt(
  contextBlock: string,
  scoreTemplate: string,
  seoSiteTemplate: string,
  personaTemplate: string,
  dims: readonly string[]
): string {
  return `你是一位拥有 15 年 B2B 制造业出海经验的工业品营销专家，精通外贸独立站 SEO、产品文案优化、认证体系和采购商心理。

━━━ 分析原则（制造业专属）━━━
1. 完全抛弃互联网 SaaS 的那套指标。采购商的决策逻辑与消费者完全不同：信任 > 价格，参数 > 故事，资质 > 设计感。
2. 重点关注：认证与资质（ISO/CE/FDA等）、技术文档完整度（尺寸图/规格书）、产品参数专业性、B2B SEO表现。
3. 结合抓取到的认证信息和文档链接进行具体评判，没有认证/文档即为严重缺陷。
4. 营销工具分析侧重 B2B 场景：有无 CRM 集成（HubSpot）、询盘追踪（Clarity/GA）、线下展会引流信号。
5. SWOT 每条 ≥20 字；分析段落每段 ≥150 字；行动建议每条 ≥80 字。

━━━ 网页抓取数据（含制造业专项检测结果）━━━
${contextBlock}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

${jsonTemplate(scoreTemplate, seoSiteTemplate, personaTemplate, dims, {
  featureDiffTitle: "产品与技术差异化对比",
  monetizationTitle: "商业模式与B2B客户开发策略",
  growthTitle: "采购商痛点与B2B流量获取分析",
  scoreDimDesc: `评分说明（1-10 整数，禁止全部得分相差≤2分，制造业专属维度）：
- ${dims[0]}（外链与SEO权重）：B2B平台收录量、行业目录外链、谷歌搜索权威度
- ${dims[1]}（内容专业度）：产品文案是否使用专业术语、参数是否完整、是否有行业深度
- ${dims[2]}（权威认证）：有 ISO/CE/FDA 等国际认证且页面有展示得高分，无认证得低分
- ${dims[3]}（产品说明）：核心技术参数、材质、工作原理的完善程度
- ${dims[4]}（尺寸图与规范）：是否提供可下载的尺寸图/CAD图/规格书，方便采购商核对`,
  seoInstructions: `SEO 诊断说明（制造业/外贸独立站）：
- titleDiagnosis：是否包含产品型号、核心参数关键词（如 "304 stainless steel flange"）
- descDiagnosis：是否有采购驱动的 CTA（"Request a quote"/"Contact factory"）和核心规格
- headingsDiagnosis：产品页 H1/H2 是否覆盖买家搜索词（材质+规格+型号+应用场景）
- overallScore：B2B SEO 健康度，1-10 分`,
  personaInstructions: `用户画像说明（B2B采购商）：
- targetBuyer：20字内描述典型采购决策者（职位/行业/采购规模）
- corePainPoints：3个最关键的采购痛点（交期/认证/最小起订量等）
- applicationScenarios：2-3个典型应用场景（行业+用途）
- decisionFactors：影响最终下单的3个核心因素`,
  roadmapInstructions: `30天路线图说明（制造业出海专属）：
- 分3个阶段：第1-7天（网站基础合规与信任信号补全）/ 第8-20天（产品页 SEO 与文档优化）/ 第21-30天（B2B 询盘渠道开拓）
- 每阶段 2-3 个任务，每个任务 priority 必须填 "high"/"medium"/"low"
- detail 每条 ≥ 80 字，包含：具体步骤、工具推荐、预期询盘量/排名变化`,
})}`;
}

// ── Overseas / cross-border prompt ────────────────────────────────────────────
function buildOverseasPrompt(
  contextBlock: string,
  scoreTemplate: string,
  seoSiteTemplate: string,
  personaTemplate: string,
  dims: readonly string[],
  industry: Industry
): string {
  const industryFlavor =
    industry === "manufacturing"
      ? "分析对象为外贸制造业企业，请额外结合 B2B 采购商决策逻辑（信任 > 价格，认证 > 故事）评判。"
      : "分析对象为面向海外用户的互联网/数字产品，请结合海外用户增长与订阅转化逻辑评判。";

  return `你是一位拥有 15 年经验的全球跨境贸易与 Google SEO 专家，精通 Google 搜索算法、海外社媒营销（LinkedIn/YouTube/Meta）、独立站询盘转化和多语种本土化运营。你的分析视角是帮助中国企业出海，对标的是欧美本土竞争对手的水准。

━━━ 分析原则（海外/出海市场专属）━━━
1. SEO 诊断标准完全对齐 Google 搜索算法规则，禁止使用百度 SEO 思维：
   - Title 标签 50-60 字符（英文），核心关键词前置，避免堆砌
   - Meta Description 120-158 字符，含明确 CTA（如 "Get a free quote"）
   - 必须评估 Schema 结构化数据（JSON-LD）配置情况——它直接决定 Rich Snippets 展示资格
   - 必须评估移动端友好度（Mobile-first Indexing）和 Core Web Vitals 信号
   - H1/H2 需覆盖海外买家真实搜索意图（Search Intent），而非中式直译关键词
2. 五大核心评估指标（与评分维度一一对应）：
   ① 全球 SEO 与域名权威度（Domain Authority、外链质量、Google 收录表现）
   ② 国际权威认证（CE/RoHS/UL/FCC/FDA 等，页面是否展示证书）
   ③ 本土化文案与多语种能力（hreflang 配置、文案是否地道、是否有中式英语）
   ④ 海外社媒矩阵（LinkedIn/YouTube/Facebook/Instagram 的布局与外链）
   ⑤ 询盘留存通道（HubSpot/WhatsApp/Email Form 等 Lead Gen 基础设施）
3. ${industryFlavor}
4. 抓取数据中的「海外社媒矩阵」「询盘留存通道」「多语种 hreflang」「Schema 结构化数据」字段是实测结果，必须直接引用评判，缺失项即为硬伤。
5. SWOT 每条 ≥20 字；分析段落每段 ≥150 字；行动建议每条 ≥80 字。

━━━ 术语规范 ━━━
报告正文使用中文撰写，但所有专业术语必须保留准确的英文原文，禁止生硬直译。例如：Lead Gen（询盘获取）、Rich Snippets（富媒体摘要）、Domain Authority（域名权威度）、hreflang、Core Web Vitals、Search Intent（搜索意图）、Backlinks（外链）、CTA、Landing Page。首次出现时可附中文括注。

━━━ 网页抓取数据（含海外市场专项检测结果）━━━
${contextBlock}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

${jsonTemplate(scoreTemplate, seoSiteTemplate, personaTemplate, dims, {
  featureDiffTitle: "产品与本土化竞争力差异分析",
  monetizationTitle: "海外商业模式与询盘转化策略",
  growthTitle: "全球流量获取与海外社媒增长策略",
  scoreDimDesc: `评分说明（1-10 整数，禁止全部得分相差≤2分，海外市场专属维度）：
- ${dims[0]}（全球SEO权威度）：Google 收录与排名信号、Backlinks 质量、Domain Authority、Schema 结构化数据配置
- ${dims[1]}（国际认证资质）：CE/RoHS/UL/FCC/FDA 等国际认证的持有与页面展示情况，无认证展示得低分
- ${dims[2]}（本土化多语种）：hreflang 多语言配置、文案地道程度、货币/单位/合规本土化细节
- ${dims[3]}（海外社媒矩阵）：LinkedIn/YouTube/Facebook/Instagram 等平台布局完整度与页面外链
- ${dims[4]}（询盘留存通道）：WhatsApp/Email Form/HubSpot/Calendly 等 Lead Gen 通道的覆盖与易用性`,
  seoInstructions: `SEO 诊断说明（严格按 Google 算法标准）：
- titleDiagnosis：Title 是否 50-60 字符、核心关键词是否前置、是否符合海外买家 Search Intent
- descDiagnosis：Meta Description 是否 120-158 字符、是否含地道英文 CTA、是否覆盖核心卖点
- headingsDiagnosis：H1/H2 是否覆盖买家真实搜索词、是否有中式英语、内容架构是否符合 Mobile-first 阅读习惯
- overallScore：Google SEO 综合健康度（1-10 分），Schema 缺失、无 hreflang、移动端不友好均需扣分
- suggestions 中必须包含 Schema 结构化数据与 Rich Snippets 相关的具体建议`,
  personaInstructions: `用户画像说明（海外买家）：
- targetBuyer：20字内描述典型海外买家（国家/地区 + 职位/角色 + 采购或使用场景）
- corePainPoints：3个最关键的痛点（如交期与物流、认证合规、时差沟通、付款方式）
- applicationScenarios：2-3个目标市场的典型应用场景
- decisionFactors：影响海外买家下单的3个核心因素（如 MOQ、认证、本土化服务）`,
  roadmapInstructions: `30天路线图说明（出海专属）：
- 分3个阶段：第1-7天（Google SEO 基础合规：Schema/hreflang/移动端体验）/ 第8-20天（询盘通道与本土化文案优化）/ 第21-30天（海外社媒矩阵与外链建设）
- 每阶段 2-3 个任务，每个任务 priority 必须填 "high"/"medium"/"low"
- detail 每条 ≥ 80 字，包含：具体步骤、工具推荐（如 Google Search Console、Ahrefs、HubSpot）、预期询盘量或排名变化`,
})}`;
}

// ── Shared JSON template ───────────────────────────────────────────────────────
function jsonTemplate(
  scoreTemplate: string,
  seoSiteTemplate: string,
  personaTemplate: string,
  dims: readonly string[],
  labels: {
    featureDiffTitle: string;
    monetizationTitle: string;
    growthTitle: string;
    scoreDimDesc: string;
    seoInstructions: string;
    personaInstructions: string;
    roadmapInstructions: string;
  }
): string {
  return `请输出以下 JSON 格式的完整分析（只返回 JSON，禁止 markdown 包裹）：

{
  "summary": "3-4句高密度摘要：核心能力差距、最大机会、最紧迫风险、整体战局判断",

  "swot": {
    "strengths": ["具体优势（≥20字，结合抓取数据）", "优势2", "优势3", "优势4"],
    "weaknesses": ["具体劣势（说明影响）", "劣势2", "劣势3"],
    "opportunities": ["可把握机会（说明如何利用）", "机会2", "机会3"],
    "threats": ["具体威胁（描述场景）", "威胁2", "威胁3"]
  },

  "featureDiff": {
    "analysis": "200字以上。${labels.featureDiffTitle}——深入对比双方差距，引用真实抓取内容",
    "myAdvantages": ["具体领先点1（说明用户价值）", "领先点2", "领先点3"],
    "gaps": ["具体差距1（描述影响）", "差距2", "差距3"]
  },

  "monetization": {
    "analysis": "150字以上。${labels.monetizationTitle}——分析变现模式、定价逻辑、转化钩子",
    "insights": ["关键洞察1（具体可复用）", "洞察2", "洞察3"]
  },

  "growth": {
    "analysis": "150字以上。${labels.growthTitle}——基于关键词和H1/H2推断SEO策略和获客渠道，结合营销工具判断其投放打法",
    "strategies": ["可立刻借鉴的策略1（说明怎么做）", "策略2", "策略3"]
  },

  "actions": [
    { "title": "动词+名词（≤10字）", "detail": "80字以上具体执行指南：做什么、为什么现在做、怎么分步执行、预期效果" },
    { "title": "行动2", "detail": "80字以上" },
    { "title": "行动3", "detail": "80字以上" },
    { "title": "行动4", "detail": "80字以上" }
  ],

  "seo_audit": {
    "sites": [
      ${seoSiteTemplate}
    ],
    "comparison": "150字以上，综合对比各站点 SEO 健康度差异，指出最值得优先改进的方向"
  },

  "tech_stack_analysis": {
    "analysis": "150字以上，基于检测到的技术栈和营销工具，分析各方的技术成熟度、增长飞轮策略、数据驱动能力",
    "insights": ["技术洞察1（结合具体工具说明策略含义）", "洞察2", "洞察3"]
  },

  "user_personas": {
    "personas": [
      ${personaTemplate}
    ],
    "comparison": "100字以上，对比各站点目标用户画像的差异，说明市场定位差异化机会"
  },

  "action_roadmap_30days": {
    "phases": [
      {
        "period": "第1-7天",
        "theme": "快速诊断与低成本改变",
        "tasks": [
          { "title": "任务标题（≤15字）", "detail": "80字以上，具体步骤+工具推荐+预期指标", "priority": "high" },
          { "title": "任务2", "detail": "80字以上", "priority": "medium" }
        ]
      },
      {
        "period": "第8-20天",
        "theme": "核心优化落地",
        "tasks": [
          { "title": "任务标题", "detail": "80字以上", "priority": "high" },
          { "title": "任务2", "detail": "80字以上", "priority": "high" },
          { "title": "任务3", "detail": "80字以上", "priority": "medium" }
        ]
      },
      {
        "period": "第21-30天",
        "theme": "测效与扩张",
        "tasks": [
          { "title": "任务标题", "detail": "80字以上", "priority": "medium" },
          { "title": "任务2", "detail": "80字以上", "priority": "low" }
        ]
      }
    ],
    "expectedOutcomes": "完成30天路线图后预期的3个具体可量化成果"
  },

  "scores": {
    "sites": [
      ${scoreTemplate}
    ]
  }
}

${labels.scoreDimDesc}

${labels.seoInstructions}

${labels.personaInstructions}

${labels.roadmapInstructions}

⚠️ 关键提醒：scores 中 values 数组必须是 ${dims.length} 个 1-10 的整数，对应维度：${dims.join("、")}。禁止全部网站在同一维度得分相差 ≤2 分，要拉开差距体现真实竞争格局。`;
}
