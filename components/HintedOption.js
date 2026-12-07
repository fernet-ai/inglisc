import React from 'react';
import { View, StyleSheet, Animated } from 'react-native';
import { Button, Text, useTheme } from 'react-native-paper';

/**
 * Component to display an option with hint styling
 * Shows revealed hint in orange color to indicate it's NOT the correct answer
 */
export default function HintedOption({
  option,
  onPress,
  isHinted = false,
  isSelected = false,
  disabled = false,
  testID,
}) {
  const theme = useTheme();
  const [scaleAnim] = React.useState(new Animated.Value(1));

  React.useEffect(() => {
    if (isHinted) {
      Animated.sequence([
        Animated.timing(scaleAnim, {
          toValue: 1.1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [isHinted]);

  const getButtonStyle = () => {
    if (isHinted) {
      return {
        backgroundColor: '#FF9800', // Orange for hint
        borderColor: '#E65100',
      };
    }
    if (isSelected) {
      return {
        backgroundColor: theme.colors.primary,
        borderColor: theme.colors.primary,
      };
    }
    return {
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.outline,
    };
  };

  const getTextColor = () => {
    if (isHinted || isSelected) {
      return 'white';
    }
    return theme.colors.onSurface;
  };

  return (
    <Animated.View
      style={[
        styles.container,
        {
          transform: [{ scale: scaleAnim }],
        },
      ]}
      testID={testID}
    >
      <Button
        onPress={onPress}
        disabled={disabled}
        style={[
          styles.button,
          getButtonStyle(),
          {
            borderWidth: 2,
          },
        ]}
        labelStyle={{
          color: getTextColor(),
          fontSize: 16,
        }}
        mode={isHinted || isSelected ? 'contained' : 'outlined'}
      >
        <Text numberOfLines={1} style={{ color: getTextColor() }}>
          {option.text}
        </Text>
      </Button>
      {isHinted && (
        <View style={[styles.hintLabel, { backgroundColor: '#FF9800' }]}>
          <Text style={styles.hintText}>❌ Escluderlo</Text>
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 12,
    position: 'relative',
  },
  button: {
    justifyContent: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  hintLabel: {
    position: 'absolute',
    top: -12,
    right: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  hintText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
});
