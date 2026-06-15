"use client";

import type { ComparisonResult } from "@/types/analysis";
import ScoreChart from "../ScoreChart";
import SWOTChart from "../SWOTChart";
import ComparisonTable from "../ComparisonTable";

interface Props {
  result: ComparisonResult;
}

export default function TabCoreComparison({ result }: Props) {
  return (
    <div className="space-y-8">
      {/* Score Chart */}
      {result.scores?.sites?.length > 0 && (
        <div className="rounded-lg overflow-hidden border border-slate-800">
          <div className="bg-slate-900 px-6 py-4 flex items-center gap-3 border-b border-slate-800">
            <h2 className="text-base font-bold text-white">多维度评分对比</h2>
            <span className="ml-auto text-xs text-slate-400">综合评分 · 1–10 分</span>
          </div>
          <div className="bg-slate-950 p-6">
            <ScoreChart scores={result.scores} industry={result.industry} market={result.market} />
          </div>
        </div>
      )}

      {/* SWOT */}
      <div className="bg-slate-900/50 rounded-lg border border-slate-800 p-6">
        <h2 className="text-lg font-bold text-slate-100 mb-5">SWOT 分析矩阵</h2>
        <SWOTChart swot={result.swot} />
      </div>

      {/* Comparison Table */}
      <div className="bg-slate-900/50 rounded-lg border border-slate-800 p-6">
        <h2 className="text-lg font-bold text-slate-100 mb-5">功能数据对比</h2>
        <ComparisonTable mySite={result.mySite} competitors={result.competitors} />
      </div>
    </div>
  );
}
