"use client";

import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Legend,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import type { ScoreData, Industry, Market } from "@/types/analysis";
import {
  SCORE_DIMENSIONS,
  SCORE_DIMENSIONS_MANUFACTURING,
  SCORE_DIMENSIONS_OVERSEAS,
} from "@/types/analysis";

interface Props {
  scores: ScoreData;
  industry: Industry;
  market?: Market;
}

const COLORS = ["#60a5fa", "#fb923c", "#34d399", "#c084fc"];

export default function ScoreChart({ scores, industry, market = "domestic" }: Props) {
  // Overseas market overrides industry-specific dimensions (must mirror backend)
  const dimensions =
    market === "overseas"
      ? [...SCORE_DIMENSIONS_OVERSEAS]
      : industry === "manufacturing"
      ? [...SCORE_DIMENSIONS_MANUFACTURING]
      : [...SCORE_DIMENSIONS];

  const radarData = dimensions.map((dim, i) => {
    const entry: Record<string, string | number> = { subject: dim, fullMark: 10 };
    scores.sites.forEach((site) => {
      entry[site.name] = site.values[i] ?? 0;
    });
    return entry;
  });

  return (
    <div className="space-y-5">
      {/* Radar Chart */}
      <div className="bg-slate-900 rounded-2xl p-6 shadow-xl shadow-slate-900/30">
        <p className="text-xs text-slate-500 uppercase tracking-widest mb-1 font-semibold">
          综合能力雷达图
        </p>
        {market === "overseas" ? (
          <p className="text-xs text-emerald-400 mb-4">海外/出海市场专属维度</p>
        ) : industry === "manufacturing" ? (
          <p className="text-xs text-emerald-400 mb-4">制造业专属维度</p>
        ) : null}
        <ResponsiveContainer width="100%" height={360}>
          <RadarChart data={radarData} margin={{ top: 10, right: 30, bottom: 10, left: 30 }}>
            <PolarGrid stroke="#1e293b" strokeWidth={1.5} />
            <PolarAngleAxis
              dataKey="subject"
              tick={{ fill: "#94a3b8", fontSize: 12, fontWeight: 600 }}
            />
            <PolarRadiusAxis
              angle={90}
              domain={[0, 10]}
              tick={{ fill: "#475569", fontSize: 10 }}
              tickCount={6}
              axisLine={false}
            />
            {scores.sites.map((site, i) => (
              <Radar
                key={site.name}
                name={site.name}
                dataKey={site.name}
                stroke={COLORS[i % COLORS.length]}
                fill={COLORS[i % COLORS.length]}
                fillOpacity={site.isMySite ? 0.25 : 0.12}
                strokeWidth={site.isMySite ? 2.5 : 1.8}
                strokeDasharray={site.isMySite ? undefined : "5 3"}
                dot={{ r: 3, fill: COLORS[i % COLORS.length] }}
              />
            ))}
            <Legend
              wrapperStyle={{ paddingTop: 16 }}
              formatter={(value) => (
                <span style={{ color: "#cbd5e1", fontSize: 13 }}>{value}</span>
              )}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "#0f172a",
                border: "1px solid #334155",
                borderRadius: "12px",
                color: "#f1f5f9",
                fontSize: 13,
              }}
              formatter={(value, name) => [
                <span key={String(name)} style={{ fontWeight: 700 }}>{String(value)} / 10</span>,
                name,
              ]}
            />
          </RadarChart>
        </ResponsiveContainer>
      </div>

      {/* Per-dimension score bars */}
      <div className="grid gap-3">
        {dimensions.map((dim, dimIndex) => (
          <div
            key={dim}
            className="bg-slate-900/60 rounded-lg border border-slate-800 px-5 py-4"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-semibold text-slate-200">{dim}</span>
              <div className="flex gap-2">
                {scores.sites.map((site, i) => (
                  <span
                    key={site.name}
                    className="text-xs font-bold px-2.5 py-0.5 rounded-full"
                    style={{
                      color: COLORS[i % COLORS.length],
                      backgroundColor: `${COLORS[i % COLORS.length]}22`,
                    }}
                  >
                    {site.values[dimIndex]}/10
                  </span>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              {scores.sites.map((site, i) => {
                const score = site.values[dimIndex] ?? 0;
                return (
                  <div key={site.name} className="flex items-center gap-3">
                    <span className="w-20 text-xs text-slate-500 truncate flex-shrink-0">
                      {site.isMySite ? "我的网站" : site.name}
                    </span>
                    <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${score * 10}%`,
                          background: `linear-gradient(90deg, ${COLORS[i % COLORS.length]}99, ${COLORS[i % COLORS.length]})`,
                          transition: "width 0.8s cubic-bezier(0.34, 1.56, 0.64, 1)",
                        }}
                      />
                    </div>
                    <span
                      className="w-5 text-xs font-bold flex-shrink-0 text-right"
                      style={{ color: COLORS[i % COLORS.length] }}
                    >
                      {score}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
