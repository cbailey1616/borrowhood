/* eslint-disable no-undef */
/**
 * Jest Setup - Mocks for React Native, Expo, and app-level modules
 */

// Expo installs this as a lazy global. Resolve it while Jest is executing a
// setup module, before Jest 30 inspects globals outside a module's scope.
for (const name of ['__ExpoImportMetaRegistry', 'structuredClone', 'TextDecoder', 'TextDecoderStream', 'TextEncoderStream', 'URL', 'URLSearchParams']) {
  void globalThis[name];
}

// Silence console output in tests
jest.spyOn(console, 'log').mockImplementation(() => {});
jest.spyOn(console, 'warn').mockImplementation(() => {});
jest.spyOn(console, 'error').mockImplementation(() => {});

// ============================================
// React Native Reanimated mock
// ============================================
jest.mock('react-native-reanimated', () => {
  const View = require('react-native').View;

  // Chainable mock for entering/exiting animations
  const chainable = () => {
    const obj = {};
    const methods = ['duration', 'delay', 'springify', 'damping', 'stiffness', 'mass', 'overshootClamping', 'restDisplacementThreshold', 'restSpeedThreshold', 'withInitialValues', 'withCallback', 'build', 'easing'];
    methods.forEach((m) => { obj[m] = () => obj; });
    return obj;
  };

  return {
    __esModule: true,
    default: {
      View,
      Text: require('react-native').Text,
      Image: require('react-native').Image,
      ScrollView: require('react-native').ScrollView,
      FlatList: require('react-native').FlatList,
      createAnimatedComponent: (comp) => comp,
      addWhitelistedNativeProps: () => {},
      addWhitelistedUIProps: () => {},
    },
    useSharedValue: (init) => ({ value: init }),
    useAnimatedStyle: () => ({}),
    useAnimatedReaction: () => {},
    useAnimatedScrollHandler: () => () => {},
    useDerivedValue: (fn) => ({ value: fn() }),
    withSpring: (val) => val,
    cancelAnimation: jest.fn(),
    withTiming: (val) => val,
    withDelay: (_d, val) => val,
    withSequence: (...vals) => vals[vals.length - 1],
    withRepeat: (val) => val,
    interpolate: (val) => val,
    Extrapolation: { CLAMP: 'clamp', EXTEND: 'extend' },
    FadeIn: chainable(),
    FadeOut: chainable(),
    FadeInUp: chainable(),
    FadeInDown: chainable(),
    FadeInLeft: chainable(),
    FadeInRight: chainable(),
    FadeOutUp: chainable(),
    FadeOutDown: chainable(),
    FadeOutLeft: chainable(),
    FadeOutRight: chainable(),
    SlideInUp: chainable(),
    SlideOutUp: chainable(),
    SlideInDown: chainable(),
    SlideOutDown: chainable(),
    SlideInLeft: chainable(),
    SlideInRight: chainable(),
    SlideOutLeft: chainable(),
    SlideOutRight: chainable(),
    ZoomIn: chainable(),
    ZoomOut: chainable(),
    Layout: chainable(),
    LinearTransition: chainable(),
    SequencedTransition: chainable(),
    JumpingTransition: chainable(),
    runOnJS: (fn) => fn,
    runOnUI: (fn) => fn,
    Easing: { bezier: () => () => 0, inOut: (e) => e, out: (e) => e, in: (e) => e, ease: 'ease', linear: 'linear', quad: 'quad', cubic: 'cubic' },
    createAnimatedComponent: (comp) => comp,
  };
});

// ============================================
// Expo module mocks
// ============================================
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

jest.mock('expo-blur', () => ({
  BlurView: ({ children, ...props }) => {
    const View = require('react-native').View;
    return require('react').createElement(View, props, children);
  },
}));

jest.mock('expo-linear-gradient', () => ({
  LinearGradient: ({ children, ...props }) => {
    const View = require('react-native').View;
    return require('react').createElement(View, props, children);
  },
}));

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn().mockResolvedValue(null),
  setItemAsync: jest.fn().mockResolvedValue(undefined),
  deleteItemAsync: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  requestMediaLibraryPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  requestCameraPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  MediaTypeOptions: { Images: 'Images' },
}));

jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  hasServicesEnabledAsync: jest.fn().mockResolvedValue(true),
  getForegroundPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  requestForegroundPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  getCurrentPositionAsync: jest.fn().mockResolvedValue({ coords: { latitude: 42.36, longitude: -71.06 } }),
  getLastKnownPositionAsync: jest.fn().mockResolvedValue(null),
  reverseGeocodeAsync: jest.fn().mockResolvedValue([{ city: 'Boston', region: 'MA' }]),
  geocodeAsync: jest.fn().mockResolvedValue([{ latitude: 42.36, longitude: -71.06 }]),
}));

jest.mock('expo-contacts/legacy', () => ({
  getPermissionsAsync: jest.fn().mockResolvedValue({ status: 'undetermined' }),
  requestPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  getContactsAsync: jest.fn().mockResolvedValue({ data: [] }),
  Fields: { PhoneNumbers: 'phoneNumbers', FirstName: 'firstName', LastName: 'lastName', Name: 'name' },
  SortTypes: { FirstName: 'firstName' },
}));

jest.mock('@react-native-picker/picker', () => {
  const React = require('react');
  const Picker = props => React.createElement('Picker', props, props.children);
  Picker.Item = props => React.createElement('PickerItem', props);
  return { Picker };
});

jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  requestPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  getExpoPushTokenAsync: jest.fn().mockResolvedValue({ data: 'ExponentPushToken[test]' }),
  setNotificationHandler: jest.fn(),
  addNotificationReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  getLastNotificationResponseAsync: jest.fn().mockResolvedValue(null),
  clearLastNotificationResponseAsync: jest.fn().mockResolvedValue(undefined),
  setBadgeCountAsync: jest.fn().mockResolvedValue(true),
  scheduleNotificationAsync: jest.fn().mockResolvedValue('notif-id'),
  cancelScheduledNotificationAsync: jest.fn().mockResolvedValue(undefined),
  dismissAllNotificationsAsync: jest.fn().mockResolvedValue(undefined),
  dismissNotificationAsync: jest.fn().mockResolvedValue(undefined),
  getPresentedNotificationsAsync: jest.fn().mockResolvedValue([]),
  setNotificationChannelAsync: jest.fn().mockResolvedValue(undefined),
  AndroidImportance: { DEFAULT: 3, HIGH: 4, MAX: 5 },
}));

jest.mock('expo-device', () => ({
  isDevice: true,
  deviceName: 'Test Device',
}));

jest.mock('expo-sms', () => ({
  isAvailableAsync: jest.fn().mockResolvedValue(true),
  sendSMSAsync: jest.fn().mockResolvedValue({ result: 'sent' }),
}));

jest.mock('expo-clipboard', () => ({
  setStringAsync: jest.fn(),
  getStringAsync: jest.fn().mockResolvedValue(''),
}));

jest.mock('expo-local-authentication', () => ({
  hasHardwareAsync: jest.fn().mockResolvedValue(false),
  isEnrolledAsync: jest.fn().mockResolvedValue(false),
  authenticateAsync: jest.fn().mockResolvedValue({ success: true }),
  supportedAuthenticationTypesAsync: jest.fn().mockResolvedValue([]),
  AuthenticationType: { FINGERPRINT: 1, FACIAL_RECOGNITION: 2 },
}));

jest.mock('expo-crypto', () => ({
  randomUUID: jest.fn(() => 'test-uuid-1234'),
}));

jest.mock('expo-camera', () => ({
  Camera: 'Camera',
  useCameraPermissions: jest.fn(() => [{ granted: false }, jest.fn()]),
}));

jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(),
  openAuthSessionAsync: jest.fn().mockResolvedValue({ type: 'cancel' }),
}));

jest.mock('expo-iap', () => ({
  initConnection: jest.fn().mockResolvedValue(true),
  fetchProducts: jest.fn().mockResolvedValue([{ id: 'com.borrowhood.app.verification', displayPrice: '$1.99' }]),
  getAvailablePurchases: jest.fn().mockResolvedValue([]),
  getPendingTransactionsIOS: jest.fn().mockResolvedValue([]),
  syncIOS: jest.fn().mockResolvedValue(true),
  requestPurchase: jest.fn(),
  finishTransaction: jest.fn().mockResolvedValue(undefined),
  purchaseUpdatedListener: jest.fn(() => ({ remove: jest.fn() })),
  purchaseErrorListener: jest.fn(() => ({ remove: jest.fn() })),
}));

