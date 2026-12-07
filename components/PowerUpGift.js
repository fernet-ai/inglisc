import React, { useState } from 'react';
import { TouchableOpacity, StyleSheet, Animated } from 'react-native';
import { useTheme } from 'react-native-paper';
import MaterialCommunityIcons from '@expo-vector-icons/material-community-icons';

/**
 * PowerUp button component - appears as a gift icon for players who won the mini-game
 * When clicked, reveals a hint by highlighting a wrong answer
 */
export default function PowerUpGift({
  hasWon,
  onUseHint,
  disabled = false,
  style,
}) {
  const theme = useTheme();
  const [used, setUsed] = useState(false);
  const [scaleAnim] = React.useState(new Animated.Value(1));

  const handlePress = () => {
    if (used || disabled || !hasWon) return;

    // Animate button press
    Animated.sequence([
      Animated.timing(scaleAnim, {
        toValue: 1.2,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 150,
        useNativeDriver: true,
      }),
    ]).start();

    setUsed(true);
    if (onUseHint) {
      onUseHint();
    }
  };

  if (!hasWon || used) {
    return null;
  }

  return (
    <Animated.View
      style={[
        styles.container,
        style,
        {
          transform: [{ scale: scaleAnim }],
        },
      ]}
    >
      <TouchableOpacity
        onPress={handlePress}
        style={[
          styles.button,
          {
            backgroundColor: theme.colors.tertiary,
            borderColor: theme.colors.onTertiary,
          },
        ]}
        disabled={disabled || !hasWon}
        activeOpacity={0.7}
      >
        <MaterialCommunityIcons
          name="gift"
          size={32}
          color={theme.colors.onTertiary}
        />
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  button: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
});
