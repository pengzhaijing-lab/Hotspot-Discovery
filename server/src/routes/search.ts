import { Router, Request, Response } from 'express';
import { searchAll } from '../services/search';
import { fetchArticleText } from '../services/fetcher';
import { callClaude, extractJson } from '../services/claude';
import { buildFilterPrompt } from '../prompts/filter';
import { buildDeepReadPrompt } from '../prompts/deepread';
import { buildReportPrompt } from '../prompts/report';
import { SearchRequest, CandidateHotspot, DeepReadResult, RawSearchResult } from '../types';

const router = Router();

function sendSSE(res: Response, event: string, data: any): void {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

function hasClaudeKey(): boolean {
  return !!(process.env.CLAUDE_API_KEY && process.env.CLAUDE_API_KEY.startsWith('sk-'));
}

// Fallback: convert raw search results to candidates without Claude
function buildFallbackCandidates(topic: string, results: RawSearchResult[]): CandidateHotspot[] {
  return results.slice(0, 15).map((r, i) => {
    // Extract points from HN RSS description for better scoring
    const pointsMatch = r.snippet.match(/Points:\s*(\d+)/);
    const commentsMatch = r.snippet.match(/# Comments:\s*(\d+)/);
    const points = pointsMatch ? parseInt(pointsMatch[1]) : 0;
    const comments = commentsMatch ? parseInt(commentsMatch[1]) : 0;

    // Clean snippet: remove HN metadata, keep just the article reference
    const cleanSnippet = r.snippet
      .replace(/<p>Article URL:.*?<\/p>/g, '')
      .replace(/<p>Comments URL:.*?<\/p>/g, '')
      .replace(/<p>Points:.*?<\/p>/g, '')
      .replace(/<p># Comments:.*?<\/p>/g, '')
      .replace(/<[^>]*>/g, '')
      .trim() || r.title;

    // Score based on HN engagement
    let score = 5;
    if (points >= 300) score = 9;
    else if (points >= 150) score = 8;
    else if (points >= 80) score = 7;
    else if (points >= 30) score = 6;

    return {
      id: `fallback-${i}`,
      title: r.title,
      summary: cleanSnippet,
      mergedFrom: [r.id],
      sources: [{ title: r.title, url: r.url, source: `Hacker News (by ${r.source})`, publishedAt: r.publishedAt }],
      valueScore: score,
      valueReason: points > 0
        ? `HN 热度: ${points} points, ${comments} comments（基础评分，配置 AI 后更精准）`
        : '根据来源类型初步判断（未使用 AI 深度分析）',
      uncertainties: ['未配置 CLAUDE_API_KEY，信息未经 AI 深度验证。'],
    };
  });
}

router.post('/', async (req: Request, res: Response) => {
  const { topic, context } = req.body as SearchRequest;

  if (!topic?.trim()) {
    res.status(400).json({ error: 'topic is required' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');

  const useAI = hasClaudeKey();

  try {
    // === Stage 1: Search ===
    sendSSE(res, 'stage', { stage: 'search', detail: '正在搜索 Bing 和 RSS 源...', progress: 0.05 });

    const searchQuery = context ? `${topic} ${context}` : topic;
    const searchResults = await searchAll(searchQuery);

    sendSSE(res, 'stage', {
      stage: 'search',
      detail: `搜索完成，找到 ${searchResults.length} 条结果`,
      count: searchResults.length,
      progress: 0.15,
    });

    if (searchResults.length === 0) {
      const hasBingKey = !!process.env.BING_SEARCH_API_KEY;
      const tip = hasBingKey
        ? '请尝试其他关键词'
        : '当前使用 cn.bing.com + GitHub + 6个RSS源（TechCrunch/Ars/Wired/NPR/CNBC/HNRSS）。Reddit 在当前网络可能不可达。配置 BING_SEARCH_API_KEY 后可搜索任意主题';
      sendSSE(res, 'error', { error: `未找到与"${topic}"相关的搜索结果。${tip}`, stage: 'search' });
      res.end();
      return;
    }

    // === Fallback mode (no Claude API key) ===
    if (!useAI) {
      sendSSE(res, 'stage', {
        stage: 'filter',
        detail: `找到 ${searchResults.length} 条结果（未配置 AI，使用基础筛选）`,
        count: searchResults.length,
        progress: 0.3,
      });

      const candidates = buildFallbackCandidates(topic, searchResults);

      sendSSE(res, 'stage', {
        stage: 'deepread',
        detail: `跳过 AI 深度分析（未配置 CLAUDE_API_KEY）`,
        current: 0,
        total: candidates.length,
        progress: 0.5,
      });

      sendSSE(res, 'stage', {
        stage: 'report',
        detail: '正在生成基础报告...',
        progress: 0.8,
      });

      const report = {
        topic,
        generatedAt: new Date().toISOString(),
        overview: {
          totalSources: searchResults.length,
          totalCandidates: candidates.length,
          finalHotspots: candidates.length,
          summary: `⚠️ 基础模式：基于 ${searchResults.length} 条搜索结果生成。配置 CLAUDE_API_KEY 后可开启 AI 深度分析、去重合并、可信度评估等功能。`,
        },
        hotspots: candidates.map((c) => ({
          title: c.title,
          summary: c.summary,
          valueScore: c.valueScore,
          valueReason: c.valueReason,
          keyFacts: [] as { fact: string; sourceUrl: string }[],
          credibility: { score: 5, reasoning: '未使用 AI 评估' },
          perspectives: [] as { viewpoint: string; source: string; url: string }[],
          uncertainties: c.uncertainties,
          followUpQuestions: [] as string[],
          sources: c.sources,
        })),
        followUpSummary: '配置 CLAUDE_API_KEY 后可获得 AI 驱动的热点分析。',
      };

      sendSSE(res, 'done', { report, progress: 1.0 });
      res.end();
      return;
    }

    // === Stage 2: Filter & Dedup (Claude #1) ===
    sendSSE(res, 'stage', {
      stage: 'filter',
      detail: `找到 ${searchResults.length} 条结果，AI 正在筛选去重...`,
      count: searchResults.length,
      progress: 0.2,
    });

    const { system: filterSystem, user: filterUser } = buildFilterPrompt(topic, searchResults);
    const filterRaw = await callClaude(filterSystem, filterUser);
    const filterResult = extractJson(filterRaw);
    const candidates: CandidateHotspot[] = (filterResult.candidates || []).map((c: any) => ({
      ...c,
      valueScore: Number(c.valueScore) || 5,
    }));

    sendSSE(res, 'stage', {
      stage: 'filter',
      detail: `筛选完成，保留 ${candidates.length} 条候选热点`,
      count: candidates.length,
      progress: 0.3,
    });

    if (candidates.length === 0) {
      sendSSE(res, 'error', { error: 'AI 筛选后无候选热点，请尝试其他关键词', stage: 'filter' });
      res.end();
      return;
    }

    // === Stage 3: Deep Read ===
    sendSSE(res, 'stage', {
      stage: 'deepread',
      detail: `正在深读 ${candidates.length} 条候选热点...`,
      current: 0,
      total: candidates.length,
      progress: 0.35,
    });

    const deepReadResults: DeepReadResult[] = [];
    const maxDeepRead = Math.min(candidates.length, 8);

    for (let i = 0; i < maxDeepRead; i++) {
      const candidate = candidates[i];
      const primaryUrl = candidate.sources[0]?.url;
      if (!primaryUrl) continue;

      const articleText = await fetchArticleText(primaryUrl);
      const { system: deepSystem, user: deepUser } = buildDeepReadPrompt(candidate, articleText);

      try {
        const deepRaw = await callClaude(deepSystem, deepUser);
        const deepResult = extractJson(deepRaw);
        deepReadResults.push({
          hotspotId: candidate.id,
          ...deepResult,
          credibility: { ...deepResult.credibility, score: Number(deepResult.credibility?.score) || 5 },
          updatedValueScore: Number(deepResult.updatedValueScore) || candidate.valueScore,
        });
      } catch (err) {
        console.warn(`Deep read failed for ${candidate.id}:`, err);
        deepReadResults.push({
          hotspotId: candidate.id,
          keyFacts: [],
          credibility: { score: 3, reasoning: '无法深读原文，仅基于摘要评估', sourceReliability: [] },
          perspectives: [],
          evidenceSufficient: false,
          evidenceGaps: ['原文无法访问，未能深度验证'],
          updatedValueScore: candidate.valueScore,
          updatedValueReason: candidate.valueReason + '（注：未能深读原文，评分基于摘要）',
        });
      }

      sendSSE(res, 'stage', {
        stage: 'deepread',
        detail: `深读中 (${i + 1}/${maxDeepRead}): ${candidate.title}`,
        current: i + 1,
        total: maxDeepRead,
        progress: 0.35 + (0.4 * (i + 1) / maxDeepRead),
      });
    }

    // === Stage 4: Report ===
    sendSSE(res, 'stage', {
      stage: 'report',
      detail: '正在生成分析报告...',
      progress: 0.8,
    });

    const { system: reportSystem, user: reportUser } = buildReportPrompt(topic, deepReadResults);
    await callClaude(reportSystem, reportUser);

    const report = {
      topic,
      generatedAt: new Date().toISOString(),
      overview: {
        totalSources: searchResults.length,
        totalCandidates: candidates.length,
        finalHotspots: deepReadResults.length,
        summary: `基于 ${searchResults.length} 条来源，筛选出 ${candidates.length} 条候选，深度分析 ${deepReadResults.length} 条热点`,
      },
      hotspots: candidates.slice(0, maxDeepRead).map((c) => {
        const deep = deepReadResults.find((d) => d.hotspotId === c.id);
        return {
          title: c.title,
          summary: c.summary,
          valueScore: deep?.updatedValueScore ?? c.valueScore,
          valueReason: deep?.updatedValueReason ?? c.valueReason,
          keyFacts: deep?.keyFacts || [],
          credibility: deep?.credibility || { score: 5, reasoning: '未深度评估' },
          perspectives: deep?.perspectives || [],
          uncertainties: c.uncertainties.concat(deep?.evidenceGaps || []),
          followUpQuestions: [] as string[],
          sources: c.sources,
        };
      }),
      followUpSummary: '',
    };

    sendSSE(res, 'done', { report, progress: 1.0 });
    res.end();
  } catch (err: any) {
    console.error('Search pipeline error:', err);
    sendSSE(res, 'error', { error: err.message || '处理失败', stage: 'unknown' });
    res.end();
  }
});

export default router;
