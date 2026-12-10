import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const DEFAULT_COLORS = {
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
};

export function getMiniGameColors(theme = DEFAULT_COLORS) {
  return {
    ...DEFAULT_COLORS,
    ...theme,
    primary: theme.primary || theme.purple || DEFAULT_COLORS.primary,
    onPrimary: theme.onPrimary || DEFAULT_COLORS.onPrimary,
    accentDeep: theme.accentDeep || DEFAULT_COLORS.accentDeep,
    greenInk: theme.success || DEFAULT_COLORS.greenInk,
    coralInk: theme.errorInk || DEFAULT_COLORS.coralInk,
    edge: theme.edge || theme.border || DEFAULT_COLORS.edge,
    divider: theme.divider || theme.border || DEFAULT_COLORS.divider,
  };
}

export function MiniGameIntro({ theme, eyebrow, title, subtitle, rules }) {
  const { width } = useWindowDimensions();
  const compact = width < 380;
  const styles = useMemo(() => createIntroStyles(theme), [theme]);

  return (
    <LinearGradient colors={[theme.white, theme.cream]} style={[styles.intro, compact && styles.introCompact]}>
      <View style={styles.introTop}>
        <View style={styles.sparkle}><Text style={styles.sparkleText}>✦</Text></View>
        <Text style={styles.kicker}>{eyebrow}</Text>
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
      <View style={[styles.rules, compact && styles.rulesCompact]}>
        {rules.map((rule, index) => (
          <React.Fragment key={`${rule.value}-${rule.label}`}>
            {index > 0 && !compact && <View style={styles.ruleDivider} />}
            <View style={styles.rule}>
              <Text style={[styles.rulePoint, rule.negative && styles.rulePointMinus]}>{rule.value}</Text>
              <Text style={styles.ruleText}>{rule.label}</Text>
            </View>
          </React.Fragment>
        ))}
      </View>
    </LinearGradient>
  );
}

export function MiniGameTimer({ theme, seconds }) {
  const colors = useMemo(() => getMiniGameColors(theme), [theme]);
  const styles = useMemo(() => createTimerStyles(colors), [colors]);
  const urgent = seconds <= 10;

  return (
    <View accessibilityLiveRegion="polite" style={[styles.timerBadge, urgent && styles.timerBadgeUrgent]}>
      <View style={[styles.timerDot, urgent && styles.timerDotUrgent]} />
      <Text style={[styles.timerText, urgent && styles.timerTextUrgent]}>{seconds}s</Text>
    </View>
  );
}

export function MiniGameQuestionCard({ theme, card, gestureProps, animatedStyle, feedback, fast = false }) {
  const { width } = useWindowDimensions();
  const compact = width < 380;
  const colors = useMemo(() => getMiniGameColors(theme), [theme]);
  const styles = useMemo(() => createQuestionStyles(colors, compact), [colors, compact]);
  const fx = useRef(new Animated.Value(1)).current;
  const useNative = Platform.OS !== 'web';

  useEffect(() => {
    if (!feedback) return;
    fx.setValue(0);
    Animated.timing(fx, { toValue: 1, duration: fast ? 480 : feedback.kind === 'wrong' ? 900 : 800, useNativeDriver: useNative }).start();
  }, [feedback?.key]);

  const shake = feedback?.kind === 'wrong'
    ? [{ translateX: fx.interpolate({ inputRange: [0, 0.06, 0.14, 0.22, 0.3, 0.38, 0.46, 0.56, 1], outputRange: [0, -16, 15, -12, 10, -7, 5, -2, 0] }) }, { rotate: fx.interpolate({ inputRange: [0, 0.06, 0.14, 0.22, 0.3, 0.4, 1], outputRange: ['0deg', '-2.4deg', '2.2deg', '-1.6deg', '1deg', '0deg', '0deg'] }) }]
    : feedback?.kind === 'correct'
      ? [{ scale: fx.interpolate({ inputRange: [0, 0.18, 0.4, 1], outputRange: [1, 1.045, 0.99, 1] }) }]
      : undefined;

  return (
    <Animated.View style={[styles.cardStage, shake && { transform: shake }]}>
      <View pointerEvents="none" style={styles.cardShadow} />
      <Animated.View
        {...gestureProps}
        style={[styles.card, Platform.OS === 'web' && styles.webSwipeCard, animatedStyle]}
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
      {feedback && <MiniGameFeedbackFx key={feedback.key} colors={colors} kind={feedback.kind} points={feedback.points} fx={fx} compact={compact} />}
    </Animated.View>
  );
}

