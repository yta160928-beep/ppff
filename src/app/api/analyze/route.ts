import { NextRequest, NextResponse } from "next/server";
import { scrapeSite } from "@/lib/scraper";
import { generateAnalysis } from "@/lib/ai-analysis";
import type { CompetitorInput } from "@/types/analysis";

// 无头浏览器渲染多个动态站点 + DeepSeek 分析较耗时，放宽函数执行上限
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body: CompetitorInput = await req.json();
    const { myUrl, competitorUrls, industry = "general", market = "domestic" } = body;

    if (!myUrl || !competitorUrls?.length) {
      return NextResponse.json(
        { error: "请提供您的网址和至少一个竞品网址" },
        { status: 400 }
      );
    }

    if (competitorUrls.length > 3) {
      return NextResponse.json(
        { error: "最多支持 3 个竞品网址" },
        { status: 400 }
      );
    }

    const [mySite, ...competitors] = await Promise.all([
      scrapeSite(myUrl, industry, market),
      ...competitorUrls.map((url) => scrapeSite(url, industry, market)),
    ]);

    const aiResult = await generateAnalysis(mySite, competitors, industry, market);

    const hasPredictedData = [mySite, ...competitors].some(
      (s) => s.dataSource === "failed"
    );

    return NextResponse.json({
      mySite,
      competitors,
      swot: aiResult.swot,
      summary: aiResult.summary,
      featureDiff: aiResult.featureDiff,
      monetization: aiResult.monetization,
      growth: aiResult.growth,
      actions: aiResult.actions,
      seo_audit: aiResult.seo_audit,
      tech_stack_analysis: aiResult.tech_stack_analysis,
      user_personas: aiResult.user_personas,
      action_roadmap_30days: aiResult.action_roadmap_30days,
      scores: aiResult.scores,
      industry,
      market,
      hasPredictedData,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "分析失败，请稍后重试";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
