"use client";

import type { ComparisonResult, SeoSiteAudit } from "@/types/analysis";

interface Props {
  result: ComparisonResult;
}

const SCORE_COLOR = (score: number) => {
  if (score >= 8) return "text-emerald-400";
  if (score >= 5) return "text-amber-400";
  return "text-red-400";
};

const SCORE_BG = (score: number) => {
  if (score >= 8) return "bg-emerald-500/5 border-emerald-400/30";
  if (score >= 5) return "bg-amber-500/5 border-amber-400/30";
  return "bg-red-500/5 border-red-400/30";
};

function SeoSiteCard({ site }: { site: SeoSiteAudit }) {
  return (
    <div className={`rounded-lg border p-5 space-y-4 ${SCORE_BG(site.overallScore)}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {site.isMySite && (
            <span className="text-xs font-bold bg-blue-500/20 text-blue-300 px-2 py-0.5 rounded">我的网站</span>
          )}
          <span className="font-bold text-slate-200 text-sm">{site.url}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className={`text-2xl font-black font-mono ${SCORE_COLOR(site.overallScore)}`}>{site.overallScore}</span>
          <span className="text-xs text-slate-500">/10</span>
        </div>
      </div>

      <div className="space-y-3 text-sm">
        <DiagRow label="Title 诊断" text={site.titleDiagnosis} />
        <DiagRow label="Description 诊断" text={site.descDiagnosis} />
        <DiagRow label="Headings 诊断" text={site.headingsDiagnosis} />
      </div>

      {site.suggestions.length > 0 && (
        <div>
          <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">优化建议</p>
          <ul className="space-y-1.5">
            {site.suggestions.map((s, i) => (
              <li key={i} className="flex gap-2 text-sm text-slate-300">
                <span className="text-blue-400 font-bold mt-0.5 flex-shrink-0">→</span>
                {s}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function DiagRow({ label, text }: { label: string; text: string }) {
  return (
    <div>
      <span className="text-xs font-semibold text-slate-500 uppercase">{label}</span>
      <p className="text-slate-300 leading-relaxed mt-0.5">{text}</p>
    </div>
  );
}

export default function TabSeoTech({ result }: Props) {
  const allSites = [result.mySite, ...result.competitors];

  return (
    <div className="space-y-8">
      {/* SEO Audit */}
      {result.seo_audit && (
        <section>
          <h2 className="text-lg font-bold text-slate-100 border-l-2 border-blue-400 pl-3 mb-5">
            SEO 健康度诊断
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            {result.seo_audit.sites.map((site, i) => (
              <SeoSiteCard key={i} site={site} />
            ))}
          </div>

          {result.seo_audit.comparison && (
            <div className="mt-4 bg-slate-900/60 rounded-lg border border-slate-800 p-5">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">综合对比</p>
              <p className="text-slate-300 text-sm leading-relaxed">{result.seo_audit.comparison}</p>
            </div>
          )}
        </section>
      )}

      {/* Tech Stack + Marketing Tools */}
      <section>
        <h2 className="text-lg font-bold text-slate-100 border-l-2 border-blue-400 pl-3 mb-5">
          技术栈与营销工具
        </h2>

        <div className="grid gap-4 sm:grid-cols-2 mb-5">
          {allSites.map((site, i) => {
            const label = i === 0 ? "我的网站" : `竞品${i}`;
            return (
              <div key={i} className="bg-slate-900/60 rounded-lg border border-slate-800 p-5 space-y-4">
                <div className="flex items-center gap-2">
                  {i === 0 && (
                    <span className="text-xs font-bold bg-blue-500/20 text-blue-300 px-2 py-0.5 rounded">{label}</span>
                  )}
                  <span className="font-semibold text-slate-200 text-sm">
                    {i !== 0 && <span className="text-xs text-slate-500 mr-1">{label}</span>}
                    {site.url.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                  </span>
                </div>

                <div>
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">技术栈</p>
                  {site.techStack && site.techStack.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {site.techStack.map((t) => (
                        <span key={t} className="text-xs bg-slate-800 text-slate-300 px-2.5 py-1 rounded font-medium">{t}</span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">未检测到框架信息</p>
                  )}
                </div>

                <div>
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">营销工具</p>
                  {site.marketingTools && site.marketingTools.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {site.marketingTools.map((t) => (
                        <span key={t} className="text-xs bg-blue-500/10 text-blue-300 border border-blue-400/20 px-2.5 py-1 rounded font-medium">{t}</span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">未检测到常见第三方营销工具</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {result.tech_stack_analysis && (
          <div className="bg-slate-900/60 rounded-lg border border-slate-800 p-5">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">技术选型洞察</p>
            <p className="text-slate-300 text-sm leading-relaxed mb-4">{result.tech_stack_analysis.analysis}</p>
            {result.tech_stack_analysis.insights.length > 0 && (
              <ul className="space-y-2">
                {result.tech_stack_analysis.insights.map((ins, i) => (
                  <li key={i} className="flex gap-2 text-sm text-slate-300">
                    <span className="text-blue-400 font-bold flex-shrink-0">◆</span>
                    {ins}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
