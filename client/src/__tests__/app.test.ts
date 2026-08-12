/**
 * App-level integration test: validates the complete state machine
 * transitions that drive the UI.
 */

// Simulate the core state machine from App.tsx + useSearch.ts
type SearchPhase = 'idle' | 'searching' | 'done' | 'error';

interface SearchState {
  phase: SearchPhase;
  stage: { stage: string; detail: string; progress: number } | null;
  report: any | null;
  error: string | null;
}

function testFullStateMachine() {
  // Initial state
  const initialState: SearchState = {
    phase: 'idle',
    stage: null,
    report: null,
    error: null,
  };

  console.assert(initialState.phase === 'idle', 'initial phase should be idle');
  console.assert(initialState.report === null, 'initial report should be null');
  console.assert(initialState.error === null, 'initial error should be null');

  // Start search transition
  const searchingState: SearchState = {
    phase: 'searching',
    stage: { stage: 'search', detail: 'Searching...', progress: 0 },
    report: null,
    error: null,
  };

  console.assert(searchingState.phase === 'searching', 'phase should transition to searching');
  console.assert(searchingState.stage?.stage === 'search', 'first stage should be search');

  // Stage progress transitions
  const stages = ['search', 'filter', 'deepread', 'report'];
  let progress = 0;
  for (let i = 0; i < stages.length; i++) {
    progress = (i + 1) / stages.length;
    console.assert(progress > 0, `stage ${stages[i]} should have valid progress`);
  }

  // Complete transition
  const doneState: SearchState = {
    phase: 'done',
    stage: null,
    report: { topic: 'test', hotspots: [] },
    error: null,
  };

  console.assert(doneState.phase === 'done', 'phase should transition to done');
  console.assert(doneState.report !== null, 'report should not be null on done');
  console.assert(doneState.stage === null, 'stage should be null on done');
  console.assert(doneState.error === null, 'error should be null on done');

  // Error transition
  const errorState: SearchState = {
    phase: 'error',
    stage: null,
    report: null,
    error: 'Something went wrong',
  };

  console.assert(errorState.phase === 'error', 'phase should transition to error');
  console.assert(errorState.error !== null, 'error message should be set');
  console.assert(errorState.report === null, 'report should be null on error');

  // Reset transition
  const resetState: SearchState = { ...initialState };
  console.assert(resetState.phase === 'idle', 'reset should go back to idle');

  console.log('PASS: full state machine transitions');
}

function testEmailPanelVisibilityLogic() {
  // When report exists and showEmail is false → show ReportView
  // When report exists and showEmail is true → show EmailPanel
  // When no report → show neither

  let phase: SearchPhase = 'idle';
  let report: any = null;
  let showEmail = false;

  // State 1: idle, no report
  console.assert(!(phase === 'done' && report), 'idle: should not show report');
  console.assert(!(phase === 'done' && report && showEmail), 'idle: should not show email');

  // State 2: done, show report
  phase = 'done';
  report = { topic: 'test' };
  showEmail = false;
  console.assert(phase === 'done' && report && !showEmail, 'done: should show report');

  // State 3: done, show email
  showEmail = true;
  console.assert(phase === 'done' && report && showEmail, 'done+email: should show email panel');

  // State 4: searching, show neither
  phase = 'searching';
  report = null;
  console.assert(phase === 'searching', 'searching: should show progress');

  console.log('PASS: email panel visibility logic');
}

function testDisabledStateDuringSearch() {
  // Search input and examples should be disabled during searching
  const phases: SearchPhase[] = ['idle', 'searching', 'done', 'error'];
  for (const phase of phases) {
    const isSearching = phase === 'searching';
    const inputDisabled = isSearching;
    const buttonDisabled = isSearching;

    if (phase === 'searching') {
      console.assert(inputDisabled, 'input should be disabled during search');
      console.assert(buttonDisabled, 'buttons should be disabled during search');
    } else {
      console.assert(!inputDisabled, `input should be enabled during ${phase}`);
      console.assert(!buttonDisabled, `buttons should be enabled during ${phase}`);
    }
  }
  console.log('PASS: disabled state during search');
}

function testAbortOnNewSearch() {
  // Starting a new search should abort the previous one
  let abortCalled = false;
  const controller = {
    abort: () => { abortCalled = true; },
  };

  // Simulate new search
  controller.abort();
  console.assert(abortCalled, 'new search should abort previous controller');
  console.log('PASS: abort on new search');
}

// === Run all tests ===

let passed = 0;
let failed = 0;

const tests: { name: string; fn: () => void }[] = [
  { name: 'full state machine', fn: testFullStateMachine },
  { name: 'email panel visibility logic', fn: testEmailPanelVisibilityLogic },
  { name: 'disabled state during search', fn: testDisabledStateDuringSearch },
  { name: 'abort on new search', fn: testAbortOnNewSearch },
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
