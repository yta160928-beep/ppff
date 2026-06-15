"use client";

import type { ComparisonResult, UserPersona } from "@/types/analysis";
import DeepAnalysis from "../DeepAnalysis";

interface Props {
  result: ComparisonResult;
}

function PersonaCard({ persona }: { persona: UserPersona }) {
  return (
    <div className={`rounded-lg border p-5 space-y-4 ${persona.isMySite ? "bg-blue-500/5 border-blue-400/30" : "bg-slate-900/60 border-slate-800"}`}>
      <div className="flex items-center gap-2">
        {persona.isMySite && (
          <span className="text-xs font-bold bg-blue-500/20 text-blue-300 px-2 py-0.5 rounded">我的网站</span>
        )}
        <span className="font-bold text-slate-200 text-sm">{persona.site}</span>
      </div>

      <div>
        <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">目标买家</p>
        <p className="text-slate-200 font-semibold text-sm">{persona.targetBuyer}</p>
      </div>

      <PersonaSection
        label="核心痛点"
        items={persona.corePainPoints}
        dotColor="bg-red-400"
      />
      <PersonaSection
        label="应用场景"
        items={persona.applicationScenarios}
        dotColor="bg-blue-400"
      />
      <PersonaSection
        label="决策因素"
        items={persona.decisionFactors}
        dotColor="bg-emerald-400"
      />
    </div>
  );
}

function PersonaSection({
  label,
  items,
  dotColor,
}: {
  label: string;
  items: string[];
  dotColor: string;
}) {
  return (
    <div>
      <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">{label}</p>
      <ul className="space-y-1.5">
        {items.map((item, i) => (
          <li key={i} className="flex gap-2 text-sm text-slate-300">
            <span className={`mt-1.5 w-1.5 h-1.5 rounded-full flex-shrink-0 ${dotColor}`} />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function TabUserBusiness({ result }: Props) {
  return (
    <div className="space-y-8">
      {/* User Personas */}
      {result.user_personas && (
        <section>
          <h2 className="text-lg font-bold text-slate-100 border-l-2 border-blue-400 pl-3 mb-5">
            目标用户画像
          </h2>

          <div className="grid gap-4 sm:grid-cols-2 mb-5">
            {result.user_personas.personas.map((p, i) => (
              <PersonaCard key={i} persona={p} />
            ))}
          </div>

          {result.user_personas.comparison && (
            <div className="bg-slate-900/60 rounded-lg border border-slate-800 p-5">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">市场定位差异</p>
              <p className="text-slate-300 text-sm leading-relaxed">{result.user_personas.comparison}</p>
            </div>
          )}
        </section>
      )}

      {/* Deep Analysis: Feature Diff + Monetization + Growth */}
      {result.featureDiff && result.monetization && result.growth && result.actions && (
        <DeepAnalysis
          featureDiff={result.featureDiff}
          monetization={result.monetization}
          growth={result.growth}
          actions={result.actions}
          industry={result.industry}
        />
      )}
    </div>
  );
}