function getShakeTransform(fx, kind) {
  if (kind === 'wrong') {
    return [
      { translateX: fx.interpolate({ inputRange: [0, 0.06, 0.14, 0.22, 0.3, 0.38, 0.46, 0.56, 1], outputRange: [0, -16, 15, -12, 10, -7, 5, -2, 0] }) },
      { rotate: fx.interpolate({ inputRange: [0, 0.06, 0.14, 0.22, 0.3, 0.4, 1], outputRange: ['0deg', '-2.4deg', '2.2deg', '-1.6deg', '1deg', '0deg', '0deg'] }) },
    ];
  }
  if (kind === 'correct') return [{ scale: fx.interpolate({ inputRange: [0, 0.18, 0.4, 1], outputRange: [1, 1.045, 0.99, 1] }) }];
  return undefined;
}

// Wraps any content with the same shake / green-red burst used by the mini-game cards.
export function MiniGameFeedbackFrame({ theme, feedback, radius = 12, style, children }) {
  const { width } = useWindowDimensions();
  const colors = useMemo(() => getMiniGameColors(theme), [theme]);
  const fx = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!feedback) return;
    fx.setValue(0);
    Animated.timing(fx, { toValue: 1, duration: feedback.kind === 'wrong' ? 900 : 800, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [feedback?.key]);
  const shake = getShakeTransform(fx, feedback?.kind);
  return (
    <Animated.View style={[style, shake && { transform: shake }]}>
      {children}
      {feedback && <MiniGameFeedbackFx key={feedback.key} colors={colors} kind={feedback.kind} points={feedback.points} fx={fx} compact={width < 380} inset={{ left: 0, right: 0, bottom: 0 }} radius={radius} showFlash={false} />}
    </Animated.View>
  );
}

const PARTICLES = Array.from({ length: 14 }, (_, index) => {
  const angle = (index / 14) * Math.PI * 2 + (index % 2) * 0.22;
  const distance = 95 + (index % 3) * 38;
  return { dx: Math.cos(angle) * distance, dy: Math.sin(angle) * distance * 0.75, size: 7 + (index % 3) * 3, spin: index % 2 ? '200deg' : '-200deg' };
});

