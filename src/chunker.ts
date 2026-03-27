/**
 * Semantic Chunker — split text at meaning boundaries, not character counts.
 *
 * Algorithm:
 * 1. Split into sentences
 * 2. Compute similarity between consecutive sentences
 * 3. Chunk boundary where similarity drops below threshold
 * 4. Merge small chunks, split large ones
 */

interface Chunk {
  text: string;
  tokens: number;
  startIndex: number;
  endIndex: number;
}

interface ChunkerConfig {
  minChunkTokens: number;   // Don't create chunks smaller than this
  maxChunkTokens: number;   // Split chunks larger than this
  similarityThreshold: number; // 0-1, lower = more aggressive splitting
}

const DEFAULT_CONFIG: ChunkerConfig = {
  minChunkTokens: 100,
  maxChunkTokens: 500,
  similarityThreshold: 0.3,
};

export function semanticChunk(text: string, config = DEFAULT_CONFIG): Chunk[] {
  const sentences = splitSentences(text);

  if (sentences.length <= 1) {
    return [{ text, tokens: estimateTokens(text), startIndex: 0, endIndex: text.length }];
  }

  // Find boundary points (where topic shifts)
  const boundaries: number[] = [0];

  for (let i = 1; i < sentences.length; i++) {
    const similarity = cosineSimilarity(
      simpleEmbed(sentences[i - 1]),
      simpleEmbed(sentences[i])
    );

    if (similarity < config.similarityThreshold) {
      boundaries.push(i);
    }
  }
  boundaries.push(sentences.length);

  // Build chunks from boundaries
  let chunks: Chunk[] = [];
  for (let i = 0; i < boundaries.length - 1; i++) {
    const chunkSentences = sentences.slice(boundaries[i], boundaries[i + 1]);
    const chunkText = chunkSentences.join(" ");
    chunks.push({
      text: chunkText,
      tokens: estimateTokens(chunkText),
      startIndex: boundaries[i],
      endIndex: boundaries[i + 1],
    });
  }

  // Merge small chunks
  chunks = mergeSmallChunks(chunks, config.minChunkTokens);

  // Split large chunks
  chunks = splitLargeChunks(chunks, config.maxChunkTokens);

  return chunks;
}

function splitSentences(text: string): string[] {
  return text.match(/[^.!?]+[.!?]+/g) || [text];
}

function simpleEmbed(text: string): number[] {
  // Bag-of-words embedding (replace with real embeddings in production)
  const words = text.toLowerCase().split(/\W+/).filter(Boolean);
  const vocab = new Set(words);
  return Array.from(vocab).map((w) => words.filter((x) => x === w).length);
}

function cosineSimilarity(a: number[], b: number[]): number {
  const maxLen = Math.max(a.length, b.length);
  const va = [...a, ...new Array(maxLen - a.length).fill(0)];
  const vb = [...b, ...new Array(maxLen - b.length).fill(0)];
  const dot = va.reduce((s, v, i) => s + v * vb[i], 0);
  const magA = Math.sqrt(va.reduce((s, v) => s + v * v, 0));
  const magB = Math.sqrt(vb.reduce((s, v) => s + v * v, 0));
  return magA && magB ? dot / (magA * magB) : 0;
}

function mergeSmallChunks(chunks: Chunk[], minTokens: number): Chunk[] {
  const merged: Chunk[] = [];
  let buffer: Chunk | null = null;

  for (const chunk of chunks) {
    if (!buffer) {
      buffer = chunk;
      continue;
    }
    if (buffer.tokens < minTokens) {
      buffer = {
        text: buffer.text + " " + chunk.text,
        tokens: buffer.tokens + chunk.tokens,
        startIndex: buffer.startIndex,
        endIndex: chunk.endIndex,
      };
    } else {
      merged.push(buffer);
      buffer = chunk;
    }
  }
  if (buffer) merged.push(buffer);
  return merged;
}

function splitLargeChunks(chunks: Chunk[], maxTokens: number): Chunk[] {
  const result: Chunk[] = [];
  for (const chunk of chunks) {
    if (chunk.tokens <= maxTokens) {
      result.push(chunk);
    } else {
      const sentences = splitSentences(chunk.text);
      let current = "";
      for (const s of sentences) {
        if (estimateTokens(current + s) > maxTokens && current) {
          result.push({ text: current.trim(), tokens: estimateTokens(current), startIndex: 0, endIndex: 0 });
          current = s;
        } else {
          current += " " + s;
        }
      }
      if (current.trim()) {
        result.push({ text: current.trim(), tokens: estimateTokens(current), startIndex: 0, endIndex: 0 });
      }
    }
  }
  return result;
}

function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}
