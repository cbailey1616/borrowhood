import { View, Text, StyleSheet, useWindowDimensions } from 'react-native';
import { COLORS, SPACING, TYPOGRAPHY } from '../utils/config';
import WoodlandIllustration from './WoodlandIllustration';
import ActionButton from './ActionButton';

const prompts = {
  all: {
    scene: 'neighborhood',
    title: 'Every neighborhood starts somewhere.',
    message: 'Share something you have or ask your neighbors for something you need.',
    action: 'Create a post',
  },
  listings: {
    scene: 'borrowing',
    title: 'Need to borrow something?',
    message: 'Only need a drill for an afternoon? Ask if a neighbor has one to lend.',
    action: 'Ask a neighbor',
  },
  giveaway: {
    scene: 'giveaway',
    title: 'Have something to pass along?',
    message: 'The books your kids outgrew could be another family’s new favorites.',
    action: 'Give something away',
  },
  sell: {
    scene: 'sale',
    title: 'Ready to make some room?',
    message: 'That bike in the garage could be a neighbor’s next ride.',
    action: 'Sell an item',
  },
  requests: {
    scene: 'signpost',
    title: 'Need something?',
    message: 'A ladder for the weekend? A few extra chairs? Someone nearby might have just what you need.',
    action: 'Post a request',
  },
};

export default function FeedEmptyState({ type, onPress, children }) {
  const { height, fontScale } = useWindowDimensions();
  const compact = height < 700 || fontScale > 1.3;
  const prompt = prompts[type] || prompts.all;
  return (
    <View style={[styles.container, compact && styles.compact]}>
      {height >= 620 && <WoodlandIllustration scene={prompt.scene} width={compact ? 124 : 180} />}
      <Text style={[styles.title, (type === 'all' || type === 'giveaway') && styles.longTitle]} accessibilityRole="header">
        {prompt.title}
      </Text>
      <Text style={styles.message}>{prompt.message}</Text>
      <ActionButton variant="primary" label={prompt.action} style={[styles.button, compact && styles.compactButton]}
        testID="Feed.empty.action" onPress={onPress} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%', maxWidth: 384, alignSelf: 'center', alignItems: 'center', paddingVertical: SPACING.xxl },
  compact: { paddingVertical: SPACING.md },
  title: { ...TYPOGRAPHY.title2, textAlign: 'center', color: COLORS.text, maxWidth: 308, marginTop: SPACING.sm },
  longTitle: { maxWidth: 240 },
  message: { ...TYPOGRAPHY.body, textAlign: 'center', color: COLORS.textSecondary, maxWidth: 314, marginTop: SPACING.sm },
  button: { maxWidth: '100%', marginTop: SPACING.xl, paddingHorizontal: SPACING.xl },
  compactButton: { marginTop: SPACING.md },
});
