import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { calculatePoints } from '../services/miniGameService';
import { getMiniGameColors, MiniGameAnswerButtons, MiniGameQuestionCard, MiniGameTimer, MiniGameWordRecap } from './MiniGameUI';

const COLORS = getMiniGameColors();
const SWIPE_THRESHOLD = 85;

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
  const colors = useMemo(() => getMiniGameColors(theme), [theme]);
  const styles = useMemo(() => createStyles(colors, compact), [colors, compact]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(timeLimit);
  const [gameEnded, setGameEnded] = useState(false);
  const [won, setWon] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [fxFeedback, setFxFeedback] = useState(null);
  const fxCounter = useRef(0);
  const [answering, setAnswering] = useState(false);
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
    setFxFeedback({ kind: isRight ? 'correct' : 'wrong', points, key: ++fxCounter.current });

    const direction = saidCorrect ? 1 : -1;
    Animated.sequence([
      Animated.delay(isRight ? 230 : 420),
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
      ]),
    ]).start(() => {
      if (nextScore >= targetScore) {
        finishGame(true, nextScore);
        return;
      }

      if (currentIndex + 1 >= cards.length) {
        finishGame(false, nextScore);
        return;
      }
      panX.setValue(0);
      panY.setValue(0);
      setCurrentIndex(currentIndex + 1);
      setFeedback(null);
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
        <MiniGameWordRecap theme={colors} label="Minigioco" words={seenWords} memoWords={memoWords} onSaveWord={onSaveWord} />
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
        <MiniGameTimer theme={colors} seconds={timeLeft} />
      </View>

      <View style={styles.scoreRow}>
        <Text style={styles.scoreLabel}>Punti</Text>
        <Text style={styles.scoreText}>{score}<Text style={styles.scoreTarget}> / {targetScore}</Text></Text>
      </View>
      <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${progress * 100}%` }]} /></View>

      <MiniGameQuestionCard
        theme={colors}
        card={card}
        feedback={fxFeedback}
        gestureProps={Platform.OS === 'web' ? {
            onTouchStart: handleTouchStart,
            onTouchMove: handleTouchMove,
            onTouchEnd: handleTouchEnd,
            onTouchCancel: resetTouchSwipe,
          } : panResponder.panHandlers}
        animatedStyle={{ transform: [{ translateX: panX }, { translateY: panY }, { rotate }] }}
      />

      <Text style={[styles.feedback, feedback && (feedback.startsWith('Esatto') ? styles.feedbackGood : styles.feedbackBad)]}>
        {feedback || 'Scegli Sì o No'}
      </Text>
      <MiniGameAnswerButtons theme={colors} onAnswer={answer} disabled={answering} />
    </View>
  );
}

function createStyles(colors, compact) {
  return StyleSheet.create({
    container: { width: '100%', minWidth: 0, maxWidth: 560, alignSelf: 'center', paddingHorizontal: compact ? 12 : 18, paddingTop: 16, paddingBottom: 20 },
    topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 16 },
    eyebrow: { color: colors.purple, fontSize: 11, letterSpacing: 1.5, fontWeight: '800' },
    promptSmall: { color: colors.ink, fontSize: compact ? 14 : 16, fontWeight: '700', marginTop: 4 },
    scoreRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 7 },
    scoreLabel: { color: colors.muted, fontSize: 13, fontWeight: '600' },
    scoreText: { color: colors.purple, fontSize: 20, fontWeight: '900', fontVariant: ['tabular-nums'] },
    scoreTarget: { color: colors.muted, fontSize: 13, fontWeight: '600' },
    progressTrack: { height: 7, backgroundColor: colors.border, borderRadius: 5, overflow: 'hidden', marginBottom: 18 },
    progressFill: { height: '100%', backgroundColor: colors.primary, borderRadius: 5 },
    feedback: { color: colors.muted, fontSize: 12, textAlign: 'center', fontWeight: '600', minHeight: 24, paddingTop: 5 },
    feedbackGood: { color: colors.success },
    feedbackBad: { color: colors.errorInk },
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
    emptyState: { backgroundColor: colors.cream, borderRadius: 18, padding: compact ? 16 : 22, alignItems: 'center' },
    emptyTitle: { color: colors.ink, fontSize: 16, fontWeight: '800' },
    emptyBody: { color: colors.muted, fontSize: 13, marginTop: 6, textAlign: 'center' },
  });
}
