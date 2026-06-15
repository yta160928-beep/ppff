import * as cheerio from "cheerio";
import type {
  SiteData,
  PricingInfo,
  ManufacturingData,
  OverseasData,
  Industry,
  Market,
} from "@/types/analysis";
import { normalizeUrl } from "./utils";
import {
  fetchRendered,
  BrowserUnavailableError,
  type RenderResult,
} from "./browser";

const FETCH_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
};

// 纯 fetch 降级路径：仅当无头浏览器无法启动（如未安装 Chromium 二进制）时使用，
// 保证服务不至于完全不可用。正常情况下走 browser 渲染路径。
async function fetchPlain(url: string): Promise<RenderResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  const response = await fetch(url, {
    headers: FETCH_HEADERS,
    redirect: "follow",
    signal: controller.signal,
  }).finally(() => clearTimeout(timer));

  const html = await response.text();
  const headers: Record<string, string> = {};
  response.headers.forEach((v, k) => (headers[k] = v));
  return { html, status: response.status, headers, finalUrl: response.url || url };
}

export async function scrapeSite(
  url: string,
  industry: Industry = "general",
  market: Market = "domestic"
): Promise<SiteData> {
  const normalizedUrl = normalizeUrl(url);

  try {
    // 优先用无头浏览器渲染，执行目标站点 JS，抓取 React/Next.js/Vue 动态内容；
    // 仅在浏览器启动失败时降级到纯 fetch。
    let renderMode: "browser" | "fetch" = "browser";
    let rendered: RenderResult;
    try {
      rendered = await fetchRendered(normalizedUrl, {
        // 等到 body 这一核心标签出现后再提取 HTML
        waitForSelector: "body",
        timeout: 30000,
      });
    } catch (err) {
      if (err instanceof BrowserUnavailableError) {
        renderMode = "fetch";
        rendered = await fetchPlain(normalizedUrl);
      } else {
        throw err;
      }
    }

    const { html, status: httpStatus, headers: rawHeaders } = rendered;

    // 4xx/5xx 视为抓取失败（403 多为 Cloudflare 拦截，可后续接住宅代理破解）
    if (httpStatus >= 400) throw new Error(`HTTP ${httpStatus}`);

    // 将响应头转成标准 Headers 对象，复用既有 extractTechStack 逻辑
    const responseHeaders = new Headers(rawHeaders);

    // Extract marketing tools from raw HTML BEFORE cleaning the DOM
    const marketingTools = extractMarketingTools(html);
    const cms = detectCms(html);

    const $ = cheerio.load(html);

    // Overseas signals need <link>/<a>/JSON-LD nodes — collect before cleanup
    const overseasData =
      market === "overseas" ? extractOverseasData($, html, cms) : undefined;

    // Remove noisy elements for text extraction
    $("script, style, noscript, nav, footer, [class*='cookie'], [id*='cookie']").remove();

    const title =
      $("title").first().text().trim() ||
      $('meta[property="og:title"]').attr("content") ||
      "";

    const description =
      $('meta[name="description"]').attr("content")?.trim() ||
      $('meta[property="og:description"]').attr("content")?.trim() ||
      "";

    const keywords = $('meta[name="keywords"]').attr("content")?.trim() || "";

    const headings = extractHeadings($);
    const features = extractFeatures($);
    const pricing = extractPricing($);
    const techStack = extractTechStack($, responseHeaders);
    if (cms) techStack.unshift(cms);
    const manufacturingData =
      industry === "manufacturing" ? extractManufacturingData($) : undefined;

    return {
      url: normalizedUrl,
      title,
      description,
      keywords,
      headings,
      features,
      pricing,
      techStack: [...new Set(techStack)].slice(0, 8),
      marketingTools,
      dataSource: "scraped",
      httpStatus,
      renderMode,
      manufacturingData,
      overseasData,
    };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.name === "AbortError" || err.name === "TimeoutError"
          ? "请求超时（30s）"
          : err.message
        : "抓取失败";

    return {
      url: normalizedUrl,
      title: "",
      description: "",
      keywords: "",
      headings: [],
      features: [],
      pricing: [],
      techStack: [],
      marketingTools: [],
      dataSource: "failed",
      manufacturingData:
        industry === "manufacturing"
          ? { certifications: [], documentLinks: [], hasDocuments: false }
          : undefined,
      overseasData:
        market === "overseas"
          ? { socialPlatforms: [], inquiryChannels: [], languages: [], hasSchemaMarkup: false, cms: null }
          : undefined,
      error: message,
    };
  }
}

