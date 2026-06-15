"use client";

import { useState } from "react";
import type { ComparisonResult } from "@/types/analysis";
import TabCoreComparison from "./tabs/TabCoreComparison";
import TabSeoTech from "./tabs/TabSeoTech";
import TabUserBusiness from "./tabs/TabUserBusiness";
import TabRoadmap from "./tabs/TabRoadmap";

interface Props {
  result: ComparisonResult;
}

const TABS = [
  { id: "core", label: "核心对比" },
  { id: "seo", label: "SEO 与技术诊断" },
  { id: "user", label: "用户与商业模式" },
  { id: "roadmap", label: "30 天行动计划" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export default function AnalysisResults({ result }: Props) {
  const [activeTab, setActiveTab] = useState<TabId>("core");

  const failedSites = [result.mySite, ...result.competitors].filter(
    (s) => s.dataSource === "failed"
  );

  return (
    <div className="space-y-6 mt-10">
      {/* Predicted data warning */}
      {result.hasPredictedData && (
        <div className="flex gap-3 items-start p-4 bg-amber-500/10 border border-amber-400/30 rounded-md">
          <svg className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
          </svg>
          <div>
            <p className="text-sm font-semibold text-amber-300">部分数据为模型推断</p>
            <p className="text-xs text-amber-200/70 mt-0.5 leading-relaxed">
              以下网站因反爬虫、超时等原因未能抓取真实页面，相关结论基于公开知识推断，仅供参考：{" "}
              <span className="font-medium">
                {failedSites
                  .map((s) => {
                    try {
                      return `${new URL(s.url).hostname}（${s.error}）`;
                    } catch {
                      return `${s.url}（${s.error}）`;
                    }
                  })
                  .join("、")}
              </span>
            </p>
          </div>
        </div>
      )}

      {/* Summary */}
      <div className="bg-slate-900/50 backdrop-blur-sm rounded-lg border border-slate-800 border-l-2 border-l-blue-400 p-6">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-3">执行摘要</p>
        <p className="text-slate-300 leading-relaxed text-[15px]">{result.summary}</p>
      </div>

      {/* Tab navigation */}
      <div className="bg-slate-900/50 backdrop-blur-sm rounded-lg border border-slate-800 overflow-hidden">
        <div className="flex overflow-x-auto border-b border-slate-800 scrollbar-none bg-slate-950/60">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={[
                "flex-shrink-0 px-5 py-3.5 text-sm font-medium transition-colors whitespace-nowrap border-b-2 -mb-px",
                activeTab === tab.id
                  ? "text-blue-400 border-blue-400 bg-slate-900/80 font-semibold"
                  : "text-slate-500 hover:text-slate-200 border-transparent",
              ].join(" ")}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div className="p-6">
          {activeTab === "core" && <TabCoreComparison result={result} />}
          {activeTab === "seo" && <TabSeoTech result={result} />}
          {activeTab === "user" && <TabUserBusiness result={result} />}
          {activeTab === "roadmap" && <TabRoadmap result={result} />}
        </div>
      </div>
    </div>
  );
}
