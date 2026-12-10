import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { getMiniGameColors } from './MiniGameUI';

const GOLD = '#F59E0B';

// Live race between the tied players: animated bars, score pops and a "who is winning" banner.
export default function TieBreakRace({ theme, scores, me, seconds }) {
  const colors = useMemo(() => getMiniGameColors(theme), [theme]);
  const top = Math.max(...scores.map(entry => entry.score));
  const leaders = scores.filter(entry => entry.score === top);
  const leader = leaders.length === 1 ? leaders[0] : null;
  const second = [...scores].map(entry => entry.score).sort((a, b) => b - a)[1];
  const margin = leader && second !== undefined ? leader.score - second : 0;
  const scale = Math.max(5, top);
  const urgent = !!leader && seconds <= 15 && seconds > 0;

  return (
    <View style={styles.wrap}>
      <LeaderBanner colors={colors} leader={leader} isMe={leader?.playerId === me} urgent={urgent} margin={margin} tied={!leader} />
      <View style={styles.rows}>
        {scores.map(entry => (
          <RaceRow key={entry.playerId} colors={colors} entry={entry} mine={entry.playerId === me} leading={leader?.playerId === entry.playerId} scale={scale} />
        ))}
      </View>
    </View>
  );
}

function LeaderBanner({ colors, leader, isMe, urgent, margin, tied }) {
  const pop = useRef(new Animated.Value(1)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const bannerKey = `${leader?.playerId || 'tie'}-${urgent}`;

  useEffect(() => {
    pop.setValue(0);
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 110, useNativeDriver: false }).start();
  }, [bannerKey]);

  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: urgent ? 380 : 800, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
      Animated.timing(pulse, { toValue: 0, duration: urgent ? 380 : 800, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [urgent]);

  let icon = '⚖️', text = 'Parità! Chi la spunta?', bg = colors.pale, ink = colors.purple, border = colors.border;
  if (leader) {
    icon = urgent ? '🔥' : '👑';
    text = urgent ? `${leader.nickname}${isMe ? ' (tu)' : ''} sta per vincere!` : `${leader.nickname}${isMe ? ' (tu)' : ''} è in testa!`;
    bg = urgent ? '#FFE3D0' : '#FFF1BF';
    ink = urgent ? '#9A3412' : '#6B4E00';
    border = urgent ? '#F97316' : GOLD;
  }

  return (
    <Animated.View style={[styles.banner, { backgroundColor: bg, borderColor: border, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }, { rotate: pop.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['-3deg', '2deg', '0deg'] }) }] }]}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: border, opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0, urgent ? 0.22 : 0.12] }) }]} />
      <Animated.Text style={[styles.bannerIcon, { transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, urgent ? 1.3 : 1.15] }) }] }]}>{icon}</Animated.Text>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={2} style={[styles.bannerText, { color: ink }]}>{text}</Text>
        {!!leader && <Text style={[styles.bannerSub, { color: ink }]}>{`${leader.score} pt · ${margin > 0 ? `+${margin} sul secondo` : 'in vantaggio'}`}</Text>}
      </View>
    </Animated.View>
  );
}

