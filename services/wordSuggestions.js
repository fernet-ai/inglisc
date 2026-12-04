// Suggestions stay on the wordmaster's device until the normal setup is submitted.
const DICTIONARY = require('./it-en-dictionary.json');
const { generateFakeEnglishCandidates } = require('./fakeEnglishGenerator');
const DIFFICULTIES = ['facile', 'medio', 'difficile'];
const WORDS = Object.fromEntries(DIFFICULTIES.map(level => [
  level,
  DICTIONARY.entries[level].map(({ prompt, translation }) => [prompt, translation]),
]));

// Shuffle without replacement; at the cycle boundary avoid repeating the last word.
function createSuggestionPicker(random = Math.random) {
  const remaining = {};
  const last = {};
  return (difficulty = 'facile') => {
    if (!Object.prototype.hasOwnProperty.call(WORDS, difficulty)) throw new RangeError('Difficoltà non valida');
    const entries = DICTIONARY.entries[difficulty];
    if (!remaining[difficulty]?.length) {
      remaining[difficulty] = entries.map((_, index) => index);
      for (let i = remaining[difficulty].length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [remaining[difficulty][i], remaining[difficulty][j]] = [remaining[difficulty][j], remaining[difficulty][i]];
      }
      const deck = remaining[difficulty];
      if (deck[deck.length - 1] === last[difficulty]) {
        [deck[0], deck[deck.length - 1]] = [deck[deck.length - 1], deck[0]];
      }
    }
    last[difficulty] = remaining[difficulty].pop();
    const { prompt, translation, synonyms, sense, pos } = entries[last[difficulty]];
    return { prompt, translation, synonyms, sense, pos, difficulty };
  };
}

const normalize = value => value.normalize('NFKC').trim().toLowerCase();
const DICTIONARY_TRANSLATIONS = new Map();
const DICTIONARY_SYNONYMS = new Map();
for (const level of DIFFICULTIES) {
  for (const { prompt, translation, synonyms } of DICTIONARY.entries[level]) {
    const key = normalize(prompt);
    if (!DICTIONARY_TRANSLATIONS.has(key)) DICTIONARY_TRANSLATIONS.set(key, new Set());
    DICTIONARY_TRANSLATIONS.get(key).add(normalize(translation));
    if (!DICTIONARY_SYNONYMS.has(key)) DICTIONARY_SYNONYMS.set(key, new Set());
    for (const synonym of synonyms) DICTIONARY_SYNONYMS.get(key).add(synonym);
  }
}

function isPromptInDictionary(prompt) {
  return DICTIONARY_TRANSLATIONS.has(normalize(prompt));
}

function findDictionarySynonyms(prompt) {
  return [...(DICTIONARY_SYNONYMS.get(normalize(prompt)) || [])];
}

function findDictionaryAnswerIndex(prompt, options) {
  const translations = DICTIONARY_TRANSLATIONS.get(normalize(prompt));
  if (!translations) return null;
  const matches = options.flatMap((option, index) => translations.has(normalize(option)) ? [index] : []);
  return matches.length === 1 ? matches[0] : null;
}

function pickDistractors(suggestion, random, count = 4) {
  const difficulty = DIFFICULTIES.includes(suggestion.difficulty) ? suggestion.difficulty : 'facile';
  const translations = new Map();
  for (const entry of DICTIONARY.entries[difficulty]) {
    const translation = entry.translation.trim();
    const key = normalize(translation);
    if (key && key !== normalize(suggestion.translation) && !translations.has(key)) translations.set(key, translation);
  }
  const candidates = [...translations.values()];
  return Array.from({ length: count }, () => candidates.splice(Math.min(candidates.length - 1, Math.floor(random() * candidates.length)), 1)[0]);
}

function shuffle(items, random) {
  for (let index = items.length - 1; index > 0; index--) {
    const other = Math.min(index, Math.floor(random() * (index + 1)));
    [items[index], items[other]] = [items[other], items[index]];
  }
  return items;
}