function MiniGameFeedbackFx({ colors, kind, points, fx, compact, inset = { left: 7, right: 7, bottom: 8 }, radius = 24, showFlash = true }) {
  const good = kind === 'correct';
  const tint = good ? '#2FBF71' : '#E5484D';
  const tintSoft = good ? 'rgba(47,191,113,0.34)' : 'rgba(229,72,77,0.38)';
  const palette = good ? ['#2FBF71', '#FFDF78', '#7BE0A3', '#FFFFFF', '#5844C5'] : ['#E5484D', '#FF8A80', '#8E3D32', '#FFB4A8'];
  const fill = { position: 'absolute', top: 0, left: inset.left, right: inset.right, bottom: inset.bottom, alignItems: 'center', justifyContent: 'center', overflow: 'visible' };
  const flash = fx.interpolate({ inputRange: [0, 0.12, 0.55, 1], outputRange: [0, 1, 0.5, 0] });
  const badgeScale = fx.interpolate({ inputRange: [0, 0.16, 0.3, 0.7, 1], outputRange: [0.2, 1.35, 1, 1, 0.6] });
  const badgeOpacity = fx.interpolate({ inputRange: [0, 0.08, 0.7, 1], outputRange: [0, 1, 1, 0] });
  const riseY = fx.interpolate({ inputRange: [0, 1], outputRange: [10, -70] });
  const riseOpacity = fx.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 1, 0] });
  const burst = fx.interpolate({ inputRange: [0, 0.8], outputRange: [0, 1], extrapolate: 'clamp' });
  const particleOpacity = fx.interpolate({ inputRange: [0, 0.08, 0.6, 1], outputRange: [0, 1, 0.8, 0] });

  return (
    <View pointerEvents="none" style={fill}>
      {showFlash && <Animated.View style={{ position: 'absolute', width: '100%', maxWidth: 500, height: '100%', borderRadius: radius, borderWidth: 4, borderColor: tint, backgroundColor: tintSoft, opacity: flash }} />}
      {PARTICLES.map((particle, index) => (
        <Animated.View
          key={index}
          style={{
            position: 'absolute', width: particle.size, height: good ? particle.size : particle.size * 1.7, borderRadius: good ? particle.size / 2 : 2,
            backgroundColor: palette[index % palette.length], opacity: particleOpacity,
            transform: [
              { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, particle.dx] }) },
              { translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [0, good ? particle.dy - 20 : Math.abs(particle.dy) + 70] }) },
              { rotate: burst.interpolate({ inputRange: [0, 1], outputRange: ['0deg', particle.spin] }) },
            ],
          }}
        />
      ))}
      <Animated.View style={{ width: compact ? 74 : 88, height: compact ? 74 : 88, borderRadius: 44, backgroundColor: tint, alignItems: 'center', justifyContent: 'center', opacity: badgeOpacity, transform: [{ scale: badgeScale }], shadowColor: tint, shadowOpacity: 0.55, shadowRadius: 22, shadowOffset: { width: 0, height: 6 }, elevation: 10 }}>
        <MaterialCommunityIcons name={good ? 'check-bold' : 'close-thick'} size={compact ? 44 : 52} color="#FFFFFF" />
      </Animated.View>
      <Animated.Text style={{ position: 'absolute', bottom: compact ? 52 : 62, fontSize: 26, fontWeight: '900', color: tint, opacity: riseOpacity, transform: [{ translateY: riseY }], textShadowColor: 'rgba(255,255,255,0.9)', textShadowRadius: 6 }}>
        {points === undefined ? '' : points > 0 ? `+${points}` : points}
      </Animated.Text>
    </View>
  );
}

export function MiniGameAnswerButtons({ theme, onAnswer, disabled = false }) {
  const { width } = useWindowDimensions();
  const compact = width < 380;
  const colors = useMemo(() => getMiniGameColors(theme), [theme]);
  const styles = useMemo(() => createAnswerStyles(colors, compact), [colors, compact]);

  return (
    <View style={styles.actions}>
      <Pressable accessibilityRole="button" accessibilityLabel="No, non è corretta" disabled={disabled} onPress={() => onAnswer(false)} style={({ pressed }) => [styles.answerButton, styles.noButton, pressed && styles.buttonPressed]}>
        <Text style={styles.noIcon}>×</Text><Text style={styles.noButtonText}>NO</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Sì, è corretta" disabled={disabled} onPress={() => onAnswer(true)} style={({ pressed }) => [styles.answerButton, styles.yesButton, pressed && styles.buttonPressed]}>
        <Text style={styles.yesIcon}>✓</Text><Text style={styles.yesButtonText}>SÌ, CORRETTA</Text>
      </Pressable>
    </View>
  );
}

