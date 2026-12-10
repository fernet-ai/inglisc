import { useMemo, useRef } from 'react';
import { Animated, PanResponder, Platform } from 'react-native';

const SWIPE_DISTANCE = 38; // px: a short drag is enough to choose
const FLICK_DISTANCE = 14; // px: minimum drag for a quick flick
const FLICK_VELOCITY = 0.3; // px/ms
const START_DISTANCE = 5; // px before a horizontal drag takes over

const findTouch = (touches, identifier) => {
  if (!touches) return null;
  for (let index = 0; index < touches.length; index += 1) {
    if (touches[index].identifier === identifier) return touches[index];
  }
  return null;
};

// Returns true (yes), false (no) or null when the gesture is too small to count.
export function getSwipeChoice(dx, velocity) {
  if (dx > SWIPE_DISTANCE || (dx > FLICK_DISTANCE && velocity > FLICK_VELOCITY)) return true;
  if (dx < -SWIPE_DISTANCE || (dx < -FLICK_DISTANCE && velocity < -FLICK_VELOCITY)) return false;
  return null;
}

// Shared drag-to-answer logic for the mini-game and tie-break cards.
export default function useSwipeCard({ onSwipe, enabled = true, screenWidth = 440 }) {
  const native = Platform.OS !== 'web';
  const panX = useRef(new Animated.Value(0)).current;
  const panY = useRef(new Animated.Value(0)).current;
  const onSwipeRef = useRef(onSwipe);
  const enabledRef = useRef(enabled);
  const touchRef = useRef(null);
  onSwipeRef.current = onSwipe;
  enabledRef.current = enabled;

  const springBack = (useNative = native) => {
    Animated.spring(panX, { toValue: 0, useNativeDriver: useNative }).start();
    Animated.spring(panY, { toValue: 0, useNativeDriver: useNative }).start();
  };

  const panResponder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => native && enabledRef.current,
    onMoveShouldSetPanResponder: (_, { dx, dy }) => native && enabledRef.current && Math.abs(dx) > START_DISTANCE && Math.abs(dx) > Math.abs(dy),
    onPanResponderMove: (_, { dx, dy }) => {
      panX.setValue(dx);
      panY.setValue(Math.max(-14, Math.min(14, dy)));
    },
    onPanResponderRelease: (_, { dx, vx }) => {
      const choice = getSwipeChoice(dx, vx);
      if (choice === null) springBack();
      else onSwipeRef.current(choice);
    },
    onPanResponderTerminate: () => springBack(),
  })).current;

  const webHandlers = {
    onTouchStart: event => {
      const { touches } = event.nativeEvent;
      if (touches?.length !== 1 || !enabledRef.current) {
        touchRef.current = null;
        return;
      }
      const touch = touches[0];
      touchRef.current = { identifier: touch.identifier, startX: touch.clientX, startY: touch.clientY, startTime: Date.now(), horizontal: false };
    },
    onTouchMove: event => {
      const gesture = touchRef.current;
      const touch = gesture && findTouch(event.nativeEvent.touches, gesture.identifier);
      if (!touch) return;
      const dx = touch.clientX - gesture.startX;
      const dy = touch.clientY - gesture.startY;
      if (!gesture.horizontal && Math.abs(dx) > START_DISTANCE && Math.abs(dx) > Math.abs(dy)) gesture.horizontal = true;
      if (gesture.horizontal) {
        panX.setValue(dx);
        panY.setValue(Math.max(-14, Math.min(14, dy)));
      }
    },
    onTouchEnd: event => {
      const gesture = touchRef.current;
      touchRef.current = null;
      if (!gesture?.horizontal) return;
      const touch = findTouch(event.nativeEvent.changedTouches, gesture.identifier);
      const dx = touch ? touch.clientX - gesture.startX : 0;
      const velocity = dx / Math.max(1, Date.now() - gesture.startTime);
      const choice = getSwipeChoice(dx, velocity);
      if (choice === null) springBack(false);
      else onSwipeRef.current(choice);
    },
    onTouchCancel: () => {
      touchRef.current = null;
      springBack(false);
    },
  };

  const rotate = panX.interpolate({ inputRange: [-200, 0, 200], outputRange: ['-9deg', '0deg', '9deg'], extrapolate: 'clamp' });

  // Slides the card off screen (after an optional delay) and calls `done` when finished.
  const flyOut = (saidCorrect, delay = 0, done, duration = 210) => {
    Animated.sequence([
      Animated.delay(delay),
      Animated.parallel([
        Animated.timing(panX, { toValue: (saidCorrect ? 1 : -1) * Math.max(screenWidth, 440), duration, useNativeDriver: native }),
        Animated.timing(panY, { toValue: -18, duration, useNativeDriver: native }),
      ]),
    ]).start(() => done?.());
  };

  const reset = () => {
    panX.setValue(0);
    panY.setValue(0);
  };

  return {
    gestureProps: native ? panResponder.panHandlers : webHandlers,
    animatedStyle: useMemo(() => ({ transform: [{ translateX: panX }, { translateY: panY }, { rotate }] }), [panX, panY, rotate]),
    flyOut,
    reset,
  };
}
