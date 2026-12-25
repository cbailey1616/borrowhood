import NeighborAvatar, { InitialsAvatar } from '../../components/NeighborAvatar';
import { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Linking,
  Share, } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn } from 'react-native-reanimated';
import useReduceMotion from '../../hooks/useReduceMotion';
import { LinearGradient } from 'expo-linear-gradient';
import * as Contacts from 'expo-contacts/legacy';
import { Ionicons } from '../../components/Icon';
import HapticPressable from '../../components/HapticPressable';
import SearchBar from '../../components/SearchBar';
import OnboardingProgressBar from '../../components/OnboardingProgressBar';
import ActionSheet from '../../components/ActionSheet';
import { friendshipLabel, friendshipStatus, requestOrAcceptFriend } from '../../utils/friendship';
import { indexPhoneContacts } from '../../utils/contactPhone';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { inviteMessage, inviteToBorrowhood } from '../../utils/invites';
import { haptics } from '../../utils/haptics';
import { CARD_SURFACE, COLORS, SPACING, RADIUS, TYPOGRAPHY, ENABLE_PAID_TIERS, ENABLE_PROFILE_SHARING } from '../../utils/config';

export default function OnboardingFriendsScreen({ navigation, route }) {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const joinedCommunityId = route.params?.joinedCommunityId;

  const [searchQuery, setSearchQuery] = useState('');
  const query = searchQuery.trim().replace(/\s+/g, ' ');
  const showSearch = query.length >= 2;
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const [searchVersion, setSearchVersion] = useState(0);
  const [searchFocus, setSearchFocus] = useState(0);
  const [addedFriends, setAddedFriends] = useState({});

  // Suggested neighbors
  const [suggestedUsers, setSuggestedUsers] = useState([]);
  const [isLoadingSuggested, setIsLoadingSuggested] = useState(false);

  // Contact matching
  const [contactMatches, setContactMatches] = useState([]);
  const [otherContacts, setOtherContacts] = useState([]);
  const [limitedAccess, setLimitedAccess] = useState(false);
  const [isSyncingContacts, setIsSyncingContacts] = useState(false);

  const [addingFriendId, setAddingFriendId] = useState(null);
  const [errorSheet, setErrorSheet] = useState({ visible: false, title: '', message: '' });
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardWillShow', () => setKeyboardVisible(true));
    const hideSub = Keyboard.addListener('keyboardWillHide', () => setKeyboardVisible(false));
    return () => { showSub.remove(); hideSub.remove(); };
  }, []);

  useEffect(() => {
    if (joinedCommunityId) {
      fetchSuggestedUsers();
    }
  }, [joinedCommunityId]);

  const fetchSuggestedUsers = async () => {
    setIsLoadingSuggested(true);
    try {
      const data = await api.getSuggestedUsers(joinedCommunityId);
      setSuggestedUsers(data);
    } catch (error) {
      console.warn('Failed to fetch suggested users:', error);
    } finally {
      setIsLoadingSuggested(false);
    }
  };

  // Ignore late responses when the user changes or clears the search.
  useEffect(() => {
    setSearchResults([]);
    setSearchError(false);
    setIsSearching(showSearch);
    if (!showSearch) return;

    let cancelled = false;
    const timeout = setTimeout(async () => {
      try {
        const results = await api.searchUsers(query);
        if (!cancelled) setSearchResults(results);
      } catch {
        if (!cancelled) setSearchError(true);
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    }, 300);

    return () => { cancelled = true; clearTimeout(timeout); };
  }, [query, showSearch, searchVersion]);

  const handleSyncContacts = async () => {
    Keyboard.dismiss();
    setIsSyncingContacts(true);
    setContactMatches([]);
    setOtherContacts([]);
    setLimitedAccess(false);
    try {
      const { status, canAskAgain, accessPrivileges } = await Contacts.requestPermissionsAsync();
      if (status !== 'granted') {
        setErrorSheet({
          visible: true,
          title: 'Contacts are off',
          message: 'You can still search by name or email without sharing your contacts.',
          offerSettings: !canAskAgain,
        });
        return;
      }

      const { data } = await Contacts.getContactsAsync({
        fields: [Contacts.Fields.PhoneNumbers, Contacts.Fields.Name, Contacts.Fields.FirstName, Contacts.Fields.LastName],
        sort: Contacts.SortTypes.FirstName,
      });

      // Match every usable number, even without a saved name. Names stay on the device.
      const contacts = indexPhoneContacts(data);
      const matches = contacts.numbers.length ? await api.matchContacts(contacts.numbers) : [];
      const others = contacts.unmatched(matches);
      setLimitedAccess(accessPrivileges === 'limited');
      if (!contacts.numbers.length && !others.length) {
        setErrorSheet({
          visible: true,
          title: 'No phone numbers found',
          message: 'Try searching by name or email.',
        });
        return;
      }

      setContactMatches(matches.map(contacts.withSavedNames));
      setOtherContacts(others);
    } catch {
      setErrorSheet({ visible: true, title: 'Couldn’t check contacts', message: 'Try syncing again or search by name or email.' });
    } finally {
      setIsSyncingContacts(false);
    }
  };

  const handleInviteFriends = async () => {
    try {
      await Share.share({
        message: inviteMessage(user?.id),
      });
    } catch (error) {
      // User cancelled share
    }
  };

  const handleInviteContact = async (contact) => {
    try {
      await inviteToBorrowhood(contact.phone, inviteMessage(user?.id));
    } catch (error) {
      // User cancelled share
    }
  };

  const handleAddFriend = async (user) => {
    setAddingFriendId(user.id);
    try {
      const status = await requestOrAcceptFriend(user);
      setAddedFriends(prev => ({ ...prev, [user.id]: status }));
      haptics.light();
    } catch (error) {
      setErrorSheet({ visible: true, title: 'Couldn’t update friend request', message: 'Please try again.' });
    } finally {
      setAddingFriendId(null);
    }
  };

  const handleContinue = async () => {
    haptics.medium();
    try {
      await api.updateOnboardingStep(3);
    } catch (e) {}
    if (!ENABLE_PAID_TIERS) {
      navigation.navigate('OnboardingComplete');
    } else {
      navigation.navigate('OnboardingPlan');
    }
  };

  const statusFor = item => addedFriends[item.id] || friendshipStatus(item);
  const addedAnyone = Object.keys(addedFriends).length > 0;

  const renderUserRow = (item) => (
    <View style={styles.friendCard} key={item.id}>
      <View style={styles.friendRow}>
        <NeighborAvatar name={[item.firstName, item.lastName].filter(Boolean).join(' ')}
          userId={item.id} uri={item.profilePhotoUrl} size={44} style={styles.friendAvatar} />
        <View style={styles.friendInfo}>
          <Text maxFontSizeMultiplier={1.4} style={styles.friendName}>{[item.firstName, item.lastName].filter(Boolean).join(' ')}</Text>
          {item.contactName ? (
            <Text style={styles.friendLocation}>In your contacts as “{item.contactName}”</Text>
          ) : item.city ? (
            <Text style={styles.friendLocation}>{[item.city, item.state].filter(Boolean).join(', ')}</Text>
          ) : null}
        </View>
        {['accepted', 'pending'].includes(statusFor(item)) ? (
          <View style={styles.requestedBadge}>
            <Text maxFontSizeMultiplier={1.4} style={styles.requestedText}>
              {friendshipLabel(statusFor(item))}
            </Text>
          </View>
        ) : (
          <HapticPressable
            style={[styles.addButton, addingFriendId === item.id && { opacity: 0.5 }]}
            onPress={() => handleAddFriend(item)}
            accessibilityLabel={friendshipLabel(statusFor(item))}
            disabled={!!addingFriendId}
            haptic="light"
          >
            {addingFriendId === item.id ? (
              <ActivityIndicator color={COLORS.spinner} size="small" />
            ) : (
              <Text style={styles.requestedText}>{friendshipLabel(statusFor(item))}</Text>
            )}
          </HapticPressable>
        )}
      </View>
    </View>
  );

  // Focus a blank field. A saved label is never a directory search term.
  const startManualSearch = () => {
    setSearchQuery('');
    setSearchFocus(value => value + 1);
  };

  const renderContactRow = (contact) => (
    <View style={styles.contactRow} key={contact.id}>
      <InitialsAvatar name={contact.name} size={40} style={styles.contactAvatar} />
      <View style={styles.friendInfo}>
        <Text maxFontSizeMultiplier={1.4} style={styles.friendName}>{contact.name}</Text>
      </View>
      <HapticPressable
        style={styles.addButton}
        accessibilityLabel={`Search by name or email for ${contact.name}`}
        onPress={startManualSearch}
        haptic="light"
      >
        <Text maxFontSizeMultiplier={1.4} style={styles.actionButtonText}>Search</Text>
      </HapticPressable>
      {ENABLE_PROFILE_SHARING && !!contact.phone && (
        <HapticPressable style={styles.inviteButton} onPress={() => handleInviteContact(contact)} haptic="light">
          <Text maxFontSizeMultiplier={1.4} style={styles.inviteButtonText}>Invite</Text>
        </HapticPressable>
      )}
    </View>
  );

  const discoveryRows = useMemo(() => {
    const matchedIds = new Set(contactMatches.map(person => person.id));
    const neighbors = suggestedUsers.filter(person => !matchedIds.has(person.id));
    const rows = [];
    if (contactMatches.length) {
      rows.push({ type: 'header', key: 'contacts-header', title: 'On Borrowhood' });
      for (const person of contactMatches) rows.push({ ...person, type: 'user', key: `contact-${person.id}` });
    }
    if (neighbors.length) {
      rows.push({ type: 'header', key: 'suggested-header', title: 'Your Neighbors' });
      for (const person of neighbors) rows.push({ ...person, type: 'user', key: `suggested-${person.id}` });
    }
    if (otherContacts.length) {
      rows.push({ type: 'header', key: 'other-header', title: 'Other contacts',
        hint: 'No phone match. Try the name or email they used to sign up.' });
      otherContacts.forEach((contact, index) => {
        rows.push({ ...contact, type: 'contact', key: `phone-${contact.id ?? index}` });
      });
    }
    return rows;
  }, [contactMatches, otherContacts, suggestedUsers]);

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top + SPACING.xl }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <OnboardingProgressBar step={3} total={4} />

      <HapticPressable
        style={styles.backButton}
        onPress={() => navigation.goBack()}
        haptic="light"
      >
        <Ionicons name="chevron-back" size={22} illustrated={false} color={COLORS.text} />
      </HapticPressable>

      <Animated.View style={styles.stepContainer} entering={reduceMotion ? undefined : FadeIn.duration(180)}>
        <Text style={styles.title}>Find Friends</Text>
        <Text style={styles.subtitle}>
          Add friends to share items just with people you know
        </Text>

        <SearchBar
          key={searchFocus}
          autoFocus={searchFocus > 0}
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search by name or email"
          testID="Onboarding.Friends.searchBar"
        />

        {/* Action buttons */}
        {!showSearch && (
          <View style={styles.actionRow}>
            <HapticPressable
              style={styles.actionButton}
              onPress={handleSyncContacts}
              disabled={isSyncingContacts}
              haptic="medium"
              testID="Onboarding.Friends.syncContacts"
            >
              {isSyncingContacts ? (
                <ActivityIndicator color={COLORS.spinner} size="small" />
              ) : (
                <Ionicons name="call-outline" size={22} illustrated={false} color={COLORS.primary} />
              )}
              <Text maxFontSizeMultiplier={1.4} style={styles.actionButtonText}>Sync Contacts</Text>
            </HapticPressable>

            {ENABLE_PROFILE_SHARING && (
              <HapticPressable
                style={styles.actionButton}
                onPress={handleInviteFriends}
                haptic="light"
                testID="Onboarding.Friends.invite"
              >
                <Ionicons name="share-outline" size={22} illustrated={false} color={COLORS.primary} />
                <Text maxFontSizeMultiplier={1.4} style={styles.actionButtonText}>Invite Friends</Text>
              </HapticPressable>
            )}
          </View>
        )}

        {!showSearch && limitedAccess && (
          <Text accessibilityLiveRegion="polite" style={styles.emptyText}>Only selected contacts are available.</Text>
        )}

        {/* Search results */}
        {isSearching ? (
          <ActivityIndicator color={COLORS.spinner} style={styles.loader} />
        ) : showSearch && searchError ? (
          <View style={styles.emptyPrompt}>
            <Text accessibilityRole="alert" style={styles.emptyText}>Couldn’t search for people.</Text>
            <HapticPressable style={styles.addButton} onPress={() => setSearchVersion(v => v + 1)}>
              <Text style={styles.actionButtonText}>Retry</Text>
            </HapticPressable>
          </View>
        ) : showSearch ? (
          <FlatList
            keyboardShouldPersistTaps="handled"
            data={searchResults}
            keyExtractor={(item) => item.id}
            style={styles.list}
            renderItem={({ item }) => renderUserRow(item)}
            ListEmptyComponent={
              <Text style={styles.noResults}>No people found. Try the name or email they used to sign up.</Text>
            }
          />
        ) : (
          <FlatList
            keyboardShouldPersistTaps="handled"
            data={discoveryRows}
            keyExtractor={(item) => item.key || item.id}
            style={styles.list}
            renderItem={({ item }) => {
              if (item.type === 'header') {
                return (
                  <View>
                    <Text accessibilityRole="header" style={styles.sectionHeader}>{item.title}</Text>
                    {item.hint && <Text style={styles.friendLocation}>{item.hint}</Text>}
                  </View>
                );
              }
              if (item.type === 'contact') {
                return renderContactRow(item);
              }
              return renderUserRow(item);
            }}
            ListEmptyComponent={
              isLoadingSuggested ? (
                <ActivityIndicator color={COLORS.spinner} style={styles.loader} />
              ) : (
                <View style={styles.emptyPrompt}>
                  <Ionicons name="people-outline" size={22} color={COLORS.gray[600]} />
                  <Text style={styles.emptyText}>
                    Search for friends or sync your contacts to find them
                  </Text>
                </View>
              )
            }
          />
        )}
      </Animated.View>

      {!keyboardVisible && (
        <View style={[styles.footer, { paddingBottom: insets.bottom + SPACING.lg }]}>
          <HapticPressable
            scaleDown={0.97}
            onPress={handleContinue}
            haptic="medium"
            testID="Onboarding.Friends.continue"
          >
            <LinearGradient
              colors={[COLORS.primary, COLORS.primaryDark]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.primaryButton}
            >
              <Text style={styles.primaryButtonText}>
                {addedAnyone ? 'Continue' : 'Skip for now'}
              </Text>
              {addedAnyone && <Ionicons name="arrow-forward" size={22} illustrated={false} color={COLORS.white} />}
            </LinearGradient>
          </HapticPressable>
        </View>
      )}

      <ActionSheet
        isVisible={errorSheet.visible}
        onClose={() => setErrorSheet({ visible: false, title: '', message: '' })}
        title={errorSheet.title}
        message={errorSheet.message}
        actions={errorSheet.offerSettings ? [{ label: 'Open Settings', onPress: () => Linking.openSettings() }] : []}
        cancelLabel="Dismiss"
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  backButton: {
    position: 'absolute',
    top: 56,
    left: SPACING.lg,
    zIndex: 10,
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepContainer: {
    flex: 1,
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.md,
  },
  title: {
    ...TYPOGRAPHY.h2,
    color: COLORS.text,
    marginBottom: SPACING.xs,
  },
  subtitle: {
    ...TYPOGRAPHY.footnote,
    color: COLORS.textSecondary,
    marginBottom: SPACING.md,
  },
  actionRow: {
    flexDirection: 'row',
    gap: SPACING.md,
    marginTop: SPACING.md,
    marginBottom: SPACING.lg,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.surface,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.md,
  },
  actionButtonText: { ...TYPOGRAPHY.label,
    color: COLORS.primary,
  },
  sectionHeader: { ...TYPOGRAPHY.caption1,
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  loader: {
    marginTop: SPACING.xxl,
  },
  list: {
    ...CARD_SURFACE,
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
  },
  cardBox: { ...CARD_SURFACE, borderWidth: 1, borderColor: COLORS.border },
  friendCard: {
    padding: SPACING.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.separator,
  },
  friendRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  friendAvatar: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.primaryMuted,
  },
  friendInfo: {
    flex: 1,
    marginLeft: SPACING.md,
  },
  friendName: { ...TYPOGRAPHY.buttonSmall,
    color: COLORS.text,
  },
  friendLocation: {
    ...TYPOGRAPHY.footnote,
    color: COLORS.textSecondary,
  },
  addButton: {
    maxWidth: '46%', minHeight: 44, paddingHorizontal: SPACING.sm,
    borderRadius: RADIUS.full,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  requestedBadge: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 2,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  requestedText: { ...TYPOGRAPHY.label,
    color: COLORS.textSecondary,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.sm,
  },
  contactAvatar: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.primaryMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inviteButton: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 2,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.tints.primary20,
  },
  inviteButtonText: { ...TYPOGRAPHY.label,
    color: COLORS.primary,
  },
  emptyPrompt: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.xxl * 2,
    gap: SPACING.md,
  },
  emptyText: {
    ...TYPOGRAPHY.footnote,
    color: COLORS.textMuted,
    textAlign: 'center',
  },
  noResults: {
    textAlign: 'center',
    color: COLORS.textMuted,
    ...TYPOGRAPHY.footnote,
    marginTop: SPACING.xl,
  },
  footer: {
    paddingHorizontal: SPACING.xl,
  },
  primaryButton: {
    flexDirection: 'row',
    padding: 17,
    borderRadius: RADIUS.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    shadowColor: COLORS.primaryDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  primaryButtonText: { ...TYPOGRAPHY.headline,
    fontSize: TYPOGRAPHY.h3.fontSize,
    color: COLORS.white,
  },
});
