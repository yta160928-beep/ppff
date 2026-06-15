"use client";

// Static skeleton previews shown beside the workbench card before any
// analysis runs — they foreshadow the radar scores and SEO gauge in the
// final report. Pure SVG, no Recharts, so they render instantly.

// Pentagon vertex at ratio t of full radius (5 dims, first vertex at 12 o'clock)
function pent(cx: number, cy: number, r: number, i: number, t: number): [number, number] {
  const angle = (-90 + i * 72) * (Math.PI / 180);
  return [cx + r * t * Math.cos(angle), cy + r * t * Math.sin(angle)];
}

function ring(cx: number, cy: number, r: number, t: number): string {
  return Array.from({ length: 5 }, (_, i) => pent(cx, cy, r, i, t).join(",")).join(" ");
}

const RADAR_LABELS = ["综合", "SEO", "认证", "转化", "声量"];
const SAMPLE = [0.8, 0.55, 0.7, 0.45, 0.65];

function PanelHeader({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="flex items-center justify-between mb-1">
      <p className="text-xs font-semibold text-slate-300">{title}</p>
      <span className="font-mono text-[10px] tracking-wider text-slate-500 border border-slate-700 rounded px-1.5 py-0.5">
        {sub}
      </span>
    </div>
  );
}

function RadarSkeleton() {
  const cx = 100;
  const cy = 92;
  const r = 64;
  const sample = SAMPLE.map((t, i) => pent(cx, cy, r, i, t).join(",")).join(" ");

  return (
    <div className="bg-slate-900/50 backdrop-blur-sm border border-slate-800 rounded-lg p-5 pulse-border-blue">
      <PanelHeader title="综合得分雷达" sub="待分析 // PENDING" />
      <p className="text-[11px] text-slate-500 mb-2">五维竞争力评分 · 1–10 分</p>
      <svg viewBox="0 0 200 185" className="w-full" aria-hidden="true">
        {/* grid rings + spokes */}
        {[1, 2 / 3, 1 / 3].map((t) => (
          <polygon key={t} points={ring(cx, cy, r, t)} fill="none" stroke="#1e293b" strokeWidth="1" />
        ))}
        {Array.from({ length: 5 }, (_, i) => {
          const [x, y] = pent(cx, cy, r, i, 1);
          return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="#1e293b" strokeWidth="1" />;
        })}
        {/* sample shape with blue glow */}
        <g className="skeleton-breathe" style={{ filter: "drop-shadow(0 0 6px rgba(96,165,250,0.45))" }}>
          <polygon points={sample} fill="rgba(96,165,250,0.12)" stroke="#60a5fa" strokeWidth="1.5" />
          {SAMPLE.map((t, i) => {
            const [x, y] = pent(cx, cy, r, i, t);
            return <circle key={i} cx={x} cy={y} r="2.2" fill="#60a5fa" />;
          })}
        </g>
        {/* axis labels */}
        {RADAR_LABELS.map((label, i) => {
          const [x, y] = pent(cx, cy, r + 14, i, 1);
          return (
            <text
              key={label}
              x={x}
              y={y + 3}
              textAnchor="middle"
              fontSize="9"
              fill="#64748b"
              fontFamily="var(--font-geist-mono), monospace"
            >
              {label}
            </text>
          );
        })}
      </svg>
    </div>
  );
}

function GaugeSkeleton() {
  // semicircle gauge, needle parked at ~65%
  const cx = 100;
  const cy = 96;
  const r = 66;
  const angle = (180 - 0.65 * 180) * (Math.PI / 180);
  const tipX = cx + r * Math.cos(angle);
  const tipY = cy - r * Math.sin(angle);
  const needleX = cx + (r - 20) * Math.cos(angle);
  const needleY = cy - (r - 20) * Math.sin(angle);

  return (
    <div className="bg-slate-900/50 backdrop-blur-sm border border-slate-800 rounded-lg p-5 pulse-border-emerald">
      <PanelHeader title="SEO 诊断仪表盘" sub="待分析 // PENDING" />
      <p className="text-[11px] text-slate-500 mb-2">Google 算法健康度评估</p>
      <svg viewBox="0 0 200 112" className="w-full" aria-hidden="true">
        {/* track */}
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke="#1e293b"
          strokeWidth="9"
          strokeLinecap="round"
        />
        {/* sample progress with emerald glow */}
        <g className="skeleton-breathe" style={{ filter: "drop-shadow(0 0 6px rgba(52,211,153,0.45))" }}>
          <path
            d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${tipX.toFixed(1)} ${tipY.toFixed(1)}`}
            fill="none"
            stroke="#34d399"
            strokeWidth="9"
            strokeLinecap="round"
          />
          <line
            x1={cx}
            y1={cy}
            x2={needleX.toFixed(1)}
            y2={needleY.toFixed(1)}
            stroke="#34d399"
            strokeWidth="1.5"
          />
          <circle cx={cx} cy={cy} r="3.5" fill="#34d399" />
        </g>
        {/* placeholder value */}
        <text
          x={cx}
          y={cy - 18}
          textAnchor="middle"
          fontSize="22"
          fontWeight="700"
          fill="#475569"
          fontFamily="var(--font-geist-mono), monospace"
        >
          --
        </text>
        <text x={cx + 24} y={cy - 18} fontSize="9" fill="#475569" fontFamily="var(--font-geist-mono), monospace">
          /10
        </text>
      </svg>
      <div className="mt-2 space-y-1.5">
        {["Title / Description 合规", "Schema 结构化数据", "移动端友好度"].map((row) => (
          <div key={row} className="flex items-center justify-between text-[11px]">
            <span className="text-slate-500">{row}</span>
            <span className="font-mono text-slate-600">··</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function InsightPreview() {
  return (
    <aside className="space-y-5">
      <RadarSkeleton />
      <GaugeSkeleton />
      <p className="text-[10px] font-mono text-slate-600 text-center tracking-wider">
        {"// 提交分析任务后生成完整报告"}
      </p>
    </aside>
  );
}
