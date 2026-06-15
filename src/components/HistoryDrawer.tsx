"use client";

import { useEffect, useState } from "react";
import { loadHistory, type HistoryRecord } from "@/lib/history";
import type { Industry, Market } from "@/types/analysis";

interface Props {
  open: boolean;
  onClose: () => void;
  onRestore: (record: HistoryRecord) => void;
}

const INDUSTRY_LABEL: Record<Industry, string> = {
  general: "通用 / 互联网",
  manufacturing: "传统制造业",
};

const MARKET_LABEL: Record<Market, string> = {
  domestic: "国内市场",
  overseas: "海外市场",
};

function formatTime(ts: number) {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function HistoryDrawer({ open, onClose, onRestore }: Props) {
  const [records, setRecords] = useState<HistoryRecord[]>([]);

  // Re-read localStorage every time the drawer opens
  useEffect(() => {
    if (open) setRecords(loadHistory());
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <div className={`fixed inset-0 z-50 ${open ? "" : "pointer-events-none"}`} aria-hidden={!open}>
      {/* Backdrop */}
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-slate-950/60 backdrop-blur-sm transition-opacity duration-300 ${
          open ? "opacity-100" : "opacity-0"
        }`}
      />

      {/* Slide-over panel */}
      <aside
        role="dialog"
        aria-label="审计历史"
        className={`absolute right-0 top-0 h-full w-full max-w-md flex flex-col bg-slate-950 border-l border-slate-800 shadow-2xl shadow-black/60 transition-transform duration-300 ease-out ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {/* Header */}
        <div className="flex-shrink-0 flex items-center justify-between px-5 h-14 border-b border-slate-800">
          <div className="flex items-baseline gap-2.5">
            <span className="text-sm font-semibold text-slate-100">审计历史</span>
            <span className="font-mono text-[10px] text-slate-500 tracking-wider">
              {"// AUDIT LOG · "}{records.length}
            </span>
          </div>
          <button
            onClick={onClose}
            className="text-slate-500 hover:text-slate-200 transition-all duration-200 hover:rotate-90 hover:scale-110 text-xl leading-none"
            aria-label="关闭历史抽屉"
          >
            ×
          </button>
        </div>

        {/* Record list */}
        <div className="flex-1 overflow-y-auto">
          {records.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center gap-2 px-8 text-center">
              <p className="font-mono text-[11px] text-slate-600 tracking-widest">{"// NO RECORDS"}</p>
              <p className="text-xs text-slate-500 leading-relaxed">
                暂无审计记录，完成一次分析后将自动存档至本地。
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-800/70">
              {records.map((rec) => (
                <li key={rec.id}>
                  <button
                    onClick={() => onRestore(rec)}
                    className="group w-full text-left px-5 py-4 hover:bg-slate-900/70 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-blue-400/80 tracking-wider">
                        {formatTime(rec.savedAt)}
                      </span>
                      <span className="font-mono text-[10px] text-slate-600 group-hover:text-blue-400 transition-colors">
                        RESTORE →
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-slate-100 truncate">
                      {rec.input.myUrl}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 truncate">
                      vs {rec.input.competitorUrls.join(" · ")}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <span className="text-[10px] px-1.5 py-0.5 rounded border border-slate-700 bg-slate-900/60 text-slate-400">
                        {INDUSTRY_LABEL[rec.input.industry]}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded border border-slate-700 bg-slate-900/60 text-slate-400">
                        {MARKET_LABEL[rec.input.market ?? "domestic"]}
                      </span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Footer */}
        <div className="flex-shrink-0 px-5 py-3 border-t border-slate-800">
          <p className="text-[10px] text-slate-600 leading-relaxed">
            记录仅保存在当前浏览器本地（localStorage），最多保留 20 条，不会上传服务器。
          </p>
        </div>
      </aside>
    </div>
  );
}
