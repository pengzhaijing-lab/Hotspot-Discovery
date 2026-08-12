import { RawSearchResult } from '../types';

export function buildFilterPrompt(
  topic: string,
  searchResults: RawSearchResult[]
): { system: string; user: string } {
  const system = `你是一位资深信息编辑，负责从搜索结果中筛选和整理热点新闻。

你的任务：
1. 阅读所有搜索结果，识别同一事件的不同报道，将它们合并为一条热点
2. 去重规则：标题相似度超过70%，或明确指向同一事件的 — 合并为一条，保留所有来源URL
3. 对每条热点给出价值评分（1-10）并说明理由
4. 如果某条信息来源是转载、个人博客、自媒体，在uncertainties中标注"来源可靠性待验证"
5. 只写你实际看到的信息，不要补充、不要编造
6. 结果不超过15条热点

严格按以下JSON格式返回，不要包含markdown代码块标记：
{
  "candidates": [
    {
      "id": "热点唯一标识（用英文slug）",
      "title": "热点标题（简洁明了）",
      "summary": "一句话概述",
      "mergedFrom": ["结果索引号，如0,3,7"],
      "sources": [
        { "title": "原文标题", "url": "原文链接", "source": "来源名称", "publishedAt": "发布时间" }
      ],
      "valueScore": 8,
      "valueReason": "评分理由（为什么重要/值得关注）",
      "uncertainties": ["不确定的点"]
    }
  ]
}`;

  const resultsText = searchResults
    .map((r, i) => `[${i}] 标题: ${r.title}\n    摘要: ${r.snippet}\n    来源: ${r.source} (${r.sourceType})\n    链接: ${r.url}\n    时间: ${r.publishedAt || '未知'}`)
    .join('\n\n');

  const user = `搜索主题：${topic}

搜索结果（共${searchResults.length}条）：
${resultsText}

请筛选、去重、合并，输出候选热点列表。`;

  return { system, user };
}
