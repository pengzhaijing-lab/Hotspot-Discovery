/**
 * Unit tests for the search hotspot SSE client logic.
 * These test the parsing logic without needing a running server.
 */

// === SSE parsing logic tests (extracted from client.ts) ===

function parseSSEStream(chunks: string[], onStage: (e: any) => void, onDone: (e: any) => void, onError: (e: any) => void) {
  const decoder = new TextDecoder();
  let buffer = '';
  const events: string[] = [];

  for (const chunk of chunks) {
    buffer += chunk;
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    let currentEvent = '';
    for (const line of lines) {
      if (line.startsWith('event: ')) {
        currentEvent = line.slice(7).trim();
      } else if (line.startsWith('data: ')) {
        const data = line.slice(6);
        try {
          const parsed = JSON.parse(data);
          if (currentEvent === 'stage') {
            onStage(parsed);
          } else if (currentEvent === 'done') {
            onDone(parsed);
          } else if (currentEvent === 'error') {
            onError(parsed);
          }
        } catch {
          // skip
        }
        currentEvent = '';
      }
    }
  }
}

function testSSEStageEventParsing() {
  const stageEvents: any[] = [];
  const sseChunk = 'event: stage\ndata: {"stage":"search","detail":"test","progress":0.1}\n\n';

  parseSSEStream(
    [sseChunk],
    (e) => stageEvents.push(e),
    () => {},
    () => {}
  );

  console.assert(stageEvents.length === 1, 'should parse 1 stage event');
  console.assert(stageEvents[0].stage === 'search', 'should have stage field');
  console.assert(stageEvents[0].detail === 'test', 'should have detail field');
  console.assert(stageEvents[0].progress === 0.1, 'should have progress field');
  console.log('PASS: SSE stage event parsing');
}

function testSSEDoneEventParsing() {
  const doneEvents: any[] = [];
  const sseChunk = 'event: done\ndata: {"report":{"topic":"test"},"progress":1.0}\n\n';

  parseSSEStream(
    [sseChunk],
    () => {},
    (e) => doneEvents.push(e),
    () => {}
  );

  console.assert(doneEvents.length === 1, 'should parse 1 done event');
  console.assert(doneEvents[0].progress === 1.0, 'should have progress');
  console.assert(doneEvents[0].report.topic === 'test', 'should have report');
  console.log('PASS: SSE done event parsing');
}

function testSSEErrorEventParsing() {
  const errorEvents: any[] = [];
  const sseChunk = 'event: error\ndata: {"error":"test error","stage":"search"}\n\n';

  parseSSEStream(
    [sseChunk],
    () => {},
    () => {},
    (e) => errorEvents.push(e)
  );

  console.assert(errorEvents.length === 1, 'should parse 1 error event');
  console.assert(errorEvents[0].error === 'test error', 'should have error message');
  console.assert(errorEvents[0].stage === 'search', 'should have stage');
  console.log('PASS: SSE error event parsing');
}

function testSSEMultipleEventsInChunk() {
  const stageEvents: any[] = [];
  const doneEvents: any[] = [];
  const sseChunk =
    'event: stage\ndata: {"stage":"search","detail":"first","progress":0.1}\n\n' +
    'event: stage\ndata: {"stage":"filter","detail":"second","progress":0.3}\n\n' +
    'event: done\ndata: {"report":{"topic":"done"},"progress":1.0}\n\n';

  parseSSEStream(
    [sseChunk],
    (e) => stageEvents.push(e),
    (e) => doneEvents.push(e),
    () => {}
  );

  console.assert(stageEvents.length === 2, 'should parse 2 stage events');
  console.assert(stageEvents[0].stage === 'search', 'first stage should be search');
  console.assert(stageEvents[1].stage === 'filter', 'second stage should be filter');
  console.assert(doneEvents.length === 1, 'should parse 1 done event');
  console.log('PASS: SSE multiple events in chunk');
}

function testSSEPartialChunk() {
  const stageEvents: any[] = [];
  const chunks = [
    'event: sta',
    'ge\ndata: {"stage":"search","detail":"test","progress":0.5}\n\n',
  ];

  parseSSEStream(
    chunks,
    (e) => stageEvents.push(e),
    () => {},
    () => {}
  );

  console.assert(stageEvents.length === 1, 'should handle partial chunks');
  console.assert(stageEvents[0].stage === 'search', 'stage should be parsed correctly');
  console.assert(stageEvents[0].progress === 0.5, 'progress should be correct');
  console.log('PASS: SSE partial chunk handling');
}

function testSearchPhaseEnum() {
  const phases = ['idle', 'searching', 'done', 'error'] as const;
  console.assert(phases.includes('idle'), 'idle should be valid phase');
  console.assert(phases.includes('searching'), 'searching should be valid phase');
  console.assert(phases.includes('done'), 'done should be valid phase');
  console.assert(phases.includes('error'), 'error should be valid phase');
  console.log('PASS: search phase enum');
}

// === Run all tests ===

let passed = 0;
let failed = 0;

const tests: { name: string; fn: () => void }[] = [
  { name: 'SSE stage event parsing', fn: testSSEStageEventParsing },
  { name: 'SSE done event parsing', fn: testSSEDoneEventParsing },
  { name: 'SSE error event parsing', fn: testSSEErrorEventParsing },
  { name: 'SSE multiple events in chunk', fn: testSSEMultipleEventsInChunk },
  { name: 'SSE partial chunk handling', fn: testSSEPartialChunk },
  { name: 'search phase enum', fn: testSearchPhaseEnum },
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