export function MiniGameWordRecap({ theme, words = [], memoWords = [], onSaveWord, title = 'Parole incontrate', label = '' }) {
  const { width } = useWindowDimensions();
  const compact = width < 380;
  const colors = useMemo(() => getMiniGameColors(theme), [theme]);
  const styles = useMemo(() => createWordRecapStyles(colors, compact), [colors, compact]);
  const [savedWords, setSavedWords] = useState({});
  const [savingWords, setSavingWords] = useState({});
  const savedMemoKeys = new Set(memoWords.map(getWordKey));
  const uniqueWords = words.filter((word, index) => words.findIndex(candidate => getWordKey(candidate) === getWordKey(word)) === index);

  const saveWord = async (word, key) => {
    if (savedWords[key] || savedMemoKeys.has(key) || savingWords[key] || !onSaveWord) return;
    setSavingWords(previous => ({ ...previous, [key]: true }));
    try {
      if (await onSaveWord(word)) setSavedWords(previous => ({ ...previous, [key]: true }));
    } finally {
      setSavingWords(previous => ({ ...previous, [key]: false }));
    }
  };

  if (!uniqueWords.length) return null;

  return (
    <View style={styles.wordsPanel}>
      <View style={styles.wordsHeader}>
        <Text style={styles.wordsTitle}>{title}</Text>
        <View style={styles.wordsCount}><Text style={styles.wordsCountText}>{uniqueWords.length}</Text></View>
      </View>
      <ScrollView style={styles.wordsList} contentContainerStyle={styles.wordsListContent} nestedScrollEnabled showsVerticalScrollIndicator={false}>
        {uniqueWords.map((word, index) => {
          const key = getWordKey(word);
          const isSaved = !!savedWords[key] || savedMemoKeys.has(key);
          const isSaving = !!savingWords[key];
          return (
            <View key={`${key}-${index}`} style={[styles.wordRow, index === uniqueWords.length - 1 && styles.wordRowLast]}>
              <View style={styles.wordCopy}>
                <Text numberOfLines={2} style={styles.wordPrompt}>{word.prompt} → {word.text}</Text>
                {!!label && <Text style={styles.wordLabel}>{label}</Text>}
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={isSaved ? `${word.prompt} già nel Memo` : `Salva ${word.prompt} nel Memo`}
                accessibilityState={{ disabled: isSaved || isSaving || !onSaveWord }}
                disabled={isSaved || isSaving || !onSaveWord}
                onPress={() => saveWord(word, key)}
                style={({ pressed }) => [styles.saveWordButton, pressed && styles.saveWordButtonPressed]}
              >
                <MaterialCommunityIcons name={isSaved ? 'bookmark-check' : isSaving ? 'progress-clock' : 'bookmark-plus-outline'} size={24} color={colors.purple} />
              </Pressable>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

function getWordKey(word) {
  const normalize = value => String(value || '').normalize('NFKC').trim().toLocaleLowerCase();
  return `${normalize(word?.prompt)}\u0000${normalize(word?.text)}`;
}

function createIntroStyles(theme) {
  return StyleSheet.create({
    intro: { marginHorizontal: 18, marginTop: 12, marginBottom: 3, paddingHorizontal: 20, paddingTop: 17, paddingBottom: 15, borderRadius: 19, borderWidth: 1, borderColor: theme.edge, minWidth: 0 },
    introCompact: { marginHorizontal: 8, paddingHorizontal: 14, paddingTop: 14, paddingBottom: 13 },
    introTop: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
    sparkle: { width: 23, height: 23, borderRadius: 12, backgroundColor: theme.yellow, alignItems: 'center', justifyContent: 'center' },
    sparkleText: { color: theme.ink, fontSize: 13, fontWeight: '800' },
    kicker: { color: theme.purple, fontSize: 10, fontWeight: '900', letterSpacing: 1.4, flexShrink: 1 },
    title: { color: theme.ink, fontSize: 24, lineHeight: 30, fontWeight: '900' },
    subtitle: { color: theme.muted, fontSize: 13, lineHeight: 19, marginTop: 3, maxWidth: 470 },
    rules: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 11, marginTop: 13, backgroundColor: theme.pale, borderRadius: 14, paddingVertical: 8, paddingHorizontal: 12 },
    rulesCompact: { alignSelf: 'stretch', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, paddingHorizontal: 9 },
    rule: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
    rulePoint: { color: theme.purple, fontSize: 12, fontWeight: '900' },
    rulePointMinus: { color: theme.errorInk, fontSize: 12, fontWeight: '900' },
    ruleText: { color: theme.muted, fontSize: 10, fontWeight: '600' },
    ruleDivider: { width: 1, height: 14, backgroundColor: theme.border },
  });
}

function createTimerStyles(colors) {
  return StyleSheet.create({
    timerBadge: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: colors.white, borderColor: colors.border, borderWidth: 1, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8 },
    timerBadgeUrgent: { backgroundColor: colors.coral, borderColor: colors.errorInk },
    timerDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.success },
    timerDotUrgent: { backgroundColor: colors.errorInk },
    timerText: { color: colors.ink, fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'] },
    timerTextUrgent: { color: colors.coralInk },
  });
}

function createQuestionStyles(colors, compact) {
  const cardHeight = compact ? 270 : 292;
  return StyleSheet.create({
    cardStage: { width: '100%', minHeight: compact ? 278 : 300, position: 'relative', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 7, paddingBottom: 8 },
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
  });
}

function createAnswerStyles(colors, compact) {
  return StyleSheet.create({
    actions: { width: '100%', maxWidth: 500, alignSelf: 'center', flexDirection: 'row', gap: compact ? 8 : 12, marginTop: 5 },
    answerButton: { minWidth: 0, minHeight: 52, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: compact ? 5 : 8, paddingHorizontal: compact ? 8 : 15, borderWidth: 1.5 },
    noButton: { flex: 0.8, backgroundColor: colors.white, borderColor: colors.coral },
    yesButton: { flex: 1.2, backgroundColor: colors.primary, borderColor: colors.primary },
    buttonPressed: { opacity: 0.82, transform: [{ scale: 0.98 }] },
    noIcon: { color: colors.coralInk, fontSize: 24, lineHeight: 26, fontWeight: '500' },
    noButtonText: { color: colors.coralInk, fontSize: compact ? 12 : 13, fontWeight: '900', letterSpacing: 0.6 },
    yesIcon: { color: colors.onPrimary, fontSize: 18, fontWeight: '800' },
    yesButtonText: { color: colors.onPrimary, fontSize: compact ? 11 : 13, fontWeight: '900', letterSpacing: 0.35 },
  });
}

function createWordRecapStyles(colors, compact) {
  return StyleSheet.create({
    wordsPanel: { width: '100%', minWidth: 0, maxWidth: 510, alignSelf: 'center', marginTop: 15, backgroundColor: colors.white, borderColor: colors.edge, borderWidth: 1, borderRadius: 20, padding: compact ? 12 : 16, shadowColor: '#292543', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.06, shadowRadius: 12, elevation: 2 },
    wordsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 },
    wordsTitle: { flex: 1, color: colors.ink, fontSize: 18, fontWeight: '800' },
    wordsCount: { minWidth: 28, height: 28, paddingHorizontal: 8, borderRadius: 10, backgroundColor: colors.pale, alignItems: 'center', justifyContent: 'center' },
    wordsCountText: { color: colors.purple, fontSize: 12, fontWeight: '900' },
    wordsList: { maxHeight: 280 },
    wordsListContent: {},
    wordRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderColor: colors.divider, paddingVertical: 10 },
    wordRowLast: { borderBottomWidth: 0 },
    wordCopy: { flex: 1, minWidth: 0, gap: 2 },
    wordPrompt: { color: colors.ink, fontSize: 15, lineHeight: 20, fontWeight: '800' },
    wordLabel: { color: colors.muted, fontSize: 13, lineHeight: 19 },
    saveWordButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
    saveWordButtonPressed: { opacity: 0.6 },
  });
}