// ── Marketing Tool Detection (scans raw HTML) ─────────────────────────────────
const MARKETING_TOOL_PATTERNS: [RegExp, string][] = [
  // Analytics
  [/gtag\s*\(\s*['"]config['"]\s*,\s*['"]G-|googletagmanager\.com\/gtag\/js\?id=G-/i, "Google Analytics 4"],
  [/google-analytics\.com|googletagmanager\.com|gtag\s*\(|_gaq\s*\./i, "Google Analytics / GTM"],
  [/clarity\.ms/i, "Microsoft Clarity"],
  [/hotjar\.com/i, "Hotjar"],
  [/mixpanel\.com/i, "Mixpanel"],
  [/segment\.com\/analytics/i, "Segment"],
  [/plausible\.io/i, "Plausible Analytics"],
  [/matomo\.org|piwik/i, "Matomo"],
  [/amplitude\.com/i, "Amplitude"],
  // Ads & Pixels
  [/fbevents\.js|connect\.facebook\.net|fbq\s*\(\s*['"]init['"]/i, "Meta Pixel"],
  [/googleadservices\.com|\/conversion\?/i, "Google Ads"],
  [/analytics\.tiktok\.com|tiktok.*pixel/i, "TikTok Pixel"],
  [/ads-twitter\.com|static\.ads-twitter/i, "Twitter / X Ads"],
  [/snap\.licdn\.com|linkedin\.com\/insight/i, "LinkedIn Insight Tag"],
  // CRM & Marketing Automation
  [/hs-scripts\.com|js\.hubspot\.com|hs-analytics/i, "HubSpot"],
  [/mktoweb\.com|marketo\.net/i, "Marketo"],
  [/pardot\.com/i, "Salesforce Pardot"],
  [/klaviyo\.com/i, "Klaviyo"],
  [/mailchimp\.com/i, "Mailchimp"],
  // Live Chat & Support
  [/intercomcdn\.com|intercom\.io/i, "Intercom"],
  [/drift\.com|js\.driftt\.com/i, "Drift"],
  [/static\.zdassets\.com|zendesk\.com/i, "Zendesk"],
  [/crisp\.chat/i, "Crisp Chat"],
  [/tawk\.to/i, "Tawk.to"],
  // A/B Testing
  [/optimizely\.com/i, "Optimizely"],
  [/vwo\.com|wingify/i, "VWO"],
  // Payment
  [/js\.stripe\.com/i, "Stripe"],
  [/js\.paddle\.com/i, "Paddle"],
];

function extractMarketingTools(html: string): string[] {
  const found: string[] = [];
  for (const [pattern, name] of MARKETING_TOOL_PATTERNS) {
    if (pattern.test(html)) found.push(name);
  }
  // GA4 hit supersedes the generic GA/GTM entry
  if (found.includes("Google Analytics 4")) {
    return found.filter((n) => n !== "Google Analytics / GTM");
  }
  return found;
}

// ── CMS / site-builder detection (overseas-common platforms) ─────────────────
const CMS_PATTERNS: [RegExp, string][] = [
  [/woocommerce|wp-content\/plugins\/woocommerce/i, "WordPress (WooCommerce)"],
  [/wp-content|wp-includes|wp-json/i, "WordPress"],
  [/cdn\.shopify\.com|myshopify\.com|Shopify\.theme/i, "Shopify"],
  [/assets\.website-files\.com|data-wf-page|data-wf-site/i, "Webflow"],
  [/_next\/static/i, "Next.js"],
  [/cdn\.bigcommerce\.com/i, "BigCommerce"],
  [/static\.parastorage\.com|wixstatic\.com/i, "Wix"],
  [/squarespace\.com|static1\.squarespace/i, "Squarespace"],
  [/mage\/cookies|Magento_/i, "Magento"],
];

function detectCms(html: string): string | null {
  for (const [pattern, name] of CMS_PATTERNS) {
    if (pattern.test(html)) return name;
  }
  return null;
}

// ── Overseas-market signal extraction ─────────────────────────────────────────
const SOCIAL_PLATFORM_PATTERNS: [RegExp, string][] = [
  [/linkedin\.com\/(company|in|school)/i, "LinkedIn"],
  [/youtube\.com\/(channel|c\/|@|user)|youtu\.be/i, "YouTube"],
  [/facebook\.com\/(?!sharer)[\w.]+/i, "Facebook"],
  [/instagram\.com\/[\w.]+/i, "Instagram"],
  [/(twitter|x)\.com\/(?!intent)[\w]+/i, "X (Twitter)"],
  [/tiktok\.com\/@/i, "TikTok"],
  [/pinterest\.com\/[\w]+/i, "Pinterest"],
];

function extractOverseasData(
  $: cheerio.CheerioAPI,
  html: string,
  cms: string | null
): OverseasData {
  // Social media matrix — scan outbound links
  const socialPlatforms = new Set<string>();
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href") || "";
    for (const [pattern, name] of SOCIAL_PLATFORM_PATTERNS) {
      if (pattern.test(href)) socialPlatforms.add(name);
    }
  });

  // Inquiry retention channels
  const inquiryChannels = new Set<string>();
  if (/wa\.me\/|api\.whatsapp\.com|web\.whatsapp\.com/i.test(html)) {
    inquiryChannels.add("WhatsApp");
  }
  if ($('a[href^="mailto:"]').length > 0) inquiryChannels.add("Email 直达");
  if ($('form input[type="email"], form input[name*="email" i]').length > 0) {
    inquiryChannels.add("Email Form（询盘表单）");
  }
  if (/hsforms\.net|hbspt\.forms|js\.hsforms/i.test(html)) {
    inquiryChannels.add("HubSpot Form");
  }
  if (/calendly\.com/i.test(html)) inquiryChannels.add("Calendly 预约");
  if ($('a[href^="tel:"]').length > 0) inquiryChannels.add("电话直拨");

  // Localization: hreflang alternates + <html lang>
  const languages = new Set<string>();
  $("link[rel='alternate'][hreflang]").each((_, el) => {
    const lang = $(el).attr("hreflang");
    if (lang && lang.toLowerCase() !== "x-default") languages.add(lang);
  });
  const htmlLang = $("html").attr("lang");
  if (htmlLang) languages.add(htmlLang);

  // Structured data readiness (Schema.org JSON-LD / microdata)
  const hasSchemaMarkup =
    $('script[type="application/ld+json"]').length > 0 ||
    $("[itemscope]").length > 0;

  return {
    socialPlatforms: [...socialPlatforms],
    inquiryChannels: [...inquiryChannels],
    languages: [...languages].slice(0, 12),
    hasSchemaMarkup,
    cms,
  };
}

// ── Manufacturing-specific extraction ────────────────────────────────────────
const CERT_KEYWORDS = [
  "ISO", "CE", "FDA", "UL", "RoHS", "REACH", "SGS", "TÜV", "TUV",
  "认证", "Certificate", "资质", "合格证", "检测报告", "质检",
];

const DOC_PATTERNS = /\.(pdf|dwg|dxf|doc|docx|step|stp|iges|igs)$/i;
const DOC_TEXT_PATTERNS =
  /图纸|规格书|尺寸图|说明书|Specification|Dimensions|Drawing|Datasheet|Manual/i;

function extractManufacturingData($: cheerio.CheerioAPI): ManufacturingData {
  const pageText = $.text();
  const certifications = CERT_KEYWORDS.filter((kw) =>
    new RegExp(`\\b${kw}\\b`, "i").test(pageText)
  );

  const documentLinks: string[] = [];
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href") || "";
    const linkText = $(el).text();
    if (
      DOC_PATTERNS.test(href) ||
      DOC_TEXT_PATTERNS.test(linkText) ||
      DOC_TEXT_PATTERNS.test(href)
    ) {
      documentLinks.push(href.replace(/^\/\//, "https://").trim());
    }
  });

  $("img[src], img[data-src]").each((_, el) => {
    const src = $(el).attr("src") || $(el).attr("data-src") || "";
    const alt = $(el).attr("alt") || "";
    if (DOC_TEXT_PATTERNS.test(alt) || /dimension|drawing|dwg/i.test(src)) {
      documentLinks.push(src);
    }
  });

  const unique = [...new Set(documentLinks)].slice(0, 10);
  return { certifications, documentLinks: unique, hasDocuments: unique.length > 0 };
}

// ── Generic extractors ────────────────────────────────────────────────────────
function extractHeadings($: cheerio.CheerioAPI): string[] {
  const seen = new Set<string>();
  const results: string[] = [];
  $("h1, h2").each((_, el) => {
    const text = $(el).text().replace(/\s+/g, " ").trim();
    if (text.length > 3 && text.length < 150 && !seen.has(text)) {
      seen.add(text);
      results.push(text);
    }
    if (results.length >= 12) return false;
  });
  return results;
}

function extractFeatures($: cheerio.CheerioAPI): string[] {
  const features = new Set<string>();
  const selectors = [
    '[class*="feature"] h3', '[class*="feature"] h4', '[class*="feature"] p',
    '[id*="feature"] li', '[class*="benefit"] li', "section h3",
  ];
  for (const sel of selectors) {
    $(sel).each((_, el) => {
      const text = $(el).text().trim();
      if (text.length > 5 && text.length < 120) features.add(text);
    });
    if (features.size >= 10) break;
  }
  return Array.from(features).slice(0, 10);
}

function extractPricing($: cheerio.CheerioAPI): PricingInfo[] {
  const plans: PricingInfo[] = [];
  const selectors = [
    '[class*="pricing"] [class*="plan"]',
    '[class*="pricing"] [class*="card"]',
    '[class*="price"] [class*="tier"]',
  ];
  for (const sel of selectors) {
    $(sel).each((_, el) => {
      const planName = $(el)
        .find('h2, h3, [class*="plan-name"], [class*="tier-name"]')
        .first()
        .text()
        .trim();
      const price = $(el)
        .find('[class*="price"], [class*="amount"]')
        .first()
        .text()
        .trim();
      if (planName) {
        const features: string[] = [];
        $(el).find("li").each((_, li) => {
          const t = $(li).text().trim();
          if (t) features.push(t);
        });
        plans.push({ plan: planName, price: price || "联系销售", features });
      }
    });
    if (plans.length > 0) break;
  }
  return plans.slice(0, 5);
}

function extractTechStack($: cheerio.CheerioAPI, headers: Headers): string[] {
  const tech = new Set<string>();
  const gen = $('meta[name="generator"]').attr("content") || "";
  if (gen) tech.add(gen.split(" ")[0]);

  const scripts = $("script[src]").map((_, el) => $(el).attr("src") || "").get();
  const techPatterns: [RegExp, string][] = [
    [/react/i, "React"], [/vue/i, "Vue.js"], [/angular/i, "Angular"],
    [/next/i, "Next.js"], [/nuxt/i, "Nuxt.js"],
    [/wordpress|wp-content/i, "WordPress"], [/shopify/i, "Shopify"],
    [/jquery/i, "jQuery"], [/bootstrap/i, "Bootstrap"], [/tailwind/i, "Tailwind CSS"],
  ];
  for (const src of scripts) {
    for (const [pattern, name] of techPatterns) {
      if (pattern.test(src)) tech.add(name);
    }
  }
  const server = headers.get("x-powered-by") || headers.get("server") || "";
  if (server) tech.add(server.split("/")[0]);
  return Array.from(tech).slice(0, 8);
}
