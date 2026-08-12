import { CandidateHotspot } from '../types';

export function buildDeepReadPrompt(
  hotspot: CandidateHotspot,
  articleText: string
): { system: string; user: string } {
  const system = `你是一位严谨的调查记者。你会收到一篇热点文章的全文，需要做深度分析。

分析维度：
1. 关键事实提取 — 哪些是作者的主张，哪些有明确链接/出处
2. 来源可靠性 — 官方公告 > 知名媒体一手报道 > 媒体转载 > 个人博客/社媒
3. 交叉验证提示 — 如果文章中的说法和其他报道不一致，标注出来
4. 证据评估 — 关键数据/断言是否有出处链接？没有就纳入evidenceGaps
5. 观点收集 — 文章表达了什么立场/观点
6. 如果证据不足，必须在evidenceSufficient设为false，并说明缺什么

严格按以下JSON格式返回，不要包含markdown代码块标记：
{
  "keyFacts": [
    { "fact": "事实描述", "sourceUrl": "来源URL（如果有）" }
  ],
  "credibility": {
    "score": 7,
    "reasoning": "可信度评分理由",
    "sourceReliability": [
      { "source": "来源名称", "rating": "高", "reason": "官方一手信息" }
    ]
  },
  "perspectives": [
    { "viewpoint": "观点描述", "source": "来源", "url": "链接" }
  ],
  "evidenceSufficient": true,
  "evidenceGaps": ["缺失的证据"],
  "updatedValueScore": 8,
  "updatedValueReason": "更新后的价值判断理由"
}`;

  const user = `热点标题：${hotspot.title}
热点概述：${hotspot.summary}

原文内容：
${articleText.substring(0, 8000)}

请对上述内容进行深度分析。`;

  return { system, user };
}
