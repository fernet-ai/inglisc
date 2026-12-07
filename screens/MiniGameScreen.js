import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import MiniGameContainer from '../components/MiniGameContainer';

export default function MiniGameScreen({ snapshot, onGameComplete, onContinue, memoWords, onSaveWord, singleAttemptOnly = false }) {
  const isWordmaster = snapshot?.round?.wordmasterId === snapshot?.me;
  if (isWordmaster) return null;

  return (
    <View style={styles.screen}>
      <LinearGradient colors={['#FFFFFF', '#F8F6F0']} style={styles.intro}>
        <View style={styles.introTop}>
          <View style={styles.sparkle}><Text style={styles.sparkleText}>✦</Text></View>
          <Text style={styles.kicker}>MENTRE ASPETTI</Text>
        </View>
        <Text style={styles.title}>Allena l’intuito.</Text>
        <Text style={styles.subtitle}>{singleAttemptOnly ? 'Hai un solo tentativo da 60 secondi. Al termine passerai alla parola da indovinare.' : 'La parola è corretta? Scegli al volo e conquista un aiuto per la manche.'}</Text>
        <View style={styles.rules}>
          <View style={styles.rule}><Text style={styles.rulePoint}>+1</Text><Text style={styles.ruleText}>se indovini</Text></View>
          <View style={styles.ruleDivider} />
          <View style={styles.rule}><Text style={styles.rulePointMinus}>−2</Text><Text style={styles.ruleText}>se sbagli</Text></View>
          <View style={styles.ruleDivider} />
          <View style={styles.rule}><Text style={styles.rulePoint}>20</Text><Text style={styles.ruleText}>punti in 60s</Text></View>
        </View>
      </LinearGradient>

      <MiniGameContainer
        memoWords={memoWords}
        onSaveWord={onSaveWord}
        onGameComplete={(won, score, attempt) => {
          if (won) onGameComplete?.(true, score, attempt);
        }}
        onContinue={singleAttemptOnly ? onContinue : undefined}
        timePerAttempt={60}
        targetScore={20}
        allowRetry={!singleAttemptOnly}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { width: '100%', alignSelf: 'center', maxWidth: 720, paddingBottom: 10 },
  intro: { marginHorizontal: 18, marginTop: 12, marginBottom: 3, paddingHorizontal: 20, paddingTop: 17, paddingBottom: 15, borderRadius: 19, borderWidth: 1, borderColor: '#E8E4F0' },
  introTop: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  sparkle: { width: 23, height: 23, borderRadius: 12, backgroundColor: '#FFF2C8', alignItems: 'center', justifyContent: 'center' },
  sparkleText: { color: '#A27B19', fontSize: 13, fontWeight: '800' },
  kicker: { color: '#5844C5', fontSize: 10, fontWeight: '900', letterSpacing: 1.4 },
  title: { color: '#202340', fontSize: 24, lineHeight: 30, fontWeight: '900' },
  subtitle: { color: '#626681', fontSize: 13, lineHeight: 19, marginTop: 3, maxWidth: 470 },
  rules: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 11, marginTop: 13, backgroundColor: '#F4F2FA', borderRadius: 14, paddingVertical: 8, paddingHorizontal: 12 },
  rule: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  rulePoint: { color: '#5844C5', fontSize: 12, fontWeight: '900' },
  rulePointMinus: { color: '#A65C4D', fontSize: 12, fontWeight: '900' },
  ruleText: { color: '#626681', fontSize: 10, fontWeight: '600' },
  ruleDivider: { width: 1, height: 14, backgroundColor: '#DAD7E4' },
});
