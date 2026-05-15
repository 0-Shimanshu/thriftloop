export const maxEvidenceFiles = 5;

export const sanitizeEvidencePaths = (evidence = [], userId) => {
  if (!Array.isArray(evidence) || !userId) return [];
  const allowedPrefix = `evidence/${userId}/`;

  return evidence
    .filter((item) => typeof item === 'string')
    .map((item) => item.trim())
    .filter((item) => item.startsWith(allowedPrefix))
    .slice(0, maxEvidenceFiles);
};
