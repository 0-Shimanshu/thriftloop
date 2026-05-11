import test from 'node:test';
import assert from 'node:assert/strict';
import { buildConditionSuggestion } from '../utils/conditionSuggestion.js';

test('condition suggestion downgrades seller grade when defect text is present', () => {
  const result = buildConditionSuggestion({
    condition: 'A',
    title: 'White cotton shirt',
    description: 'Looks clean but has one visible stain on the sleeve.',
    tags: []
  });

  assert.equal(result.condition_suggestion, 'C');
  assert.equal(result.source, 'rule_based_text_check');
  assert.equal(result.matched_condition, 'C');
});

test('condition suggestion uses severe defect terms as grade D', () => {
  const result = buildConditionSuggestion({
    condition: 'B',
    title: 'Denim jacket',
    description: 'Small hole near cuff, repair recommended.',
    tags: []
  });

  assert.equal(result.condition_suggestion, 'D');
});

test('condition suggestion never upgrades the seller selected grade', () => {
  const result = buildConditionSuggestion({
    condition: 'C',
    title: 'New with tags dress',
    description: 'Never worn.',
    tags: ['unused']
  });

  assert.equal(result.condition_suggestion, 'C');
  assert.equal(result.matched_condition, 'A');
});

test('condition suggestion returns null for invalid grades', () => {
  assert.equal(buildConditionSuggestion({ condition: 'Z', description: 'unused' }), null);
});