jest.mock('expo-font', () => ({
  useFonts: jest.fn(() => [true]),
  loadAsync: jest.fn(),
  isLoaded: jest.fn(() => true),
}));

jest.mock('@expo-google-fonts/dm-sans', () => ({
  useFonts: jest.fn(() => [true]),
  DMSans_400Regular: 'DMSans_400Regular',
  DMSans_500Medium: 'DMSans_500Medium',
  DMSans_600SemiBold: 'DMSans_600SemiBold',
  DMSans_700Bold: 'DMSans_700Bold',
}));

jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(),
  hideAsync: jest.fn(),
}));

jest.mock('expo-status-bar', () => ({
  StatusBar: 'StatusBar',
}));

// ============================================
// Icon / vector-icons mock
// ============================================
jest.mock('@expo/vector-icons', () => {
  const Text = require('react-native').Text;
  return {
    Ionicons: Text,
    MaterialIcons: Text,
    FontAwesome: Text,
    Feather: Text,
    createIconSet: () => Text,
  };
});

// ============================================
// Third-party native module mocks
// ============================================
jest.mock('react-native-gesture-handler', () => {
  const View = require('react-native').View;
  // Expose native gesture callbacks so tests can drive a drag, release or cancellation.
  const Pan = () => {
    const pan = { config: {}, handlers: {} };
    pan.simultaneousWithExternalGesture = gesture => { pan.config.simultaneous = gesture; return pan; };
    for (const name of ['enabled', 'hitSlop', 'minDistance', 'maxPointers', 'activeOffsetX', 'activeOffsetY', 'failOffsetX', 'failOffsetY']) {
      pan[name] = value => { pan.config[name] = value; return pan; };
    }
    for (const name of ['onTouchesDown', 'onBegin', 'onStart', 'onUpdate', 'onEnd', 'onFinalize']) {
      pan[name] = callback => { pan.handlers[name] = callback; return pan; };
    }
    return pan;
  };
  return {
    Gesture: { Pan, Native: () => ({ native: true }) },
    GestureDetector: ({ children }) => children,
    DrawerLayout: View,
    State: {},
    ScrollView: require('react-native').ScrollView,
    Slider: View,
    Switch: View,
    TextInput: require('react-native').TextInput,
    ToolbarAndroid: View,
    ViewPagerAndroid: View,
    DrawerLayoutAndroid: View,
    WebView: View,
    NativeViewGestureHandler: View,
    TapGestureHandler: View,
    FlingGestureHandler: View,
    ForceTouchGestureHandler: View,
    LongPressGestureHandler: View,
    PanGestureHandler: View,
    PinchGestureHandler: View,
    RotationGestureHandler: View,
    RawButton: View,
    BaseButton: View,
    RectButton: View,
    BorderlessButton: View,
    FlatList: require('react-native').FlatList,
    gestureHandlerRootHOC: jest.fn((comp) => comp),
    Directions: {},
    GestureHandlerRootView: View,
  };
});

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: ({ children }) => children,
  SafeAreaView: require('react-native').View,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('react-native-screens', () => ({
  enableScreens: jest.fn(),
  FullWindowOverlay: require('react-native').View,
}));

jest.mock('@gorhom/bottom-sheet', () => {
  const View = require('react-native').View;
  return {
    __esModule: true,
    default: View,
    BottomSheetView: View,
    BottomSheetBackdrop: View,
    BottomSheetTextInput: require('react-native').TextInput,
    BottomSheetFlatList: require('react-native').FlatList,
    BottomSheetScrollView: require('react-native').ScrollView,
  };
});

jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSigninButton: Object.assign(require('react-native').Pressable, { Size: { Wide: 1 }, Color: { Light: 'light' } }),
  GoogleSignin: {
    configure: jest.fn(),
    hasPlayServices: jest.fn().mockResolvedValue(true),
    signIn: jest.fn().mockResolvedValue({ type: 'success', data: { idToken: 'mock-google-token' } }),
  },
}));

