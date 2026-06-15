"use client";

import type { SWOTAnalysis } from "@/types/analysis";

interface Props {
  swot: SWOTAnalysis;
}

const quadrants = [
  {
    key: "strengths" as const,
    label: "优势 Strengths",
    bg: "bg-emerald-500/5",
    border: "border-emerald-400/30",
    header: "bg-emerald-500/15 text-emerald-300",
    icon: "S",
  },
  {
    key: "weaknesses" as const,
    label: "劣势 Weaknesses",
    bg: "bg-red-500/5",
    border: "border-red-400/30",
    header: "bg-red-500/15 text-red-300",
    icon: "W",
  },
  {
    key: "opportunities" as const,
    label: "机会 Opportunities",
    bg: "bg-blue-500/5",
    border: "border-blue-400/30",
    header: "bg-blue-500/15 text-blue-300",
    icon: "O",
  },
  {
    key: "threats" as const,
    label: "威胁 Threats",
    bg: "bg-amber-500/5",
    border: "border-amber-400/30",
    header: "bg-amber-500/15 text-amber-300",
    icon: "T",
  },
];

export default function SWOTChart({ swot }: Props) {
  return (
    <div className="grid grid-cols-2 gap-4">
      {quadrants.map((q) => (
        <div
          key={q.key}
          className={`rounded-lg border ${q.border} ${q.bg} overflow-hidden`}
        >
          <div className={`${q.header} px-4 py-3 flex items-center gap-2`}>
            <span className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center font-bold text-sm font-mono">
              {q.icon}
            </span>
            <span className="font-semibold text-sm">{q.label}</span>
          </div>
          <ul className="p-4 space-y-2">
            {swot[q.key].map((item, i) => (
              <li key={i} className="flex gap-2 text-sm text-slate-300">
                <span className="mt-1 w-1.5 h-1.5 rounded-full bg-slate-600 flex-shrink-0" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
