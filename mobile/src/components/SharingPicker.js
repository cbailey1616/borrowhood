import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { useTopReservedSpace } from '../context/ReservedRegionsContext';
import useReduceMotion from '../hooks/useReduceMotion';
import HapticPressable from './HapticPressable';
import { Ionicons } from './Icon';
import ActionButton from './ActionButton';
import ActionSheet from './ActionSheet';
import PopupLayer from './PopupLayer';
import SheetDismissArea from './SheetDismissArea';
import { COLORS, SPACING, TYPOGRAPHY } from '../utils/config';

function SelectionMark({ checked }) {
  return (
    <View style={[styles.checkbox, checked && styles.checked]}>
      {checked && <Ionicons name="checkmark" size={19} color={COLORS.white} />}
    </View>
  );
}

// Only Done commits the draft. Back, swipe, backdrop and Cancel all discard it.
function NeighborhoodSheet({ communities, selectedCommunityIds, disabled, onDone, onClose }) {
  const [draft, setDraft] = useState(selectedCommunityIds);
  const insets = useSafeAreaInsets();
  const reserved = useTopReservedSpace();
  const reduceMotion = useReduceMotion();
  const available = new Set(communities.map(group => group.id));
  const selected = new Set(draft.filter(id => available.has(id)));
  const toggle = id => setDraft(current => current.includes(id)
    ? current.filter(item => item !== id) : [...current, id]);
  return (
    <PopupLayer visible onRequestClose={onClose}>
      <View style={[styles.container, { paddingTop: Math.max(insets.top, reserved) + SPACING.lg }]} onAccessibilityEscape={onClose}>
        <Pressable accessible={false} style={styles.backdrop} onPress={onClose} />
        <Animated.View entering={reduceMotion ? undefined : SlideInDown.duration(200)}
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, SPACING.lg) }]}>
          <SheetDismissArea style={styles.heading} onDismiss={onClose}>
            <View style={styles.handle} />
            <Text accessibilityRole="header" style={styles.sheetTitle}>Choose neighborhoods</Text>
            <Text accessibilityLiveRegion="polite" style={styles.hint}>
              {selected.size ? `${selected.size} selected` : 'Select one or more.'}
            </Text>
          </SheetDismissArea>
          <ScrollView style={styles.scroll}>
            {communities.map(({ id, name }) => {
              const checked = selected.has(id);
              const label = name || 'Neighborhood';
              return (
                <HapticPressable key={id} testID={`SharingPicker.community.${id}`} haptic="selection"
                  accessibilityRole="checkbox" accessibilityLabel={label} aria-checked={checked}
                  accessibilityState={{ checked }} onPress={() => toggle(id)} disabled={disabled}
                  pressedBackgroundColor={COLORS.cardHover} style={styles.option}>
                  <SelectionMark checked={checked} />
                  <Text style={styles.label}>{label}</Text>
                </HapticPressable>
              );
            })}
          </ScrollView>
          <View style={styles.actions}>
            <HapticPressable accessibilityRole="button" accessibilityLabel="Cancel" onPress={onClose} style={styles.cancel}>
              <Text style={styles.link}>Cancel</Text>
            </HapticPressable>
            <ActionButton style={styles.done} variant="primary" label="Done" disabled={disabled || !selected.size}
              onPress={() => onDone([...selected])} />
          </View>
        </Animated.View>
      </View>
    </PopupLayer>
  );
}

