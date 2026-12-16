import { useEffect, useRef, useState } from 'react';
import { RefreshControl, Settings, ScrollView, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer, DefaultTheme, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useFonts, DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold } from '@expo-google-fonts/dm-sans';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { ReservedRegionsProvider } from '../src/context/ReservedRegionsContext';
import { AuthProvider } from '../src/context/AuthContext';
import { ErrorProvider } from '../src/context/ErrorContext';
import ErrorBoundary from '../src/components/ErrorBoundary';
import ThemedAlertHost from '../src/components/ThemedAlert';
import ExchangeEndorsement from '../src/components/ExchangeEndorsement';
import RankInfoSheet from '../src/components/RankInfoSheet';
import AppTextInput from '../src/components/AppTextInput';
import { listings, user } from './fixtures';
import api from '../src/services/api';
import RootNavigator from '../src/navigation/RootNavigator';
import { COLORS, TYPOGRAPHY } from '../src/utils/config';
import { memberReputation } from '../src/utils/reputation';

const navigation = createNavigationContainerRef();
const tabs = ['Feed', 'Ideas', 'MyItems', 'Activity', 'Profile'];
const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, primary: COLORS.primary, background: COLORS.background, card: COLORS.surface, text: COLORS.text, border: COLORS.border, notification: COLORS.danger } };
const requested = Settings.get('BorrowhoodCaptureScreen') || 'home';
const ReviewStack = createNativeStackNavigator();
// Exercise the real iOS control, including Fabric's recycled native views.
// Keep this surface empty so the capture can verify the spinner's actual pixels.
function RefreshCapture() {
  const [refreshing, setRefreshing] = useState(false);
  const [generation, setGeneration] = useState(0);
  // The capture driver performs a real downward swipe. Starting this in a
  // timer does not exercise the same UIKit path as the user's pull gesture.
  useEffect(() => {
    if (requested !== 'refresh-remount') return;
    const remove = setTimeout(() => { setRefreshing(false); setGeneration(-1); }, 2500);
    const mount = setTimeout(() => setGeneration(1), 4000);
    return () => { clearTimeout(remove); clearTimeout(mount); };
  }, []);
  const ready = generation >= (requested === 'refresh-remount' ? 1 : 0);
  return <View accessible testID={`RefreshCapture.${refreshing ? 'refreshing' : ready ? 'ready' : 'preparing'}`}
    style={{ flex: 1, backgroundColor: COLORS.background, paddingTop: 80 }}>
    {generation >= 0 && <ScrollView key={generation} style={{ flex: 1 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => setRefreshing(true)} tintColor={COLORS.spinner} colors={[COLORS.spinner]} />}>
      <View style={{ height: 1800 }} />
    </ScrollView>}
  </View>;
}
function FeedbackCapture() {
  const [endorsement, setEndorsement] = useState({ canRate: true });
  return <ScrollView style={{ backgroundColor: COLORS.background }} contentContainerStyle={{ padding: 16 }}>
    <Text style={{ ...TYPOGRAPHY.headline, color: COLORS.primary }}>Cordless drill · Returned</Text>
    <ExchangeEndorsement transaction={{ id: 'demo-exchange', endorsement }} onSaved={async () => setEndorsement((await api.getTransaction('demo-exchange')).endorsement)} />
  </ScrollView>;
}
function KeyboardCapture() {
  const numberKeyboard = requested === 'keyboard-number';
  const [text, setText] = useState(numberKeyboard ? '12.50' : 'Could I pick it up tomorrow?');
  const input = useRef(null);
  useEffect(() => {
    if (!numberKeyboard) return;
    const timer = setTimeout(() => input.current?.focus(), 1000);
    return () => clearTimeout(timer);
  }, [numberKeyboard]);
  return <ScrollView style={{ backgroundColor: COLORS.background }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20 }}>
    <Text style={{ ...TYPOGRAPHY.headline, color: COLORS.primary, marginBottom: 12 }}>{numberKeyboard ? 'Price' : 'Your message'}</Text>
    <AppTextInput ref={input} autoFocus={!numberKeyboard} multiline={!numberKeyboard} keyboardType={numberKeyboard ? 'decimal-pad' : 'default'} value={text} onChangeText={setText}
      style={{ ...TYPOGRAPHY.body, minHeight: 100, padding: 16, borderWidth: 1, borderColor: COLORS.borderBrown, borderRadius: 14, color: COLORS.text, backgroundColor: COLORS.card }} />
  </ScrollView>;
}
function openCapture() {
  if (!navigation.isReady() || ['feedback', 'keyboard', 'keyboard-number', 'refresh-control', 'refresh-remount'].includes(requested)) return;
  const selected = { ideas: 'Ideas', saved: 'MyItems', posts: 'MyItems', inbox: 'Activity', 'inbox-messages': 'Activity', profile: 'Profile', ranks: 'Profile' }[requested] || 'Feed';
  const main = { name: 'Main', state: { index: tabs.indexOf(selected), routes: tabs.map(name => ({ name })) } };
  const detail = {
    'borrowable-item': { name: 'ListingDetail', params: { id: 'demo-drill' } },
    'borrow-request': { name: 'BorrowRequest', params: { listing: listings.find(item => item.id === 'demo-drill') } },
    giveaway: { name: 'ListingDetail', params: { id: 'demo-books' } },
    sell: { name: 'ListingDetail', params: { id: 'demo-bike' } },
    'request-detail': { name: 'RequestDetail', params: { id: 'demo-request-detail' } },
    plan: { name: 'Projects', params: { id: 'demo-plan' } },
    thread: { name: 'Chat', params: { conversationId: 'demo-chat', threadId: 'demo-message-1' } },
    chat: { name: 'Chat', params: { conversationId: 'demo-chat' } },
    comments: { name: 'ListingDiscussion', params: { listingId: 'demo-drill' } },
    friends: { name: 'Friends' },
    neighborhood: { name: 'MyCommunity', params: { communityId: 'demo-town' } },
    'neighborhood-members': { name: 'CommunityMembers', params: { id: 'demo-town', role: 'member' } },
    notifications: { name: 'NotificationSettings' },
    'member-profile': { name: 'UserProfile', params: { id: 'demo-jamie' } },
    'pending-exchange': { name: 'TransactionDetail', params: { id: 'demo-pending-exchange' } },
    'reserved-item': { name: 'ListingDetail', params: { id: 'demo-drill' } },
    'request-queue': { name: 'RequestQueue', params: { listingId: 'demo-plants' } },
    'reserved-queue': { name: 'RequestQueue', params: { listingId: 'demo-plants' } },
    'owner-pending-request': { name: 'TransactionDetail', params: { id: 'demo-queue-0' } },
    'owner-pickup': { name: 'TransactionDetail', params: { id: 'demo-owner-pickup' } },
    'owner-active-item': { name: 'ListingDetail', params: { id: 'demo-tent' } },
  }[requested];
  navigation.resetRoot({ index: detail ? 1 : 0, routes: detail ? [main, detail] : [main] });
  if (requested === 'home') {
    // iOS can keep the first listing anchored as the illustrated header is
    // measured. Use the same browse action as My Items after the first layout.
    setTimeout(() => {
      if (navigation.getCurrentRoute()?.name === 'Feed') {
        navigation.navigate('Main', { screen: 'Feed', params: { browseItems: 'store-home' } });
      }
    }, 4000);
  }
}

