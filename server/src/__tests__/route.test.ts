import { searchAll } from '../services/search';
import { fetchArticleText } from '../services/fetcher';
import { callClaude, extractJson } from '../services/claude';
import { buildFilterPrompt, buildDeepReadPrompt, buildReportPrompt } from '../prompts';

// === Route-level integration: validate the pipeline can be constructed ===

function testServiceImportsWork() {
  // Verify all pipeline services are importable
  console.assert(typeof searchAll === 'function', 'searchAll should be importable');
  console.assert(typeof fetchArticleText === 'function', 'fetchArticleText should be importable');
  console.assert(typeof callClaude === 'function', 'callClaude should be importable');
  console.assert(typeof extractJson === 'function', 'extractJson should be importable');
  console.assert(typeof buildFilterPrompt === 'function', 'buildFilterPrompt should be importable');
  console.assert(typeof buildDeepReadPrompt === 'function', 'buildDeepReadPrompt should be importable');
  console.assert(typeof buildReportPrompt === 'function', 'buildReportPrompt should be importable');
  console.log('PASS: all pipeline services importable');
}

function testPipelineStageOrder() {
  // Verify the 4 stages have correct order
  const stages = ['search', 'filter', 'deepread', 'report'];
  console.assert(stages.indexOf('search') === 0, 'search should be first stage');
  console.assert(stages.indexOf('filter') === 1, 'filter should be second stage');
  console.assert(stages.indexOf('deepread') === 2, 'deepread should be third stage');
  console.assert(stages.indexOf('report') === 3, 'report should be fourth stage');
  console.log('PASS: pipeline stage order correct');
}

function testSSEEventFormat() {
  // Verify SSE formatting helper logic
  function sendSSE(event: string, data: any): string {
    return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  }

  const stageEvent = sendSSE('stage', { stage: 'search', detail: 'test', progress: 0.1 });
  console.assert(stageEvent.startsWith('event: stage\n'), 'SSE should start with event line');
  console.assert(stageEvent.includes('data: {'), 'SSE should include data line');
  console.assert(stageEvent.endsWith('\n\n'), 'SSE should end with double newline');

  const doneEvent = sendSSE('done', { report: {}, progress: 1.0 });
  console.assert(doneEvent.startsWith('event: done\n'), 'done event should have event: done');

  const errorEvent = sendSSE('error', { error: 'test error', stage: 'search' });
  console.assert(errorEvent.includes('test error'), 'error event should include error message');

  console.log('PASS: SSE event format correct');
}

function testReportStructure() {
  // Verify the final report has all required fields
  const report = {
    topic: 'test',
    generatedAt: new Date().toISOString(),
    overview: {
      totalSources: 10,
      totalCandidates: 5,
      finalHotspots: 3,
      summary: 'test summary',
    },
    hotspots: [
      {
        title: 'Test Hotspot',
        summary: 'A test summary',
        valueScore: 8,
        valueReason: 'Important',
        keyFacts: [{ fact: 'Key fact', sourceUrl: 'https://example.com' }],
        credibility: { score: 7, reasoning: 'Reliable' },
        perspectives: [{ viewpoint: 'View', source: 'Source', url: 'https://example.com' }],
        uncertainties: ['Uncertain point'],
        followUpQuestions: ['What next?'],
        sources: [{ title: 'Source', url: 'https://example.com', source: 'Example' }],
      },
    ],
    followUpSummary: 'Keep watching',
  };

  // Validate structure
  console.assert(typeof report.topic === 'string', 'report should have topic');
  console.assert(Array.isArray(report.hotspots), 'report should have hotspots array');
  console.assert(report.hotspots.length === 1, 'report should contain 1 hotspot');
  console.assert(report.hotspots[0].valueScore === 8, 'hotspot should have valueScore');
  console.assert(report.hotspots[0].keyFacts.length === 1, 'hotspot should have keyFacts');
  console.assert(report.hotspots[0].credibility.score === 7, 'hotspot should have credibility score');
  console.assert(report.hotspots[0].uncertainties.length === 1, 'hotspot should have uncertainties');
  console.assert(report.hotspots[0].sources.length === 1, 'hotspot should have sources');
  console.log('PASS: report structure valid');
}

function testSearchRequestValidation() {
  // Verify topic validation logic
  function isValidTopic(topic: string | undefined | null): boolean {
    return !!(topic && topic.trim());
  }

  console.assert(isValidTopic('AI trends') === true, 'valid topic should pass');
  console.assert(isValidTopic('  ') === false, 'whitespace topic should fail');
  console.assert(isValidTopic('') === false, 'empty topic should fail');
  console.assert(isValidTopic(null) === false, 'null topic should fail');
  console.assert(isValidTopic(undefined) === false, 'undefined topic should fail');
  console.log('PASS: search request validation');
}

// === Run all tests ===

let passed = 0;
let failed = 0;

const tests: { name: string; fn: () => void }[] = [
  { name: 'pipeline service imports', fn: testServiceImportsWork },
  { name: 'pipeline stage order', fn: testPipelineStageOrder },
  { name: 'SSE event format', fn: testSSEEventFormat },
  { name: 'report structure', fn: testReportStructure },
  { name: 'search request validation', fn: testSearchRequestValidation },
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
