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

export interface SendEmailResponse {
  success: boolean;
  messageId?: string;
  error?: string;
}

export type SearchPhase = 'idle' | 'searching' | 'done' | 'error';
