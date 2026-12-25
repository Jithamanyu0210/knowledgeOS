const STOPWORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from', 'as',
  'into', 'through', 'during', 'before', 'after', 'above', 'below',
  'and', 'or', 'but', 'if', 'then', 'else', 'when', 'where', 'which',
  'who', 'whom', 'whose', 'what', 'why', 'how', 'that', 'this', 'these',
  'those', 'it', 'its', 'they', 'them', 'their', 'we', 'our', 'you',
  'your', 'do', 'does', 'did', 'has', 'have', 'had', 'can', 'could',
  'will', 'would', 'should', 'may', 'might', 'must', 'about', 'following',
  'true', 'false', 'used', 'using', 'called', 'known', 'main', 'primary',
  'statement', 'option', 'best', 'describes', 'correctly', 'javascript',
]);

export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/_{2,}/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractSignificantTokens(text: string): Set<string> {
  const normalized = normalizeText(text);
  const tokens = normalized
    .split(' ')
    .filter((token) => token.length > 2 && !STOPWORDS.has(token));
  return new Set(tokens);
}

function extractBigrams(tokens: string[]): Set<string> {
  const set = new Set<string>();
  for (let i = 0; i < tokens.length - 1; i++) {
    set.add(`${tokens[i]} ${tokens[i + 1]}`);
  }
  return set;
}

export function jaccardSimilarity(a: string, b: string): number {
  const normA = normalizeText(a);
  const normB = normalizeText(b);
  if (!normA || !normB) return 0;
  if (normA === normB) return 1;

  const setA = extractSignificantTokens(normA);
  const setB = extractSignificantTokens(normB);
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  const tokenJaccard = union === 0 ? 0 : intersection / union;

  // Overlap coefficient catches shorter paraphrases of longer questions
  const minSize = Math.min(setA.size, setB.size);
  const overlapCoeff = minSize >= 3 ? intersection / minSize : 0;

  // Bigram similarity catches reordered phrasing with identical key phrases
  const arrA = Array.from(setA);
  const arrB = Array.from(setB);
  const bgA = extractBigrams(arrA);
  const bgB = extractBigrams(arrB);
  let bgInter = 0;
  for (const bg of bgA) if (bgB.has(bg)) bgInter += 1;
  const bgUnion = bgA.size + bgB.size - bgInter;
  const bgScore = bgUnion === 0 ? 0 : bgInter / bgUnion;

  return Math.max(tokenJaccard, overlapCoeff * 0.85, bgScore);
}

export function isDuplicateText(
  candidate: string,
  existingList: string[],
  threshold = 0.52
): boolean {
  const normCandidate = normalizeText(candidate);
  if (!normCandidate) return true;

  for (const existing of existingList) {
    if (jaccardSimilarity(candidate, existing) >= threshold) {
      return true;
    }
  }
  return false;
}
