import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';

const SYMBOLS = ['☕', '❤️', '☕', '💖', '❤️', '☕', '💛'];

// Full-screen thank-you: coffee cups and hearts float up around a bouncing card with the user's name.
export default function CoffeeThanks({ name, onDone, duration = 3200 }) {
  const rise = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0)).current;
  const beat = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(1)).current;

  const pieces = useMemo(() => Array.from({ length: 22 }, (_, index) => ({
    symbol: SYMBOLS[index % SYMBOLS.length],
    left: `${(index * 37) % 92 + 2}%`,
    delay: (index % 8) * 0.07,
    size: 20 + (index % 4) * 8,
    sway: (index % 2 ? 1 : -1) * (10 + (index % 5) * 8),
    height: 360 + (index % 6) * 70,
  })), []);

  useEffect(() => {
    Animated.timing(rise, { toValue: 1, duration, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 90, useNativeDriver: false }).start();
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(beat, { toValue: 1, duration: 380, useNativeDriver: false }),
      Animated.timing(beat, { toValue: 0, duration: 380, useNativeDriver: false }),
    ]));
    loop.start();
    const fadeTimer = setTimeout(() => Animated.timing(fade, { toValue: 0, duration: 400, useNativeDriver: false }).start(), duration - 400);
    const doneTimer = setTimeout(() => onDone?.(), duration);
    return () => { loop.stop(); clearTimeout(fadeTimer); clearTimeout(doneTimer); };
  }, []);

  const cardScale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] });
  const heartScale = beat.interpolate({ inputRange: [0, 1], outputRange: [1, 1.28] });
  const cupTilt = beat.interpolate({ inputRange: [0, 1], outputRange: ['-8deg', '8deg'] });

  return (
    <Animated.View pointerEvents="none" accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.overlay, { opacity: fade }]}>
      {pieces.map((piece, index) => {
        const progress = (start, end) => rise.interpolate({ inputRange: [Math.min(piece.delay, 0.5), 1], outputRange: [start, end], extrapolate: 'clamp' });
        return <Animated.Text key={index} style={[styles.piece, {
          left: piece.left,
          fontSize: piece.size,
          opacity: rise.interpolate({ inputRange: [0, piece.delay, piece.delay + 0.08, 0.8, 1], outputRange: [0, 0, 1, 1, 0], extrapolate: 'clamp' }),
          transform: [{ translateY: progress(0, -piece.height) }, { translateX: progress(0, piece.sway) }],
        }]}>{piece.symbol}</Animated.Text>;
      })}
      <Animated.View style={[styles.card, { opacity: pop, transform: [{ scale: cardScale }] }]}>
        <View style={styles.iconRow}>
          <Animated.Text style={[styles.cup, { transform: [{ rotate: cupTilt }] }]}>☕</Animated.Text>
          <Animated.Text style={[styles.heart, { transform: [{ scale: heartScale }] }]}>❤️</Animated.Text>
        </View>
        <Text style={styles.title}>Grazie{name ? ` ${name}` : ''}!</Text>
        <Text style={styles.subtitle}>Fernet ti aspetta al distributore con affetto</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(20, 19, 35, 0.35)', zIndex: 50, elevation: 50, overflow: 'hidden' },
  piece: { position: 'absolute', bottom: -40 },
  card: { alignItems: 'center', paddingVertical: 24, paddingHorizontal: 32, borderRadius: 28, backgroundColor: '#FFF8E7', borderWidth: 2, borderColor: '#F5C77E', maxWidth: '86%', shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 12 },
  iconRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cup: { fontSize: 64 },
  heart: { fontSize: 44 },
  title: { marginTop: 8, fontSize: 28, fontWeight: '900', color: '#4A2F12', textAlign: 'center' },
  subtitle: { marginTop: 4, fontSize: 14, fontWeight: '700', color: '#8A5A1F', textAlign: 'center' },
});
