"use client";

import { useState, useEffect, useRef } from "react";
import CompetitorForm from "@/components/CompetitorForm";
import AnalysisResults from "@/components/AnalysisResults";
import ParticleField from "@/components/ParticleField";
import InsightPreview from "@/components/InsightPreview";
import HistoryDrawer from "@/components/HistoryDrawer";
import { appendHistory, type HistoryRecord } from "@/lib/history";
import type { CompetitorInput, ComparisonResult, AnalysisState } from "@/types/analysis";

const LOADING_STEPS = [
  "抓取各网站 HTML，提取标题、关键词与核心内容",
  "检测认证资质（ISO/CE/FDA）、技术文档与技术栈",
  "执行功能、定价、SEO 多维度数据对比与评分",
  "生成 SWOT 矩阵、评分雷达图与 30 天改进计划",
];

export default function Home() {
  const [state, setState] = useState<AnalysisState>({ status: "idle" });
  const [formKey, setFormKey] = useState(0);
  const [logoFailed, setLogoFailed] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [prefill, setPrefill] = useState<CompetitorInput | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to results when analysis completes (also fires on history restore)
  useEffect(() => {
    if (state.status === "success") {
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 150);
    }
  }, [state]);

  // Auto-dismiss error toast after 8s
  useEffect(() => {
    if (state.status !== "error") return;
    const timer = setTimeout(() => setState({ status: "idle" }), 8000);
    return () => clearTimeout(timer);
  }, [state.status]);

  const handleAnalyze = async (data: CompetitorInput) => {
    setState({ status: "loading" });
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "分析失败");
      setState({ status: "success", result: json as ComparisonResult });
      appendHistory(data, json as ComparisonResult);
    } catch (err) {
      setState({
        status: "error",
        error: err instanceof Error ? err.message : "分析失败，请检查网络后重试",
      });
    }
  };

  // Form clears its own 03/04 inputs; the page just drops results back to PENDING
  const handleReset = () => {
    setState({ status: "idle" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Restore a report from the history drawer: refill the form + show the result
  const handleRestore = (record: HistoryRecord) => {
    setPrefill(record.input);
    setFormKey((k) => k + 1);   // remount form so the restored inputs apply
    setState({ status: "success", result: record.result });
    setHistoryOpen(false);
  };

  return (
    <main className="relative min-h-screen bg-slate-950 text-slate-100">
      {/* ── Background layers: circuit traces + drifting particles ───────── */}
      <div className="fixed inset-0 circuit-bg opacity-40 pointer-events-none" aria-hidden="true" />
      <ParticleField />

      {/* ── Error Toast (fixed top-right, auto-dismiss 8s) ───────────────── */}
      {state.status === "error" && (
        <div className="fixed top-5 right-5 z-50 flex items-start gap-3 bg-slate-900 border border-slate-700 border-l-2 border-l-red-500 rounded-md shadow-lg shadow-black/40 p-4 w-80">
          <svg className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
          </svg>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-slate-100 text-sm">分析失败</p>
            <p className="text-slate-400 text-xs mt-0.5 leading-relaxed break-words">{state.error}</p>
            <p className="text-slate-500 text-[11px] mt-1.5">8 秒后自动关闭 · 按钮已恢复可用</p>
          </div>
          <button
            onClick={() => setState({ status: "idle" })}
            className="text-slate-500 hover:text-slate-200 transition-all duration-200 hover:rotate-90 hover:scale-110 flex-shrink-0 text-xl leading-none"
            aria-label="关闭"
          >
            ×
          </button>
        </div>
      )}

      {/* ── Top navigation bar ───────────────────────────────────────────── */}
      <header className="relative bg-slate-950/80 backdrop-blur border-b border-slate-800">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {logoFailed ? (
              /* Fallback: modular grid mark, shown only when /logo.png fails to load */
              <div className="w-9 h-9 bg-blue-500/15 border border-blue-400/40 rounded flex items-center justify-center shadow-[0_0_10px_rgba(96,165,250,0.25)]">
                <svg className="w-5 h-5 text-blue-400" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <rect x="3" y="3" width="8.5" height="8.5" rx="1" />
                  <rect x="13.5" y="3" width="7.5" height="3.75" rx="1" opacity="0.55" />
                  <rect x="13.5" y="8.75" width="7.5" height="2.75" rx="1" opacity="0.35" />
                  <rect x="3" y="13.5" width="3.75" height="7.5" rx="1" opacity="0.55" />
                  <rect x="8.75" y="13.5" width="2.75" height="7.5" rx="1" opacity="0.35" />
                  <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1" opacity="0.85" />
                </svg>
              </div>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src="/logo.png"
                alt="全域竞品分析王 Logo"
                className="h-9 w-auto"
                onError={() => setLogoFailed(true)}
              />
            )}
            <span className="font-semibold text-slate-100 text-sm tracking-tight">全域竞品分析王</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden md:block font-mono text-[11px] text-slate-500 tracking-wider">
              数据抓取 · SEO 诊断 · 认证资质对比
            </span>
            <button
              onClick={() => setHistoryOpen(true)}
              className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-300 bg-transparent border border-slate-700 rounded-md hover:bg-slate-800 hover:border-slate-600 transition-colors"
            >
              <svg className="w-3.5 h-3.5 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l2.5 2.5M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              审计历史
            </button>
          </div>
        </div>
      </header>

      <div className="relative max-w-6xl mx-auto px-4 py-10">
        {/* ── Page header ──────────────────────────────────────────────────── */}
        <div className="mb-8 pb-8 border-b border-slate-800">
          <p className="font-mono text-xs text-blue-400/80 tracking-widest mb-3">
            {"// MARKET INTELLIGENCE CONSOLE"}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-100 tracking-tight mb-3">
            全渠道竞品数据与 SEO 诊断平台
          </h1>
          <p className="text-slate-400 text-[15px] leading-relaxed max-w-2xl">
            输入您与竞品的网址，系统将抓取页面数据，对比功能、定价、技术栈与认证资质，输出 SEO 诊断、SWOT 矩阵与可执行的改进计划。
          </p>
        </div>

        {/* ── Workbench + insight previews ─────────────────────────────────── */}
        <div className="grid lg:grid-cols-[minmax(0,1fr)_300px] gap-6 items-start">
          <div className="bg-slate-900/50 backdrop-blur-sm rounded-lg border border-slate-800">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-100">新建分析任务</h2>
              <span className="text-xs text-slate-500">支持通用互联网与传统制造业两种评估模型</span>
            </div>
            <div className="p-6">
              <CompetitorForm
                key={formKey}
                initial={prefill}
                onSubmit={handleAnalyze}
                onReset={handleReset}
                isLoading={state.status === "loading"}
                isSuccess={state.status === "success"}
              />
            </div>
          </div>

          <InsightPreview />
        </div>

        {/* ── Loading progress card ─────────────────────────────────────── */}
        {state.status === "loading" && (
          <div className="mt-6 bg-slate-900/50 backdrop-blur-sm rounded-lg border border-slate-800 p-6 space-y-5">
            <div className="flex items-center gap-3">
              <svg className="animate-spin h-4 w-4 text-blue-400 flex-shrink-0" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              <span className="text-sm font-semibold text-slate-100">
                正在抓取并分析数据，预计需要 20–40 秒
              </span>
            </div>

            <div className="space-y-2.5 pl-7">
              {LOADING_STEPS.map((step, i) => (
                <div key={i} className="flex items-center gap-3 text-xs text-slate-400">
                  <span className="font-mono text-[11px] text-blue-400/60 flex-shrink-0">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {step}
                </div>
              ))}
            </div>

            {/* Indeterminate progress bar */}
            <div className="h-1 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full w-1/3 bg-blue-400 rounded-full shadow-[0_0_8px_rgba(96,165,250,0.6)]"
                style={{ animation: "progress-slide 1.6s ease-in-out infinite" }}
              />
            </div>

            <style>{`
              @keyframes progress-slide {
                0%   { transform: translateX(-100%); }
                100% { transform: translateX(300%); }
              }
            `}</style>
          </div>
        )}

        {/* ── Results ──────────────────────────────────────────────────────── */}
        {state.status === "success" && state.result && (
          <div ref={resultsRef} className="scroll-mt-8">
            <AnalysisResults result={state.result} />
          </div>
        )}
      </div>

      {/* ── Footer ───────────────────────────────────────────────────────── */}
      <footer className="relative border-t border-slate-800 mt-4">
        <div className="max-w-6xl mx-auto px-4 py-6 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-slate-600">© 2026 全域竞品分析王 · 企业级市场情报与网站审计工具</span>
          <span className="font-mono text-[10px] text-slate-700 tracking-wider">
            DATA PIPELINE: SCRAPE → AUDIT → SCORE → ROADMAP
          </span>
        </div>
      </footer>

      {/* ── History drawer (slide-over) ──────────────────────────────────── */}
      <HistoryDrawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        onRestore={handleRestore}
      />
    </main>
  );
}
