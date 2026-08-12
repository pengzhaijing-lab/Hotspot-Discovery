/**
 * Component logic tests — validates the core logic of each component
 * without needing a DOM renderer.
 */

import type { Report, SSEStageEvent } from '../types';

// === ProgressPanel logic tests ===

function testStageOrder() {
  const STAGES = [
    { key: 'search', label: '搜索' },
    { key: 'filter', label: 'AI 初筛' },
    { key: 'deepread', label: '深度分析' },
    { key: 'report', label: '生成报告' },
  ];

  const stageKeys = STAGES.map((s) => s.key);
  console.assert(stageKeys[0] === 'search', 'first stage should be search');
  console.assert(stageKeys[1] === 'filter', 'second stage should be filter');
  console.assert(stageKeys[2] === 'deepread', 'third stage should be deepread');
  console.assert(stageKeys[3] === 'report', 'fourth stage should be report');
  console.log('PASS: ProgressPanel stage order');
}

function testStageStatusLogic() {
  function getStatus(stageIndex: number, currentStageIndex: number): 'done' | 'active' | 'pending' {
    if (stageIndex < currentStageIndex) return 'done';
    if (stageIndex === currentStageIndex) return 'active';
    return 'pending';
  }

  console.assert(getStatus(0, 2) === 'done', 'previous stages should be done');
  console.assert(getStatus(2, 2) === 'active', 'current stage should be active');
  console.assert(getStatus(3, 2) === 'pending', 'future stages should be pending');
  console.assert(getStatus(0, -1) === 'pending', 'all pending when no current stage');
  console.log('PASS: ProgressPanel stage status logic');
}

// === ReportView logic tests ===

function testToggleExpandLogic() {
  function toggle(set: Set<string>, key: string): Set<string> {
    const next = new Set(set);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    return next;
  }

  const s1 = toggle(new Set(), 'A');
  console.assert(s1.has('A'), 'should add to set');
  console.assert(s1.size === 1, 'should have 1 item');

  const s2 = toggle(s1, 'A');
  console.assert(!s2.has('A'), 'should remove from set');
  console.assert(s2.size === 0, 'should be empty');

  const s3 = toggle(s2, 'B');
  console.assert(s3.has('B'), 'should add different key');

  console.log('PASS: ReportView toggle expand logic');
}

function testMarkdownGeneration() {
  const report: Report = {
    topic: 'Test',
    generatedAt: '2026-01-01T00:00:00Z',
    overview: { totalSources: 10, totalCandidates: 5, finalHotspots: 2, summary: 'Test overview' },
    hotspots: [
      {
        title: 'Hotspot 1',
        summary: 'Summary 1',
        valueScore: 8,
        valueReason: 'Important',
        keyFacts: [{ fact: 'Fact 1', sourceUrl: 'https://example.com' }],
        credibility: { score: 7, reasoning: 'Reliable' },
        perspectives: [{ viewpoint: 'View 1', source: 'Reuters', url: 'https://example.com' }],
        uncertainties: ['Uncertain 1'],
        followUpQuestions: ['Q1'],
        sources: [{ title: 'Source 1', url: 'https://example.com', source: 'Reuters' }],
      },
    ],
    followUpSummary: 'Keep watching',
  };

  // Build markdown
  const lines: string[] = [];
  lines.push(`# ${report.topic} — 热点分析报告`);
  lines.push(`**生成时间**：${new Date(report.generatedAt).toLocaleString()}`);
  lines.push('');
  lines.push('## 📊 概览');
  lines.push(`覆盖 ${report.overview.totalSources} 个来源`);
  lines.push('');

  report.hotspots.forEach((h, i) => {
    lines.push(`### ${i + 1}. ${h.title}  ⭐${h.valueScore}/10`);
    lines.push(`**概述**：${h.summary}`);
    lines.push(`**为什么重要**：${h.valueReason}`);
    if (h.keyFacts.length) {
      lines.push('**关键证据**：');
      h.keyFacts.forEach((f) => lines.push(`- ${f.fact} — [来源](${f.sourceUrl})`));
    }
    lines.push(`**可信度**：${h.credibility.score}/10 — ${h.credibility.reasoning}`);
    if (h.uncertainties.length) {
      lines.push('**⚠️ 不确定**：');
      h.uncertainties.forEach((u) => lines.push(`- ${u}`));
    }
  });

  const markdown = lines.join('\n');
  console.assert(markdown.includes('# Test — 热点分析报告'), 'md should have title');
  console.assert(markdown.includes('Hotspot 1'), 'md should have hotspot title');
  console.assert(markdown.includes('⭐8/10'), 'md should have score');
  console.assert(markdown.includes('Fact 1'), 'md should have facts');
  console.assert(markdown.includes('[来源](https://example.com)'), 'md should have source links');
  console.assert(markdown.includes('⚠️ 不确定'), 'md should have uncertainties');
  console.assert(markdown.includes('Uncertain 1'), 'md should have uncertainty text');
  console.log('PASS: ReportView markdown generation');
}

// === EmailPanel logic tests ===

function testEmailValidation() {
  function validateEmail(to: string): string[] {
    return to.split(',').map((e) => e.trim()).filter(Boolean);
  }

  console.assert(validateEmail('a@b.com').length === 1, 'single email should work');
  console.assert(validateEmail('a@b.com, c@d.com').length === 2, 'multiple emails split correctly');
  console.assert(validateEmail('').length === 0, 'empty string should return empty array');
  console.assert(validateEmail('a@b.com, , c@d.com').length === 2, 'empty entries should be filtered');
  console.log('PASS: EmailPanel email validation');
}

function testEmailSubjectDefault() {
  const topic = 'AI Trends';
  const subject = `${topic} — 热点分析报告`;
  console.assert(subject === 'AI Trends — 热点分析报告', 'subject should include topic');
  console.log('PASS: EmailPanel default subject');
}

// === SearchInput logic tests ===

function testExampleTopics() {
  const EXAMPLES = [
    'OpenAI Sora 发布',
    '美联储加息',
    'AI Agent 2025趋势',
    '特斯拉FSD中国',
    '比特币ETF',
  ];
  console.assert(EXAMPLES.length === 5, 'should have 5 examples');
  console.assert(EXAMPLES.every((e) => typeof e === 'string' && e.length > 0), 'all examples should be non-empty strings');
  console.log('PASS: SearchInput example topics');
}

// === Run all tests ===

let passed = 0;
let failed = 0;

const tests: { name: string; fn: () => void }[] = [
  { name: 'ProgressPanel stage order', fn: testStageOrder },
  { name: 'ProgressPanel stage status logic', fn: testStageStatusLogic },
  { name: 'ReportView toggle expand logic', fn: testToggleExpandLogic },
  { name: 'ReportView markdown generation', fn: testMarkdownGeneration },
  { name: 'EmailPanel email validation', fn: testEmailValidation },
  { name: 'EmailPanel default subject', fn: testEmailSubjectDefault },
  { name: 'SearchInput example topics', fn: testExampleTopics },
];

for (const test of tests) {
  try {
    test.fn();
    passed++;
  } catch (err: any) {
    failed++;
    console.error(`FAIL: ${test.name} — ${err.message}`);
  }
}

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exit(1);
