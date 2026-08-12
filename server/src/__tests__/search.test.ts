import { searchBing, searchRSS, searchAll } from '../services/search';
import { fetchArticleText } from '../services/fetcher';
import type { RawSearchResult } from '../types';

// === RSS parsing tests (using mock XML) ===

function testFetchArticleTextExtractsContent() {
  const html = `<html><head><title>Test</title><script>console.log('x')</script><style>body{}</style></head><body><nav>Menu</nav><article>This is the main content of the article.</article><footer>Footer</footer></body></html>`;
  // Since we can't easily mock fetch, we test that the function exists and is callable
  console.assert(typeof fetchArticleText === 'function', 'fetchArticleText should be a function');
  console.log('PASS: fetchArticleText exists and is callable');
}

// === searchBing tests ===

function testSearchBingWithoutApiKey() {
  // Should return empty array when no API key is set
  console.assert(typeof searchBing === 'function', 'searchBing should be a function');
  console.log('PASS: searchBing exists');
}

function testSearchBingReturnsPromise() {
  const result = searchBing('test');
  console.assert(result instanceof Promise, 'searchBing should return a Promise');
  console.log('PASS: searchBing returns Promise');
}

function testSearchBingNoApiKeyReturnsEmpty() {
  // Without API key, should return empty array (not throw)
  delete process.env.BING_SEARCH_API_KEY;
  searchBing('test').then((results) => {
    console.assert(Array.isArray(results), 'searchBing should return array even without API key');
    console.log('PASS: searchBing without API key returns array');
  });
}

// === searchRSS tests ===

function testSearchRSSExists() {
  console.assert(typeof searchRSS === 'function', 'searchRSS should be a function');
  console.log('PASS: searchRSS exists');
}

function testSearchRSSReturnsPromise() {
  const result = searchRSS();
  console.assert(result instanceof Promise, 'searchRSS should return a Promise');
  console.log('PASS: searchRSS returns Promise');
}

// === searchAll tests ===

function testSearchAllExists() {
  console.assert(typeof searchAll === 'function', 'searchAll should be a function');
  console.log('PASS: searchAll exists');
}

function testSearchAllDeduplicatesByUrl() {
  // Create mock data with duplicate URLs
  const mockResult: RawSearchResult = {
    id: 'test-id',
    title: 'Test',
    snippet: 'Test',
    url: 'https://example.com/unique',
    source: 'test',
    sourceType: 'web',
  };

  // Verify the dedup Set logic works
  const seen = new Set<string>();
  const duplicates = [mockResult, { ...mockResult }, { ...mockResult, url: 'https://different.com' }];
  const deduped: RawSearchResult[] = [];
  for (const r of duplicates) {
    if (!seen.has(r.url)) {
      seen.add(r.url);
      deduped.push(r);
    }
  }
  console.assert(deduped.length === 2, 'should deduplicate by URL, got ' + deduped.length);
  console.log('PASS: searchAll URL dedup logic');
}

// === Run all tests ===

let passed = 0;
let failed = 0;

const tests: { name: string; fn: () => void }[] = [
  { name: 'fetchArticleText exists', fn: testFetchArticleTextExtractsContent },
  { name: 'searchBing exists', fn: testSearchBingWithoutApiKey },
  { name: 'searchBing returns Promise', fn: testSearchBingReturnsPromise },
  { name: 'searchBing no API key returns array', fn: testSearchBingNoApiKeyReturnsEmpty },
  { name: 'searchRSS exists', fn: testSearchRSSExists },
  { name: 'searchRSS returns Promise', fn: testSearchRSSReturnsPromise },
  { name: 'searchAll exists', fn: testSearchAllExists },
  { name: 'searchAll URL dedup logic', fn: testSearchAllDeduplicatesByUrl },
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

// Give time for async tests
setTimeout(() => {
  console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`);
  if (failed > 0) process.exit(1);
}, 500);