jest.mock('expo-apple-authentication', () => ({
  isAvailableAsync: jest.fn().mockResolvedValue(true),
  signInAsync: jest.fn().mockImplementation(async options => ({ identityToken: 'apple-token', authorizationCode: 'apple-code', state: options.state, fullName: { givenName: 'Chris' } })),
  AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 },
  AppleAuthenticationButtonType: { CONTINUE: 2 },
  AppleAuthenticationButtonStyle: { BLACK: 0, WHITE_OUTLINE: 2 },
  AppleAuthenticationButton: require('react-native').Pressable,
}));

jest.mock('react-native-confetti-cannon', () => 'ConfettiCannon');

jest.mock('react-native-keyboard-aware-scroll-view', () => ({
  KeyboardAwareScrollView: require('react-native').ScrollView,
}));

jest.mock('react-native-webview', () => 'WebView');

jest.mock('@react-native-community/datetimepicker', () => 'DateTimePicker');

// ============================================
// React Navigation mock
// ============================================
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  UNSTABLE_usePreventRemove: jest.fn(),
  useNavigation: () => ({
    navigate: jest.fn(),
    goBack: jest.fn(),
    setOptions: jest.fn(),
    addListener: jest.fn(() => jest.fn()),
    getParent: () => ({ setOptions: jest.fn() }),
  }),
  useRoute: () => ({ params: {} }),
  useFocusEffect: jest.fn((cb) => {
    // Defer like useEffect so const functions are available
    require('react').useEffect(() => { const cleanup = cb(); return cleanup; }, []);
  }),
  useIsFocused: () => true,
}));