function applySuggestion(form, suggestion, random = Math.random) {
  const correct = Math.floor(random() * 5);
  const options = Array(5);
  options[correct] = suggestion.translation;
  const fakeCandidates = generateFakeEnglishCandidates({ prompt: suggestion.prompt, answer: suggestion.translation, synonyms: suggestion.synonyms || [] });
  const fakeCount = Math.min(2, fakeCandidates.length);
  const fakeDistractors = Array.from({ length: fakeCount }, () => fakeCandidates.splice(Math.min(fakeCandidates.length - 1, Math.floor(random() * fakeCandidates.length)), 1)[0]);
  const dictionaryDistractors = pickDistractors(suggestion, random, 4 - fakeCount);
  const distractors = shuffle([...fakeDistractors, ...dictionaryDistractors], random);
  let distractorIndex = 0;
  for (let index = 0; index < options.length; index++) {
    if (index !== correct) options[index] = distractors[distractorIndex++];
  }
  const replacedOption = !form.suggested && (
    (form.prompt.trim() && normalize(form.prompt) !== normalize(suggestion.prompt)) ||
    form.options.some((option, index) => option.trim() && normalize(option) !== normalize(options[index]))
  );
  return {
    form: { prompt: suggestion.prompt, options, correct, suggested: { index: correct, translation: suggestion.translation, synonyms: suggestion.synonyms || [], sense: suggestion.sense || '' } },
    replacedOption: Boolean(replacedOption),
  };
}

function applyBackendSuggestion(form, suggestion) {
  if (!suggestion || !Array.isArray(suggestion.options) || suggestion.options.length !== 5 ||
      !Number.isInteger(suggestion.correctIndex) || suggestion.correctIndex < 0 || suggestion.correctIndex >= 5 ||
      suggestion.options[suggestion.correctIndex] !== suggestion.translation) throw new Error('Suggerimento non valido.');
  return {
    ...form, prompt: suggestion.prompt, options: [...suggestion.options], correct: suggestion.correctIndex,
    suggested: { index: suggestion.correctIndex, translation: suggestion.translation, synonyms: suggestion.synonyms || [], sense: suggestion.sense || '', wordRarityKnown: suggestion.wordRarityKnown },
  };
}

function applyDictionaryTranslations(form, translations, expectedPrompt = form.prompt) {
  if (form.suggested || normalize(form.prompt) !== normalize(expectedPrompt) || !Array.isArray(translations)) return form;
  const matches = form.options.flatMap((option, index) => translations.some(item => normalize(item.translation) === normalize(option)) ? [index] : []);
  if (matches.length === 1) return form.correct === matches[0] ? form : { ...form, correct: matches[0] };
  if (matches.length > 1) return form;
  const emptyIndex = form.options.findIndex(option => !normalize(option));
  if (emptyIndex === -1) return form;
  const answer = translations.find(item => typeof item.translation === 'string' && normalize(item.translation) && !form.options.some(option => normalize(option) === normalize(item.translation)));
  if (!answer) return form;
  const options = [...form.options];
  options[emptyIndex] = answer.translation;
  return { ...form, options, correct: emptyIndex };
}

// While a suggestion is active, only the four distractors can be edited.
function updateSetupForm(form, changes) {
  if (form.suggested && (
    ('prompt' in changes && changes.prompt !== form.prompt) ||
    ('correct' in changes && changes.correct !== form.correct) ||
    'options' in changes ||
    'suggested' in changes
  )) return form;
  const updated = { ...form, ...changes };
  const dictionaryAnswer = findDictionaryAnswerIndex(updated.prompt, updated.options);
  if (dictionaryAnswer !== null) updated.correct = dictionaryAnswer;
  return updated;
}

module.exports = { WORDS, createSuggestionPicker, applySuggestion, applyBackendSuggestion, applyDictionaryTranslations, updateSetupForm, isPromptInDictionary, findDictionaryAnswerIndex, findDictionarySynonyms };