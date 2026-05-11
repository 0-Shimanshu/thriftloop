const conditionRank = { A: 0, B: 1, C: 2, D: 3 };
const conditionsByRank = ['A', 'B', 'C', 'D'];

const rules = [
  {
    condition: 'D',
    terms: [
      'broken zipper',
      'damaged',
      'heavy wear',
      'hole',
      'holes',
      'missing button',
      'repair',
      'ripped',
      'tear',
      'torn'
    ]
  },
  {
    condition: 'C',
    terms: [
      'faded',
      'fading',
      'loose thread',
      'pilling',
      'scuff',
      'stain',
      'stained',
      'visible wear',
      'worn out'
    ]
  },
  {
    condition: 'B',
    terms: [
      'gently used',
      'light wear',
      'minor mark',
      'minor wear',
      'small mark',
      'tiny mark'
    ]
  },
  {
    condition: 'A',
    terms: [
      'barely worn',
      'like new',
      'never worn',
      'new with tag',
      'new with tags',
      'unused'
    ]
  }
];

const searchableText = ({ title = '', description = '', tags = [] } = {}) => (
  [title, description, ...(Array.isArray(tags) ? tags : [])]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
);

export const buildConditionSuggestion = ({ condition, title, description, tags } = {}) => {
  if (!conditionRank.hasOwnProperty(condition)) return null;

  const text = searchableText({ title, description, tags });
  const matched = rules.find((rule) => rule.terms.some((term) => text.includes(term)));
  const suggestedRank = Math.max(
    conditionRank[condition],
    matched ? conditionRank[matched.condition] : conditionRank[condition]
  );

  return {
    condition_suggestion: conditionsByRank[suggestedRank],
    source: 'rule_based_text_check',
    matched_condition: matched?.condition || null
  };
};
