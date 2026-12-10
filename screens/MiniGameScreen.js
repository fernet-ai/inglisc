import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import MiniGameContainer from '../components/MiniGameContainer';
import { MiniGameIntro } from '../components/MiniGameUI';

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
      <MiniGameIntro
        theme={theme}
        eyebrow={preparerFinished ? 'LA MANCHE È PRONTA' : 'MENTRE ASPETTI'}
        title="Allena l’intuito."
        subtitle={preparerFinished ? 'Il paroliere ha finito, ma puoi completare il tentativo in corso. Al termine potrai proseguire.' : singleAttemptOnly ? 'Hai un solo tentativo da 60 secondi. Al termine passerai alla parola da indovinare.' : 'La parola è corretta? Scegli al volo e conquista un aiuto per la manche.'}
        rules={[
          { value: '+1', label: 'se indovini' },
          { value: '−2', label: 'se sbagli', negative: true },
          { value: '20', label: 'punti in 60s' },
        ]}
      />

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
    skipSection: { marginHorizontal: 18, marginTop: 10, gap: 6 },
    skipSectionCompact: { marginHorizontal: 8 },
    skipCopy: { color: theme.muted, fontSize: 12, textAlign: 'center' },
    skipButton: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: theme.pale, borderColor: theme.border, borderWidth: 1, borderRadius: 14, paddingHorizontal: 16 },
    skipButtonPressed: { opacity: 0.75 },
    skipButtonText: { color: theme.purple, fontSize: 14, fontWeight: '800' },
  });
}
