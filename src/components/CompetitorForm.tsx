"use client";

import { useState } from "react";
import type { CompetitorInput, DiscoveredCompetitor, Industry, Market } from "@/types/analysis";

interface Props {
  onSubmit: (data: CompetitorInput) => void;
  onReset: () => void;
  isLoading: boolean;
  isSuccess: boolean;
  /** Prefill from a restored history record (applied on mount via key remount) */
  initial?: CompetitorInput | null;
}

const INDUSTRY_OPTIONS: { value: Industry; label: string; desc: string; icon: React.ReactNode }[] = [
  {
    value: "general",
    label: "通用 / 互联网",
    desc: "SaaS、工具、电商等数字产品",
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9 9 0 100-18 9 9 0 000 18zM3.6 9h16.8M3.6 15h16.8M12 3a13.5 13.5 0 010 18M12 3a13.5 13.5 0 000 18" />
      </svg>
    ),
  },
  {
    value: "manufacturing",
    label: "传统制造业",
    desc: "外贸工厂、B2B 工业品",
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 21h18M5 21V11l5 3v-3l5 3v-3l4 2.4V21M9 21v-3h2v3M14 21v-3h2v3M5 11V4h3v7" />
      </svg>
    ),
  },
];

const INDUSTRY_DIMENSIONS: Record<Industry, string[]> = {
  general: ["功能对比", "价格策略", "流量预估", "SWOT 矩阵", "30 天路线图"],
  manufacturing: ["外链 SEO 权重", "权威认证资质", "产品技术说明", "尺寸图规范审计", "30 天行业破局计划"],
};

// Overseas market overrides industry-based dimension hints
const OVERSEAS_DIMENSIONS = [
  "国际权威认证（CE/RoHS/UL）",
  "海外社媒矩阵",
  "本土化与多语种",
  "询盘留存通道",
  "全球 SEO 与域名权威度",
];

const MARKET_OPTIONS: { value: Market; label: string }[] = [
  { value: "domestic", label: "国内市场" },
  { value: "overseas", label: "海外 / 出海市场" },
];

function SectionLabel({ index, title, hint }: { index: string; title: string; hint?: string }) {
  return (
    <div className="flex items-baseline gap-2 mb-3 font-mono">
      <span className="text-[12px] tracking-wider">
        <span className="text-blue-400">{index}.</span>
        <span className="text-slate-100 font-semibold">{title}</span>
        <span className="text-slate-600 ml-1.5">&gt;$</span>
      </span>
      {hint && <span className="text-[11px] text-slate-500 font-sans font-normal">{hint}</span>}
    </div>
  );
}

const INPUT_CLASS =
  "w-full px-3.5 py-2.5 bg-slate-950/60 border border-slate-700 rounded-md text-sm text-slate-100 placeholder:text-slate-500 placeholder:italic focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 transition-colors";

