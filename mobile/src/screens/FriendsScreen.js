import { friendshipLabel, friendshipStatus, requestOrAcceptFriend } from '../utils/friendship';
import RefreshControl from '../components/HapticRefreshControl';
import TextInput from '../components/AppTextInput';
import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  useWindowDimensions,
  ActivityIndicator,
  Linking,
} from 'react-native';
import * as Contacts from 'expo-contacts/legacy';
import { inviteMessage, inviteToBorrowhood } from '../utils/invites';
import { useAuth } from '../context/AuthContext';
import { useError } from '../context/ErrorContext';
import { Ionicons } from '../components/Icon';
import HeroIcon from '../components/HeroIcon';
import HapticPressable from '../components/HapticPressable';
import ActionButton from '../components/ActionButton';
import ActionSheet from '../components/ActionSheet';
import SegmentedControl from '../components/SegmentedControl';
import LayeredCard from '../components/LayeredCard';
import MemberSummary from '../components/MemberSummary';
import VerifiedBadge from '../components/VerifiedBadge';
import api from '../services/api';
import { haptics } from '../utils/haptics';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY, ENABLE_PROFILE_SHARING } from '../utils/config';

export default function FriendsScreen({ navigation, route }) {
  const { user } = useAuth();
  const { showError } = useError();
  const [activeTab, setActiveTab] = useState(route?.params?.initialTab || 'friends'); // 'friends', 'requests', 'contacts', or 'search'
  const [friends, setFriends] = useState([]);
  const [friendRequests, setFriendRequests] = useState([]);
  const [contactMatches, setContactMatches] = useState([]);
  const [nonUserContacts, setNonUserContacts] = useState([]);
  const [searchResults, setSearchResults] = useState([]);
  const [contactsError, setContactsError] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const [searchVersion, setSearchVersion] = useState(0);
  const { width, fontScale } = useWindowDimensions();
  const stackPerson = width < 390 || fontScale > 1.15;
  const contactVersion = useRef(0);
  const adding = useRef(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingRequests, setIsLoadingRequests] = useState(true);
  const [friendsError, setFriendsError] = useState(false);
  const [requestsError, setRequestsError] = useState(false);
  const [isLoadingContacts, setIsLoadingContacts] = useState(false);
  const [contactsFetched, setContactsFetched] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [addingId, setAddingId] = useState(null);
  const [responding, setResponding] = useState(null);
  const [contactsPermission, setContactsPermission] = useState(null);
  const [removeFriendSheetVisible, setRemoveFriendSheetVisible] = useState(false);
  const [addFriendsVisible, setAddFriendsVisible] = useState(false);
  const [selectedFriend, setSelectedFriend] = useState(null);
  const searchInputRef = useRef(null);
  const switchTab = tab => { setSearch(''); setActiveTab(tab); };
  const findingFriends = activeTab === 'contacts' || activeTab === 'search';

  const fetchFriends = useCallback(async () => {
    try {
      const data = await api.getFriends();
      setFriends(data);
      setFriendsError(false);
    } catch (error) {
      setFriendsError(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const fetchFriendRequests = useCallback(async () => {
    try {
      const data = await api.getFriendRequests();
      setFriendRequests(data);
      setRequestsError(false);
    } catch (error) {
      setRequestsError(true);
    } finally {
      setIsLoadingRequests(false);
    }
  }, []);

  const fetchContactMatches = useCallback(async () => {
    const version = ++contactVersion.current;
    setContactsError(false);
    setContactMatches([]);
    setNonUserContacts([]);
    setIsLoadingContacts(true);
    try {
      // Check current permission without prompting
      let { status } = await Contacts.getPermissionsAsync();
      if (version !== contactVersion.current) return;

      // If undetermined, show the system prompt
      if (status === 'undetermined') {
        const result = await Contacts.requestPermissionsAsync();
        status = result.status;
      }

      if (version !== contactVersion.current) return;
      setContactsPermission(status);

      if (status !== 'granted') return;

      // Get contacts with phone numbers
      const { data } = await Contacts.getContactsAsync({
        fields: [Contacts.Fields.PhoneNumbers, Contacts.Fields.Name],
      });

      if (version !== contactVersion.current || !data.length) return;

      // Extract all phone numbers
      const phoneNumbers = [];
      const contactMap = new Map(); // Map phone -> contact info
      const allContacts = []; // All contacts with a phone for invite

      data.forEach(contact => {
        const numbers = contact.phoneNumbers?.filter(phone => !!phone.number);
        if (numbers?.length) {
          const firstPhone = numbers[0].number;
          const contactInfo = {
            name: contact.name || 'Unknown',
            phone: firstPhone,
          };

          numbers.forEach(phone => {
            const digits = phone.number.replace(/\D/g, '');
            const normalized = digits.slice(-10);
            if (normalized.length >= 7) {
              phoneNumbers.push(phone.number);
              contactMap.set(normalized, contactInfo);
            }
          });

          if (ENABLE_PROFILE_SHARING) allContacts.push(contactInfo);
        }
      });

      if (ENABLE_PROFILE_SHARING) setNonUserContacts(allContacts);
      const matches = phoneNumbers.length ? await api.matchContacts(phoneNumbers) : [];
      if (version !== contactVersion.current) return;
      setContactMatches(matches.map(person => ({
        ...person, contactName: contactMap.get(person.matchedPhone)?.name,
      })));
      if (ENABLE_PROFILE_SHARING) {
        const matchedContacts = new Set(matches.map(person => contactMap.get(person.matchedPhone)));
        setNonUserContacts(allContacts.filter(contact => !matchedContacts.has(contact)));
      }
    } catch {
      if (version === contactVersion.current) setContactsError(true);
    } finally {
      if (version === contactVersion.current) {
        setIsLoadingContacts(false);
        setContactsFetched(true);
      }
    }
  }, []);

  useEffect(() => {
    fetchFriends();
    fetchFriendRequests();
  }, [fetchFriends, fetchFriendRequests]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      fetchFriends();
      fetchFriendRequests();
      if (activeTab === 'search') setSearchVersion(v => v + 1);
      // Re-check contacts permission when returning from Settings
      if (activeTab === 'contacts') {
        setContactsFetched(false);
        fetchContactMatches();
      }
    });
    return unsubscribe;
  }, [navigation, fetchFriends, fetchFriendRequests, activeTab, fetchContactMatches]);

  // Fetch contacts when switching to contacts tab — always re-check permission
  useEffect(() => {
    if (activeTab === 'contacts') {
      setContactsFetched(false);
      fetchContactMatches();
    }
    return () => { contactVersion.current += 1; };
  }, [activeTab, fetchContactMatches]);

  // Auto-focus search input when switching to search tab
  useEffect(() => {
    if (activeTab === 'search') {
      const timer = setTimeout(() => searchInputRef.current?.focus(), 100);
      return () => clearTimeout(timer);
    }
  }, [activeTab]);

  // Search for users
  useEffect(() => {
    setSearchResults([]);
    setSearchError(false);
    if (activeTab !== 'search' || search.length < 2) {
      setIsSearching(false);
      return;
    }

    let cancelled = false;
    setIsSearching(true);
    const timeoutId = setTimeout(async () => {
      try {
        const results = await api.searchUsers(search);
        if (!cancelled) setSearchResults(results);
      } catch (error) {
        if (!cancelled) setSearchError(true);
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    }, 300);

    return () => { cancelled = true; clearTimeout(timeoutId); };
  }, [search, activeTab, searchVersion]);

  const onRefresh = async () => {
    setIsRefreshing(true);
    const refreshes = [fetchFriends(), fetchFriendRequests()];
    if (activeTab === 'contacts') {
      setContactsFetched(false); // Allow refetch on manual pull-to-refresh
      refreshes.push(fetchContactMatches());
    }
    await Promise.allSettled(refreshes);
    setIsRefreshing(false);
  };

  const handleAcceptRequest = async (request) => {
    setResponding({ id: request.requestId, action: 'accept' });
    try {
      await api.acceptFriendRequest(request.requestId);
      setFriendRequests(prev => prev.filter(r => r.requestId !== request.requestId));
      fetchFriends(); // Refresh friends list
      haptics.success();
    } catch (error) {
      haptics.error();
      showError('Could not accept request', 'Please try again.');
    } finally {
      setResponding(null);
    }
  };

  const handleDeclineRequest = async (request) => {
    setResponding({ id: request.requestId, action: 'decline' });
    try {
      await api.declineFriendRequest(request.requestId);
      setFriendRequests(prev => prev.filter(r => r.requestId !== request.requestId));
    } catch (error) {
      haptics.error();
      showError('Could not decline request', 'Please try again.');
    } finally {
      setResponding(null);
    }
  };

  // Memoize combined contacts list to prevent re-renders
  const contactsData = useMemo(() => {
    // Add stable keys to non-user contacts
    const inviteContacts = nonUserContacts.map((contact, idx) => ({
      ...contact,
      _inviteKey: `invite-${idx}`,
    }));
    // Add a separator header between matched and invite sections
    const sections = [...contactMatches];
    if (contactMatches.length > 0 && inviteContacts.length > 0) {
      sections.push({ _sectionHeader: 'Invite contacts', _inviteKey: '_section-header' });
    }
    sections.push(...inviteContacts);
    return sections;
  }, [contactMatches, nonUserContacts]);

  const handleAddFriend = async person => {
    if (adding.current || ['pending', 'accepted'].includes(friendshipStatus(person))) return;
    adding.current = true;
    setAddingId(person.id);
    try {
      const status = await requestOrAcceptFriend(person);
      const update = people => people.map(p => p.id === person.id
        ? { ...p, isFriend: status === 'accepted', friendship: { status } } : p);
      setSearchResults(update);
      setContactMatches(update);
      if (status === 'accepted') {
        fetchFriends();
        fetchFriendRequests();
      }
      haptics.success();
    } catch {
      haptics.error();
      showError('Could not add friend', 'Please try again.');
    } finally {
      adding.current = false;
      setAddingId(null);
    }
  };

  const handleRemoveFriend = async () => {
    if (!selectedFriend) return;
    try {
      await api.removeFriend(selectedFriend.id);
      setFriends(prev => prev.filter(f => f.id !== selectedFriend.id));
    } catch (error) {
      haptics.error();
      showError('Could not remove friend', 'Please try again.');
    }
  };

  const handleInvite = async (contact) => {
    try {
      await inviteToBorrowhood(contact?.phone, inviteMessage(user?.id));
    } catch {
      showError('Could not open invitation', 'Please try again.');
    }
  };

  const openSettings = () => {
    Linking.openSettings();
  };

  const filteredFriends = friends.filter(friend =>
    `${friend.firstName} ${friend.lastName}`.toLowerCase().includes(search.toLowerCase())
  );

  const renderFriendItem = ({ item }) => (
    <LayeredCard style={styles.card}>
      <HapticPressable pressedBackgroundColor={COLORS.cardHover} style={styles.cardContent}
        onPress={() => navigation.navigate('UserProfile', { id: item.id })}>
        <FriendAvatar uri={item.profilePhotoUrl} />
        <FriendIdentity user={item} />
      </HapticPressable>
      <HapticPressable style={styles.removeButton}
        accessibilityLabel={`Manage friendship with ${item.firstName}`}
        onPress={() => { setSelectedFriend(item); setRemoveFriendSheetVisible(true); }}>
        <Ionicons name="ellipsis-horizontal" size={20} color={COLORS.primary} />
      </HapticPressable>
    </LayeredCard>
  );

  const renderPersonItem = (item, subtitle) => {
    const status = friendshipStatus(item);
    const label = friendshipLabel(status);
    const actionable = status !== 'accepted' && status !== 'pending';
    return (
      <LayeredCard style={[styles.card, stackPerson && styles.stacked]}>
        <HapticPressable pressedBackgroundColor={COLORS.cardHover} style={[styles.cardContent, stackPerson && { flex: 0 }]}
          onPress={() => navigation.navigate('UserProfile', { id: item.id })}>
          <FriendAvatar uri={item.profilePhotoUrl} />
          <FriendIdentity user={item} subtitle={subtitle} />
        </HapticPressable>
        {actionable ? (
          <HapticPressable scaleDown={0.97} haptic={null} style={styles.addButton}
            accessibilityLabel={status === 'received' ? `Accept request from ${item.firstName}` : `Add ${item.firstName} as a friend`}
            onPress={() => handleAddFriend(item)} disabled={!!addingId}>
            {addingId === item.id ? <ActivityIndicator size="small" color={COLORS.surface} />
              : <Text style={styles.requestActionText}>{label}</Text>}
          </HapticPressable>
        ) : <Text accessibilityLiveRegion="polite" style={styles.personStatus}>{label}</Text>}
      </LayeredCard>
    );
  };
  const renderContactItem = ({ item }) => renderPersonItem(item, item.contactName ? `In your contacts as “${item.contactName}”` : null);
  const renderSearchItem = ({ item }) => renderPersonItem(item, [item.city, item.state].filter(Boolean).join(', '));

  const renderInviteItem = ({ item }) => (
    <LayeredCard style={styles.card}>
      <FriendAvatar />
      <View style={styles.info}>
        <Text maxFontSizeMultiplier={1.4} style={styles.name} numberOfLines={2}>{item.name}</Text>
      </View>
      <HapticPressable style={styles.inviteButton} onPress={() => handleInvite(item)}
        accessibilityLabel={`Invite ${item.name}`}>
        <Text maxFontSizeMultiplier={1.4} style={styles.inviteButtonText}>Invite by text</Text>
      </HapticPressable>
    </LayeredCard>
  );

  const renderRequestItem = ({ item }) => (
    <LayeredCard style={styles.requestCard}>
      <HapticPressable pressedBackgroundColor={COLORS.cardHover} style={[styles.cardContent, styles.requestPerson]}
        onPress={() => navigation.navigate('UserProfile', { id: item.id })}>
        <FriendAvatar uri={item.profilePhotoUrl} />
        <FriendIdentity user={item} subtitle="Wants to be your friend" />
        <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
      </HapticPressable>
      <View style={styles.requestActions}>
        <HapticPressable scaleDown={0.97} haptic={null} style={styles.acceptButton}
          accessibilityLabel={`Accept request from ${item.firstName}`}
          onPress={() => handleAcceptRequest(item)} disabled={!!responding}>
          {responding?.id === item.requestId && responding.action === 'accept'
            ? <ActivityIndicator size="small" color={COLORS.surface} />
            : <Ionicons name="checkmark" size={18} color={COLORS.surface} />}
          <Text maxFontSizeMultiplier={1.4} style={styles.requestActionText}>Accept</Text>
        </HapticPressable>
        <HapticPressable style={styles.declineButton}
          accessibilityLabel={`Decline request from ${item.firstName}`}
          onPress={() => handleDeclineRequest(item)} disabled={!!responding}>
          {responding?.id === item.requestId && responding.action === 'decline'
            ? <ActivityIndicator size="small" color={COLORS.surface} />
            : <Ionicons name="close" size={18} color={COLORS.surface} />}
          <Text maxFontSizeMultiplier={1.4} style={styles.requestActionText}>Decline</Text>
        </HapticPressable>
      </View>
    </LayeredCard>
  );

  const searchField = (
    <View style={styles.searchInputContainer}>
      <Ionicons name="search" size={18} color={COLORS.textMuted} />
      <TextInput ref={searchInputRef} style={styles.searchInput}
        placeholder={activeTab === 'friends' ? 'Search friends...' : 'Search by name...'}
        placeholderTextColor={COLORS.textMuted} testID="Friends.search.input"
        accessibilityLabel={activeTab === 'friends' ? 'Search friends' : 'Search people by name'}
        value={search} onChangeText={setSearch} autoFocus={activeTab === 'search'}
        autoCapitalize="none" autoCorrect={false} />
      {!!search && <HapticPressable style={styles.clearSearch} onPress={() => setSearch('')} accessibilityLabel="Clear search">
        <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
      </HapticPressable>}
    </View>
  );
  const loadError = activeTab === 'friends' ? friendsError : activeTab === 'requests' ? requestsError : false;

  return (
    <View style={styles.container}>
      <View style={styles.navigationArea}>
        {findingFriends ? (
          <View style={styles.findHeader}>
            <HapticPressable accessibilityRole="button" accessibilityLabel="Back to friends" onPress={() => switchTab('friends')} style={styles.backToFriends}>
              <Ionicons name="chevron-back" size={20} color={COLORS.primary} />
              <Text style={styles.backText}>Friends</Text>
            </HapticPressable>
            <Text accessibilityRole="header" style={styles.findTitle}>{activeTab === 'contacts' ? 'From contacts' : 'Find people'}</Text>
          </View>
        ) : (
          <>
            <SegmentedControl variant="underline" segments={['Friends', friendRequests.length ? `Requests (${friendRequests.length})` : 'Requests']}
              selectedIndex={activeTab === 'requests' ? 1 : 0} onIndexChange={index => switchTab(index === 0 ? 'friends' : 'requests')} testID="Friends.tabs" />
            <View style={styles.toolbar}>
              {activeTab === 'friends' ? searchField : <Text maxFontSizeMultiplier={1.4} style={styles.requestCount}>
                {isLoadingRequests ? 'Loading requests…' : `${friendRequests.length} friend request${friendRequests.length === 1 ? '' : 's'}`}
              </Text>}
              <HapticPressable accessibilityLabel="Add friends" onPress={() => setAddFriendsVisible(true)} style={styles.addFriendsButton}>
                <Ionicons name="add" size={22} color={COLORS.surface} />
                <Text style={styles.addFriendsText}>Add</Text>
              </HapticPressable>
            </View>
          </>
        )}
      </View>

      {activeTab === 'search' && <View style={styles.searchContainer}>{searchField}</View>}
      {((activeTab === 'contacts' && contactsError) || (activeTab === 'search' && searchError)) && (
        <View style={styles.errorRow}>
          <Text accessibilityRole="alert" style={styles.errorText}>
            {activeTab === 'contacts' ? 'Couldn’t check contacts for matches.' : 'Couldn’t search for people.'}
          </Text>
          <ActionButton label="Retry" onPress={activeTab === 'contacts' ? fetchContactMatches : () => setSearchVersion(v => v + 1)} />
        </View>
      )}
      {loadError && <View style={styles.errorRow}>
        <Text style={styles.errorText} accessibilityRole="alert">Couldn't load {activeTab === 'friends' ? 'friends' : 'friend requests'}. Please try again.</Text>
        <ActionButton label="Retry" onPress={onRefresh} loading={isRefreshing} accessibilityLabel="Retry friends" />
      </View>}

      {activeTab === 'friends' && (
        <FlatList keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
          data={filteredFriends}
          renderItem={renderFriendItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={onRefresh}
              tintColor={COLORS.spinner}
              colors={[COLORS.spinner]}
            />
          }

          ListEmptyComponent={
            isLoading ? <View style={styles.emptyContainer}><ActivityIndicator size="large" color={COLORS.spinner} /></View> : !friendsError && (
              <View style={styles.emptyContainer}>
                <HeroIcon icon="people-outline" size={80} />
                <Text style={styles.emptyTitle}>{search ? 'No matching friends' : 'Good neighbors start with a hello'}</Text>
                <Text style={styles.emptySubtitle}>
                  {search ? 'Try another name.' : 'Add people you know to start sharing together.'}
                </Text>
              </View>
            )
          }
        />
      )}

      {activeTab === 'requests' && (
        <FlatList keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
          data={friendRequests}
          renderItem={renderRequestItem}
          keyExtractor={(item) => item.requestId}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={onRefresh}
              tintColor={COLORS.spinner}
              colors={[COLORS.spinner]}
            />
          }
          ListEmptyComponent={isLoadingRequests ? <View style={styles.emptyContainer}><ActivityIndicator size="large" color={COLORS.spinner} /></View> : !requestsError ? (
            <View style={styles.emptyContainer}>
              <HeroIcon icon="mail-outline" size={80} />
              <Text style={styles.emptyTitle}>No pending requests</Text>
              <Text style={styles.emptySubtitle}>New friend requests will appear here.</Text>
            </View>
          ) : null}
        />
      )}

      {activeTab === 'contacts' && (
        <>
          {contactsPermission !== null && contactsPermission !== 'granted' ? (
            <View style={styles.utilityIntro}>
              <Text style={styles.utilityTitle}>Allow contact access</Text>
              <Text style={styles.utilitySubtitle}>
                Allow access to your contacts to find friends already on Borrowhood.
              </Text>
              <HapticPressable scaleDown={0.97} haptic={null} style={styles.settingsButton} onPress={openSettings}>
                <Text maxFontSizeMultiplier={1.4} style={styles.settingsButtonText}>Open Settings</Text>
              </HapticPressable>
            </View>
          ) : isLoadingContacts || (!contactsFetched && contactsPermission === null) ? (
            <View style={styles.emptyContainer}>
              <ActivityIndicator size="large" color={COLORS.spinner} />
              <Text style={styles.emptySubtitle}>Checking your contacts...</Text>
            </View>
          ) : (
            <FlatList keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
              data={contactsData}
              renderItem={({ item }) =>
                item._sectionHeader ? (
                  <Text style={styles.sectionHeader}>{item._sectionHeader}</Text>
                ) : item.id ? renderContactItem({ item }) : renderInviteItem({ item })
              }
              keyExtractor={(item) => item.id || item._inviteKey}
              contentContainerStyle={styles.listContent}
              refreshControl={
                <RefreshControl
                  refreshing={isRefreshing}
                  onRefresh={onRefresh}
                  tintColor={COLORS.spinner}
                  colors={[COLORS.spinner]}
                />
              }
              ListHeaderComponent={
                contactMatches.length > 0 ? (
                  <Text style={styles.sectionHeader}>On Borrowhood</Text>
                ) : nonUserContacts.length > 0 ? (
                  <Text style={styles.sectionHeader}>Invite contacts</Text>
                ) : null
              }
              ListFooterComponent={
                <HapticPressable pressedBackgroundColor={COLORS.cardHover} haptic={null} style={styles.updateAccessButton} onPress={openSettings}>
                  <Ionicons name="settings-outline" size={18} color={COLORS.primary} />
                  <Text maxFontSizeMultiplier={1.4} style={styles.updateAccessText}>Not seeing all your contacts? Update access in Settings</Text>
                </HapticPressable>
              }
              ListEmptyComponent={contactsError ? null :
                <View style={styles.emptyContainer}>
                  <HeroIcon icon="people-outline" size={80} />
                  <Text style={styles.emptyTitle}>No matching contacts</Text>
                  <Text style={styles.emptySubtitle}>
                    Try searching by name or scanning a friend’s QR code.
                  </Text>
                  <HapticPressable scaleDown={0.97} haptic={null} style={styles.settingsButton} onPress={() => switchTab('search')}>
                    <Text maxFontSizeMultiplier={1.4} style={styles.settingsButtonText}>Search people</Text>
                  </HapticPressable>
                </View>
              }
            />
          )}
        </>
      )}

      {activeTab === 'search' && (
        <FlatList keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
          data={searchResults}
          renderItem={renderSearchItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={searchError ? null :
            <View style={search.length < 2 && !isSearching ? styles.utilityIntro : styles.emptyContainer}>
              {isSearching ? (
                <ActivityIndicator size="large" color={COLORS.spinner} />
              ) : search.length < 2 ? (
                <>
                  <Text style={styles.utilityTitle}>Search for people</Text>
                  <Text style={styles.utilitySubtitle}>
                    Enter at least 2 characters to search
                  </Text>
                </>
              ) : (
                <>
                  <HeroIcon icon="person-outline" size={80} />
                  <Text style={styles.emptyTitle}>No results found</Text>
                  <Text style={styles.emptySubtitle}>
                    Try a different search term
                  </Text>
                </>
              )}
            </View>
          }
        />
      )}

      <ActionSheet
        isVisible={addFriendsVisible}
        onClose={() => setAddFriendsVisible(false)}
        title="Add friends"
        variant="options"
        actions={[
          { label: 'My QR code', icon: <Ionicons name="qr-code" size={30} color={COLORS.primary} />, onPress: () => navigation.navigate('MyQRCode') },
          { label: 'From contacts', icon: <Ionicons name="people" size={30} color={COLORS.primary} />, onPress: () => switchTab('contacts') },
          { label: 'Search people', icon: <Ionicons name="search" size={30} color={COLORS.primary} />, onPress: () => switchTab('search') },
          ...(ENABLE_PROFILE_SHARING ? [
            { label: 'Invite by text', icon: <Ionicons name="paper-plane" size={30} color={COLORS.primary} />, onPress: () => handleInvite() },
          ] : []),
        ]}
      />

      <ActionSheet
        isVisible={removeFriendSheetVisible}
        onClose={() => setRemoveFriendSheetVisible(false)}
        title="Remove friend?"
        variant="confirmation"
        message={`Remove ${selectedFriend?.firstName} from your friends?`}
        actions={[
          { label: 'Keep friend', onPress: () => setRemoveFriendSheetVisible(false) },
          {
            label: 'Remove friend',
            destructive: true,
            onPress: handleRemoveFriend,
          },
        ]}
      />
    </View>
  );
}

function FriendIdentity({ user, subtitle }) {
  return <View style={styles.info}>
    <MemberSummary user={user} showExchangeCount={false} compact>
      <Text maxFontSizeMultiplier={1.4} style={styles.name} numberOfLines={2}>{[user.firstName, user.lastName].filter(Boolean).join(' ')}</Text>
      {user.isVerified && <VerifiedBadge size={16} />}
    </MemberSummary>
    {!!subtitle && <Text style={styles.subtitle} numberOfLines={2}>{subtitle}</Text>}
  </View>;
}

function FriendAvatar({ uri }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [uri]);
  return uri && !failed ? <Image source={{ uri }} style={styles.avatar} onError={() => setFailed(true)} /> : (
    <View style={[styles.avatar, styles.avatarPlaceholder]}>
      <Ionicons name="person" size={28} color={COLORS.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  navigationArea: { paddingHorizontal: SPACING.lg, paddingBottom: SPACING.sm, gap: SPACING.md, maxWidth: 760, width: '100%', alignSelf: 'center' },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  requestCount: { ...TYPOGRAPHY.subheadline, color: COLORS.textSecondary, flex: 1, fontWeight: '500', fontFamily: 'DMSans_500Medium', },
  addFriendsButton: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACING.xs, paddingHorizontal: SPACING.lg, paddingVertical: SPACING.sm, backgroundColor: COLORS.primary, borderRadius: RADIUS.full },
  addFriendsText: { ...TYPOGRAPHY.subheadline, color: COLORS.surface },
  findHeader: { gap: SPACING.md },
  backToFriends: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs, minHeight: 44, alignSelf: 'flex-start' },
  backText: { ...TYPOGRAPHY.subheadline, color: COLORS.primary },
  findTitle: { ...TYPOGRAPHY.h2, color: COLORS.text },
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  searchContainer: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.sm,
    flexDirection: 'row',
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
  },
  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    paddingLeft: SPACING.md,
    paddingRight: SPACING.xs,
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    gap: SPACING.sm,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    paddingVertical: SPACING.sm,
    ...TYPOGRAPHY.subheadline,
    color: COLORS.text,
  },
  listContent: {
    padding: SPACING.lg,
    paddingTop: SPACING.sm,
    flexGrow: 1,
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
  },
  sectionHeader: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '500',
    color: COLORS.textSecondary,
    marginBottom: SPACING.md,
    marginTop: SPACING.xs,
    fontFamily: 'DMSans_500Medium',
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.lg,
    marginBottom: SPACING.md,
    gap: SPACING.md,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.primaryMuted,
  },
  avatarPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
    minWidth: 0,
  },
  name: {
    ...TYPOGRAPHY.headline,
    color: COLORS.text,
    flexShrink: 1,
  },
  subtitle: {
    ...TYPOGRAPHY.footnote,
    color: COLORS.textSecondary,
    marginTop: 2,
    fontWeight: '500',
    fontFamily: 'DMSans_500Medium',
  },
  removeButton: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
  addButton: {
    minHeight: 44, paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm,
    borderRadius: RADIUS.md, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center',
  },
  personStatus: { ...TYPOGRAPHY.buttonSmall, color: COLORS.primary, textAlign: 'center' },
  cardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: SPACING.md,
    minHeight: 52,
    minWidth: 0,
  },
  requestCard: { padding: SPACING.lg, marginBottom: SPACING.md, gap: SPACING.lg },
  requestPerson: { flex: 0 },
  requestActionText: { ...TYPOGRAPHY.button, color: COLORS.surface, flexShrink: 1, textAlign: 'center' },
  requestActions: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  acceptButton: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    padding: SPACING.md,
    flexDirection: 'row',
    gap: SPACING.xs,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  declineButton: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    padding: SPACING.md,
    flexDirection: 'row',
    gap: SPACING.xs,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inviteButton: {
    maxWidth: '45%', minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.primaryMuted,
  },
  inviteButtonText: {
    ...TYPOGRAPHY.bodySmall, textAlign: 'center',
    fontWeight: '500',
    color: COLORS.primary,
    fontFamily: 'DMSans_500Medium',
  },
  updateAccessButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    paddingVertical: SPACING.lg,
    marginTop: SPACING.md,
  },
  updateAccessText: {
    ...TYPOGRAPHY.caption1,
    color: COLORS.primary,
    flexShrink: 1,
  },
  settingsButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.xl,
    borderRadius: RADIUS.sm + 2,
    marginTop: SPACING.xl,
  },
  settingsButtonText: {
    ...TYPOGRAPHY.button,
    color: COLORS.white,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
  },
  utilityIntro: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.xl,
    alignItems: 'flex-start',
  },
  utilityTitle: {
    ...TYPOGRAPHY.title2,
    color: COLORS.text,
  },
  utilitySubtitle: {
    ...TYPOGRAPHY.body,
    color: COLORS.textSecondary,
    marginTop: SPACING.sm,
  },
  emptyTitle: {
    ...TYPOGRAPHY.h3,
    color: COLORS.text,
    textAlign: 'center',
    marginTop: SPACING.lg,
  },
  emptySubtitle: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
    textAlign: 'center',
    paddingHorizontal: SPACING.xxl,
    fontWeight: '500',
    fontFamily: 'DMSans_500Medium',
  },
  clearSearch: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, paddingHorizontal: SPACING.lg, paddingBottom: SPACING.sm, maxWidth: 760, width: '100%', alignSelf: 'center' },
  errorText: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary, flex: 1 },
  retryButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: SPACING.md },
});
