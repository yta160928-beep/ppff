import {
  chromium,
  type Browser,
  type BrowserContext,
  type Route,
} from "playwright";

// ── 商用级无头浏览器抓取层 ────────────────────────────────────────────────────
// 用 headless Chromium 执行目标站点的 JavaScript，从而抓取 React/Next.js/Vue 等
// 动态渲染的海外竞品独立站。对外只暴露 fetchRendered()，返回「渲染后的完整 HTML
// + Response 状态码 + 响应头」，上层的 cheerio 解析逻辑无需改动即可复用。

const DEFAULT_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

const DEFAULT_ACCEPT_LANGUAGE = "zh-CN,zh;q=0.9,en;q=0.8";

// ── 代理 IP（Proxy）配置接口 ─────────────────────────────────────────────────
// 预留给后续对接「海外住宅代理（Residential Proxy）」，用于破解海外网站的
// 地理位置屏蔽与 Cloudflare 防护。可来自环境变量（全局默认）或调用时按需覆盖
// （便于将来对接「按请求轮换」的住宅代理池）。
export interface ProxyConfig {
  // 代理服务器地址，如 "http://gate.smartproxy.com:7000" 或 "socks5://1.2.3.4:1080"
  server: string;
  username?: string;
  password?: string;
  // 无需走代理的主机列表（逗号分隔），如 "*.cn,localhost"
  bypass?: string;
}

export interface RenderResult {
  html: string;
  // 目标页面的真实 HTTP 状态码（200 / 403 Cloudflare / 404 等）
  status: number;
  headers: Record<string, string>;
  // 跟随重定向后的最终 URL
  finalUrl: string;
}

export interface RenderOptions {
  // 等待策略：默认两阶段（domcontentloaded → networkidle 兜底），兼顾动态站点与稳定性
  waitUntil?: "load" | "domcontentloaded" | "networkidle" | "commit";
  // 总超时（毫秒），默认 30s
  timeout?: number;
  // 代理覆盖：传 ProxyConfig 强制使用；传 null 强制直连；不传则用环境变量默认
  proxy?: ProxyConfig | null;
  // 核心标签：导航完成后额外等待此选择器出现（如主内容容器），抓全动态内容
  waitForSelector?: string;
  // 拦截图片/字体/媒体资源以提速（默认开启，不影响 HTML 文本与脚本指纹抓取）
  blockResources?: boolean;
}

// 浏览器无法启动（如未安装 Chromium 二进制）时抛出，供上层降级到纯 fetch
export class BrowserUnavailableError extends Error {
  constructor(message: string, readonly cause?: unknown) {
    super(message);
    this.name = "BrowserUnavailableError";
  }
}

// ── 从环境变量读取默认代理 ───────────────────────────────────────────────────
function envProxy(): ProxyConfig | null {
  const server = process.env.SCRAPER_PROXY_SERVER?.trim();
  if (!server) return null;
  return {
    server,
    username: process.env.SCRAPER_PROXY_USERNAME?.trim() || undefined,
    password: process.env.SCRAPER_PROXY_PASSWORD?.trim() || undefined,
    bypass: process.env.SCRAPER_PROXY_BYPASS?.trim() || undefined,
  };
}

// ── 共享浏览器单例（跨请求复用，避免每次抓取都冷启动 Chromium）──────────────
let browserPromise: Promise<Browser> | null = null;

async function getBrowser(): Promise<Browser> {
  if (!browserPromise) {
    browserPromise = chromium
      .launch({
        headless: true,
        args: [
          "--no-sandbox",
          "--disable-setuid-sandbox",
          "--disable-dev-shm-usage",
          "--disable-blink-features=AutomationControlled",
        ],
      })
      .catch((err) => {
        // 启动失败：重置 promise 以便下次重试，并包装成可识别的错误类型
        browserPromise = null;
        throw new BrowserUnavailableError(
          "无头浏览器启动失败，请确认已执行 `npx playwright install chromium`",
          err
        );
      });
  }
  return browserPromise;
}

// 进程退出时优雅关闭浏览器，避免残留 Chromium 进程
async function closeBrowser(): Promise<void> {
  if (!browserPromise) return;
  const p = browserPromise;
  browserPromise = null;
  try {
    const browser = await p;
    await browser.close();
  } catch {
    /* 已关闭或从未成功启动，忽略 */
  }
}

if (typeof process !== "undefined") {
  process.once("beforeExit", () => void closeBrowser());
  process.once("SIGTERM", () => void closeBrowser());
  process.once("SIGINT", () => void closeBrowser());
}

const BLOCKED_RESOURCE_TYPES = new Set(["image", "media", "font"]);

// ── 核心：用无头浏览器抓取渲染后的页面 ───────────────────────────────────────
export async function fetchRendered(
  url: string,
  options: RenderOptions = {}
): Promise<RenderResult> {
  const {
    waitUntil,
    timeout = 30_000,
    proxy: proxyOverride,
    waitForSelector,
    blockResources = true,
  } = options;

  const proxy = proxyOverride === undefined ? envProxy() : proxyOverride;

  const browser = await getBrowser();

  let context: BrowserContext | null = null;
  try {
    context = await browser.newContext({
      userAgent: DEFAULT_UA,
      locale: "zh-CN",
      viewport: { width: 1366, height: 900 },
      ignoreHTTPSErrors: true,
      extraHTTPHeaders: { "Accept-Language": DEFAULT_ACCEPT_LANGUAGE },
      // 代理在 context 级别注入，便于将来按请求轮换住宅代理 IP
      ...(proxy ? { proxy } : {}),
    });

    const page = await context.newPage();

    if (blockResources) {
      await page.route("**/*", (route: Route) => {
        if (BLOCKED_RESOURCE_TYPES.has(route.request().resourceType())) {
          return route.abort();
        }
        return route.continue();
      });
    }

    // 两阶段等待：先等 DOM 可解析，再尽量等到网络空闲（networkidle）让前端框架
    // 完成异步渲染。networkidle 在带长轮询/埋点的站点上可能永不触发，故加独立的
    // 较短超时并吞掉异常，避免整体抓取因此失败——这是商用级抓取的稳健写法。
    const response = await page.goto(url, {
      waitUntil: waitUntil ?? "domcontentloaded",
      timeout,
    });

    if (!waitUntil || waitUntil === "domcontentloaded") {
      await page
        .waitForLoadState("networkidle", { timeout: 8_000 })
        .catch(() => {
          /* 网络始终活跃（埋点/轮询），已拿到 DOM，继续 */
        });
    }

    // 等待核心标签加载完成后再提取 HTML
    if (waitForSelector) {
      await page
        .waitForSelector(waitForSelector, { timeout: 8_000 })
        .catch(() => {
          /* 选择器未出现，仍返回当前已渲染内容 */
        });
    }

    const html = await page.content();
    const status = response?.status() ?? 0;
    const headers = response?.headers() ?? {};
    const finalUrl = page.url();

    return { html, status, headers, finalUrl };
  } finally {
    // 每次抓取用独立 context 隔离 cookie/缓存，用完即关，释放内存
    await context?.close().catch(() => {});
  }
}
