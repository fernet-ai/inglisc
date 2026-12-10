import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';

const COLORS = ['#FFDF78', '#5844C5', '#2FBF71', '#FF8A80', '#7BC8FF', '#FFFFFF', '#F59E0B'];

// One-shot confetti rain plus a bouncing champion banner, shown to the winner of the game.
export default function ChampionCelebration({ height = 420, title = 'Sei il campione!', subtitle = 'Primo in classifica' }) {
  const fall = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0)).current;

  const pieces = useMemo(() => Array.from({ length: 34 }, (_, index) => ({
    left: `${(index * 29) % 100}%`,
    delay: (index % 9) * 0.045,
    size: 7 + (index % 4) * 3,
    sway: (index % 2 ? 1 : -1) * (14 + (index % 5) * 9),
    spin: `${(index % 2 ? 1 : -1) * (360 + (index % 4) * 180)}deg`,
    color: COLORS[index % COLORS.length],
    round: index % 3 === 0,
  })), []);

  useEffect(() => {
    Animated.timing(fall, { toValue: 1, duration: 3600, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 90, useNativeDriver: false }).start();
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(glow, { toValue: 1, duration: 900, useNativeDriver: false }),
      Animated.timing(glow, { toValue: 0, duration: 900, useNativeDriver: false }),
    ]));
    loop.start();
    return () => loop.stop();
  }, []);

  const bannerScale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] });
  const trophyBounce = glow.interpolate({ inputRange: [0, 1], outputRange: [0, -6] });
  const glowOpacity = glow.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.9] });

  return (
    <View>
      <Animated.View style={[styles.banner, { opacity: pop, transform: [{ scale: bannerScale }] }]}>
        <Animated.View pointerEvents="none" style={[styles.glow, { opacity: glowOpacity }]} />
        <Animated.Text style={[styles.trophy, { transform: [{ translateY: trophyBounce }] }]}>🏆</Animated.Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
        <Animated.Text style={[styles.trophy, { transform: [{ translateY: trophyBounce }] }]}>🎉</Animated.Text>
      </Animated.View>
      <View pointerEvents="none" style={[styles.rain, { height }]}>
        {pieces.map((piece, index) => {
          const start = piece.delay;
          const end = Math.min(1, start + 0.62);
          return (
            <Animated.View
              key={index}
              style={{
                position: 'absolute', top: -20, left: piece.left, width: piece.size, height: piece.round ? piece.size : piece.size * 1.6,
                borderRadius: piece.round ? piece.size / 2 : 2, backgroundColor: piece.color,
                opacity: fall.interpolate({ inputRange: [0, start, start + 0.04, end, 1], outputRange: [0, 0, 1, 1, 0], extrapolate: 'clamp' }),
                transform: [
                  { translateY: fall.interpolate({ inputRange: [0, start, end], outputRange: [0, 0, height + 20], extrapolate: 'clamp' }) },
                  { translateX: fall.interpolate({ inputRange: [0, start, (start + end) / 2, end], outputRange: [0, 0, piece.sway, -piece.sway / 2], extrapolate: 'clamp' }) },
                  { rotate: fall.interpolate({ inputRange: [0, start, end], outputRange: ['0deg', '0deg', piece.spin], extrapolate: 'clamp' }) },
                ],
              }}
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 16, backgroundColor: '#FFDF78', borderWidth: 2, borderColor: '#F59E0B', overflow: 'hidden' },
  glow: { ...StyleSheet.absoluteFillObject, backgroundColor: '#FFF4C2' },
  trophy: { fontSize: 34 },
  title: { color: '#3A2A00', fontSize: 22, fontWeight: '900' },
  subtitle: { color: '#6B4E00', fontSize: 13, fontWeight: '700' },
  rain: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
});
