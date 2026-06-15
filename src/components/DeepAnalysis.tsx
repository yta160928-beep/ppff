"use client";

import type { FeatureDiff, MonetizationAnalysis, GrowthAnalysis, ActionItem, Industry } from "@/types/analysis";

interface Props {
  featureDiff: FeatureDiff;
  monetization: MonetizationAnalysis;
  growth: GrowthAnalysis;
  actions: ActionItem[];
  industry: Industry;
}

function SectionCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-slate-900/50 rounded-lg border border-slate-800 overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-800 bg-slate-950/60">
        <h3 className="font-bold text-slate-100 text-base">{title}</h3>
      </div>
      <div className="p-6">{children}</div>
    </div>
  );
}

function AnalysisParagraph({ text }: { text: string }) {
  return (
    <p className="text-slate-300 leading-relaxed text-sm whitespace-pre-line">{text}</p>
  );
}

function TagList({
  items,
  variant,
}: {
  items: string[];
  variant: "green" | "red" | "blue" | "purple" | "orange";
}) {
  const styles = {
    green: "bg-emerald-500/10 text-emerald-300 border border-emerald-400/25",
    red: "bg-red-500/10 text-red-300 border border-red-400/25",
    blue: "bg-blue-500/10 text-blue-300 border border-blue-400/25",
    purple: "bg-slate-800/60 text-slate-300 border border-slate-700",
    orange: "bg-slate-800/60 text-slate-300 border border-slate-700",
  };
  const icons = { green: "✓", red: "△", blue: "→", purple: "→", orange: "→" };
  return (
    <ul className="space-y-2 mt-3">
      {items.map((item, i) => (
        <li key={i} className={`flex gap-2.5 items-start rounded-md px-4 py-3 text-sm ${styles[variant]}`}>
          <span className="mt-0.5 flex-shrink-0 font-bold">{icons[variant]}</span>
          <span className="leading-relaxed">{item}</span>
        </li>
      ))}
    </ul>
  );
}

const SECTION_LABELS: Record<Industry, {
  featureDiff: string;
  monetization: string;
  growth: string;
  advantagesLabel: string;
  insightsLabel: string;
  strategiesLabel: string;
}> = {
  general: {
    featureDiff: "核心功能差异化分析",
    monetization: "商业化与变现模式分析",
    growth: "用户痛点与流量增长策略",
    advantagesLabel: "我方领先点",
    insightsLabel: "关键洞察",
    strategiesLabel: "值得借鉴的增长策略",
  },
  manufacturing: {
    featureDiff: "产品与技术差异化对比",
    monetization: "商业模式与B2B客户开发策略",
    growth: "采购商痛点与B2B流量获取分析",
    advantagesLabel: "我方产品优势",
    insightsLabel: "商业化关键洞察",
    strategiesLabel: "可借鉴的B2B获客策略",
  },
};

export default function DeepAnalysis({ featureDiff, monetization, growth, actions, industry }: Props) {
  const labels = SECTION_LABELS[industry];
  const isMfg = industry === "manufacturing";

  return (
    <div className="space-y-6">
      {/* Feature Diff */}
      <SectionCard title={labels.featureDiff}>
        <AnalysisParagraph text={featureDiff.analysis} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-5">
          <div>
            <p className="text-xs font-bold text-emerald-400 uppercase tracking-wider mb-2">
              {labels.advantagesLabel}
            </p>
            <TagList items={featureDiff.myAdvantages} variant="green" />
          </div>
          <div>
            <p className="text-xs font-bold text-red-400 uppercase tracking-wider mb-2">需补齐的差距</p>
            <TagList items={featureDiff.gaps} variant="red" />
          </div>
        </div>
      </SectionCard>

      {/* Monetization */}
      <SectionCard title={labels.monetization}>
        <AnalysisParagraph text={monetization.analysis} />
        <div className="mt-4">
          <p className="text-xs font-bold uppercase tracking-wider mb-2 text-slate-500">
            {labels.insightsLabel}
          </p>
          <TagList items={monetization.insights} variant={isMfg ? "orange" : "blue"} />
        </div>
      </SectionCard>

      {/* Growth */}
      <SectionCard title={labels.growth}>
        <AnalysisParagraph text={growth.analysis} />
        <div className="mt-4">
          <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
            {labels.strategiesLabel}
          </p>
          <TagList items={growth.strategies} variant="purple" />
        </div>
      </SectionCard>

      {/* Actions */}
      <SectionCard title="优先行动建议">
        <p className="text-xs text-slate-500 mb-4">以下行动按优先级排列，可立即执行</p>
        <div className="space-y-4">
          {actions.map((action, i) => (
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
      </SectionCard>
    </div>
  );
}
