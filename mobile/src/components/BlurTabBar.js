import React, { useContext } from 'react';
import { BottomTabBarHeightCallbackContext } from '@react-navigation/bottom-tabs';
import { View, Text, Platform, StyleSheet } from 'react-native';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from './Icon';
import { COLORS, SPACING, TYPOGRAPHY } from '../utils/config';
import Animated from 'react-native-reanimated';
import HapticPressable, { usePressCompression } from './HapticPressable';
import NeighborAvatar from './NeighborAvatar';

const TAB_ICONS = {
  Feed: { active: 'home', inactive: 'home-outline' },
  Ideas: { active: 'ideas-bulb', inactive: 'ideas-bulb' },
  MyItems: { active: 'basket', inactive: 'basket-outline' },
  Activity: { active: 'chatbubbles', inactive: 'chatbubbles-outline' },
  Profile: { active: 'person', inactive: 'person-outline' },
};

const TAB_LABELS = {
  Feed: 'Home',
  Ideas: 'Ideas',
  MyItems: 'My items',
  Activity: 'Inbox',
  Profile: 'Profile',
};

function TabButton({ route, isFocused, onPress, onLongPress, hasUpdate, unreadCount = 0, profilePhotoUrl, profileName, profileId }) {
  // Keep the label and touch target steady while the illustrated icon presses in.
  const compression = usePressCompression(0.93);
  const icons = TAB_ICONS[route.name] || { active: 'ellipse', inactive: 'ellipse-outline' };
  const iconName = isFocused ? icons.active : icons.inactive;
  const label = TAB_LABELS[route.name] || route.name;
  const isSaved = route.name === 'Saved';
  const iconColor = isSaved ? COLORS.savedOutline : isFocused ? COLORS.primary : COLORS.textSecondary;
  const showAvatar = route.name === 'Profile' && (profilePhotoUrl || profileName);
  const icon = <Ionicons
    testID={`TabBar.${route.name}.icon`}
    name={iconName}
    size={26}
    illustrated
    selected={isSaved && isFocused}
    color={iconColor}
    fillColor={isSaved ? COLORS.saved : undefined}
  />;

  return (
    <HapticPressable
      haptic="selection"
      onPress={onPress}
      onLongPress={onLongPress}
      pressedBackgroundColor={COLORS.cardHover}
      style={styles.tabButton}
      onPressIn={compression.onPressIn}
      onPressOut={compression.onPressOut}
      testID={`TabBar.${route.name}`}
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      accessibilityLabel={label}
      accessibilityValue={hasUpdate ? { text: route.name === 'Feed' ? 'New posts' : `${unreadCount} unread update${unreadCount === 1 ? '' : 's'}` } : undefined}
    >
      <Animated.View testID={`TabBar.${route.name}.highlight`}
        style={[styles.iconContainer, isFocused && !showAvatar && styles.selectedIconContainer, compression.style]}>
        {showAvatar ? <View style={[styles.avatarRing, isFocused && styles.selectedAvatarRing]}>
          <NeighborAvatar name={profileName} userId={profileId} uri={profilePhotoUrl} size={26} showIllustration
            testID="TabBar.Profile.photo" accessible={false} />
        </View> : icon}
        {hasUpdate && (route.name === 'Activity'
          ? <View testID="TabBar.Activity.badge" style={styles.unreadBadge}>
              <Text maxFontSizeMultiplier={1.4} style={styles.badgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
            </View>
          : <View testID="TabBar.Feed.dot" style={styles.unreadDot} />)}
      </Animated.View>
      <Text maxFontSizeMultiplier={1.4}
        style={[
          styles.label,
          { color: isFocused ? COLORS.primary : COLORS.textSecondary },
        ]}
      >
        {label}
      </Text>
    </HapticPressable>
  );
}

export default function BlurTabBar({ state, descriptors, navigation, unreadCount = 0, hasNewFeed = false,
  profilePhotoUrl, profileName, profileId, windowInsets }) {
  const deviceInsets = useSafeAreaInsets();
  const insets = windowInsets || deviceInsets;
  const reportHeight = useContext(BottomTabBarHeightCallbackContext);
  const onLayout = event => reportHeight?.(event.nativeEvent.layout.height);

  const content = (
    <View style={[styles.inner, { paddingBottom: insets.bottom || 16, paddingLeft: SPACING.lg, paddingRight: SPACING.lg }]}>
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const isFocused = state.index === index;
        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });

          if (!isFocused && !event.defaultPrevented) {
            navigation.navigate(route.name);
          }
        };

        const onLongPress = () => {
          navigation.emit({
            type: 'tabLongPress',
            target: route.key,
          });
        };

        return (
          <TabButton
            key={route.key}
            route={route}
            isFocused={isFocused}
            onPress={onPress}
            onLongPress={onLongPress}
            hasUpdate={route.name === 'Activity' ? unreadCount > 0 : route.name === 'Feed' ? hasNewFeed : false}
            unreadCount={route.name === 'Activity' ? unreadCount : 0}
            profilePhotoUrl={profilePhotoUrl}
            profileName={profileName}
            profileId={profileId}
          />
        );
      })}
    </View>
  );

  if (Platform.OS === 'ios') {
    return (
      <View testID="TabBar.container" style={styles.container} onLayout={onLayout}>
        <View style={styles.separator} />
        <BlurView intensity={80} tint="light" style={styles.blur}>
          <View style={styles.blurOverlay}>{content}</View>
        </BlurView>
      </View>
    );
  }

  return (
    <View testID="TabBar.container" style={[styles.container, styles.androidFallback]} onLayout={onLayout}>
      <View style={styles.separator} />
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.separator,
  },
  blur: {
    overflow: 'hidden',
  },
  blurOverlay: {
    backgroundColor: COLORS.materials.thick,
  },
  androidFallback: {
    backgroundColor: COLORS.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.separator,
  },
  inner: {
    flexDirection: 'row',
    paddingTop: 8,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  iconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 48,
    height: 36,
    borderRadius: 18,
  },
  selectedIconContainer: { backgroundColor: COLORS.primaryMuted },
  avatarRing: {
    width: 32, height: 32, borderRadius: 16, borderWidth: 2,
    borderColor: 'transparent', padding: 1, alignItems: 'center', justifyContent: 'center',
  },
  selectedAvatarRing: { borderColor: COLORS.primary },
  label: {
    ...TYPOGRAPHY.label,
    marginTop: 4,
  },
  unreadDot: {
    position: 'absolute',
    top: 0,
    right: 8,
    backgroundColor: COLORS.success,
    borderRadius: 4,
    width: 8,
    height: 8,
  },
  unreadBadge: {
    position: 'absolute', top: -5, right: -2,
    minWidth: 22, minHeight: 22, borderRadius: 11, paddingHorizontal: 4, paddingVertical: 1,
    backgroundColor: COLORS.success, borderWidth: 2, borderColor: COLORS.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  badgeText: { color: COLORS.surface, ...TYPOGRAPHY.badge },
});
