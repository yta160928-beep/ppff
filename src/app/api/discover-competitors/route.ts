import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import * as cheerio from "cheerio";
import type { DiscoverRequest, DiscoveredCompetitor, Industry, Market } from "@/types/analysis";
import { normalizeUrl } from "@/lib/utils";
import { fetchRendered } from "@/lib/browser";

// 无头浏览器渲染 + DeepSeek 推断竞品，放宽函数执行上限
export const maxDuration = 45;

// 惰性初始化，避免容器构建阶段（无 DEEPSEEK_API_KEY）实例化即报错
let client: OpenAI | null = null;
function getClient(): OpenAI {
  if (!client) {
    const apiKey = process.env.DEEPSEEK_API_KEY;
    if (!apiKey) throw new Error("服务端未配置 DEEPSEEK_API_KEY，请在部署平台设置环境变量");
    client = new OpenAI({ apiKey, baseURL: "https://api.deepseek.com" });
  }
  return client;
}

// ── Lightweight page scraper (title + desc + keywords + headings only) ───────
// 同样走无头浏览器渲染，确保动态独立站也能拿到真实标题/描述喂给 AI。这里只需
// 元信息，用较快的 domcontentloaded 策略即可，无需等到完全 networkidle。
async function fetchContext(url: string): Promise<string> {
  try {
    const { html, status } = await fetchRendered(url, {
      waitUntil: "domcontentloaded",
      timeout: 20000,
    });
    if (status >= 400) throw new Error(`HTTP ${status}`);
    const $ = cheerio.load(html);
    $("script, style, noscript").remove();

    const title = $("title").first().text().trim();
    const desc =
      $('meta[name="description"]').attr("content")?.trim() ||
      $('meta[property="og:description"]').attr("content")?.trim() ||
      "";
    const keywords = $('meta[name="keywords"]').attr("content")?.trim() || "";
    const headings = $("h1, h2")
      .map((_, el) => $(el).text().replace(/\s+/g, " ").trim())
      .get()
      .filter((t) => t.length > 3 && t.length < 150)
      .slice(0, 8);

    const parts: string[] = [];
    if (title) parts.push(`网站标题: ${title}`);
    if (desc) parts.push(`产品描述: ${desc}`);
    if (keywords) parts.push(`关键词: ${keywords}`);
    if (headings.length > 0) parts.push(`核心标题:\n  - ${headings.join("\n  - ")}`);
    return parts.join("\n");
  } catch {
    return `网址: ${url}（无法抓取，请基于域名和行业背景推断）`;
  }
}

// ── Build prompt ─────────────────────────────────────────────────────────────
function buildPrompt(context: string, industry: Industry, market: Market): string {
  const marketScope =
    market === "overseas"
      ? `
市场范围限制（海外/出海专属）：
- 用户的目标市场是海外（欧美/全球），请优先推荐目标市场本土的头部竞争对手（如美国、德国、英国等地的同行）
- 推荐的竞品必须有面向海外买家的英文官网
- 同时可包含 1 家出海表现突出的中国同行作为参照`
      : "";
  const base = `
公司/产品信息：
─────────────────────
${context}
─────────────────────

请以严格的 JSON 数组格式返回（不包含任何额外文字或 markdown）：
[
  { "name": "公司名称", "url": "https://xxx.com", "pitch": "一句话核心竞争优势（20字以内）" },
  ...
]

要求：
- 必须是真实存在、有正常运营官网的公司，URL 精确到根域名（如 https://xxx.com）
- 只提供 3-4 家，聚焦最直接的竞品，不要泛化
- pitch 要精准点出其核心差异化，避免空话`;

  if (industry === "manufacturing") {
    return `你是资深 B2B 跨境电商与外贸市场分析专家，专精制造业出海、工业品营销、外贸独立站 SEO。

任务：根据以下制造业企业的网站信息，在全球制造业市场中找出与该企业产品类型最相近、线上出口表现最活跃的 3-4 家直接竞争对手。
${base}
额外限制（制造业专属）：
- 严禁推荐 Amazon、Alibaba、Made-in-China、Global Sources、AliExpress、eBay 等聚合平台
- 优先推荐有独立外贸官网、面向欧美 B2B 采购商的工厂或供应商
- 可包含国内外贸型制造商（有英文官网）或海外同类制造商${marketScope}`;
  }

  return `你是资深互联网产品分析专家和全球市场竞品研究员。

任务：根据以下产品/公司的网站信息，在全球互联网市场中找出与该产品最直接竞争、线上表现最活跃的 3-4 家竞品。
${base}
额外限制（互联网/SaaS 专属）：
- 避开大型综合平台（Google、Microsoft、Amazon 等巨头），除非确实是直接竞品
- 优先推荐产品定位高度重合的垂直竞品（同品类、同目标用户）
- 可包含国内外竞品，国内产品也需提供其官网 URL${marketScope}`;
}

// ── Validate URL ─────────────────────────────────────────────────────────────
function isValidUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

// ── Handler ───────────────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    const body: DiscoverRequest = await req.json();
    const { url, description, industry = "general", market = "domestic" } = body;

    if (!url && !description) {
      return NextResponse.json(
        { error: "请提供您的网站网址或产品描述" },
        { status: 400 }
      );
    }

    // Build context
    let context = "";
    if (url) {
      const normalized = normalizeUrl(url);
      context = await fetchContext(normalized);
    }
    if (description) {
      context = context
        ? `${context}\n补充说明: ${description}`
        : `产品/公司描述: ${description}`;
    }

    if (!context.trim()) {
      context = `网址: ${url}`;
    }

    const prompt = buildPrompt(context, industry, market);

    const response = await getClient().chat.completions.create({
      model: "deepseek-chat",
      max_tokens: 1200,
      messages: [
        {
          role: "system",
          content:
            "你是严格遵守 JSON 格式输出的分析专家。只输出合法 JSON 数组，不添加任何 markdown 代码块或额外文字。",
        },
        { role: "user", content: prompt },
      ],
    });

    const text = response.choices[0]?.message?.content || "";
    const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
    const arrMatch = cleaned.match(/\[[\s\S]*\]/);
    if (!arrMatch) throw new Error("AI 未返回有效的竞品列表");

    const raw: unknown[] = JSON.parse(arrMatch[0]);
    const competitors: DiscoveredCompetitor[] = raw
      .filter(
        (item): item is { name: string; url: string; pitch: string } =>
          typeof item === "object" &&
          item !== null &&
          typeof (item as Record<string, unknown>).url === "string" &&
          typeof (item as Record<string, unknown>).name === "string"
      )
      .map((item) => ({
        name: item.name.trim(),
        url: item.url.trim().replace(/\/$/, ""),
        pitch: typeof item.pitch === "string" ? item.pitch.trim() : "",
      }))
      .filter((c) => isValidUrl(c.url))
      .slice(0, 4);

    if (competitors.length === 0) {
      throw new Error("未能识别到有效的竞品网址，请尝试提供更具体的产品描述");
    }

    return NextResponse.json({ competitors });
  } catch (err) {
    const message = err instanceof Error ? err.message : "竞品发现失败，请稍后重试";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