export default function SharingPicker({ value = [], onChange, request = false, listingType = 'lend',
  neighborhoodAvailable = true, communityName, communities = [], selectedCommunityIds = [], onJoinNeighborhood, onCreateNeighborhood,
  townName, onAddTown, circleId, friendsAvailable = true, onInviteFriends, audienceProblem,
  audienceLoading = false, onRetryAudience, disabled = false }) {
  const [neighborhoodPrompt, setNeighborhoodPrompt] = useState(false);
  const [choosingGroups, setChoosingGroups] = useState(false);
  const multiple = selectedCommunityIds.length > 1;
  const selectGroups = communityIds => {
    const visibility = value.includes('neighborhood') ? value
      : [...value.filter(item => item !== 'private'), 'neighborhood'];
    onChange({ visibility, communityIds, circleId: visibility.includes('circle') ? circleId : null });
    setChoosingGroups(false);
  };
  const townHint = request || ['giveaway', 'sell'].includes(listingType)
    ? 'Town members can see this post, your name, and your profile.'
    : 'People in your town can see this item.';
  const options = [
    ['close_friends', 'Friends', !friendsAvailable && 'Invite a friend to share with them.'],
    ['neighborhood', multiple ? 'Neighborhoods' : 'Neighborhood', !neighborhoodAvailable
      ? 'Join or create a neighborhood.' : communityName || (communities.length > 1 && 'Choose one or more.')],
    ['town', 'Town', onAddTown ? 'Add your town and state in Profile.' : townName],
  ];
  // A pre-existing group can be removed without losing it on unrelated changes.
  if (!request && value.includes('circle')) options.push(['circle', 'Private group']);

  const toggle = scope => {
    let next;
    if (value.includes(scope)) {
      next = value.filter(item => item !== scope && item !== 'private');
    } else {
      if (scope === 'neighborhood') {
        if (!neighborhoodAvailable) return setNeighborhoodPrompt(true);
        if (communities.length > 1) return setChoosingGroups(true);
        if (communities.length === 1) return selectGroups([communities[0].id]);
      }
      if (scope === 'close_friends' && !friendsAvailable) return onInviteFriends?.();
      if (scope === 'town' && onAddTown) return onAddTown();
      next = [...value.filter(item => item !== 'private'), scope];
    }
    onChange({ visibility: next, circleId: next.includes('circle') ? circleId : null });
  };

  return <>
    <View accessibilityElementsHidden={choosingGroups} importantForAccessibility={choosingGroups ? 'no-hide-descendants' : 'auto'}>
      <Text style={styles.title}>{request ? 'Who can see this post?' : 'Who can see this item?'}</Text>
      {options.map(([scope, title, hint]) => {
        const checked = value.includes(scope);
        const namedGroup = scope === 'neighborhood' && communityName;
        const unavailable = disabled || (audienceLoading && !checked && ['neighborhood', 'close_friends'].includes(scope));
        return (
          <View key={scope} style={styles.row}>
            <HapticPressable haptic="selection" pressedBackgroundColor={COLORS.cardHover}
              accessibilityRole="checkbox" aria-checked={checked} accessibilityState={{ checked, disabled: unavailable }}
              accessibilityLabel={namedGroup || title} accessibilityHint={namedGroup ? title : hint || undefined}
              disabled={unavailable} style={[styles.option, styles.toggle]} onPress={() => toggle(scope)}>
              <SelectionMark checked={checked} />
              <View style={styles.copy}>
                <Text style={styles.label}>{title}</Text>
                {!!hint && (!audienceLoading || !!namedGroup) && <Text style={styles.hint}>{hint}</Text>}
              </View>
            </HapticPressable>
            {scope === 'neighborhood' && checked && (communities.length > 1 || (!communityName && communities.length > 0)) &&
              <HapticPressable accessibilityRole="button" accessibilityLabel="Change neighborhood"
                disabled={disabled || audienceLoading} style={styles.change} onPress={() => setChoosingGroups(true)}>
                <Text style={styles.link}>Change</Text>
                <Ionicons name="chevron-down" size={16} color={COLORS.primary} />
              </HapticPressable>}
          </View>
        );
      })}
      {!!audienceProblem && <Text accessibilityRole="alert" style={styles.caption}>{audienceProblem}</Text>}
      {!audienceProblem && value.includes('town') && <Text style={styles.caption}>{townHint}</Text>}
      {request && !audienceProblem && value.length === 1 && value.includes('neighborhood') && !!communityName &&
        <Text style={styles.caption}>Only members of {multiple ? 'the selected neighborhoods' : communityName} can see this request.</Text>}
      {!request && !audienceProblem && value.length > 0 && <Text style={styles.caption}>{value.includes('private')
        ? 'This item stays private unless you choose an audience.' : 'Your other items and pickup address stay private.'}</Text>}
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
    {choosingGroups && <NeighborhoodSheet communities={communities} selectedCommunityIds={selectedCommunityIds}
      disabled={disabled || audienceLoading} onClose={() => setChoosingGroups(false)} onDone={selectGroups} />}
  </>;
}

const styles = StyleSheet.create({
  title: { ...TYPOGRAPHY.headline, marginBottom: SPACING.xs, color: COLORS.text },
  label: { ...TYPOGRAPHY.body, color: COLORS.text, flexShrink: 1 },
  hint: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary },
  caption: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary, marginTop: SPACING.sm },
  copy: { flexShrink: 1, minWidth: 0, gap: 2 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  toggle: { flexGrow: 1, flexShrink: 1, minWidth: 0, maxWidth: '100%' },
  option: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingVertical: SPACING.sm, minHeight: 48 },
  change: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs, marginStart: 'auto', paddingStart: SPACING.md, minHeight: 44, maxWidth: '100%' },
  link: { ...TYPOGRAPHY.buttonSmall, flexShrink: 1, color: COLORS.primary },
  checkbox: { width: 24, height: 24, borderRadius: 12, flexShrink: 0, borderWidth: 1.5, borderColor: COLORS.textSecondary,
    alignItems: 'center', justifyContent: 'center' },
  checked: { borderColor: COLORS.primary, backgroundColor: COLORS.primary },
  container: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: COLORS.overlay },
  sheet: { width: '100%', maxWidth: 560, flexShrink: 1, backgroundColor: COLORS.surface,
    paddingHorizontal: SPACING.lg, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  heading: { gap: SPACING.xs, paddingTop: SPACING.sm, paddingBottom: SPACING.md },
  handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: COLORS.border, marginBottom: SPACING.sm },
  sheetTitle: { ...TYPOGRAPHY.title3, color: COLORS.text },
  scroll: { flexShrink: 1, flexGrow: 0 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: SPACING.lg, paddingTop: SPACING.md,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.separator },
  cancel: { minHeight: 48, justifyContent: 'center', paddingHorizontal: SPACING.lg },
  done: { flex: 1 },
});