function RaceRow({ colors, entry, mine, leading, scale }) {
  const initial = Math.max(0, entry.score) / scale;
  const width = useRef(new Animated.Value(initial)).current;
  const bump = useRef(new Animated.Value(0)).current;
  const delta = useRef(new Animated.Value(1)).current;
  const crown = useRef(new Animated.Value(0)).current;
  const lastScore = useRef(entry.score);
  const [change, setChange] = useState(0);

  useEffect(() => {
    Animated.spring(width, { toValue: Math.max(0, entry.score) / scale, friction: 7, tension: 60, useNativeDriver: false }).start();
    if (entry.score !== lastScore.current) {
      setChange(entry.score - lastScore.current);
      bump.setValue(0);
      delta.setValue(0);
      Animated.parallel([
        Animated.timing(bump, { toValue: 1, duration: 520, useNativeDriver: false }),
        Animated.timing(delta, { toValue: 1, duration: 900, useNativeDriver: false }),
      ]).start();
      lastScore.current = entry.score;
    }
  }, [entry.score, scale]);

  useEffect(() => {
    if (!leading) return undefined;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(crown, { toValue: 1, duration: 650, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
      Animated.timing(crown, { toValue: 0, duration: 650, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [leading]);

  const up = change > 0;
  const tint = up ? '#2FBF71' : '#E5484D';
  const scoreScale = bump.interpolate({ inputRange: [0, 0.25, 1], outputRange: [1, 1.6, 1] });
  const scoreColor = bump.interpolate({ inputRange: [0, 0.2, 1], outputRange: [tint, tint, colors.purple] });
  const initialLetter = String(entry.nickname || '?').trim().charAt(0).toLocaleUpperCase();

  return (
    <View style={[styles.row, { backgroundColor: mine ? colors.pale : colors.field, borderColor: leading ? GOLD : mine ? colors.purple : colors.border }, leading && styles.rowLeading]}>
      <View style={styles.rowTop}>
        <View style={[styles.avatar, { backgroundColor: leading ? '#FFDF78' : colors.white, borderColor: leading ? GOLD : colors.border }]}>
          <Text style={[styles.avatarText, { color: leading ? '#3A2A00' : colors.purple }]}>{initialLetter}</Text>
          {leading && <Animated.Text style={[styles.crown, { transform: [{ translateY: crown.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) }, { rotate: crown.interpolate({ inputRange: [0, 1], outputRange: ['-12deg', '12deg'] }) }] }]}>👑</Animated.Text>}
        </View>
        <Text numberOfLines={1} style={[styles.name, { color: colors.ink }]}>{entry.nickname}{mine ? ' (tu)' : ''}</Text>
        <View style={styles.scoreBox}>
          <Animated.Text style={[styles.score, { color: scoreColor, transform: [{ scale: scoreScale }] }]}>{entry.score}</Animated.Text>
          {change !== 0 && (
            <Animated.Text pointerEvents="none" style={[styles.delta, { color: tint, opacity: delta.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 1, 0] }), transform: [{ translateY: delta.interpolate({ inputRange: [0, 1], outputRange: [6, -26] }) }] }]}>{change > 0 ? `+${change}` : change}</Animated.Text>
          )}
        </View>
      </View>
      <View style={[styles.track, { backgroundColor: colors.white, borderColor: colors.border }]}>
        <Animated.View style={[styles.fill, { backgroundColor: leading ? GOLD : colors.primary, width: width.interpolate({ inputRange: [0, 1], outputRange: ['3%', '100%'], extrapolate: 'clamp' }) }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 2, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 14, overflow: 'hidden' },
  bannerIcon: { fontSize: 30 },
  bannerText: { fontSize: 17, fontWeight: '900' },
  bannerSub: { fontSize: 12, fontWeight: '700', opacity: 0.8, marginTop: 1 },
  rows: { gap: 10 },
  row: { borderWidth: 1.5, borderRadius: 16, padding: 12, gap: 10 },
  rowLeading: { shadowColor: GOLD, shadowOpacity: 0.45, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 5 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 38, height: 38, borderRadius: 19, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 16, fontWeight: '900' },
  crown: { position: 'absolute', top: -17, fontSize: 18 },
  name: { flex: 1, fontSize: 15, fontWeight: '800' },
  scoreBox: { minWidth: 44, alignItems: 'flex-end', justifyContent: 'center' },
  score: { fontSize: 24, fontWeight: '900' },
  delta: { position: 'absolute', right: 0, top: -4, fontSize: 15, fontWeight: '900' },
  track: { height: 12, borderRadius: 6, overflow: 'hidden', borderWidth: 1 },
  fill: { height: '100%', borderRadius: 6 },
});
