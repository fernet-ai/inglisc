import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { calculatePoints } from '../services/miniGameService';

const COLORS = {
  ink: '#202340',
  muted: '#626681',
  purple: '#5844C5',
  pale: '#EDE9FF',
  cream: '#F8F6F0',
  yellow: '#FFDF78',
  green: '#D6F2DE',
  greenInk: '#286342',
  coral: '#FFE4DD',
  coralInk: '#8E3D32',
  white: '#FFFFFF',
  border: '#DFDDE8',
  edge: '#EEECF2',
  divider: '#F0EFF4',
  field: '#FAF9FC',
  accentDeep: '#403A79',
  success: '#39845B',
  errorInk: '#7B2D23',
  heroAccent: '#FFDF78',
  primary: '#5844C5',
  onPrimary: '#FFFFFF',
  accentDeep: '#403A79',
};
const SWIPE_THRESHOLD = 85;

const getColors = theme => ({
  ...COLORS,
  ...theme,
  primary: theme.primary || theme.purple || COLORS.primary,
  onPrimary: theme.onPrimary || COLORS.onPrimary,
  accentDeep: theme.accentDeep || COLORS.accentDeep,
  greenInk: theme.success || COLORS.greenInk,
  coralInk: theme.errorInk || COLORS.coralInk,
  edge: theme.edge || theme.border || COLORS.edge,
  divider: theme.divider || theme.border || COLORS.divider,
});

const findTouch = (touches, identifier) => {
  if (!touches) return null;
  for (let index = 0; index < touches.length; index += 1) {
    if (touches[index].identifier === identifier) return touches[index];
  }
  return null;
};

