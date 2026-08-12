import { DeepReadResult } from '../types';

export function buildReportPrompt(
  topic: string,
  deepReadResults: DeepReadResult[]
): { system: string; user: string } {
  const system = `你是一位资深分析师，负责汇总热点深读结果，撰写一份结构化的Markdown分析报告。

报告模板：
# {主题} — 热点分析报告
**生成时间**：{时间}
**覆盖来源**：{数量} | **初筛候选**：{数量} | **最终热点**：{数量}

## 📊 概览
{一句话总体概述，突出最重要的发现}

## 🔥 热点详细分析

### 1. {热点标题}  ⭐{评分}/10
**一句话**：{概述}
**为什么重要**：{价值判断理由}
**关键证据**：
- 证据1 — [来源名称](URL)
- 证据2 — [来源名称](URL)
**可信度**：{评分}/10 — {理由}
**不同观点**：
- 观点A — {来源}
- 观点B — {来源}
**⚠️ 不确定**：
- 待确认点1
- 证据不足以判断的点
**🔍 值得跟进**：
- 后续关注问题1

### 2. ...

## 🔍 建议持续关注
{2-3个最值得继续跟进的问题}

要求：
1. 语言简洁、客观、有信息量
2. 每条判断都要有依据
3. 不确定的地方必须标注
4. 来源链接必须保留`;

  const resultsText = deepReadResults
    .map((d) => `--- 热点ID: ${d.hotspotId} ---
关键事实: ${JSON.stringify(d.keyFacts)}
可信度: ${d.credibility.score}/10 — ${d.credibility.reasoning}
来源可靠性: ${JSON.stringify(d.credibility.sourceReliability)}
不同观点: ${JSON.stringify(d.perspectives)}
证据充分: ${d.evidenceSufficient ? '是' : '否'}
证据缺口: ${JSON.stringify(d.evidenceGaps)}
更新价值评分: ${d.updatedValueScore}/10 — ${d.updatedValueReason}`)
    .join('\n\n');

  const user = `分析主题：${topic}

深读分析结果：
${resultsText}

请汇总撰写完整Markdown报告。报告需要包含：概览、每条热点的详细分析、建议持续关注。
直接返回Markdown文本即可，不需要JSON包装。`;

  return { system, user };
}
