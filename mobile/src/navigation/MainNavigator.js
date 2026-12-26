import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MainViewportContext } from '../context/MainViewportContext';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { COLORS } from '../utils/config';
import useInboxBadges, { FeedSeenContext, FeedUpdateContext } from '../hooks/useInboxBadges';
import { useAuth } from '../context/AuthContext';
import BlurTabBar from '../components/BlurTabBar';

import FeedScreen from '../screens/FeedScreen';
import IdeasScreen from '../screens/IdeasScreen';
import MyItemsScreen from '../screens/MyItemsScreen';
import InboxScreen from '../screens/InboxScreen';
import ProfileScreen from '../screens/ProfileScreen';

const Tab = createBottomTabNavigator();

export default function MainNavigator() {
  const { user } = useAuth();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // Use the full window on every display; navigation stays below the content.
  const viewport = useMemo(() => ({ width, height, insets }),
    [width, height, insets.top, insets.bottom, insets.left, insets.right]);
  const { badgeCounts, refreshIfIdle, refreshAfterRead, hasNewFeed, markFeedSeen } = useInboxBadges(user.id);

  return (
    <FeedSeenContext.Provider value={markFeedSeen}>
    <FeedUpdateContext.Provider value={hasNewFeed}>
    <MainViewportContext.Provider value={viewport}>
    <Tab.Navigator
      tabBar={(props) => <BlurTabBar {...props} windowInsets={insets}
        profileName={user?.displayName || [user?.firstName, user?.lastName].filter(Boolean).join(' ')}
        profileId={user?.id} profilePhotoUrl={user?.profilePhotoUrl}
        unreadCount={badgeCounts.messages + badgeCounts.notifications} hasNewFeed={hasNewFeed} />}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textMuted,
      }}
    >
      <Tab.Screen
        name="Feed"
        component={FeedScreen}
        options={{ title: 'Home' }}
      />
      <Tab.Screen
        name="Ideas"
        component={IdeasScreen}
        options={{ title: 'Ideas' }}
      />
      <Tab.Screen
        name="MyItems"
        component={MyItemsScreen}
        options={{ title: 'My items' }}
      />
      <Tab.Screen
        name="Activity"
        options={{ title: 'Inbox' }}
        listeners={({ navigation }) => ({
          // Focus covers both tab switches and deep links. A reselect has no
          // focus event, so only an already selected tab needs tabPress.
          focus: refreshIfIdle,
          tabPress: () => { if (navigation.isFocused()) refreshIfIdle(); },
        })}
      >
        {(props) => <InboxScreen {...props} onRead={refreshAfterRead} />}
      </Tab.Screen>
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{ title: 'Profile' }}
      />
    </Tab.Navigator>
    </MainViewportContext.Provider>
    </FeedUpdateContext.Provider>
    </FeedSeenContext.Provider>
  );
}
