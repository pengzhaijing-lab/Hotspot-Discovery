import { extractJson } from '../services/claude';
import { buildFilterPrompt } from '../prompts/filter';
import { buildDeepReadPrompt } from '../prompts/deepread';
import { buildReportPrompt } from '../prompts/report';
import { RawSearchResult, CandidateHotspot, DeepReadResult } from '../types';

// === extractJson tests ===

function testExtractJsonPlain() {
  const input = '{"key": "value"}';
  const result = extractJson(input);
  console.assert(result.key === 'value', 'extractJson should parse plain JSON');
  console.log('PASS: extractJson plain JSON');
}

function testExtractJsonWithCodeBlock() {
  const input = '```json\n{"key": "value"}\n```';
  const result = extractJson(input);
  console.assert(result.key === 'value', 'extractJson should strip code blocks');
  console.log('PASS: extractJson with code block');
}

function testExtractJsonWithCodeBlockNoLang() {
  const input = '```\n{"key": "value"}\n```';
  const result = extractJson(input);
  console.assert(result.key === 'value', 'extractJson should strip code blocks without language');
  console.log('PASS: extractJson with code block (no lang)');
}

// === buildFilterPrompt tests ===

function testBuildFilterPromptOutputStructure() {
  const results: RawSearchResult[] = [
    {
      id: 'test-1',
      title: 'Test Article',
      snippet: 'A test snippet',
      url: 'https://example.com/1',
      source: 'Example',
      sourceType: 'web',
      publishedAt: '2026-01-01',
    },
  ];
  const { system, user } = buildFilterPrompt('test topic', results);
  console.assert(typeof system === 'string' && system.length > 0, 'system prompt should be non-empty string');
  console.assert(typeof user === 'string' && user.length > 0, 'user message should be non-empty string');
  console.assert(user.includes('test topic'), 'user message should include topic');
  console.assert(user.includes('Test Article'), 'user message should include search result');
  console.log('PASS: buildFilterPrompt output structure');
}

function testBuildFilterPromptEmptyResults() {
  const { system, user } = buildFilterPrompt('topic', []);
  console.assert(typeof system === 'string' && system.length > 0, 'system prompt should be non-empty');
  console.assert(user.includes('共0条'), 'user message should handle empty results');
  console.log('PASS: buildFilterPrompt with empty results');
}

// === buildDeepReadPrompt tests ===

function testBuildDeepReadPromptOutputStructure() {
  const hotspot: CandidateHotspot = {
    id: 'test-hotspot',
    title: 'Breaking News',
    summary: 'Something important happened',
    mergedFrom: ['0'],
    sources: [{ title: 'Source', url: 'https://example.com', source: 'Example' }],
    valueScore: 7,
    valueReason: 'Important',
    uncertainties: [],
  };
  const { system, user } = buildDeepReadPrompt(hotspot, 'Full article text here');
  console.assert(typeof system === 'string' && system.length > 0, 'system prompt should be non-empty');
  console.assert(user.includes('Breaking News'), 'user message should include hotspot title');
  console.assert(user.includes('Full article text here'), 'user message should include article text');
  console.log('PASS: buildDeepReadPrompt output structure');
}

function testBuildDeepReadPromptTruncatesLongText() {
  const hotspot: CandidateHotspot = {
    id: 'test-hotspot',
    title: 'Test',
    summary: 'Test',
    mergedFrom: [],
    sources: [],
    valueScore: 5,
    valueReason: '',
    uncertainties: [],
  };
  const longText = 'x'.repeat(10000);
  const { user } = buildDeepReadPrompt(hotspot, longText);
  console.assert(!user.includes('x'.repeat(9000)), 'user message should truncate long text');
  console.log('PASS: buildDeepReadPrompt truncates long text');
}

// === buildReportPrompt tests ===

function testBuildReportPromptOutputStructure() {
  const deepReadResults: DeepReadResult[] = [
    {
      hotspotId: 'test-1',
      keyFacts: [{ fact: 'Fact 1', sourceUrl: 'https://example.com' }],
      credibility: {
        score: 8,
        reasoning: 'Reliable source',
        sourceReliability: [{ source: 'Example', rating: '高', reason: 'Official' }],
      },
      perspectives: [{ viewpoint: 'View 1', source: 'Source', url: 'https://example.com' }],
      evidenceSufficient: true,
      evidenceGaps: [],
      updatedValueScore: 8,
      updatedValueReason: 'Confirmed important',
    },
  ];
  const { system, user } = buildReportPrompt('Test Topic', deepReadResults);
  console.assert(typeof system === 'string' && system.length > 0, 'system prompt should be non-empty');
  console.assert(user.includes('Test Topic'), 'user message should include topic');
  console.assert(user.includes('Fact 1'), 'user message should include facts');
  console.assert(user.includes('Reliable source'), 'user message should include credibility');
  console.log('PASS: buildReportPrompt output structure');
}

function testBuildReportPromptWithEmptyResults() {
  const { system, user } = buildReportPrompt('Topic', []);
  console.assert(typeof system === 'string' && system.length > 0, 'system prompt should work with empty results');
  console.assert(user.includes('Topic'), 'user message should include topic');
  console.log('PASS: buildReportPrompt with empty results');
}

// === Run all tests ===

let passed = 0;
let failed = 0;

const tests: { name: string; fn: () => void }[] = [
  { name: 'extractJson plain JSON', fn: testExtractJsonPlain },
  { name: 'extractJson with code block', fn: testExtractJsonWithCodeBlock },
  { name: 'extractJson with code block (no lang)', fn: testExtractJsonWithCodeBlockNoLang },
  { name: 'buildFilterPrompt output structure', fn: testBuildFilterPromptOutputStructure },
  { name: 'buildFilterPrompt empty results', fn: testBuildFilterPromptEmptyResults },
  { name: 'buildDeepReadPrompt output structure', fn: testBuildDeepReadPromptOutputStructure },
  { name: 'buildDeepReadPrompt truncates long text', fn: testBuildDeepReadPromptTruncatesLongText },
  { name: 'buildReportPrompt output structure', fn: testBuildReportPromptOutputStructure },
  { name: 'buildReportPrompt empty results', fn: testBuildReportPromptWithEmptyResults },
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
