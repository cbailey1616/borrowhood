import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import ActionSheet from './ActionSheet';
import HapticPressable from './HapticPressable';
import { REACTION_OPTIONS } from '../utils/reactions';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '../utils/config';

const favorites = REACTION_OPTIONS.slice(0, 5);

// Use the same dismissal path as Copy/Reply so the gesture cannot also
// activate the message below, including during an iOS modal transition.
export default function MessageActionSheet({ message, userId, onReact, ...props }) {
  const selected = message?.reactions?.find(reaction => reaction.userId === userId)?.emoji;
  const quickActions = message && !message.deleted && !message.isDeleted && onReact
    ? handleAction => (
      <View style={styles.quick}>
        {favorites.map(({ key, emoji, label }) => (
          <HapticPressable key={key} accessibilityRole="button" accessibilityLabel={`React: ${label}`}
            accessibilityState={{ selected: selected === emoji }} haptic="selection"
            onPress={() => handleAction({ onPress: () => onReact(message, emoji) })}
            style={[styles.button, selected === emoji && styles.selected]}>
            <Text style={styles.emoji} maxFontSizeMultiplier={1.2}>{emoji}</Text>
          </HapticPressable>
        ))}
      </View>
    ) : undefined;
  return <ActionSheet variant="item" title="Message" {...props} renderAccessory={quickActions} />;
}

const styles = StyleSheet.create({
  quick: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-evenly', paddingVertical: SPACING.xs,
    backgroundColor: COLORS.background, borderRadius: RADIUS.lg, marginBottom: SPACING.sm },
  button: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.full },
  selected: { backgroundColor: COLORS.primaryMuted },
  emoji: { fontSize: TYPOGRAPHY.title2.fontSize },
});