export default function MiniGameSwipe({
  theme = COLORS,
  cards,
  onGameEnd,
  onCardAnswered,
  seenWords = [],
  memoWords = [],
  onSaveWord,
  onRetry,
  onContinue,
  allowRetry = true,
  attemptNumber = 1,
  timeLimit = 60,
  targetScore = 20,
}) {
  const { width: screenWidth } = useWindowDimensions();
  const compact = screenWidth < 380;
  const colors = useMemo(() => getColors(theme), [theme]);
  const styles = useMemo(() => createStyles(colors, compact), [colors, compact]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(timeLimit);
  const [gameEnded, setGameEnded] = useState(false);
  const [won, setWon] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [answering, setAnswering] = useState(false);
  const [savedWords, setSavedWords] = useState({});
  const [savingWords, setSavingWords] = useState({});
  const panX = useRef(new Animated.Value(0)).current;
  const panY = useRef(new Animated.Value(0)).current;
  const scoreRef = useRef(0);
  const finishedRef = useRef(false);
  const answeringRef = useRef(false);
  const touchGestureRef = useRef(null);
  const timerRef = useRef(null);
  const onGameEndRef = useRef(onGameEnd);
  const onCardAnsweredRef = useRef(onCardAnswered);
  const currentCardRef = useRef(null);
  onGameEndRef.current = onGameEnd;
  onCardAnsweredRef.current = onCardAnswered;

  const finishGame = useCallback((didWin, finalScore) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    clearInterval(timerRef.current);
    setWon(didWin);
    setGameEnded(true);
    onGameEndRef.current?.(didWin, finalScore, attemptNumber);
  }, [attemptNumber]);

  const answer = useCallback((saidCorrect) => {
    const card = currentCardRef.current;
    if (!card || finishedRef.current || answeringRef.current) return;

    answeringRef.current = true;
    setAnswering(true);
    const isRight = saidCorrect === card.isCorrect;
    onCardAnsweredRef.current?.({ prompt: card.prompt, text: card.translation || (card.isCorrect ? card.option : '') });
    const points = calculatePoints(isRight);
    const nextScore = scoreRef.current + points;
    scoreRef.current = nextScore;
    setScore(nextScore);
    setFeedback(isRight ? `Esatto! +${points}` : `Non proprio, ${points}`);

    const direction = saidCorrect ? 1 : -1;
    Animated.parallel([
      Animated.timing(panX, {
        toValue: direction * Math.max(screenWidth, 440),
        duration: 210,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(panY, {
        toValue: -18,
        duration: 210,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start(() => {
      if (nextScore >= targetScore) {
        finishGame(true, nextScore);
        return;
      }

      if (currentIndex + 1 >= cards.length) {
        finishGame(false, nextScore);
        return;
      }
      setCurrentIndex(currentIndex + 1);
      setFeedback(null);
      panX.setValue(0);
      panY.setValue(0);
      answeringRef.current = false;
      setAnswering(false);
    });
  }, [cards.length, currentIndex, finishGame, panX, panY, screenWidth, targetScore]);

  const answerRef = useRef(answer);
  answerRef.current = answer;
  const panResponder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => Platform.OS !== 'web' && !finishedRef.current,
    onMoveShouldSetPanResponder: (_, { dx, dy }) => Platform.OS !== 'web' && !finishedRef.current && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy),
    onPanResponderMove: (_, { dx, dy }) => {
      panX.setValue(dx);
      panY.setValue(Math.max(-14, Math.min(14, dy)));
    },
    onPanResponderRelease: (_, { dx }) => {
      if (dx > SWIPE_THRESHOLD) answerRef.current(true);
      else if (dx < -SWIPE_THRESHOLD) answerRef.current(false);
      else {
        Animated.spring(panX, { toValue: 0, useNativeDriver: Platform.OS !== 'web' }).start();
        Animated.spring(panY, { toValue: 0, useNativeDriver: Platform.OS !== 'web' }).start();
      }
    },
    onPanResponderTerminate: () => {
      Animated.spring(panX, { toValue: 0, useNativeDriver: Platform.OS !== 'web' }).start();
      Animated.spring(panY, { toValue: 0, useNativeDriver: Platform.OS !== 'web' }).start();
    },
  })).current;
  const handleTouchStart = event => {
    const nativeEvent = event.nativeEvent;
    if (nativeEvent.touches?.length !== 1 || finishedRef.current || answeringRef.current) {
      touchGestureRef.current = null;
      return;
    }
    const touch = nativeEvent.touches[0];
    touchGestureRef.current = {
      identifier: touch.identifier,
      startX: touch.clientX,
      startY: touch.clientY,
      horizontal: false,
    };
  };
  const handleTouchMove = event => {
    const gesture = touchGestureRef.current;
    if (!gesture) return;
    const touch = findTouch(event.nativeEvent.touches, gesture.identifier);
    if (!touch) return;
    const dx = touch.clientX - gesture.startX;
    const dy = touch.clientY - gesture.startY;
    if (!gesture.horizontal && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) {
      gesture.horizontal = true;
    }
    if (gesture.horizontal) {
      panX.setValue(dx);
      panY.setValue(Math.max(-14, Math.min(14, dy)));
    }
  };
  const resetTouchSwipe = () => {
    touchGestureRef.current = null;
    Animated.spring(panX, { toValue: 0, useNativeDriver: false }).start();
    Animated.spring(panY, { toValue: 0, useNativeDriver: false }).start();
  };
  const handleTouchEnd = event => {
    const gesture = touchGestureRef.current;
    touchGestureRef.current = null;
    if (!gesture?.horizontal) return;
    const touch = findTouch(event.nativeEvent.changedTouches, gesture.identifier);
    const dx = touch ? touch.clientX - gesture.startX : 0;
    if (dx > SWIPE_THRESHOLD) answerRef.current(true);
    else if (dx < -SWIPE_THRESHOLD) answerRef.current(false);
    else {
      Animated.spring(panX, { toValue: 0, useNativeDriver: false }).start();
      Animated.spring(panY, { toValue: 0, useNativeDriver: false }).start();
    }
  };

  useEffect(() => {
    timerRef.current = setInterval(() => {
      setTimeLeft(previous => {
        if (previous <= 1) {
          finishGame(false, scoreRef.current);
          return 0;
        }
        return previous - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [finishGame]);

  if (!cards?.length) {
    return <View style={styles.emptyState}><Text style={styles.emptyTitle}>Le carte non sono disponibili</Text><Text style={styles.emptyBody}>Riprova tra poco o aggiorna la partita.</Text></View>;
  }

  const card = cards[currentIndex];
  currentCardRef.current = card;
  const progress = Math.max(0, Math.min(1, score / targetScore));
  const rotate = panX.interpolate({ inputRange: [-200, 0, 200], outputRange: ['-9deg', '0deg', '9deg'], extrapolate: 'clamp' });
  const memoKey = word => `${word.prompt.normalize('NFKC').trim().toLocaleLowerCase()}\u0000${word.text.normalize('NFKC').trim().toLocaleLowerCase()}`;
  const saveWord = async word => {
    const key = memoKey(word);
    if (savedWords[key] || memoWords.some(item => memoKey(item) === key) || !onSaveWord) return;
    setSavingWords(previous => ({ ...previous, [key]: true }));
    try {
      if (await onSaveWord(word)) setSavedWords(previous => ({ ...previous, [key]: true }));
    } finally {
      setSavingWords(previous => ({ ...previous, [key]: false }));
    }
  };

  if (gameEnded) {
    return (
      <View style={styles.resultWrap}>
        <LinearGradient colors={won ? [colors.primary, colors.accentDeep] : [colors.cream, colors.white]} style={[styles.resultCard, !won && styles.resultCardLost]}>
          <View style={[styles.resultIcon, won ? styles.resultIconWon : styles.resultIconLost]}>
            <Text style={styles.resultIconText}>{won ? '✦' : '↻'}</Text>
          </View>
          <Text style={[styles.resultEyebrow, won && styles.resultLightText]}>{won ? 'VANTAGGIO SBLOCCATO' : 'IL TEMPO È FINITO'}</Text>
          <Text style={[styles.resultTitle, won && styles.resultLightText]}>{won ? 'Ben giocato!' : 'Ci sei quasi'}</Text>
          <Text style={[styles.resultScore, won && styles.resultLightText]}>{score}<Text style={[styles.resultTarget, won && styles.resultLightText]}> / {targetScore} punti</Text></Text>
          <View style={[styles.resultProgressTrack, won && styles.resultProgressTrackWon]}>
            <View style={[styles.resultProgress, { width: `${progress * 100}%` }, won && styles.resultProgressWon]} />
          </View>
          <Text style={[styles.resultCopy, won && styles.resultLightText]}>
            {won ? 'Hai conquistato un aiuto per la scelta finale.' : allowRetry ? 'Un altro minuto e puoi ancora conquistare il regalo.' : 'La sfida è conclusa: puoi proseguire alla manche.'}
          </Text>
          {!won && allowRetry && <Pressable accessibilityRole="button" onPress={onRetry} style={styles.retryButton}><Text style={styles.retryButtonText}>Riprova subito</Text></Pressable>}
        </LinearGradient>
        {won && <View style={styles.wordsPanel}>
          <View style={styles.wordsHeader}>
            <View><Text style={styles.wordsEyebrow}>IL TUO ALLENAMENTO</Text><Text style={styles.wordsTitle}>Parole incontrate</Text></View>
            <View style={styles.wordsCount}><Text style={styles.wordsCountText}>{seenWords.length}</Text></View>
          </View>
          {seenWords.length === 0
            ? <Text style={styles.noWords}>Non hai ancora incontrato parole da salvare.</Text>
            : <ScrollView style={styles.wordsList} nestedScrollEnabled>
              {seenWords.map((word, index) => {
                const key = memoKey(word);
                const isSaved = !!savedWords[key] || memoWords.some(item => memoKey(item) === key);
                const isSaving = !!savingWords[key];
                return <View key={`${key}-${index}`} style={styles.wordRow}>
                  <View style={styles.wordCopy}><Text style={styles.wordPrompt}>{word.prompt}</Text><Text style={styles.wordTranslation}>{word.text}</Text></View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={isSaved ? `${word.prompt} già nel Memo` : `Salva ${word.prompt} nel Memo`}
                    accessibilityState={{ disabled: isSaved || isSaving }}
                    disabled={isSaved || isSaving || !onSaveWord}
                    onPress={() => saveWord(word)}
                    style={({ pressed }) => [styles.saveWordButton, (isSaved || isSaving) && styles.saveWordButtonDisabled, pressed && styles.buttonPressed]}
                  >
                    <MaterialCommunityIcons name="bookmark-outline" size={20} color={colors.purple} />
                    <Text style={styles.saveWordText}>{isSaving ? 'Salvataggio…' : isSaved ? 'Salvata nel memo' : 'Salva nel memo'}</Text>
                  </Pressable>
                </View>;
              })}
            </ScrollView>}
        </View>}
        {onContinue && <Pressable accessibilityRole="button" onPress={onContinue} style={({ pressed }) => [styles.continueButton, pressed && styles.buttonPressed]}><MaterialCommunityIcons name="arrow-right" size={20} color={colors.white} /><Text style={styles.continueButtonText}>Continua alla manche</Text></Pressable>}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <View>
          <Text style={styles.eyebrow}>TENTATIVO {attemptNumber}</Text>
          <Text style={styles.promptSmall}>Scegli la traduzione</Text>
        </View>
        <View style={[styles.timerBadge, timeLeft <= 10 && styles.timerBadgeUrgent]}>
          <View style={[styles.timerDot, timeLeft <= 10 && styles.timerDotUrgent]} />
          <Text style={[styles.timerText, timeLeft <= 10 && styles.timerTextUrgent]}>{timeLeft}s</Text>
        </View>
      </View>

      <View style={styles.scoreRow}>
        <Text style={styles.scoreLabel}>Punti</Text>
        <Text style={styles.scoreText}>{score}<Text style={styles.scoreTarget}> / {targetScore}</Text></Text>
      </View>
      <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${progress * 100}%` }]} /></View>

      <View style={styles.cardStage}>
        <View pointerEvents="none" style={styles.cardShadow} />
        <Animated.View
          {...(Platform.OS === 'web' ? {
            onTouchStart: handleTouchStart,
            onTouchMove: handleTouchMove,
            onTouchEnd: handleTouchEnd,
            onTouchCancel: resetTouchSwipe,
          } : panResponder.panHandlers)}
          style={[styles.card, Platform.OS === 'web' && styles.webSwipeCard, { transform: [{ translateX: panX }, { translateY: panY }, { rotate }] }]}
        >
          <LinearGradient colors={[colors.white, colors.field]} style={styles.cardGradient}>
            <View style={styles.cardDecorTop} />
            <View style={styles.cardKicker}><View style={styles.cardKickerDot} /><Text style={styles.cardKickerText}>ITALIANO  →  INGLESE</Text></View>
            <Text style={styles.cardQuestion}>Questa traduzione è corretta?</Text>
            <View style={styles.wordBlock}>
              <Text style={styles.wordLabel}>PAROLA</Text>
              <Text accessibilityLiveRegion="polite" style={styles.prompt}>{card.prompt}</Text>
            </View>
            <View style={styles.wordDivider}><View style={styles.dividerLine} /><View style={styles.dividerSpark}><Text style={styles.sparkText}>✦</Text></View><View style={styles.dividerLine} /></View>
            <View style={styles.translationPill}>
              <Text accessibilityLiveRegion="polite" style={styles.option}>{card.option}</Text>
            </View>
            <View style={styles.cardBottom}><Text style={styles.cardBottomText}>+1 se giusta</Text><View style={styles.cardBottomDot} /><Text style={styles.cardBottomText}>−2 se sbagli</Text></View>
          </LinearGradient>
        </Animated.View>
      </View>

      <Text style={[styles.feedback, feedback && (feedback.startsWith('Esatto') ? styles.feedbackGood : styles.feedbackBad)]}>
        {feedback || 'Scegli Sì o No'}
      </Text>
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" accessibilityLabel="No, non è corretta" disabled={answering} onPress={() => answer(false)} style={({ pressed }) => [styles.answerButton, styles.noButton, pressed && styles.buttonPressed]}>
          <Text style={styles.noIcon}>×</Text><Text style={styles.noButtonText}>NO</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Sì, è corretta" disabled={answering} onPress={() => answer(true)} style={({ pressed }) => [styles.answerButton, styles.yesButton, pressed && styles.buttonPressed]}>
          <Text style={styles.yesIcon}>✓</Text><Text style={styles.yesButtonText}>SÌ, CORRETTA</Text>
        </Pressable>
      </View>
    </View>
  );
}

function createStyles(colors, compact) {
  const cardHeight = compact ? 270 : 292;
  return StyleSheet.create({
    container: { width: '100%', minWidth: 0, maxWidth: 560, alignSelf: 'center', paddingHorizontal: compact ? 12 : 18, paddingTop: 16, paddingBottom: 20 },
    topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 16 },
    eyebrow: { color: colors.purple, fontSize: 11, letterSpacing: 1.5, fontWeight: '800' },
    promptSmall: { color: colors.ink, fontSize: compact ? 14 : 16, fontWeight: '700', marginTop: 4 },
    timerBadge: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: colors.white, borderColor: colors.border, borderWidth: 1, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8 },
    timerBadgeUrgent: { backgroundColor: colors.coral, borderColor: colors.errorInk },
    timerDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.success },
    timerDotUrgent: { backgroundColor: colors.errorInk },
    timerText: { color: colors.ink, fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'] },
    timerTextUrgent: { color: colors.coralInk },
    scoreRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 7 },
    scoreLabel: { color: colors.muted, fontSize: 13, fontWeight: '600' },
    scoreText: { color: colors.purple, fontSize: 20, fontWeight: '900', fontVariant: ['tabular-nums'] },
    scoreTarget: { color: colors.muted, fontSize: 13, fontWeight: '600' },
    progressTrack: { height: 7, backgroundColor: colors.border, borderRadius: 5, overflow: 'hidden', marginBottom: 18 },
    progressFill: { height: '100%', backgroundColor: colors.primary, borderRadius: 5 },
    cardStage: { minHeight: compact ? 278 : 300, position: 'relative', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 7, paddingBottom: 8 },
    cardShadow: { position: 'absolute', top: 12, left: 17, right: 3, bottom: 0, borderRadius: 24, backgroundColor: colors.pale, transform: [{ rotate: '2deg' }] },
    card: { width: '100%', minWidth: 0, maxWidth: 500, minHeight: cardHeight, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: colors.edge, shadowColor: '#39305F', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.12, shadowRadius: 18, elevation: 5 },
    webSwipeCard: { touchAction: 'pan-y' },
    cardGradient: { minHeight: cardHeight, paddingHorizontal: compact ? 16 : 22, paddingTop: compact ? 17 : 21, paddingBottom: 17, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    cardDecorTop: { position: 'absolute', width: 180, height: 180, borderRadius: 100, backgroundColor: colors.pale, top: -118, right: -56 },
    cardKicker: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: colors.pale, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 20, marginBottom: 12 },
    cardKickerDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.purple },
    cardKickerText: { color: colors.purple, fontSize: 9, fontWeight: '900', letterSpacing: 1.15 },
    cardQuestion: { color: colors.muted, fontSize: 13, fontWeight: '600', marginBottom: 14, textAlign: 'center' },
    wordBlock: { alignItems: 'center', maxWidth: '100%' },
    wordLabel: { color: colors.muted, fontSize: 9, fontWeight: '800', letterSpacing: 1.6, marginBottom: 5 },
    prompt: { color: colors.ink, fontSize: compact ? 25 : 28, lineHeight: compact ? 30 : 34, fontWeight: '900', textAlign: 'center' },
    wordDivider: { flexDirection: 'row', alignItems: 'center', width: '72%', gap: 10, marginVertical: 13 },
    dividerLine: { height: 1, backgroundColor: colors.divider, flex: 1 },
    dividerSpark: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.yellow, alignItems: 'center', justifyContent: 'center' },
    sparkText: { color: colors.ink, fontSize: 12 },
    translationPill: { width: '100%', minWidth: 0, maxWidth: 360, backgroundColor: colors.field, borderColor: colors.border, borderWidth: 1, borderRadius: 14, minHeight: 48, paddingVertical: 10, paddingHorizontal: 15, justifyContent: 'center', alignItems: 'center' },
    option: { color: colors.ink, fontSize: compact ? 18 : 20, lineHeight: compact ? 24 : 26, fontWeight: '750', textAlign: 'center' },
    cardBottom: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 },
    cardBottomText: { color: colors.muted, fontSize: 10, fontWeight: '600' },
    cardBottomDot: { width: 3, height: 3, borderRadius: 2, backgroundColor: colors.border },
    feedback: { color: colors.muted, fontSize: 12, textAlign: 'center', fontWeight: '600', minHeight: 24, paddingTop: 5 },
    feedbackGood: { color: colors.success },
    feedbackBad: { color: colors.errorInk },
    actions: { width: '100%', maxWidth: 500, alignSelf: 'center', flexDirection: 'row', gap: compact ? 8 : 12, marginTop: 5 },
    answerButton: { minWidth: 0, minHeight: 52, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: compact ? 5 : 8, paddingHorizontal: compact ? 8 : 15, borderWidth: 1.5 },
    noButton: { flex: 0.8, backgroundColor: colors.white, borderColor: colors.coral },
    yesButton: { flex: 1.2, backgroundColor: colors.primary, borderColor: colors.primary },
    buttonPressed: { opacity: 0.82, transform: [{ scale: 0.98 }] },
    noIcon: { color: colors.coralInk, fontSize: 24, lineHeight: 26, fontWeight: '500' },
    noButtonText: { color: colors.coralInk, fontSize: compact ? 12 : 13, fontWeight: '900', letterSpacing: 0.6 },
    yesIcon: { color: colors.onPrimary, fontSize: 18, fontWeight: '800' },
    yesButtonText: { color: colors.onPrimary, fontSize: compact ? 11 : 13, fontWeight: '900', letterSpacing: 0.35 },
    resultWrap: { width: '100%', minWidth: 0, maxWidth: 560, alignSelf: 'center', paddingHorizontal: compact ? 12 : 18, paddingVertical: 14 },
    resultCard: { minHeight: compact ? 300 : 340, borderRadius: 24, padding: compact ? 18 : 26, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
    resultCardLost: { borderColor: colors.edge, shadowColor: '#39305F', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.08, shadowRadius: 14, elevation: 3 },
    resultIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
    resultIconWon: { backgroundColor: 'rgba(255,255,255,0.18)' },
    resultIconLost: { backgroundColor: colors.yellow },
    resultIconText: { fontSize: 25, color: colors.ink, fontWeight: '800' },
    resultEyebrow: { color: colors.heroAccent, fontSize: 10, letterSpacing: 1.6, fontWeight: '900', textAlign: 'center' },
    resultTitle: { color: colors.ink, fontSize: compact ? 23 : 26, fontWeight: '900', marginTop: 7, textAlign: 'center' },
    resultLightText: { color: '#FFFFFF' },
    resultScore: { color: colors.purple, fontSize: 44, fontWeight: '900', marginTop: 13, fontVariant: ['tabular-nums'] },
    resultTarget: { fontSize: 15, fontWeight: '700' },
    resultProgressTrack: { height: 7, width: '100%', maxWidth: 320, borderRadius: 4, backgroundColor: colors.border, marginTop: 8, overflow: 'hidden' },
    resultProgressTrackWon: { backgroundColor: 'rgba(255,255,255,0.24)' },
    resultProgress: { height: '100%', backgroundColor: colors.primary, borderRadius: 4 },
    resultProgressWon: { backgroundColor: colors.yellow },
    resultCopy: { color: colors.muted, textAlign: 'center', fontSize: 13, lineHeight: 19, marginTop: 15, maxWidth: 300 },
    retryButton: { backgroundColor: colors.primary, borderRadius: 14, paddingHorizontal: 22, paddingVertical: 13, marginTop: 19 },
    retryButtonText: { color: colors.onPrimary, fontSize: 13, fontWeight: '800' },
    continueButton: { width: '100%', minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.primary, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 10, marginTop: 16 },
    continueButtonText: { color: colors.onPrimary, fontSize: 15, fontWeight: '800', textAlign: 'center' },
    wordsPanel: { width: '100%', minWidth: 0, maxWidth: 510, alignSelf: 'center', marginTop: 15, backgroundColor: colors.white, borderColor: colors.border, borderWidth: 1, borderRadius: 18, padding: compact ? 12 : 15 },
    wordsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 },
    wordsEyebrow: { color: colors.purple, fontSize: 9, letterSpacing: 1.2, fontWeight: '900' },
    wordsTitle: { color: colors.ink, fontSize: 16, fontWeight: '900', marginTop: 2 },
    wordsCount: { minWidth: 30, height: 30, paddingHorizontal: 8, borderRadius: 15, backgroundColor: colors.pale, alignItems: 'center', justifyContent: 'center' },
    wordsCountText: { color: colors.purple, fontSize: 12, fontWeight: '900' },
    wordsList: { maxHeight: 250 },
    noWords: { color: colors.muted, fontSize: 12, paddingVertical: 8 },
    wordRow: { flexDirection: 'column', alignItems: 'stretch', gap: 9, borderTopWidth: 1, borderColor: colors.divider, paddingVertical: 12 },
    wordCopy: { flex: 1, minWidth: 0 },
    wordPrompt: { color: colors.ink, fontSize: 14, fontWeight: '800' },
    wordTranslation: { color: colors.muted, fontSize: 12, marginTop: 2 },
    saveWordButton: { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.pale, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 10 },
    saveWordButtonDisabled: { opacity: 0.43 },
    saveWordText: { color: colors.purple, fontSize: compact ? 13 : 15, fontWeight: '800', textAlign: 'center', flexShrink: 1 },
    emptyState: { backgroundColor: colors.cream, borderRadius: 18, padding: compact ? 16 : 22, alignItems: 'center' },
    emptyTitle: { color: colors.ink, fontSize: 16, fontWeight: '800' },
    emptyBody: { color: colors.muted, fontSize: 13, marginTop: 6, textAlign: 'center' },
  });
}
