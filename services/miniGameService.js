/**
 * Service to manage mini-game card generation and logic
 * During setup phase, generates cards for waiting players to test translations
 */

let WORD_PAIRS = [];

// Try to load word pairs
try {
  const data = require('../word-pairs.json');
  WORD_PAIRS = data.pairs || [];
} catch (error) {
  console.warn('Word pairs not available for mini-game:', error.message);
  WORD_PAIRS = [];
}

/**
 * Generate random cards for the mini-game
 * @param {number} count - Number of cards to generate
 * @returns {Array} Cards with the prompt, displayed option and correct translation
 */
function generateMiniGameCards(count = 10, excludedPrompts = []) {
  if (!WORD_PAIRS || WORD_PAIRS.length === 0) {
    console.warn('No word pairs available for mini-game');
    return [];
  }

  const cards = [];
  const usedPrompts = new Set(excludedPrompts);

  while (cards.length < count && usedPrompts.size < WORD_PAIRS.length) {
    // Pick a random word pair
    const randomIndex = Math.floor(Math.random() * WORD_PAIRS.length);
    const pair = WORD_PAIRS[randomIndex];
    const [prompt, correctTranslation] = Array.isArray(pair) ? pair : [pair.prompt, pair.translation];

    if (!prompt || !correctTranslation || usedPrompts.has(prompt)) continue;
    usedPrompts.add(prompt);

    // 70% chance of correct answer, 30% chance of incorrect
    if (Math.random() < 0.7) {
      cards.push({
        prompt,
        translation: correctTranslation,
        option: correctTranslation,
        isCorrect: true,
      });
    } else {
      // Find a different translation for incorrect answer
      const otherPairs = WORD_PAIRS.filter((p) => {
        const [p_prompt] = Array.isArray(p) ? p : [p.prompt, p.translation];
        return p_prompt !== prompt;
      });
      if (otherPairs.length > 0) {
        const wrongPair = otherPairs[Math.floor(Math.random() * otherPairs.length)];
        const [, wrongTranslation] = Array.isArray(wrongPair) ? wrongPair : [wrongPair.prompt, wrongPair.translation];
        cards.push({
          prompt,
          translation: correctTranslation,
          option: wrongTranslation,
          isCorrect: false,
        });
      } else {
        // Fallback to correct if not enough pairs
        cards.push({
          prompt,
          translation: correctTranslation,
          option: correctTranslation,
          isCorrect: true,
        });
      }
    }
  }

  return cards;
}

/**
 * Calculate points based on answer correctness
 * @param {boolean} isCorrect - Whether the answer was correct
 * @returns {number} Points gained (+1 or -2)
 */
function calculatePoints(isCorrect) {
  return isCorrect ? 1 : -2;
}

/**
 * Check if player won the mini-game
 * @param {number} score - Current score
 * @param {number} targetScore - Target score to win
 * @returns {boolean}
 */
function hasWonMiniGame(score, targetScore = 20) {
  return score >= targetScore;
}

/**
 * Generate hint for a question by suggesting wrong answers to exclude
 * @param {Array} options - Array of option IDs
 * @param {string} correctId - ID of the correct option
 * @param {Array} alreadyExcluded - Already excluded option IDs
 * @returns {string} ID of the option to highlight as wrong
 */
function generateHint(options, correctId, alreadyExcluded = []) {
  const wrongOptions = options.filter(
    id => id !== correctId && !alreadyExcluded.includes(id)
  );

  if (wrongOptions.length === 0) return null;

  // Return random wrong option
  return wrongOptions[Math.floor(Math.random() * wrongOptions.length)];
}

module.exports = {
  generateMiniGameCards,
  calculatePoints,
  hasWonMiniGame,
  generateHint,
};

