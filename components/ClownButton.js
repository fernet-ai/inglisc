import React, { useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';

const BITS = ['🎈', '🎉', '🤡', '🎊', '🎈', '🎪', '🎉', '🎊'];
const HONKS = ['HONK!', 'BEEP BEEP!', 'HIHI!', 'PERNACCHIA!', 'TROMBETTA!'];

// The clown button: wobbling, spinning emoji, honk bubble and a confetti-balloon burst on every press.
export default function ClownButton({ onPress, disabled, style, emojiStyle, ...accessibility }) {
  const play = useRef(new Animated.Value(0)).current;
  const [fx, setFx] = useState({ key: 0, honk: HONKS[0] });
  const count = useRef(0);

  const bits = useMemo(() => BITS.map((symbol, index) => ({
    symbol,
    x: (index - (BITS.length - 1) / 2) * 12 + (index % 2 ? 8 : -8),
    height: 50 + (index % 4) * 18,
    size: 15 + (index % 3) * 4,
    spin: `${(index % 2 ? 1 : -1) * (120 + index * 30)}deg`,
  })), []);

  const handlePress = () => {
    if (disabled) return;
    count.current += 1;
    setFx({ key: count.current, honk: HONKS[count.current % HONKS.length] });
    play.stopAnimation();
    play.setValue(0);
    Animated.timing(play, { toValue: 1, duration: 1000, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    onPress?.();
  };

  const rotate = play.interpolate({ inputRange: [0, 0.15, 0.3, 0.45, 0.6, 1], outputRange: ['0deg', '-25deg', '25deg', '-18deg', '360deg', '360deg'] });
  const scale = play.interpolate({ inputRange: [0, 0.2, 0.6, 1], outputRange: [1, 1.5, 1.2, 1] });
  const bubbleOpacity = play.interpolate({ inputRange: [0, 0.1, 0.7, 1], outputRange: [0, 1, 1, 0] });
  const bubbleY = play.interpolate({ inputRange: [0, 1], outputRange: [0, -16] });
  const bubbleScale = play.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0.3, 1.15, 1] });

  return (
    <View style={styles.wrap}>
      <Pressable {...accessibility} disabled={disabled} onPress={handlePress} style={style}>
        <Animated.Text style={[emojiStyle, { transform: [{ rotate }, { scale }] }]}>🤡</Animated.Text>
      </Pressable>
      {fx.key > 0 ? <View pointerEvents="none" style={styles.layer}>
        {bits.map((bit, index) => <Animated.Text key={`${fx.key}-${index}`} style={[styles.bit, {
          fontSize: bit.size,
          opacity: play.interpolate({ inputRange: [0, 0.08, 0.75, 1], outputRange: [0, 1, 1, 0] }),
          transform: [
            { translateX: play.interpolate({ inputRange: [0, 1], outputRange: [0, bit.x] }) },
            { translateY: play.interpolate({ inputRange: [0, 1], outputRange: [0, -bit.height] }) },
            { rotate: play.interpolate({ inputRange: [0, 1], outputRange: ['0deg', bit.spin] }) },
          ],
        }]}>{bit.symbol}</Animated.Text>)}
        <Animated.View style={[styles.bubble, { opacity: bubbleOpacity, transform: [{ translateY: bubbleY }, { scale: bubbleScale }] }]}>
          <Text style={styles.bubbleText}>{fx.honk}</Text>
        </Animated.View>
      </View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { zIndex: 10 },
  layer: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', zIndex: 20, elevation: 20 },
  bit: { position: 'absolute' },
  bubble: { position: 'absolute', top: -34, paddingVertical: 4, paddingHorizontal: 10, borderRadius: 12, backgroundColor: '#FFDF78', borderWidth: 2, borderColor: '#F59E0B' },
  bubbleText: { fontSize: 12, fontWeight: '900', color: '#5A3A00' },
});
