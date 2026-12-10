import React, { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const SHARDS = Array.from({ length: 12 }, (_, index) => {
  const angle = (index / 12) * Math.PI * 2;
  const distance = 54 + (index % 3) * 22;
  return { dx: Math.cos(angle) * distance * 1.5, dy: Math.sin(angle) * distance * 0.7, size: 5 + (index % 3) * 2, spin: index % 2 ? '260deg' : '-260deg' };
});

const STYLES = {
  discard: { tint: '#E5484D', soft: 'rgba(229,72,77,0.30)', palette: ['#E5484D', '#FF8A80', '#8E3D32', '#FFB4A8'], icon: 'close-thick', duration: 950 },
  hint: { tint: '#F59E0B', soft: 'rgba(255,196,64,0.38)', palette: ['#F59E0B', '#FFDF78', '#FFFFFF', '#FF9F43'], icon: 'gift-open-outline', duration: 1100 },
};

const playedEffects = new Set();

// Wraps an answer option and plays a one-shot animation the first time it is seen eliminated.
// `fxId` identifies the elimination, so a remount (e.g. on phase change) doesn't lose or repeat it.
export default function EliminableOption({ kind = null, fxId, children }) {
  const fx = useRef(new Animated.Value(1)).current;
  const [playing, setPlaying] = React.useState(false);
  const native = Platform.OS !== 'web';

  useEffect(() => {
    const id = `${fxId}:${kind}`;
    if (kind && !playedEffects.has(id)) {
      playedEffects.add(id);
      setPlaying(true);
      fx.setValue(0);
      Animated.timing(fx, { toValue: 1, duration: STYLES[kind].duration, useNativeDriver: native }).start(() => setPlaying(false));
    }
  }, [kind, fxId]);

  const config = STYLES[kind] || STYLES.discard;
  const isDiscard = kind === 'discard';
  const transform = playing
    ? isDiscard
      ? [
        { translateX: fx.interpolate({ inputRange: [0, 0.07, 0.14, 0.21, 0.28, 0.36, 1], outputRange: [0, -9, 8, -6, 4, -2, 0] }) },
        { scale: fx.interpolate({ inputRange: [0, 0.35, 0.6, 1], outputRange: [1, 1.02, 0.965, 0.985] }) },
      ]
      : [
        { scale: fx.interpolate({ inputRange: [0, 0.15, 0.3, 0.5, 1], outputRange: [1, 1.05, 0.98, 1.015, 1] }) },
        { rotate: fx.interpolate({ inputRange: [0, 0.12, 0.24, 0.36, 1], outputRange: ['0deg', '-1.4deg', '1.2deg', '-0.6deg', '0deg'] }) },
      ]
    : undefined;

  return (
    <Animated.View style={transform && { transform }}>
      {children}
      {playing && <Overlay fx={fx} config={config} isDiscard={isDiscard} />}
    </Animated.View>
  );
}

function Overlay({ fx, config, isDiscard }) {
  const flash = fx.interpolate({ inputRange: [0, 0.1, 0.5, 1], outputRange: [0, 1, 0.55, 0] });
  const slash = fx.interpolate({ inputRange: [0, 0.12, 0.4, 1], outputRange: [0, 0, 1, 1] });
  const slashOpacity = fx.interpolate({ inputRange: [0, 0.12, 0.4, 0.8, 1], outputRange: [0, 1, 1, 0.8, 0] });
  const burst = fx.interpolate({ inputRange: [0, 0.8], outputRange: [0, 1], extrapolate: 'clamp' });
  const shardOpacity = fx.interpolate({ inputRange: [0, 0.1, 0.6, 1], outputRange: [0, 1, 0.8, 0] });
  const iconScale = fx.interpolate({ inputRange: [0, 0.15, 0.3, 0.75, 1], outputRange: [0.2, 1.5, 1, 1, 0.5] });
  const iconOpacity = fx.interpolate({ inputRange: [0, 0.08, 0.75, 1], outputRange: [0, 1, 1, 0] });
  const iconRotate = fx.interpolate({ inputRange: [0, 0.15, 0.3, 1], outputRange: [isDiscard ? '-40deg' : '-25deg', '8deg', '0deg', '0deg'] });
  const iconRise = fx.interpolate({ inputRange: [0, 1], outputRange: [0, isDiscard ? 0 : -26] });

  return (
    <View pointerEvents="none" style={styles.fill}>
      <Animated.View style={[styles.flash, { borderColor: config.tint, backgroundColor: config.soft, opacity: flash }]} />
      {isDiscard && (
        <Animated.View style={[styles.slashTrack, { opacity: slashOpacity }]}>
          <Animated.View style={[styles.slash, { backgroundColor: config.tint, transform: [{ scaleX: slash }, { rotate: '-3deg' }] }]} />
        </Animated.View>
      )}
      {SHARDS.map((shard, index) => (
        <Animated.View
          key={index}
          style={{
            position: 'absolute', width: shard.size, height: isDiscard ? shard.size * 1.8 : shard.size, borderRadius: isDiscard ? 2 : shard.size / 2,
            backgroundColor: config.palette[index % config.palette.length], opacity: shardOpacity,
            transform: [
              { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, shard.dx] }) },
              { translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [0, isDiscard ? Math.abs(shard.dy) + 34 : shard.dy - 14] }) },
              { rotate: burst.interpolate({ inputRange: [0, 1], outputRange: ['0deg', shard.spin] }) },
            ],
          }}
        />
      ))}
      <Animated.View style={[styles.badge, { backgroundColor: config.tint, shadowColor: config.tint, opacity: iconOpacity, transform: [{ translateY: iconRise }, { scale: iconScale }, { rotate: iconRotate }] }]}>
        <MaterialCommunityIcons name={config.icon} size={24} color="#FFFFFF" />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  flash: { ...StyleSheet.absoluteFillObject, borderRadius: 15, borderWidth: 3 },
  slashTrack: { position: 'absolute', left: 10, right: 10, height: 5, alignItems: 'flex-start' },
  slash: { width: '100%', height: 5, borderRadius: 3 },
  badge: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', shadowOpacity: 0.5, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 8 },
});