export default function CaptureApp() {
  const [fontsLoaded] = useFonts({ DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold, GoogleSansMedium: require('../assets/brand/GoogleSans-Medium.ttf') });
  useEffect(() => { if (fontsLoaded) SplashScreen.hideAsync(); }, [fontsLoaded]);
  if (!fontsLoaded) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: COLORS.background }}>
      <ErrorBoundary><SafeAreaProvider><ReservedRegionsProvider><AuthProvider>
        <NavigationContainer ref={navigation} theme={theme} onReady={openCapture}>
          <ErrorProvider navigationRef={navigation}>
            {['feedback', 'keyboard', 'keyboard-number', 'refresh-control', 'refresh-remount'].includes(requested) ? <ReviewStack.Navigator screenOptions={{ headerStyle: { backgroundColor: COLORS.background }, headerTintColor: COLORS.primary }}>
              <ReviewStack.Screen name="ComponentPreview" component={requested.startsWith('refresh-') ? RefreshCapture : requested.startsWith('keyboard') ? KeyboardCapture : FeedbackCapture} options={{ headerShown: !requested.startsWith('refresh-'), title: requested === 'keyboard-number' ? 'Post an item' : requested === 'keyboard' ? 'Message neighbor' : 'Exchange feedback' }} />
            </ReviewStack.Navigator> : <RootNavigator />}
            {requested === 'ranks' && <RankInfoSheet isVisible onClose={() => {}} reputation={memberReputation(user)} isOwnProfile />}
            <ThemedAlertHost />
            <StatusBar style="dark" />
          </ErrorProvider>
        </NavigationContainer>
      </AuthProvider></ReservedRegionsProvider></SafeAreaProvider></ErrorBoundary>
    </GestureHandlerRootView>
  );
}
