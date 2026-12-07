import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { Button, Text, useTheme } from 'react-native-paper';
import HintedOption from './HintedOption';
import PowerUpGift from './PowerUpGift';

/**
 * Component for displaying game options with hint support
 * Shows the gift button for players who won the mini-game
 * Shows hinted option when hint is used
 */
export default function GameOptionsWithHint({
  options,
  onSelectOption,
  selectedOptionId = null,
  disabled = false,
  discardedOptionId = null,
  hintedOptionId = null,
  miniGameWon = false,
  onUseHint,
  testID,
}) {
  const theme = useTheme();
  const [hintUsed, setHintUsed] = useState(false);

  const handleUseHint = () => {
    setHintUsed(true);
    if (onUseHint) {
      onUseHint();
    }
  };

  if (!options || options.length === 0) {
    return (
      <View style={styles.container}>
        <Text>Nessuna opzione disponibile</Text>
      </View>
    );
  }

  return (
    <View style={styles.container} testID={testID}>
      {/* Gift button - appears above options if player won mini-game */}
      {miniGameWon && !hintUsed && (
        <View style={styles.giftButtonContainer}>
          <PowerUpGift
            hasWon={miniGameWon}
            onUseHint={handleUseHint}
            disabled={disabled}
          />
        </View>
      )}

      {/* Options */}
      <ScrollView style={styles.optionsScroll}>
        {options.map((option) => (
          <HintedOption
            key={option.id}
            option={option}
            onPress={() => onSelectOption(option.id)}
            isHinted={hintUsed && option.id === hintedOptionId}
            isSelected={selectedOptionId === option.id}
            disabled={disabled || option.id === discardedOptionId}
            testID={`option-${option.id}`}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
  },
  giftButtonContainer: {
    alignItems: 'center',
    marginBottom: 20,
    paddingVertical: 12,
  },
  optionsScroll: {
    flex: 1,
  },
});
