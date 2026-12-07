import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, PanResponder, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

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
};
const SWIPE_THRESHOLD = 85;
const { width: screenWidth } = Dimensions.get('window');

export default function MiniGameSwipe({
  cards,
  onGameEnd,
  onRetry,
  attemptNumber = 1,
  timeLimit = 60,
  targetScore = 20,
}) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(timeLimit);
  const [gameEnded, setGameEnded] = useState(false);
  const [won, setWon] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [answering, setAnswering] = useState(false);
  const panX = useRef(new Animated.Value(0)).current;
  const panY = useRef(new Animated.Value(0)).current;
  const scoreRef = useRef(0);
  const finishedRef = useRef(false);
  const answeringRef = useRef(false);
  const timerRef = useRef(null);
  const onGameEndRef = useRef(onGameEnd);
  const currentCardRef = useRef(null);
  onGameEndRef.current = onGameEnd;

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
    const nextScore = scoreRef.current + (isRight ? 2 : -1);
    scoreRef.current = nextScore;
    setScore(nextScore);
    setFeedback(isRight ? 'Esatto! +2' : 'Non proprio, −1');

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

      setCurrentIndex(index => (index + 1) % cards.length);
      setFeedback(null);
      panX.setValue(0);
      panY.setValue(0);
      answeringRef.current = false;
      setAnswering(false);
    });
  }, [cards.length, finishGame, panX, panY, targetScore]);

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
        <LinearGradient colors={won ? ['#5844C5', '#403A79'] : ['#FFF9F2', '#F8F6F0']} style={[styles.resultCard, !won && styles.resultCardLost]}>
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
            {won ? 'Il regalo ti aspetta nella prossima manche.' : 'Un altro minuto e puoi ancora conquistare il regalo.'}
          </Text>
          {!won && <Pressable accessibilityRole="button" onPress={onRetry} style={styles.retryButton}><Text style={styles.retryButtonText}>Riprova subito</Text></Pressable>}
        </LinearGradient>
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
        <Animated.View {...(Platform.OS === 'web' ? {} : panResponder.panHandlers)} style={[styles.card, { transform: [{ translateX: panX }, { translateY: panY }, { rotate }] }]}>
          <LinearGradient colors={['#FFFFFF', '#FBFAFF']} style={styles.cardGradient}>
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
            <View style={styles.cardBottom}><Text style={styles.cardBottomText}>+2 se giusta</Text><View style={styles.cardBottomDot} /><Text style={styles.cardBottomText}>−1 se sbagli</Text></View>
          </LinearGradient>
        </Animated.View>
      </View>

      <Text style={[styles.feedback, feedback && (feedback.startsWith('Esatto') ? styles.feedbackGood : styles.feedbackBad)]}>
        {feedback || 'Decidi con un tocco oppure scorri la carta'}
      </Text>
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" accessibilityLabel="No, non è corretta" disabled={answering} onPress={() => answer(false)} style={({ pressed }) => [styles.answerButton, styles.noButton, pressed && styles.buttonPressed]}>
          <Text style={styles.noIcon}>×</Text><Text style={styles.noButtonText}>NO</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Sì, è corretta" disabled={answering} onPress={() => answer(true)} style={({ pressed }) => [styles.answerButton, styles.yesButton, pressed && styles.buttonPressed]}>
          <Text style={styles.yesIcon}>✓</Text><Text style={styles.yesButtonText}>SÌ, CORRETTA</Text>
        </Pressable>
      </View>
      <Text style={styles.footerHint}>Sul telefono puoi anche scorrere la carta ↔</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 18, paddingTop: 16, paddingBottom: 20 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  eyebrow: { color: COLORS.purple, fontSize: 11, letterSpacing: 1.5, fontWeight: '800' },
  promptSmall: { color: COLORS.ink, fontSize: 16, fontWeight: '700', marginTop: 4 },
  timerBadge: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: COLORS.white, borderColor: COLORS.border, borderWidth: 1, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8 },
  timerBadgeUrgent: { backgroundColor: COLORS.coral, borderColor: '#F0BDB1' },
  timerDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#57A579' },
  timerDotUrgent: { backgroundColor: '#C45A4A' },
  timerText: { color: COLORS.ink, fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'] },
  timerTextUrgent: { color: COLORS.coralInk },
  scoreRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 7 },
  scoreLabel: { color: COLORS.muted, fontSize: 13, fontWeight: '600' },
  scoreText: { color: COLORS.purple, fontSize: 20, fontWeight: '900', fontVariant: ['tabular-nums'] },
  scoreTarget: { color: COLORS.muted, fontSize: 13, fontWeight: '600' },
  progressTrack: { height: 7, backgroundColor: '#E7E4EF', borderRadius: 5, overflow: 'hidden', marginBottom: 18 },
  progressFill: { height: '100%', backgroundColor: COLORS.purple, borderRadius: 5 },
  cardStage: { minHeight: 300, position: 'relative', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 7, paddingBottom: 8 },
  cardShadow: { position: 'absolute', top: 12, left: 17, right: 3, bottom: 0, borderRadius: 24, backgroundColor: '#D9D4EB', transform: [{ rotate: '2deg' }] },
  card: { width: '100%', maxWidth: 500, minHeight: 292, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: '#E8E4F0', shadowColor: '#39305F', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.12, shadowRadius: 18, elevation: 5 },
  cardGradient: { minHeight: 292, paddingHorizontal: 22, paddingTop: 21, paddingBottom: 17, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  cardDecorTop: { position: 'absolute', width: 180, height: 180, borderRadius: 100, backgroundColor: '#F1EEFF', top: -118, right: -56 },
  cardKicker: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: COLORS.pale, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 20, marginBottom: 12 },
  cardKickerDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.purple },
  cardKickerText: { color: COLORS.purple, fontSize: 9, fontWeight: '900', letterSpacing: 1.15 },
  cardQuestion: { color: COLORS.muted, fontSize: 13, fontWeight: '600', marginBottom: 14, textAlign: 'center' },
  wordBlock: { alignItems: 'center', maxWidth: '100%' },
  wordLabel: { color: '#9291A6', fontSize: 9, fontWeight: '800', letterSpacing: 1.6, marginBottom: 5 },
  prompt: { color: COLORS.ink, fontSize: 28, lineHeight: 34, fontWeight: '900', textAlign: 'center' },
  wordDivider: { flexDirection: 'row', alignItems: 'center', width: '72%', gap: 10, marginVertical: 13 },
  dividerLine: { height: 1, backgroundColor: '#E9E6F0', flex: 1 },
  dividerSpark: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#FFF2C8', alignItems: 'center', justifyContent: 'center' },
  sparkText: { color: '#B38A25', fontSize: 12 },
  translationPill: { width: '100%', maxWidth: 360, backgroundColor: '#F7F6FA', borderColor: '#EAE7F0', borderWidth: 1, borderRadius: 14, minHeight: 48, paddingVertical: 10, paddingHorizontal: 15, justifyContent: 'center', alignItems: 'center' },
  option: { color: COLORS.ink, fontSize: 20, lineHeight: 26, fontWeight: '750', textAlign: 'center' },
  cardBottom: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 },
  cardBottomText: { color: COLORS.muted, fontSize: 10, fontWeight: '600' },
  cardBottomDot: { width: 3, height: 3, borderRadius: 2, backgroundColor: '#B7B4C4' },
  feedback: { color: COLORS.muted, fontSize: 12, textAlign: 'center', fontWeight: '600', minHeight: 24, paddingTop: 5 },
  feedbackGood: { color: COLORS.greenInk },
  feedbackBad: { color: COLORS.coralInk },
  actions: { flexDirection: 'row', gap: 12, marginTop: 5 },
  answerButton: { minHeight: 52, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 15, borderWidth: 1.5 },
  noButton: { flex: 0.8, backgroundColor: COLORS.white, borderColor: '#E8C8C0' },
  yesButton: { flex: 1.2, backgroundColor: COLORS.purple, borderColor: COLORS.purple },
  buttonPressed: { opacity: 0.82, transform: [{ scale: 0.98 }] },
  noIcon: { color: COLORS.coralInk, fontSize: 24, lineHeight: 26, fontWeight: '500' },
  noButtonText: { color: COLORS.coralInk, fontSize: 13, fontWeight: '900', letterSpacing: 0.6 },
  yesIcon: { color: COLORS.white, fontSize: 18, fontWeight: '800' },
  yesButtonText: { color: COLORS.white, fontSize: 13, fontWeight: '900', letterSpacing: 0.45 },
  footerHint: { color: '#89889B', fontSize: 10, textAlign: 'center', marginTop: 11 },
  resultWrap: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 18, paddingVertical: 14 },
  resultCard: { minHeight: 340, borderRadius: 24, padding: 26, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  resultCardLost: { borderColor: '#E9E2D6', shadowColor: '#39305F', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.08, shadowRadius: 14, elevation: 3 },
  resultIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  resultIconWon: { backgroundColor: 'rgba(255,255,255,0.18)' },
  resultIconLost: { backgroundColor: '#FFF0D7' },
  resultIconText: { fontSize: 25, color: '#B38A25', fontWeight: '800' },
  resultEyebrow: { color: '#DED8FF', fontSize: 10, letterSpacing: 1.6, fontWeight: '900' },
  resultTitle: { color: COLORS.ink, fontSize: 26, fontWeight: '900', marginTop: 7 },
  resultLightText: { color: COLORS.white },
  resultScore: { color: COLORS.purple, fontSize: 44, fontWeight: '900', marginTop: 13, fontVariant: ['tabular-nums'] },
  resultTarget: { fontSize: 15, fontWeight: '700' },
  resultProgressTrack: { height: 7, width: '100%', maxWidth: 320, borderRadius: 4, backgroundColor: '#E7E4EF', marginTop: 8, overflow: 'hidden' },
  resultProgressTrackWon: { backgroundColor: 'rgba(255,255,255,0.24)' },
  resultProgress: { height: '100%', backgroundColor: COLORS.purple, borderRadius: 4 },
  resultProgressWon: { backgroundColor: COLORS.yellow },
  resultCopy: { color: COLORS.muted, textAlign: 'center', fontSize: 13, lineHeight: 19, marginTop: 15, maxWidth: 300 },
  retryButton: { backgroundColor: COLORS.purple, borderRadius: 14, paddingHorizontal: 22, paddingVertical: 13, marginTop: 19 },
  retryButtonText: { color: COLORS.white, fontSize: 13, fontWeight: '800' },
  emptyState: { backgroundColor: COLORS.cream, borderRadius: 18, padding: 22, alignItems: 'center' },
  emptyTitle: { color: COLORS.ink, fontSize: 16, fontWeight: '800' },
  emptyBody: { color: COLORS.muted, fontSize: 13, marginTop: 6, textAlign: 'center' },
});
