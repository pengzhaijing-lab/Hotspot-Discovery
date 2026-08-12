import type { SSEStageEvent, SSEDoneEvent, SSEErrorEvent, SendEmailResponse, Report } from '../types';

export function searchHotspots(
  topic: string,
  context: string | undefined,
  onStage: (event: SSEStageEvent) => void,
  onDone: (event: SSEDoneEvent) => void,
  onError: (event: SSEErrorEvent) => void
): AbortController {
  const controller = new AbortController();

  fetch('/api/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ topic, context }),
    signal: controller.signal,
  })
    .then(async (response) => {
      if (!response.ok) {
        const err = await response.json().catch(() => ({ error: response.statusText }));
        onError({ error: err.error || `HTTP ${response.status}`, stage: 'unknown' });
        return;
      }

      const reader = response.body?.getReader();
      if (!reader) {
        onError({ error: '无法读取响应流', stage: 'unknown' });
        return;
      }

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        // Keep the last potentially incomplete line in the buffer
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
                onStage(parsed as SSEStageEvent);
              } else if (currentEvent === 'done') {
                onDone(parsed as SSEDoneEvent);
              } else if (currentEvent === 'error') {
                onError(parsed as SSEErrorEvent);
              }
            } catch {
              // JSON parse failed — data line may be split across chunks
              // Put it back in buffer to retry after next chunk
              buffer = line + '\n' + buffer;
            }
            currentEvent = '';
          }
        }
      }
    })
    .catch((err) => {
      if (err.name !== 'AbortError') {
        onError({ error: err.message || '网络错误', stage: 'unknown' });
      }
    });

  return controller;
}

export const api = {
  sendEmail(to: string[], subject: string, report: Report): Promise<SendEmailResponse> {
    return fetch('/api/send/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to, subject, report }),
    }).then((res) => res.json());
  },
};
