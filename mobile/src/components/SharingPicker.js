import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import HapticPressable from './HapticPressable';
import { Ionicons } from './Icon';
import ActionSheet from './ActionSheet';
import { COLORS, SPACING, TYPOGRAPHY } from '../utils/config';

export default function SharingPicker({ value = ['private'], onChange, request = false, listingType = 'lend',
  neighborhoodAvailable = true, communityName, onJoinNeighborhood, onCreateNeighborhood,
  townName, onAddTown, circleId, friendsAvailable = true, onInviteFriends, audienceProblem,
  audienceLoading = false, onRetryAudience, disabled = false }) {
  const [neighborhoodPrompt, setNeighborhoodPrompt] = useState(false);
  const townHint = request || ['giveaway', 'sell'].includes(listingType)
    ? 'Town members can see this post, your name, and your profile.'
    : 'People in your town can see this item.';
  const options = [
    ['close_friends', 'Friends', 'people', !friendsAvailable && 'Invite a friend to share with them.'],
    ['neighborhood', communityName || 'Neighborhood', 'home', !neighborhoodAvailable && 'Join or create a neighborhood.'],
    ['town', 'Town', 'location', onAddTown ? 'Add your town and state in Profile.' : townName],
  ];
  // A pre-existing group can be removed without losing it on unrelated changes.
  if (!request && value.includes('circle')) options.push(['circle', 'Private group', 'people']);
  if (!request) options.push(['private', 'Only me', 'lock-closed']);

  const toggle = scope => {
    let next;
    if (scope === 'private') {
      next = ['private'];
    } else if (value.includes(scope)) {
      next = value.filter(item => item !== scope && item !== 'private');
      if (!next.length && !request) next = ['private'];
    } else {
      if (scope === 'neighborhood' && !neighborhoodAvailable) return setNeighborhoodPrompt(true);
      if (scope === 'close_friends' && !friendsAvailable) return onInviteFriends?.();
      if (scope === 'town' && onAddTown) return onAddTown();
      next = [...value.filter(item => item !== 'private'), scope];
    }
    onChange({ visibility: next, circleId: next.includes('circle') ? circleId : null });
  };

  return (
    <View>
      <Text style={styles.title}>{request ? 'Who can see this post?' : 'Who can see this item?'}</Text>
      {options.map(([scope, title, icon, hint]) => {
        const checked = value.includes(scope);
        const unavailable = disabled || (audienceLoading && !checked && ['neighborhood', 'close_friends'].includes(scope));
        return (
          <HapticPressable key={scope} haptic="selection" pressedBackgroundColor={COLORS.cardHover}
            accessibilityRole="checkbox" accessibilityState={{ checked, disabled: unavailable }}
            accessibilityLabel={title} accessibilityHint={hint || undefined} disabled={unavailable}
            style={styles.option} onPress={() => toggle(scope)}>
            <Ionicons name={icon} size={22} color={COLORS.primary} illustrated={false} />
            <View style={styles.copy}>
              <Text style={styles.label}>{title}</Text>
              {!!hint && !audienceLoading && <Text style={styles.hint}>{hint}</Text>}
            </View>
            <View style={[styles.checkbox, checked && styles.checked]}>
              {checked && <Ionicons name="checkmark" size={20} color={COLORS.white} />}
            </View>
          </HapticPressable>
        );
      })}
      {!!audienceProblem && <Text accessibilityRole="alert" style={styles.caption}>{audienceProblem}</Text>}
      {!audienceProblem && value.includes('town') && <Text style={styles.caption}>{townHint}</Text>}
      {request && !audienceProblem && value.length === 1 && value.includes('neighborhood') && !!communityName &&
        <Text style={styles.caption}>Only members of {communityName} can see this request.</Text>}
      {!request && !audienceProblem && <Text style={styles.caption}>{value.includes('private')
        ? 'Only you can see this item.' : 'Your other items and pickup address stay private.'}</Text>}
      {onRetryAudience && <HapticPressable accessibilityRole="button" onPress={onRetryAudience} style={styles.option}>
        <Text style={styles.label}>Couldn’t check all audiences. Try again</Text>
      </HapticPressable>}
      <ActionSheet isVisible={neighborhoodPrompt} onClose={() => setNeighborhoodPrompt(false)}
        title="Find your neighborhood" message="Join a nearby neighborhood or start one of your own."
        cancelLabel="Not now" actions={[
          { label: 'Join a neighborhood', icon: <Ionicons name="home-outline" size={24} />, onPress: onJoinNeighborhood },
          { label: 'Create a neighborhood', icon: <Ionicons name="people-outline" size={24} />, onPress: onCreateNeighborhood || onJoinNeighborhood },
        ]} />
    </View>
  );
}

const styles = StyleSheet.create({
  title: { ...TYPOGRAPHY.headline, marginBottom: SPACING.xs, color: COLORS.text },
  label: { ...TYPOGRAPHY.body, color: COLORS.text },
  hint: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary },
  caption: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary, marginTop: SPACING.sm },
  copy: { flex: 1, gap: 2 },
  option: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingVertical: SPACING.md,
    minHeight: 54, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 1, borderColor: COLORS.textSecondary,
    alignItems: 'center', justifyContent: 'center' },
  checked: { borderColor: COLORS.primary, backgroundColor: COLORS.primary },
});
