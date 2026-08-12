import Anthropic from '@anthropic-ai/sdk';

const anthropic = new Anthropic({
  apiKey: process.env.CLAUDE_API_KEY || '',
});

const MODEL = 'claude-sonnet-5';
const MAX_TOKENS = 4096;

export async function callClaude(systemPrompt: string, userMessage: string): Promise<string> {
  const response = await anthropic.messages.create({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    system: systemPrompt,
    messages: [{ role: 'user', content: userMessage }],
    thinking: { type: 'disabled' },
  });

  // Collect all text blocks from the response
  const textBlocks: string[] = [];
  for (const block of response.content) {
    if (block.type === 'text') {
      textBlocks.push((block as any).text);
    }
  }

  if (textBlocks.length === 0) {
    console.error('Claude response contained no text blocks. Content types:', response.content.map(c => c.type));
    throw new Error('Claude returned no text response');
  }

  return textBlocks.join('\n');
}

export function extractJson(text: string): any {
  let cleaned = text.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*\n?/, '').replace(/\n?```\s*$/, '');
  }

  try {
    return JSON.parse(cleaned);
  } catch (firstError) {
    // Try to fix truncated JSON by finding the last complete object/array
    console.warn('JSON parse failed, attempting recovery. Error:', (firstError as Error).message);

    // Try removing everything after the last complete structure
    // Find the last valid closing bracket/brace
    const trimmed = cleaned.replace(/[^}\]]*$/, '');
    if (trimmed.length < cleaned.length) {
      try {
        return JSON.parse(trimmed);
      } catch {
        // continue to next strategy
      }
    }

    // Try fixing unterminated strings by closing them
    const fixedStrings = cleaned.replace(/(?<!\\)"(?=[^"]*$)/, '"');
    try {
      return JSON.parse(fixedStrings);
    } catch {
      // give up, return minimal fallback
      console.error('All JSON recovery attempts failed');
      return { candidates: [] };
    }
  }
}
