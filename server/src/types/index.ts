// === Source types ===

export interface RawSearchResult {
  id: string;
  title: string;
  snippet: string;
  url: string;
  source: string;
  sourceType: 'news' | 'github' | 'reddit' | 'rss' | 'web';
  publishedAt?: string;
}

// === Stage 2 output ===

export interface CandidateHotspot {
  id: string;
  title: string;
  summary: string;
  mergedFrom: string[];
  sources: { title: string; url: string; source: string; publishedAt?: string }[];
  valueScore: number;
  valueReason: string;
  uncertainties: string[];
}

// === Stage 3 output ===

export interface DeepReadResult {
  hotspotId: string;
  keyFacts: { fact: string; sourceUrl: string }[];
  credibility: {
    score: number;
    reasoning: string;
    sourceReliability: { source: string; rating: '高' | '中' | '低'; reason: string }[];
  };
  perspectives: { viewpoint: string; source: string; url: string }[];
  evidenceSufficient: boolean;
  evidenceGaps: string[];
  updatedValueScore: number;
  updatedValueReason: string;
}

// === Stage 4 output ===

export interface Report {
  topic: string;
  generatedAt: string;
  overview: {
    totalSources: number;
    totalCandidates: number;
    finalHotspots: number;
    summary: string;
  };
  hotspots: {
    title: string;
    summary: string;
    valueScore: number;
    valueReason: string;
    keyFacts: { fact: string; sourceUrl: string }[];
    credibility: { score: number; reasoning: string };
    perspectives: { viewpoint: string; source: string; url: string }[];
    uncertainties: string[];
    followUpQuestions: string[];
    sources: { title: string; url: string; source: string }[];
  }[];
  followUpSummary: string;
}

// === Request types ===

export interface SearchRequest {
  topic: string;
  context?: string;
}

// === SSE event types ===

export interface SSEStageEvent {
  stage: 'search' | 'filter' | 'deepread' | 'report';
  detail: string;
  progress: number;
  count?: number;
  current?: number;
  total?: number;
}

export interface SSEDoneEvent {
  report: Report;
  progress: number;
}

export interface SSEErrorEvent {
  error: string;
  stage: string;
}

// === Email types ===

export interface SendEmailRequest {
  to: string[];
  subject: string;
  report: Report;
}

export interface SendEmailResponse {
  success: boolean;
  messageId?: string;
  error?: string;
}
