import { Keyboard, Linking, StyleSheet, Text } from 'react-native';
import { useError } from '../context/ErrorContext';
import { BASE_URL, COLORS, SPACING, TYPOGRAPHY } from '../utils/config';
import HapticPressable from './HapticPressable';

async function openRules(showError) {
  try {
    await Linking.openURL(`${BASE_URL}/terms#prohibited-items`);
  } catch {
    showError({
      type: 'generic', title: 'Couldn’t open the posting rules',
      message: 'You can also find them in section 7 of the Terms of Service under Privacy & safety.',
    });
  }
}

const blockedActions = {
  post: ['Post wasn’t published', 'Edit post'],
  offer: ['Offer wasn’t sent', 'Edit offer'],
  edit: ['Changes weren’t saved', 'Keep editing'],
  resume: ['Listing is still paused', 'Edit listing'],
  renew: ['Wanted post wasn’t renewed', 'Edit post'],
};

export function showPostWarning(error, showError, { action = 'post', titleRef, onEdit }) {
  if (error.code !== 'CONTENT_NOT_ALLOWED') return false;
  const [title, primaryAction] = blockedActions[action];
  Keyboard.dismiss();
  showError({
    type: 'validation',
    title,
    message: error.message || 'Please check your title and description against the posting rules.',
    primaryAction,
    onPrimaryPress: onEdit || (() => titleRef.current?.focus()),
    secondaryAction: 'View posting rules',
    onSecondaryPress: () => openRules(showError),
    haptic: 'warning',
  });
  return true;
}

export default function PostingRules() {
  const { showError } = useError();
  return (
    <HapticPressable accessibilityRole="link" accessibilityHint="Opens the posting rules in your browser."
      style={styles.target} onPress={() => openRules(showError)}>
      <Text style={styles.reminder}>Check <Text style={styles.link}>what’s allowed</Text> before you post.</Text>
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  target: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start', marginBottom: SPACING.xs },
  reminder: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary },
  link: { color: COLORS.primary, textDecorationLine: 'underline' },
});
