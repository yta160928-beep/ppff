"use client";

import type { ComparisonResult, RoadmapTask } from "@/types/analysis";

interface Props {
  result: ComparisonResult;
}

const PRIORITY_STYLE: Record<RoadmapTask["priority"], { label: string; bg: string; text: string }> = {
  high: { label: "高优先", bg: "bg-red-500/15", text: "text-red-300" },
  medium: { label: "中优先", bg: "bg-amber-500/15", text: "text-amber-300" },
  low: { label: "低优先", bg: "bg-slate-800", text: "text-slate-400" },
};

const PHASE_ACCENTS = [
  "bg-slate-800/80 border border-slate-700",
  "bg-blue-500/10 border border-blue-400/30",
  "bg-emerald-500/10 border border-emerald-400/30",
];

export default function TabRoadmap({ result }: Props) {
  const roadmap = result.action_roadmap_30days;

  return (
    <div className="space-y-8">
      {/* Phase timeline */}
      {roadmap?.phases && (
        <section>
          <h2 className="text-lg font-bold text-slate-100 border-l-2 border-blue-400 pl-3 mb-6">
            30 天行动路线图
          </h2>

          <div className="space-y-6">
            {roadmap.phases.map((phase, pi) => (
              <div key={pi} className="relative">
                {/* Phase header */}
                <div className={`${PHASE_ACCENTS[pi % PHASE_ACCENTS.length]} rounded-lg px-6 py-4 mb-4`}>
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-slate-100 font-black text-sm font-mono">
                      {pi + 1}
                    </div>
                    <div>
                      <p className="text-slate-400 text-xs font-semibold font-mono">{phase.period}</p>
                      <p className="text-slate-100 font-bold text-base">{phase.theme}</p>
                    </div>
                  </div>
                </div>

                {/* Tasks */}
                <div className="space-y-3 pl-4 border-l-2 border-slate-800 ml-4">
                  {phase.tasks.map((task, ti) => {
                    const pStyle = PRIORITY_STYLE[task.priority] ?? PRIORITY_STYLE.medium;
                    return (
                      <div
                        key={ti}
                        className="bg-slate-900/60 rounded-lg border border-slate-800 p-4 flex gap-4"
                      >
                        <div className="flex-shrink-0 flex flex-col items-center gap-2 pt-0.5">
                          <div className="w-2 h-2 rounded-full bg-slate-600 -ml-[1.3rem] ring-4 ring-slate-950" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2 mb-1.5">
                            <p className="font-bold text-slate-100 text-sm">{task.title}</p>
                            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0 ${pStyle.bg} ${pStyle.text}`}>
                              {pStyle.label}
                            </span>
                          </div>
                          <p className="text-slate-400 text-sm leading-relaxed">{task.detail}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Expected outcomes */}
          {roadmap.expectedOutcomes && (
            <div className="mt-6 bg-emerald-500/10 rounded-lg border border-emerald-400/30 p-6">
              <p className="font-bold text-emerald-300 mb-3">30 天预期成果</p>
              <p className="text-slate-300 text-sm leading-relaxed">{roadmap.expectedOutcomes}</p>
            </div>
          )}
        </section>
      )}

      {/* Quick actions (from existing actions field) */}
      {result.actions && result.actions.length > 0 && (
        <section>
          <h2 className="text-lg font-bold text-slate-100 border-l-2 border-blue-400 pl-3 mb-5">
            可立即执行的改进事项
          </h2>
          <div className="space-y-3">
            {result.actions.map((action, i) => (
              <div
                key={i}
                className="flex gap-4 rounded-lg border border-slate-800 bg-slate-900/60 p-4 hover:border-slate-600 transition-colors"
              >
                <div className="flex-shrink-0 w-8 h-8 rounded-md bg-blue-500/15 border border-blue-400/30 flex items-center justify-center text-blue-300 font-bold text-sm font-mono">
                  {i + 1}
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-slate-100 text-sm mb-1.5">{action.title}</p>
                  <p className="text-slate-400 text-sm leading-relaxed">{action.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