export default function CompetitorForm({ onSubmit, onReset, isLoading, isSuccess, initial }: Props) {
  const [myUrl, setMyUrl] = useState(initial?.myUrl ?? "");
  const [competitorUrls, setCompetitorUrls] = useState<string[]>(
    initial?.competitorUrls?.length ? initial.competitorUrls : ["", ""]
  );
  const [industry, setIndustry] = useState<Industry>(initial?.industry ?? "general");
  const [market, setMarket] = useState<Market>(initial?.market ?? "domestic");

  // Discovery state
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [discovered, setDiscovered] = useState<DiscoveredCompetitor[]>([]);
  const [discoverError, setDiscoverError] = useState("");
  const [hasDiscovered, setHasDiscovered] = useState(false);

  // ── Competitor URL management ─────────────────────────────────────────────
  const handleAddCompetitor = () => {
    if (competitorUrls.length < 3) setCompetitorUrls([...competitorUrls, ""]);
  };

  const handleUrlChange = (index: number, value: string) => {
    const updated = [...competitorUrls];
    updated[index] = value;
    setCompetitorUrls(updated);
  };

  const handleRemoveUrl = (index: number) => {
    const filtered = competitorUrls.filter((_, i) => i !== index);
    setCompetitorUrls(filtered.length > 0 ? filtered : [""]);
  };

  // ── Checkbox logic: check = fill into first empty slot ───────────────────
  const isSelected = (url: string) =>
    competitorUrls.some((u) => u.trim() === url.trim());

  const toggleCompetitor = (url: string) => {
    if (isSelected(url)) {
      // Uncheck → remove from list
      const filtered = competitorUrls.map((u) => (u.trim() === url.trim() ? "" : u));
      // Compact: remove trailing empty strings but keep at least one
      const compacted = filtered.filter((u, i, arr) => {
        if (u.trim()) return true;
        // keep if it's not a trailing empty after a non-empty
        const hasNonEmptyAfter = arr.slice(i + 1).some((x) => x.trim());
        return hasNonEmptyAfter || i === 0;
      });
      setCompetitorUrls(compacted.length > 0 ? compacted : [""]);
    } else {
      // Check → put into first empty slot, or add new slot (max 3)
      const emptyIdx = competitorUrls.findIndex((u) => !u.trim());
      if (emptyIdx !== -1) {
        const updated = [...competitorUrls];
        updated[emptyIdx] = url;
        setCompetitorUrls(updated);
      } else if (competitorUrls.length < 3) {
        setCompetitorUrls([...competitorUrls, url]);
      }
      // If 3 slots all filled, the checkbox press is silently ignored
      // (the UI will show it disabled)
    }
  };

  const selectedCount = competitorUrls.filter((u) => u.trim()).length;
  const canSelectMore = competitorUrls.length < 3 || competitorUrls.some((u) => !u.trim());

  // ── Discovery handler ─────────────────────────────────────────────────────
  const handleDiscover = async () => {
    if (!myUrl.trim()) return;
    setIsDiscovering(true);
    setDiscoverError("");
    setDiscovered([]);
    setHasDiscovered(false);

    try {
      const res = await fetch("/api/discover-competitors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: myUrl.trim(), industry, market }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "竞品检索失败");
      setDiscovered(json.competitors as DiscoveredCompetitor[]);
      setHasDiscovered(true);
    } catch (err) {
      setDiscoverError(err instanceof Error ? err.message : "发生未知错误");
    } finally {
      setIsDiscovering(false);
    }
  };

  // ── Clear: wipe 03/04 inputs + discovery, then tell the page to go idle ──
  const handleClear = () => {
    setMyUrl("");
    setCompetitorUrls(["", ""]);
    setDiscovered([]);
    setDiscoverError("");
    setHasDiscovered(false);
    onReset();
  };

  // ── Submit ────────────────────────────────────────────────────────────────
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validUrls = competitorUrls.filter((u) => u.trim());
    if (!myUrl.trim() || validUrls.length === 0) return;
    onSubmit({ myUrl: myUrl.trim(), competitorUrls: validUrls, industry, market });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-7">
      {/* ── Industry selector ─────────────────────────────────────────────── */}
      <div>
        <SectionLabel index="01" title="评估模型" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {INDUSTRY_OPTIONS.map((opt) => {
            const active = industry === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  setIndustry(opt.value);
                  setDiscovered([]);
                  setHasDiscovered(false);
                }}
                className={`relative flex items-center gap-3 px-4 py-3 rounded-md border text-left bg-slate-900/40 backdrop-blur-sm transition-colors ${
                  active
                    ? opt.value === "manufacturing"
                      ? "border-emerald-400/70 pulse-border-emerald"
                      : "border-blue-400/70 pulse-border-blue"
                    : "border-slate-700 hover:border-slate-500"
                }`}
              >
                <span className={active
                  ? opt.value === "manufacturing" ? "text-emerald-400" : "text-blue-400"
                  : "text-slate-500"
                }>
                  {opt.icon}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-100">{opt.label}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{opt.desc}</p>
                </div>
                {active && (
                  <svg
                    className={`absolute top-3 right-3 w-4 h-4 ${
                      opt.value === "manufacturing" ? "text-emerald-400" : "text-blue-400"
                    }`}
                    fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
        {industry === "manufacturing" && (
          <div className="mt-3 flex gap-2.5 px-4 py-3 bg-emerald-500/10 border border-emerald-400/30 rounded-md text-xs text-emerald-300 leading-relaxed">
            <svg className="w-4 h-4 flex-shrink-0 mt-px text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>制造业模式：检测页面认证信息（ISO / CE / FDA）与图纸文档，按 B2B 采购视角专项评分。</span>
          </div>
        )}
      </div>

      {/* ── Target market selector ────────────────────────────────────────── */}
      <div>
        <SectionLabel index="02" title="目标市场" />
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex p-1 bg-slate-950/60 border border-slate-700 rounded-md">
            {MARKET_OPTIONS.map((opt) => {
              const active = market === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setMarket(opt.value);
                    setDiscovered([]);
                    setHasDiscovered(false);
                  }}
                  className={`px-4 py-1.5 text-sm font-medium rounded transition-colors ${
                    active
                      ? "bg-slate-800 text-slate-100 border border-slate-600"
                      : "text-slate-500 hover:text-slate-200"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          {market === "overseas" && (
            <span className="text-xs text-slate-500">
              SEO 诊断对齐 Google 算法标准，检测社媒矩阵与询盘通道
            </span>
          )}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-slate-500 mr-0.5">本次分析包含</span>
          {(market === "overseas" ? OVERSEAS_DIMENSIONS : INDUSTRY_DIMENSIONS[industry]).map((dim) => (
            <span
              key={dim}
              className="text-[11px] px-2 py-0.5 rounded border border-slate-700 bg-slate-900/60 text-slate-400"
            >
              {dim}
            </span>
          ))}
        </div>
      </div>

      {/* ── My URL ───────────────────────────────────────────────────────────── */}
      <div>
        <SectionLabel index="03" title="我的网站" />
        <input
          type="text"
          value={myUrl}
          onChange={(e) => setMyUrl(e.target.value)}
          placeholder="// 例如：www.yourcompany.com（支持主域或具体产品页）"
          className={INPUT_CLASS}
          required
        />
      </div>

      {/* ── Competitor section ───────────────────────────────────────────── */}
      <div>
        <SectionLabel index="04" title="竞品网址" hint="最多 3 个，可手动填写或自动检索" />

        <div className="space-y-3">
          {competitorUrls.map((url, i) => (
            <div key={i} className="flex gap-2">
              <input
                type="text"
                value={url}
                onChange={(e) => handleUrlChange(i, e.target.value)}
                placeholder={`// 竞品 ${i + 1}：输入竞争对手的官方网址`}
                className={INPUT_CLASS}
              />
              {competitorUrls.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleRemoveUrl(i)}
                  className="px-3 text-slate-500 hover:text-red-400 hover:bg-slate-800/60 border border-transparent hover:border-slate-700 rounded-md transition-all duration-200 hover:rotate-90 hover:scale-110"
                  aria-label={`移除竞品 ${i + 1}`}
                >
                  ✕
                </button>
              )}
            </div>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          {competitorUrls.length < 3 && (
            <button
              type="button"
              onClick={handleAddCompetitor}
              className="text-sm text-blue-400 hover:text-blue-300 font-medium"
            >
              + 添加竞品
            </button>
          )}
          <button
            type="button"
            onClick={handleDiscover}
            disabled={!myUrl.trim() || isDiscovering}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md border text-sm font-medium transition-colors ${
              !myUrl.trim()
                ? "border-slate-800 text-slate-600 cursor-not-allowed"
                : isDiscovering
                ? "border-slate-700 bg-slate-900/60 text-slate-400 cursor-wait"
                : "border-slate-700 bg-slate-900/60 text-slate-300 hover:bg-slate-800 hover:border-slate-600"
            }`}
          >
            {isDiscovering ? (
              <>
                <svg className="animate-spin h-3.5 w-3.5" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                正在检索同行业竞品…
              </>
            ) : (
              <>
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 10.5a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0z" />
                </svg>
                {!myUrl.trim()
                  ? "填写我的网站后可检索竞品"
                  : hasDiscovered
                  ? "重新检索竞品"
                  : "自动检索同行业竞品"}
              </>
            )}
          </button>
        </div>

        {/* Discovery error */}
        {discoverError && (
          <div className="mt-3 px-4 py-3 bg-red-500/10 border border-red-500/30 rounded-md text-sm text-red-300">
            {discoverError}
          </div>
        )}

        {/* Discovered competitor cards */}
        {discovered.length > 0 && (
          <div className="mt-4 border border-slate-800 rounded-md divide-y divide-slate-800 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2.5 bg-slate-900/80">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                检索结果 · 点击加入对比
              </p>
              <p className="text-xs text-slate-500">
                已选 <span className="font-semibold text-slate-100">{selectedCount}</span> / 3
              </p>
            </div>

            {discovered.map((comp) => {
              const selected = isSelected(comp.url);
              const disabled = !selected && !canSelectMore;
              return (
                <button
                  key={comp.url}
                  type="button"
                  onClick={() => !disabled && toggleCompetitor(comp.url)}
                  className={`w-full flex items-start gap-3.5 px-4 py-3.5 text-left transition-colors ${
                    selected
                      ? "bg-blue-500/10"
                      : disabled
                      ? "bg-slate-900/40 opacity-50 cursor-not-allowed"
                      : "bg-slate-900/20 hover:bg-slate-800/60"
                  }`}
                >
                  {/* Checkbox visual */}
                  <div className={`flex-shrink-0 mt-0.5 w-4 h-4 rounded-sm border flex items-center justify-center transition-colors ${
                    selected
                      ? "border-blue-400 bg-blue-500"
                      : "border-slate-600 bg-slate-950"
                  }`}>
                    {selected && (
                      <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 12 12">
                        <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm text-slate-100">{comp.name}</span>
                      <span className="text-xs font-mono text-slate-500 truncate">{comp.url}</span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">{comp.pitch}</p>
                  </div>
                </button>
              );
            })}

            <p className="px-4 py-2.5 bg-slate-900/80 text-[11px] text-slate-500">
              检索结果基于公开信息自动生成，请核实网址有效性后再加入对比。
            </p>
          </div>
        )}
      </div>

      {/* ── Submit + Reset ───────────────────────────────────────────────── */}
      <div className="pt-1">
        <div className="flex gap-3">
          {/* Reset button — clears 03/04 inputs and returns charts to PENDING */}
          <button
            type="button"
            onClick={handleClear}
            className="flex-shrink-0 flex items-center gap-2 px-5 py-3 bg-transparent border border-slate-800 text-slate-400 font-medium text-sm rounded-md hover:bg-slate-800/60 hover:border-slate-700 hover:text-slate-100 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h5M20 20v-5h-5M4.93 9A10 10 0 1 0 19.07 15" />
            </svg>
            清空重置
          </button>

          {/* Main submit button */}
          <button
            type="submit"
            disabled={isLoading || !myUrl.trim() || !competitorUrls.some((u) => u.trim())}
            className={`btn-electric flex-1 py-3 text-white font-semibold text-sm rounded-md disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${
              industry === "manufacturing"
                ? "bg-emerald-600 hover:bg-emerald-500 shadow-[0_0_18px_rgba(52,211,153,0.18)]"
                : "bg-blue-600 hover:bg-blue-500 shadow-[0_0_18px_rgba(96,165,250,0.18)]"
            }`}
          >
            {isLoading ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                正在抓取并分析数据…
              </span>
            ) : isSuccess ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h5M20 20v-5h-5M4.93 9A10 10 0 1 0 19.07 15" />
                </svg>
                修改网址后重新分析
              </span>
            ) : (
              `生成${industry === "manufacturing" ? "制造业" : ""}竞品对比报告`
            )}
          </button>
        </div>

        {/* Privacy & security note */}
        <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-slate-500 text-center">
          <svg className="w-3 h-3 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V7a4.5 4.5 0 10-9 0v3.5M5.25 10.5h13.5a1.5 1.5 0 011.5 1.5v7.5a1.5 1.5 0 01-1.5 1.5H5.25a1.5 1.5 0 01-1.5-1.5V12a1.5 1.5 0 011.5-1.5z" />
          </svg>
          商业数据保护：本平台仅对公开网页进行实时审计，绝不留存或泄露您的任何查询记录与企业机密。
        </p>
      </div>
    </form>
  );
}
