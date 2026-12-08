import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import MiniGameContainer from '../components/MiniGameContainer';

const DEFAULT_THEME = { ink: '#202340', muted: '#626681', purple: '#5844C5', pale: '#EDE9FF', cream: '#F8F6F0', yellow: '#FFDF78', heroAccent: '#FFDF78', white: '#FFFFFF', border: '#DFDDE8', edge: '#EEECF2', success: '#39845B', errorInk: '#7B2D23' };

export default function MiniGameScreen({ snapshot, onGameComplete, onContinue, onSkip, memoWords, onSaveWord, singleAttemptOnly = false, preparerFinished = false, theme = DEFAULT_THEME }) {
  const [won, setWon] = useState(false);
  const [singleAttemptFinished, setSingleAttemptFinished] = useState(false);
  const { width } = useWindowDimensions();
  const compact = width < 380;
  const styles = useMemo(() => createStyles(theme), [theme]);
  const isWordmaster = snapshot?.round?.wordmasterId === snapshot?.me;
  if (isWordmaster) return null;

  return (
    <View style={styles.screen}>
      <LinearGradient colors={[theme.white, theme.cream]} style={[styles.intro, compact && styles.introCompact]}>
        <View style={styles.introTop}>
          <View style={styles.sparkle}><Text style={styles.sparkleText}>✦</Text></View>
          <Text style={styles.kicker}>{preparerFinished ? 'LA MANCHE È PRONTA' : 'MENTRE ASPETTI'}</Text>
        </View>
        <Text style={styles.title}>Allena l’intuito.</Text>
        <Text style={styles.subtitle}>{preparerFinished ? 'Il paroliere ha finito, ma puoi completare il tentativo in corso. Al termine potrai proseguire.' : singleAttemptOnly ? 'Hai un solo tentativo da 60 secondi. Al termine passerai alla parola da indovinare.' : 'La parola è corretta? Scegli al volo e conquista un aiuto per la manche.'}</Text>
        <View style={[styles.rules, compact && styles.rulesCompact]}>
          <View style={styles.rule}><Text style={styles.rulePoint}>+1</Text><Text style={styles.ruleText}>se indovini</Text></View>
          {!compact && <View style={styles.ruleDivider} />}
          <View style={styles.rule}><Text style={styles.rulePointMinus}>−2</Text><Text style={styles.ruleText}>se sbagli</Text></View>
          {!compact && <View style={styles.ruleDivider} />}
          <View style={styles.rule}><Text style={styles.rulePoint}>20</Text><Text style={styles.ruleText}>punti in 60s</Text></View>
        </View>
      </LinearGradient>

      {onSkip && !won && !(singleAttemptOnly && singleAttemptFinished) && <View style={[styles.skipSection, compact && styles.skipSectionCompact]}>
        <Text style={styles.skipCopy}>Se salti, rinunci al vantaggio di questa manche.</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Salta la sfida senza ottenere il vantaggio" onPress={onSkip} style={({ pressed }) => [styles.skipButton, pressed && styles.skipButtonPressed]}>
          <MaterialCommunityIcons name="skip-forward-outline" size={20} color={theme.purple} />
          <Text style={styles.skipButtonText}>Salta la sfida</Text>
        </Pressable>
      </View>}
      <MiniGameContainer
        theme={theme}
        memoWords={memoWords}
        onSaveWord={onSaveWord}
        onGameComplete={(won, score, attempt) => {
          if (singleAttemptOnly) setSingleAttemptFinished(true);
          if (won) {
            setWon(true);
            onGameComplete?.(true, score, attempt);
          }
        }}
        onContinue={singleAttemptOnly ? onContinue : undefined}
        timePerAttempt={60}
        targetScore={20}
        allowRetry={!singleAttemptOnly}
      />
    </View>
  );
}

function createStyles(theme) {
  return StyleSheet.create({
    screen: { width: '100%', minWidth: 0, alignSelf: 'center', maxWidth: 720, paddingBottom: 10 },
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
    skipSection: { marginHorizontal: 18, marginTop: 10, gap: 6 },
    skipSectionCompact: { marginHorizontal: 8 },
    skipCopy: { color: theme.muted, fontSize: 12, textAlign: 'center' },
    skipButton: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: theme.pale, borderColor: theme.border, borderWidth: 1, borderRadius: 14, paddingHorizontal: 16 },
    skipButtonPressed: { opacity: 0.75 },
    skipButtonText: { color: theme.purple, fontSize: 14, fontWeight: '800' },
    rule: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
    rulePoint: { color: theme.purple, fontSize: 12, fontWeight: '900' },
    rulePointMinus: { color: theme.errorInk, fontSize: 12, fontWeight: '900' },
    ruleText: { color: theme.muted, fontSize: 10, fontWeight: '600' },
    ruleDivider: { width: 1, height: 14, backgroundColor: theme.border },
  });
}
