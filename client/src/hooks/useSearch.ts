import { useState, useCallback, useRef } from 'react';
import type { Report, SSEStageEvent, SSEErrorEvent, SearchPhase } from '../types';
import { searchHotspots } from '../api/client';

export interface SearchState {
  phase: SearchPhase;
  stage: SSEStageEvent | null;
  report: Report | null;
  error: string | null;
}

const INITIAL_STATE: SearchState = {
  phase: 'idle',
  stage: null,
  report: null,
  error: null,
};

export function useSearch() {
  const [state, setState] = useState<SearchState>(INITIAL_STATE);
  const controllerRef = useRef<AbortController | null>(null);

  const search = useCallback((topic: string, context?: string) => {
    controllerRef.current?.abort();

    setState({
      phase: 'searching',
      stage: { stage: 'search', detail: '正在准备搜索...', progress: 0 },
      report: null,
      error: null,
    });

    const controller = searchHotspots(
      topic,
      context,
      (stageEvent: SSEStageEvent) => {
        setState((prev) => ({
          ...prev,
          stage: stageEvent,
        }));
      },
      (doneEvent) => {
        setState({
          phase: 'done',
          stage: null,
          report: doneEvent.report,
          error: null,
        });
      },
      (errorEvent: SSEErrorEvent) => {
        setState({
          phase: 'error',
          stage: null,
          report: null,
          error: errorEvent.error,
        });
      }
    );

    controllerRef.current = controller;
  }, []);

  const cancel = useCallback(() => {
    controllerRef.current?.abort();
    setState(INITIAL_STATE);
  }, []);

  const reset = useCallback(() => {
    controllerRef.current?.abort();
    setState(INITIAL_STATE);
  }, []);

  return { state, search, cancel, reset };
}
