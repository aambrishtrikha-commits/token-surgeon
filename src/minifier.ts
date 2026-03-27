/**
 * Prompt Minifier — reduce tokens without changing LLM behavior.
 *
 * Techniques:
 * 1. Remove filler phrases that don't affect output
 * 2. Collapse verbose instructions into shorthand
 * 3. Normalize whitespace and formatting
 * 4. Remove redundant politeness markers
 */

const FILLER_PATTERNS: [RegExp, string][] = [
  [/please make sure to always/gi, "always"],
  [/you should always try to/gi, ""],
  [/it is important that you/gi, ""],
  [/please ensure that/gi, ""],
  [/I would like you to/gi, ""],
  [/could you please/gi, ""],
  [/make sure that/gi, ""],
  [/it's worth noting that/gi, ""],
  [/as a helpful assistant,?/gi, ""],
  [/in a (?:friendly|professional|concise) manner/gi, ""],
  [/\n{3,}/g, "\n\n"],
  [/  +/g, " "],
];

export function minifyPrompt(prompt: string): { minified: string; reduction: number } {
  let result = prompt;

  for (const [pattern, replacement] of FILLER_PATTERNS) {
    result = result.replace(pattern, replacement);
  }

  // Collapse multi-line instructions into compact form
  result = result.replace(/\n- /g, "\n• ");

  // Trim
  result = result.trim().replace(/\n{3,}/g, "\n\n");

  const originalTokens = estimateTokens(prompt);
  const minifiedTokens = estimateTokens(result);

  return {
    minified: result,
    reduction: Math.round((1 - minifiedTokens / originalTokens) * 100),
  };
}

function estimateTokens(text: string): number {
  // Rough estimate: 1 token ≈ 4 characters for English
  return Math.ceil(text.length / 4);
}
