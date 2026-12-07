const { test } = require('node:test');
const assert = require('node:assert/strict');
const { generateMiniGameCards, calculatePoints, hasWonMiniGame, generateHint } = require('../services/miniGameService');

test('generates card array with correct structure', () => {
  const cards = generateMiniGameCards(5);
  
  assert(Array.isArray(cards));
  assert(cards.length > 0);
  assert(cards.length <= 5);
  
  cards.forEach(card => {
    assert(card.hasOwnProperty('prompt'));
    assert(card.hasOwnProperty('option'));
    assert(card.hasOwnProperty('translation'));
    assert(card.hasOwnProperty('isCorrect'));
    assert(typeof card.prompt === 'string');
    assert(typeof card.option === 'string');
    assert(typeof card.translation === 'string');
    assert(typeof card.isCorrect === 'boolean');
  });
});

test('generates unique prompts', () => {
  const cards = generateMiniGameCards(10);
  const prompts = new Set(cards.map(c => c.prompt));
  
  assert.equal(prompts.size, cards.length);
});

test('excludes prompts used by previous attempts', () => {
  const firstAttempt = generateMiniGameCards(20);
  const usedPrompts = new Set(firstAttempt.map(card => card.prompt));
  const nextAttempt = generateMiniGameCards(20, [...usedPrompts]);

  assert.equal(nextAttempt.length, 20);
  assert.ok(nextAttempt.every(card => !usedPrompts.has(card.prompt)));
});

test('generates mix of correct and incorrect options', () => {
  const cards = generateMiniGameCards(50);
  const correctCount = cards.filter(c => c.isCorrect).length;
  
  // With 70% correct, we expect roughly 35 correct out of 50
  // Allow some variance
  assert(correctCount > 20);
  assert(correctCount < 45);
  
  // Should have some incorrect options too
  const incorrectCount = cards.filter(c => !c.isCorrect).length;
  assert(incorrectCount > 0);
});

test('hasWonMiniGame returns correct boolean', () => {
  assert(hasWonMiniGame(20, 20) === true);
  assert(hasWonMiniGame(25, 20) === true);
  assert(hasWonMiniGame(19, 20) === false);
  assert(hasWonMiniGame(0, 20) === false);
});

test('awards one point for a correct answer and deducts two for a wrong answer', () => {
  assert.equal(calculatePoints(true), 1);
  assert.equal(calculatePoints(false), -2);
});

test('generateHint returns valid option from wrong answers', () => {
  const options = ['opt-1', 'opt-2', 'opt-3', 'opt-4'];
  const correctId = 'opt-1';
  
  const hint = generateHint(options, correctId);
  
  assert.notEqual(hint, correctId);
  assert(options.includes(hint));
});

test('generateHint excludes already excluded options', () => {
  const options = ['opt-1', 'opt-2', 'opt-3', 'opt-4'];
  const correctId = 'opt-1';
  const alreadyExcluded = ['opt-2', 'opt-3'];
  
  const hint = generateHint(options, correctId, alreadyExcluded);
  
  assert.equal(hint, 'opt-4');
});

test('generateHint returns null when no valid options', () => {
  const options = ['opt-1'];
  const correctId = 'opt-1';
  
  const hint = generateHint(options, correctId);
  
  assert.equal(hint, null);
});

test('handles empty card generation gracefully', () => {
  const cards = generateMiniGameCards(0);
  assert(Array.isArray(cards));
  assert.equal(cards.length, 0);
});

test('handles large card generation', () => {
  const cards = generateMiniGameCards(100);
  assert(cards.length > 0);
});