// ============================================
// App-level mocks
// ============================================
jest.mock('./src/services/api', () => ({
  __esModule: true,
  default: {
    setAuthToken: jest.fn(),
    // Auth
    login: jest.fn(),
    register: jest.fn(),
    verifySignupCode: jest.fn(),
    resendSignupCode: jest.fn(),
    getMe: jest.fn(),
    forgotPassword: jest.fn(),
    resetPassword: jest.fn(),
    changePassword: jest.fn(),
    loginWithGoogle: jest.fn(),
    loginWithApple: jest.fn(),
    startSocialLinkCode: jest.fn(),
    completeSocialLinkCode: jest.fn(),
    createVerificationPayment: jest.fn(),
    // Users
    getUser: jest.fn(),
    updateProfile: jest.fn(),
    getFriends: jest.fn().mockResolvedValue([]),
    addFriend: jest.fn(),
    removeFriend: jest.fn(),
    getFriendRequests: jest.fn().mockResolvedValue([]),
    acceptFriendRequest: jest.fn(),
    declineFriendRequest: jest.fn(),
    searchUsers: jest.fn().mockResolvedValue([]),
    matchContacts: jest.fn().mockResolvedValue([]),
    getUserRatings: jest.fn().mockResolvedValue([]),
    getUserListings: jest.fn().mockResolvedValue([]),
    // Communities
    getCommunities: jest.fn().mockResolvedValue([]),
    getCommunity: jest.fn(),
    joinCommunity: jest.fn(),
    leaveCommunity: jest.fn(),
    getCommunityChatSummary: jest.fn().mockResolvedValue({ lastMessage: null, unreadCount: 0 }),
    getCommunityChat: jest.fn().mockResolvedValue({ messages: [], readSequence: '0', muted: false, role: 'member' }),
    sendCommunityMessage: jest.fn().mockResolvedValue({ id: 'sent' }),
    markCommunityChatRead: jest.fn().mockResolvedValue({}),
    setCommunityChatMuted: jest.fn().mockResolvedValue({ muted: true }),
    deleteCommunityMessage: jest.fn().mockResolvedValue({}),
    getCommunityMembers: jest.fn().mockResolvedValue([]),
    addCommunityAdmin: jest.fn(),
    removeCommunityMember: jest.fn(),
    getCommunityRejoinRequests: jest.fn().mockResolvedValue([]),
    reviewCommunityRejoinRequest: jest.fn().mockResolvedValue({ success: true }),
    createCommunity: jest.fn(),
    // Listings
    getListings: jest.fn().mockResolvedValue([]),
    getMyListings: jest.fn().mockResolvedValue([]),
    getListing: jest.fn(),
    createListing: jest.fn(),
    updateListing: jest.fn(),
    deleteListing: jest.fn(),
    analyzeListingImage: jest.fn(),
    // Transactions
    getTransactions: jest.fn().mockResolvedValue([]),
    getMessageDelivery: jest.fn(),
    getMessageCapabilities: jest.fn().mockResolvedValue({ idempotentMessages: false }),
    getTransaction: jest.fn(),
    createTransaction: jest.fn(),
    approveTransaction: jest.fn(),
    declineTransaction: jest.fn(),
    confirmPayment: jest.fn(),
    confirmPickup: jest.fn(),
    confirmReturn: jest.fn(),
    rateTransaction: jest.fn(),
    // Notifications
    getNotifications: jest.fn().mockResolvedValue({ notifications: [], unreadCount: 0 }),
    markNotificationRead: jest.fn(),
    markAllNotificationsRead: jest.fn(),
    updatePushToken: jest.fn(),
    revokePushDevice: jest.fn().mockResolvedValue({}),
    getBadgeCount: jest.fn().mockResolvedValue({ messages: 0, notifications: 0, actions: 0, total: 0 }),
    // Messages
    getConversations: jest.fn().mockResolvedValue([]),
    getConversation: jest.fn(),
    sendMessage: jest.fn(),
    markConversationRead: jest.fn(),
    // Requests
    getRequests: jest.fn().mockResolvedValue([]),
    getMyRequests: jest.fn().mockResolvedValue([]),
    getRequest: jest.fn(),
    createRequest: jest.fn(),
    updateRequest: jest.fn(),
    deleteRequest: jest.fn(),
    offerItem: jest.fn(),
    getRequestOffers: jest.fn().mockResolvedValue([]),
    withdrawOffer: jest.fn(),
    getCircles: jest.fn().mockResolvedValue([]),
    getCircle: jest.fn(),
    // Saved
    getSavedListings: jest.fn().mockResolvedValue([]),
    saveListing: jest.fn(),
    unsaveListing: jest.fn(),
    checkSaved: jest.fn().mockResolvedValue({ saved: false }),
    // Feed
    getProjectIdeas: jest.fn().mockResolvedValue([]),
    getProjects: jest.fn().mockResolvedValue([]),
    getProject: jest.fn(), createProject: jest.fn(), updateProjectItem: jest.fn(), linkProjectExchange: jest.fn(),
    resetProjectItem: jest.fn(), addProjectItem: jest.fn(), deleteProjectItem: jest.fn(), deleteProject: jest.fn(),
    getFeed: jest.fn().mockResolvedValue({ items: [], hasMore: false }),
    recordFeedEvents: jest.fn().mockResolvedValue({ ok: true }),
    getBlockedUsers: jest.fn().mockResolvedValue({ people: [], next: null }),
    getUserSafety: jest.fn().mockResolvedValue({ blocked: false }),
    blockUser: jest.fn().mockResolvedValue({ blocked: true }),
    unblockUser: jest.fn().mockResolvedValue({ blocked: false }),
    getContentReportStatus: jest.fn().mockResolvedValue({ submitted: false }),
    reportContent: jest.fn().mockResolvedValue({ ok: true }),
    blockContentAuthor: jest.fn().mockResolvedValue({ ok: true }),
    reportUser: jest.fn().mockResolvedValue({ ok: true }),
    // Categories
    getCategories: jest.fn().mockResolvedValue([]),
    // Subscriptions
    getCurrentSubscription: jest.fn(),
    createSubscription: jest.fn(),
    cancelSubscription: jest.fn(),
    reactivateSubscription: jest.fn(),
    checkSubscriptionAccess: jest.fn(),
    // Payment methods
    getPaymentMethods: jest.fn().mockResolvedValue([]),
    addPaymentMethod: jest.fn(),
    removePaymentMethod: jest.fn(),
    setDefaultPaymentMethod: jest.fn(),
    // Disputes
    getDisputes: jest.fn().mockResolvedValue([]),
    getDispute: jest.fn(),
    fileDispute: jest.fn().mockResolvedValue({ id: 'test-dispute-id', status: 'awaitingResponse' }),
    respondToDispute: jest.fn().mockResolvedValue({ success: true, status: 'underReview' }),
    resolveDispute: jest.fn().mockResolvedValue({ success: true }),
    // Discussions
    reactToDiscussion: jest.fn().mockResolvedValue({}),
    removeDiscussionReaction: jest.fn().mockResolvedValue({}),
    reactToRequestDiscussion: jest.fn().mockResolvedValue({}),
    removeRequestDiscussionReaction: jest.fn().mockResolvedValue({}),
    reactToCommunityMessage: jest.fn().mockResolvedValue({}),
    removeCommunityReaction: jest.fn().mockResolvedValue({}),
    getDiscussions: jest.fn().mockResolvedValue({ discussions: [], count: 0 }),
    getRequestDiscussions: jest.fn().mockResolvedValue({ discussions: [], count: 0 }),
    // Referrals
    getReferralCode: jest.fn().mockResolvedValue({ referralCode: '' }),
    getReferralStatus: jest.fn().mockResolvedValue({ referralCount: 0, eligible: false, rewardClaimed: false }),
    claimReferralReward: jest.fn(),
    // Identity
    startIdentityVerification: jest.fn().mockResolvedValue({ verificationUrl: 'https://verify.stripe.com/start/test_session' }),
    getVerificationEligibility: jest.fn().mockResolvedValue({ mode: 'free_launch', productId: 'com.borrowhood.app.verification', appAccountToken: '11111111-1111-4111-8111-111111111111', paymentRequired: false, canStartVerification: true, hasVerificationPurchase: false, isVerified: false }),
    confirmAppleVerificationPurchase: jest.fn(),
    checkVerification: jest.fn(),
    // Uploads
    uploadImage: jest.fn().mockResolvedValue('https://test.s3.amazonaws.com/test.jpg'),
    uploadImages: jest.fn().mockResolvedValue(['https://test.s3.amazonaws.com/test.jpg']),
    getPresignedUrl: jest.fn(),
    // Onboarding
    updateOnboardingStep: jest.fn(),
    completeOnboarding: jest.fn(),
    // Connect
    getConnectStatus: jest.fn().mockResolvedValue(null),
    createConnectAccount: jest.fn(),
    getConnectOnboardingLink: jest.fn(),
    getConnectBalance: jest.fn().mockResolvedValue({ available: 0, pending: 0 }),
    // Rental methods
    approveRental: jest.fn(),
    declineRental: jest.fn(),
    confirmRentalPickup: jest.fn(),
    confirmRentalReturn: jest.fn(),
    confirmRentalPayment: jest.fn(),
    fileDamageClaim: jest.fn(),
    submitDamageClaim: jest.fn(),
    chargeLateF: jest.fn(),
    createLateFee: jest.fn(),
    getRentalPaymentStatus: jest.fn(),
    // Community extras
    getNearbyCommunities: jest.fn().mockResolvedValue([]),
    getNearbyNeighborhoods: jest.fn().mockResolvedValue([]),
    getSuggestedUsers: jest.fn().mockResolvedValue([]),
    updateCommunity: jest.fn(),
    deleteCommunity: jest.fn(),
    // Sustainability / Badges / Bundles / Circles
    getSustainabilityStats: jest.fn().mockResolvedValue({ itemsBorrowed: 0, itemsLent: 0, co2Saved: 0, moneySaved: 0 }),
    getSustainabilityCommunity: jest.fn().mockResolvedValue({ totalItems: 0, totalTransactions: 0 }),
    getCommunitySustainability: jest.fn().mockResolvedValue({ name: 'Community', memberCount: 0, totalTransactions: 0, totalSavedCents: 0, totalCo2SavedKg: 0 }),
    getBadges: jest.fn().mockResolvedValue([]),
    getAllBadges: jest.fn().mockResolvedValue([]),
    getMyBadges: jest.fn().mockResolvedValue([]),
    getUserBadges: jest.fn().mockResolvedValue([]),
    getBadgesLeaderboard: jest.fn().mockResolvedValue([]),
    getLeaderboard: jest.fn().mockResolvedValue([]),
    checkBadges: jest.fn().mockResolvedValue([]),
    getBundles: jest.fn().mockResolvedValue([]),
    getMyBundles: jest.fn().mockResolvedValue([]),
    createBundle: jest.fn(),
    deleteBundle: jest.fn(),
    getCircles: jest.fn().mockResolvedValue([]),
    getCircle: jest.fn(),
    createCircle: jest.fn(),
    inviteToCircle: jest.fn(),
    joinCircle: jest.fn(),
    leaveCircle: jest.fn(),
    getSeasonalSuggestions: jest.fn().mockResolvedValue([]),
    getSeasonalFeatured: jest.fn().mockResolvedValue([]),
    // Library
    getLibrary: jest.fn().mockResolvedValue([]),
    donateToLibrary: jest.fn(),
    checkoutLibraryItem: jest.fn(),
    returnLibraryItem: jest.fn(),
    // Discussion extras
    getDiscussionReplies: jest.fn().mockResolvedValue([]),
    getDiscussionThread: jest.fn(),
    getRequestDiscussionThread: jest.fn(),
    createDiscussion: jest.fn(),
    deleteDiscussion: jest.fn(),
    // Subscription extras
    getSubscriptionTiers: jest.fn().mockResolvedValue([]),
    retrySubscriptionPayment: jest.fn(),
    createPaymentIntent: jest.fn(),
    refundPayment: jest.fn(),
    // Identity extras
    getIdentityStatus: jest.fn(),
    getVerificationStatus: jest.fn().mockResolvedValue({ status: 'none' }),
    createVerificationSession: jest.fn().mockResolvedValue({ sessionId: 'vs_test', ephemeralKeySecret: 'ek_test' }),
    // Notification preferences
    getNotificationPreferences: jest.fn().mockResolvedValue({
      borrowRequests: true,
      messages: true,
      friendRequests: true,
      communityUpdates: true,
      marketing: false,
    }),
    updateNotificationPreferences: jest.fn(),
    // Request extras
    renewRequest: jest.fn(),
    // Dispute extras
    submitDisputeEvidence: jest.fn(),
    addDisputeEvidence: jest.fn(),
    // Earnings
    getEarnings: jest.fn().mockResolvedValue({ balance: { available: 0 }, stats: { totalEarned: 0, totalRentals: 0, averagePerRental: 0, activeRentals: 0 }, recentTransactions: [], payouts: [], hasConnectAccount: true }),
    // Cancel rental
    cancelRental: jest.fn(),
    getExchangeIssueStatus: jest.fn().mockResolvedValue({damageSubmitted:false,missingSubmitted:false}),
    followUpReturnReport: jest.fn().mockResolvedValue({}),
    getReturnHelp: jest.fn().mockResolvedValue({reports:[],restriction:null}),
    getAdminReports: jest.fn().mockResolvedValue({reports:[],counts:{total:0,ready:0,waiting:0,appeals:0,reviewed:0},page:1,hasMore:false}),
  reportNonReturn: jest.fn(), extendReturn: jest.fn(), respondReturnReport: jest.fn(), reviewReturnReport: jest.fn(),
  extendPickup: jest.fn(),
    // Find account
    findAccount: jest.fn(),
  },
}));

jest.mock('./src/utils/haptics', () => ({
  haptics: {
    light: jest.fn(),
    medium: jest.fn(),
    heavy: jest.fn(),
    selection: jest.fn(),
    success: jest.fn(),
    warning: jest.fn(),
    error: jest.fn(),
  },
}));

jest.mock('./src/hooks/usePushNotifications', () => ({ __esModule: true, default: jest.fn(() => {}), resetPushSession: jest.fn().mockResolvedValue(undefined) }));

jest.mock('./src/hooks/useBiometrics', () =>
  jest.fn(() => ({
    isBiometricsAvailable: false,
    isBiometricsEnabled: false,
    biometricType: null,
    enableBiometrics: jest.fn(),
    disableBiometrics: jest.fn(),
    refreshBiometrics: jest.fn(),
  }))
);

// Gesture Handler 3 exposes swipe rows through its dedicated entry point.
jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => require('react-native').View);
