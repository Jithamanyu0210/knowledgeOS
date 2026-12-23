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
  return union === 0 ? 0 : intersection / union;
}

export function isDuplicateText(
  candidate: string,
  existingList: string[],
  threshold = 0.62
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
