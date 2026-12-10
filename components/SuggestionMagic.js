import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';

const SPARKS = ['✨', '⭐', '✨', '💫', '✨', '🌟', '✨', '💫', '⭐', '✨', '🌟', '✨'];

// Overlay for the suggestion panel: a "thinking" magic loop while busy, then a sparkle burst on success.
export default function SuggestionMagic({ busy, doneKey, theme }) {
  const spin = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(0)).current;
  const [bursting, setBursting] = useState(false);
  const lastDone = useRef(doneKey);

  const sparks = useMemo(() => SPARKS.map((symbol, index) => {
    const angle = (index / SPARKS.length) * Math.PI * 2;
    const distance = 70 + (index % 3) * 28;
    return { symbol, x: Math.cos(angle) * distance, y: Math.sin(angle) * distance * 0.7, size: 18 + (index % 3) * 6 };
  }), []);

  useEffect(() => {
    if (!busy) { Animated.timing(fade, { toValue: 0, duration: 200, useNativeDriver: false }).start(); return undefined; }
    Animated.timing(fade, { toValue: 1, duration: 200, useNativeDriver: false }).start();
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 1400, easing: Easing.linear, useNativeDriver: false }));
    const beat = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 500, useNativeDriver: false }),
      Animated.timing(pulse, { toValue: 0, duration: 500, useNativeDriver: false }),
    ]));
    loop.start(); beat.start();
    return () => { loop.stop(); beat.stop(); spin.setValue(0); };
  }, [busy]);

  useEffect(() => {
    if (doneKey === lastDone.current) return undefined;
    lastDone.current = doneKey;
    burst.setValue(0);
    setBursting(true);
    Animated.timing(burst, { toValue: 1, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(() => setBursting(false));
    return undefined;
  }, [doneKey]);

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.25] });
  const dotOffset = index => pulse.interpolate({ inputRange: [0, 1], outputRange: index % 2 ? [0, -7] : [-7, 0] });
  const doneOpacity = burst.interpolate({ inputRange: [0, 0.15, 0.75, 1], outputRange: [0, 1, 1, 0] });
  const doneScale = burst.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.4, 1.1, 1] });

  return (
    <>
      <Animated.View pointerEvents={busy ? 'auto' : 'none'} style={[styles.overlay, { opacity: fade, backgroundColor: theme?.pale || '#EDE9FF' }]}>
        <View style={styles.wandRow}>
          <Animated.Text style={[styles.orbit, { transform: [{ rotate }] }]}>✨</Animated.Text>
          <Animated.Text style={[styles.main, { transform: [{ scale }] }]}>🪄</Animated.Text>
          <Animated.Text style={[styles.orbit, { transform: [{ rotate }, { scaleX: -1 }] }]}>✨</Animated.Text>
        </View>
        <View style={styles.dots}>
          {[0, 1, 2].map(index => <Animated.View key={index} style={[styles.dot, { backgroundColor: theme?.primary || '#5844C5', transform: [{ translateY: dotOffset(index) }] }]} />)}
        </View>
        <Text style={[styles.text, { color: theme?.ink || '#202340' }]}>Cerco la parola perfetta…</Text>
      </Animated.View>
      {bursting ? <View pointerEvents="none" style={styles.burstLayer}>
        {sparks.map((spark, index) => <Animated.Text key={index} style={[styles.spark, {
          fontSize: spark.size,
          opacity: burst.interpolate({ inputRange: [0, 0.1, 0.8, 1], outputRange: [0, 1, 1, 0] }),
          transform: [
            { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, spark.x] }) },
            { translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [0, spark.y] }) },
            { scale: burst.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0.2, 1.3, 0.8] }) },
          ],
        }]}>{spark.symbol}</Animated.Text>)}
        <Animated.View style={[styles.doneBadge, { opacity: doneOpacity, transform: [{ scale: doneScale }], backgroundColor: theme?.primary || '#5844C5' }]}>
          <Text style={styles.doneText}>Suggerimento pronto! ✨</Text>
        </Animated.View>
      </View> : null}
    </>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 6, zIndex: 5 },
  wandRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  orbit: { fontSize: 22 },
  main: { fontSize: 38 },
  dots: { flexDirection: 'row', gap: 6, height: 14, alignItems: 'flex-end' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  text: { fontSize: 14, fontWeight: '800' },
  burstLayer: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', zIndex: 6 },
  spark: { position: 'absolute' },
  doneBadge: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: 999 },
  doneText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
});
