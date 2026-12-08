import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import MiniGameSwipe from './MiniGameSwipe';
import { generateMiniGameCards } from '../services/miniGameService';

const RETRY_DELAY = 2200;
const CARDS_PER_ATTEMPT = 300;
const DEFAULT_THEME = { ink: '#202340', muted: '#626681', purple: '#5844C5', cream: '#F8F6F0', white: '#FFFFFF', edge: '#EEECF2' };

export default function MiniGameContainer({
  theme = DEFAULT_THEME,
  onGameComplete,
  onContinue,
  memoWords = [],
  onSaveWord,
  timePerAttempt = 60,
  targetScore = 20,
  allowRetry = true,
}) {
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [cards, setCards] = useState([]);
  const [seenWords, setSeenWords] = useState([]);
  const [attemptNumber, setAttemptNumber] = useState(1);
  const [won, setWon] = useState(false);
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const retryTimer = useRef(null);
  const attemptFinished = useRef(false);
  const seenWordsRef = useRef([]);
  const usedPromptsRef = useRef(new Set());
  const onGameCompleteRef = useRef(onGameComplete);
  onGameCompleteRef.current = onGameComplete;

  const generateCards = useCallback(() => {
    let newCards = generateMiniGameCards(CARDS_PER_ATTEMPT, [...usedPromptsRef.current]);
    if (!newCards.length) {
      usedPromptsRef.current.clear();
      newCards = generateMiniGameCards(CARDS_PER_ATTEMPT);
    }
    if (!newCards.length) {
      throw new Error('Nessuna coppia di parole disponibile per il mini-gioco.');
    }
    newCards.forEach(card => usedPromptsRef.current.add(card.prompt));
    return newCards;
  }, []);

  useEffect(() => {
    try {
      setCards(generateCards());
    } catch (error) {
      console.error('Error generating mini-game cards:', error);
    } finally {
      setLoading(false);
    }
    return () => clearTimeout(retryTimer.current);
  }, [generateCards]);

  useEffect(() => {
    if (allowRetry) return;
    clearTimeout(retryTimer.current);
    setRetrying(false);
  }, [allowRetry]);

  const startNextAttempt = useCallback(() => {
    clearTimeout(retryTimer.current);
    try {
      const nextCards = generateCards();
      attemptFinished.current = false;
      setCards(nextCards);
      setAttemptNumber(number => number + 1);
      setRetrying(false);
    } catch (error) {
      setRetrying(false);
      console.error('Error generating mini-game retry cards:', error);
    }
  }, [generateCards]);

  const handleGameEnd = useCallback((didWin, finalScore, attempt) => {
    if (attemptFinished.current) return;
    attemptFinished.current = true;
    if (didWin) {
      setWon(true);
      onGameCompleteRef.current?.(true, finalScore, attempt);
      return;
    }

    if (!allowRetry) {
      onGameCompleteRef.current?.(false, finalScore, attempt);
      return;
    }
    setRetrying(true);
    retryTimer.current = setTimeout(startNextAttempt, RETRY_DELAY);
  }, [allowRetry, startNextAttempt]);

  const handleCardAnswered = useCallback((word) => {
    if (!word.prompt || !word.text) return;
    const key = `${word.prompt.normalize('NFKC').trim().toLocaleLowerCase()}\u0000${word.text.normalize('NFKC').trim().toLocaleLowerCase()}`;
    if (seenWordsRef.current.some(item => `${item.prompt.normalize('NFKC').trim().toLocaleLowerCase()}\u0000${item.text.normalize('NFKC').trim().toLocaleLowerCase()}` === key)) return;
    const nextWords = [...seenWordsRef.current, word];
    seenWordsRef.current = nextWords;
    setSeenWords(nextWords);
  }, []);

  if (loading) {
    return <View style={styles.loading}><ActivityIndicator color={theme.purple} /><Text style={styles.loadingText}>Prepariamo le carte…</Text></View>;
  }

  if (!cards.length) {
    return <View style={styles.error}><Text style={styles.errorTitle}>Carte non disponibili</Text><Text style={styles.errorBody}>Non è stato possibile caricare le parole per questa manche.</Text></View>;
  }

  return (
    <View style={styles.container}>
      <MiniGameSwipe
        key={attemptNumber}
        theme={theme}
        cards={cards}
        attemptNumber={attemptNumber}
        onGameEnd={handleGameEnd}
        onCardAnswered={handleCardAnswered}
        seenWords={seenWords}
        memoWords={memoWords}
        onSaveWord={onSaveWord}
        onContinue={onContinue}
        onRetry={allowRetry ? startNextAttempt : undefined}
        allowRetry={allowRetry}
        timeLimit={timePerAttempt}
        targetScore={targetScore}
      />
      {retrying && !won && <Text accessibilityLiveRegion="polite" style={styles.retryNotice}>Nuovo tentativo in arrivo…</Text>}
    </View>
  );
}

function createStyles(theme) {
  return StyleSheet.create({
    container: { width: '100%', alignItems: 'center' },
    loading: { minHeight: 220, alignItems: 'center', justifyContent: 'center', gap: 12 },
    loadingText: { color: theme.muted, fontSize: 14, fontWeight: '600' },
    error: { width: '100%', backgroundColor: theme.cream, borderColor: theme.edge, borderWidth: 1, borderRadius: 18, padding: 20, alignItems: 'center' },
    errorTitle: { color: theme.ink, fontSize: 16, fontWeight: '800' },
    errorBody: { color: theme.muted, fontSize: 13, textAlign: 'center', marginTop: 6 },
    retryNotice: { color: theme.purple, fontSize: 11, fontWeight: '700', marginTop: 2 },
  });
}
