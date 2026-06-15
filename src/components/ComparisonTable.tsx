"use client";

import type { SiteData } from "@/types/analysis";
import { extractDomain } from "@/lib/utils";

interface Props {
  mySite: SiteData;
  competitors: SiteData[];
}

export default function ComparisonTable({ mySite, competitors }: Props) {
  const allSites = [mySite, ...competitors];
  const maxFeatures = Math.max(...allSites.map((s) => s.features.length));
  const maxPricing = Math.max(...allSites.map((s) => s.pricing.length));

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm border-collapse">
        <thead>
          <tr>
            <th className="text-left py-3 px-4 bg-slate-900 rounded-l-lg font-semibold text-slate-400 w-32">
              对比项
            </th>
            {allSites.map((site, i) => (
              <th
                key={i}
                className={`py-3 px-4 text-center font-semibold ${
                  i === 0
                    ? "bg-blue-500/20 text-blue-300 border-b border-blue-400/40"
                    : "bg-slate-900 text-slate-300"
                } ${i === allSites.length - 1 ? "rounded-r-lg" : ""}`}
              >
                {i === 0 ? "我的网站" : `竞品 ${i}`}
                <div className="text-xs font-normal opacity-75 mt-0.5">
                  {extractDomain(site.url)}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800">
          {/* Title */}
          <tr className="hover:bg-slate-900/60">
            <td className="py-3 px-4 font-medium text-slate-400">页面标题</td>
            {allSites.map((site, i) => (
              <td key={i} className="py-3 px-4 text-center text-slate-300">
                {site.title ? (
                  <span className="line-clamp-2">{site.title}</span>
                ) : (
                  <span className="text-slate-600">—</span>
                )}
              </td>
            ))}
          </tr>

          {/* Features */}
          <tr className="hover:bg-slate-900/60">
            <td className="py-3 px-4 font-medium text-slate-400">功能数量</td>
            {allSites.map((site, i) => (
              <td key={i} className="py-3 px-4 text-center">
                <span
                  className={`inline-flex items-center justify-center w-10 h-10 rounded-full font-bold font-mono ${
                    i === 0 ? "bg-blue-500/15 text-blue-300" : "bg-slate-800 text-slate-300"
                  }`}
                >
                  {site.features.length}
                </span>
              </td>
            ))}
          </tr>

          {/* Main features */}
          <tr className="hover:bg-slate-900/60 align-top">
            <td className="py-3 px-4 font-medium text-slate-400">主要功能</td>
            {allSites.map((site, i) => (
              <td key={i} className="py-3 px-4">
                {site.features.length > 0 ? (
                  <ul className="space-y-1">
                    {site.features.slice(0, 5).map((f, fi) => (
                      <li key={fi} className="flex gap-1.5 text-xs text-slate-400">
                        <span className="text-emerald-400 mt-0.5">✓</span>
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <span className="text-slate-600 text-xs">未检测到</span>
                )}
              </td>
            ))}
          </tr>

          {/* Pricing */}
          <tr className="hover:bg-slate-900/60">
            <td className="py-3 px-4 font-medium text-slate-400">定价方案</td>
            {allSites.map((site, i) => (
              <td key={i} className="py-3 px-4">
                {site.pricing.length > 0 ? (
                  <div className="space-y-1">
                    {site.pricing.map((p, pi) => (
                      <div key={pi} className="flex items-center gap-1.5">
                        <span className="text-xs bg-slate-800 text-slate-300 rounded px-1.5 py-0.5 font-medium">
                          {p.plan}
                        </span>
                        <span className="text-xs text-slate-400">{p.price}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <span className="text-slate-600 text-xs">未检测到</span>
                )}
              </td>
            ))}
          </tr>

          {/* Tech Stack */}
          <tr className="hover:bg-slate-900/60">
            <td className="py-3 px-4 font-medium text-slate-400">技术栈</td>
            {allSites.map((site, i) => (
              <td key={i} className="py-3 px-4">
                <div className="flex flex-wrap gap-1">
                  {site.techStack.length > 0 ? (
                    site.techStack.map((tech, ti) => (
                      <span
                        key={ti}
                        className="text-xs bg-blue-500/10 text-blue-300 border border-blue-400/20 rounded px-2 py-0.5"
                      >
                        {tech}
                      </span>
                    ))
                  ) : (
                    <span className="text-slate-600 text-xs">未检测到</span>
                  )}
                </div>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
