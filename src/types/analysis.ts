export type Industry = "general" | "manufacturing";

export type Market = "domestic" | "overseas";

export interface DiscoveredCompetitor {
  name: string;
  url: string;
  pitch: string;
}

export interface DiscoverRequest {
  url?: string;
  description?: string;
  industry: Industry;
  market?: Market;
}

export interface CompetitorInput {
  myUrl: string;
  competitorUrls: string[];
  industry: Industry;
  market?: Market;
}

export interface ManufacturingData {
  certifications: string[];
  documentLinks: string[];
  hasDocuments: boolean;
}

// Overseas-market signals scanned from the page (social links, inquiry
// channels, localization and structured data readiness)
export interface OverseasData {
  socialPlatforms: string[];
  inquiryChannels: string[];
  languages: string[];
  hasSchemaMarkup: boolean;
  cms: string | null;
}

export interface SiteData {
  url: string;
  title: string;
  description: string;
  keywords: string;
  headings: string[];
  features: string[];
  pricing: PricingInfo[];
  techStack: string[];
  marketingTools: string[];
  dataSource: "scraped" | "failed";
  // 页面真实 HTTP 状态码（200 正常 / 403 多为 Cloudflare 拦截 / 404 等）
  httpStatus?: number;
  // 抓取方式：headless 无头浏览器渲染 or 纯 fetch 降级
  renderMode?: "browser" | "fetch";
  manufacturingData?: ManufacturingData;
  overseasData?: OverseasData;
  traffic?: TrafficData;
  error?: string;
}

export interface PricingInfo {
  plan: string;
  price: string;
  features: string[];
}

export interface TrafficData {
  estimatedMonthlyVisits: string;
  bounceRate?: string;
  avgSessionDuration?: string;
  topCountries?: string[];
}

export interface SWOTAnalysis {
  strengths: string[];
  weaknesses: string[];
  opportunities: string[];
  threats: string[];
}

export interface FeatureDiff {
  analysis: string;
  myAdvantages: string[];
  gaps: string[];
}

export interface MonetizationAnalysis {
  analysis: string;
  insights: string[];
}

export interface GrowthAnalysis {
  analysis: string;
  strategies: string[];
}

export interface ActionItem {
  title: string;
  detail: string;
}

// ── SEO Audit ────────────────────────────────────────────────────────────────
export interface SeoSiteAudit {
  url: string;
  isMySite: boolean;
  titleDiagnosis: string;
  descDiagnosis: string;
  headingsDiagnosis: string;
  overallScore: number;
  suggestions: string[];
}

export interface SeoAudit {
  sites: SeoSiteAudit[];
  comparison: string;
}

// ── Tech Stack Analysis ───────────────────────────────────────────────────────
export interface TechStackAnalysis {
  analysis: string;
  insights: string[];
}

// ── User Personas ─────────────────────────────────────────────────────────────
export interface UserPersona {
  site: string;
  isMySite: boolean;
  targetBuyer: string;
  corePainPoints: string[];
  applicationScenarios: string[];
  decisionFactors: string[];
}

export interface UserPersonas {
  personas: UserPersona[];
  comparison: string;
}

// ── 30-Day Action Roadmap ─────────────────────────────────────────────────────
export interface RoadmapTask {
  title: string;
  detail: string;
  priority: "high" | "medium" | "low";
}

export interface RoadmapPhase {
  period: string;
  theme: string;
  tasks: RoadmapTask[];
}

export interface ActionRoadmap30Days {
  phases: RoadmapPhase[];
  expectedOutcomes: string;
}

// ── Score Dimensions ──────────────────────────────────────────────────────────
export const SCORE_DIMENSIONS = [
  "功能丰富度",
  "价格竞争力",
  "用户体验",
  "市场声量",
  "技术创新",
] as const;

export const SCORE_DIMENSIONS_MANUFACTURING = [
  "外链与SEO权重",
  "内容专业度",
  "权威认证",
  "产品说明",
  "尺寸图与规范",
] as const;

// Overseas market overrides industry dimensions when selected
export const SCORE_DIMENSIONS_OVERSEAS = [
  "全球SEO权威度",
  "国际认证资质",
  "本土化多语种",
  "海外社媒矩阵",
  "询盘留存通道",
] as const;

export type ScoreDimension = (typeof SCORE_DIMENSIONS)[number];
export type ScoreDimensionMfg = (typeof SCORE_DIMENSIONS_MANUFACTURING)[number];
export type ScoreDimensionOverseas = (typeof SCORE_DIMENSIONS_OVERSEAS)[number];

export interface ScoreSite {
  name: string;
  isMySite: boolean;
  values: number[];
}

export interface ScoreData {
  sites: ScoreSite[];
}

export interface ComparisonResult {
  mySite: SiteData;
  competitors: SiteData[];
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
  industry: Industry;
  market: Market;
  hasPredictedData: boolean;
}

export interface AnalysisState {
  status: "idle" | "loading" | "success" | "error";
  result?: ComparisonResult;
  error?: string;
}
