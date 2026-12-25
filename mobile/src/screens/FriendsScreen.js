import { friendshipLabel, friendshipStatus, requestOrAcceptFriend } from '../utils/friendship';
import RefreshControl from '../components/HapticRefreshControl';
import TextInput from '../components/AppTextInput';
import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  SectionList,
  useWindowDimensions,
  ActivityIndicator,
  AppState,
  Linking,
} from 'react-native';
import * as Contacts from 'expo-contacts/legacy';
import { indexPhoneContacts } from '../utils/contactPhone';
import { inviteMessage, inviteToBorrowhood } from '../utils/invites';
import { useAuth } from '../context/AuthContext';
import { useError } from '../context/ErrorContext';
import { Ionicons } from '../components/Icon';
import NeighborAvatar, { InitialsAvatar } from '../components/NeighborAvatar';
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

// Public names can end in a last initial ("Sam B."). Keep dots within emails intact.
function normalizeSearch(value) {
  return value.trim().replace(/\s+/g, ' ').replace(/ (\S)\.$/, ' $1');
}

function matchesName(person, term) {
  const name = [person.firstName, person.lastName].filter(Boolean).join(' ');
  return normalizeSearch(name).toLowerCase().includes(term);
}

const NO_RESULTS = [];

export default function FriendsScreen({ navigation, route }) {
  const { user } = useAuth();
  const { showError } = useError();
  const [activeTab, setActiveTab] = useState(route?.params?.initialTab || 'friends'); // 'friends', 'requests', 'contacts', or 'search'
  const [friends, setFriends] = useState([]);
  const [friendRequests, setFriendRequests] = useState([]);
  const [contactMatches, setContactMatches] = useState([]);
  const [otherContacts, setOtherContacts] = useState([]);
  const [peopleSearch, setPeopleSearch] = useState(null);
  const [contactsError, setContactsError] = useState(false);
  const [searchVersion, setSearchVersion] = useState(0);
  const { width, fontScale } = useWindowDimensions();
  const stackPerson = width < 390 || fontScale > 1.15;
  const contactVersion = useRef(0);
  const returningFromSettings = useRef(false);
  const adding = useRef(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingRequests, setIsLoadingRequests] = useState(true);
  const [friendsError, setFriendsError] = useState(false);
  const [requestsError, setRequestsError] = useState(false);
  const [isLoadingContacts, setIsLoadingContacts] = useState(false);
  const [contactsFetched, setContactsFetched] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [addingId, setAddingId] = useState(null);
  const [responding, setResponding] = useState(null);
  const [contactsPermission, setContactsPermission] = useState(null);
  const [removeFriendSheetVisible, setRemoveFriendSheetVisible] = useState(false);
  const [addFriendsVisible, setAddFriendsVisible] = useState(false);
  const [selectedFriend, setSelectedFriend] = useState(null);
  const searchInputRef = useRef(null);
  const pendingSearch = useRef(null);
  const switchTab = tab => { setSearch(''); setActiveTab(tab); };
  const findingFriends = activeTab === 'contacts' || activeTab === 'search';
  const filteringContacts = activeTab === 'contacts';
  const query = normalizeSearch(search);
  const peopleQuery = (activeTab === 'friends' || activeTab === 'search') && query.length >= 2 ? query : '';
  const currentSearch = peopleSearch?.query === peopleQuery ? peopleSearch : null;
  const searchResults = currentSearch?.results ?? NO_RESULTS;
  const searchError = currentSearch?.error;
  const isSearching = !!peopleQuery && !currentSearch;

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
    setOtherContacts([]);
    setIsLoadingContacts(true);
    try {
      // Check current permission without prompting
      let permission = await Contacts.getPermissionsAsync();
      if (version !== contactVersion.current) return;

      // If undetermined, show the system prompt
      if (permission.status === 'undetermined') {
        permission = await Contacts.requestPermissionsAsync();
      }

      if (version !== contactVersion.current) return;
      setContactsPermission(permission);
      if (permission.status !== 'granted') return;

      // Read only the fields needed for on-device labels and phone matching.
      const { data } = await Contacts.getContactsAsync({
        fields: [Contacts.Fields.PhoneNumbers, Contacts.Fields.Name, Contacts.Fields.FirstName, Contacts.Fields.LastName],
        sort: Contacts.SortTypes.FirstName,
      });

      if (version !== contactVersion.current || !data.length) return;

      const contacts = indexPhoneContacts(data);
      const matches = contacts.numbers.length ? await api.matchContacts(contacts.numbers) : [];
      if (version !== contactVersion.current) return;
      setContactMatches(matches.map(contacts.withSavedNames));
      setOtherContacts(contacts.unmatched(matches));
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
      if (activeTab === 'friends' || activeTab === 'search') setSearchVersion(v => v + 1);
      if (activeTab === 'contacts') {
        setContactsFetched(false);
        fetchContactMatches();
      }
    });
    return unsubscribe;
  }, [navigation, fetchFriends, fetchFriendRequests, activeTab, fetchContactMatches]);

  // Fetch contacts when switching to contacts tab — always re-check permission
  useEffect(() => {
    if (!filteringContacts) return;
    setContactsFetched(false);
    fetchContactMatches();
    // Returning from system Settings need not change navigation focus.
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active' && returningFromSettings.current) {
        returningFromSettings.current = false;
        fetchContactMatches();
      }
    });
    return () => {
      contactVersion.current += 1;
      returningFromSettings.current = false;
      subscription.remove();
    };
  }, [filteringContacts, fetchContactMatches]);

  // Auto-focus search input when switching to search tab
  useEffect(() => {
    if (activeTab === 'search') {
      const timer = setTimeout(() => searchInputRef.current?.focus(), 100);
      return () => clearTimeout(timer);
    }
  }, [activeTab]);

  // The button and keyboard can run the scheduled lookup early, exactly once.
  useEffect(() => {
    setPeopleSearch(null);
    if (!peopleQuery) return;

    let cancelled = false;
    const run = async () => {
      clearTimeout(timeoutId);
      pendingSearch.current = null;
      setPeopleSearch(null);
      try {
        const results = await api.searchUsers(peopleQuery);
        if (!cancelled) {
          setPeopleSearch({ query: peopleQuery, results });
          if (!results.length) pendingSearch.current = run;
        }
      } catch {
        if (!cancelled) {
          setPeopleSearch({ query: peopleQuery, error: true });
          pendingSearch.current = run;
        }
      }
    };
    const timeoutId = setTimeout(run, 300);
    pendingSearch.current = run;

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
      pendingSearch.current = null;
    };
  }, [peopleQuery, searchVersion]);

  const submitSearch = () => {
    if (!peopleQuery) {
      searchInputRef.current?.focus();
      return;
    }
    searchInputRef.current?.blur();
    pendingSearch.current?.();
  };

  const onRefresh = async () => {
    setIsRefreshing(true);
    if (peopleQuery) setSearchVersion(v => v + 1);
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

  // Saved names stay on the device. Never send the contacts filter to people search.
  const contactSections = useMemo(() => {
    if (!filteringContacts) return NO_RESULTS;
    const term = query.toLowerCase();
    const matchesSavedName = name => normalizeSearch(name || '').toLowerCase().includes(term);
    const matches = contactMatches.flatMap(person => {
      const savedName = term && person.savedNames?.find(matchesSavedName);
      if (savedName) return [{ ...person, contactName: savedName }];
      return !term || matchesName(person, term) ? [person] : [];
    });
    const others = otherContacts.filter(contact => matchesSavedName(contact.name));
    // A local contact ID can equal a member ID. Only server matches get profile actions.
    const sections = [];
    if (matches.length) sections.push({ key: 'members', title: 'On Borrowhood', data: matches });
    if (others.length) sections.push({ key: 'local', title: 'Other contacts', data: others });
    return sections;
  }, [filteringContacts, contactMatches, otherContacts, query]);

  const handleAddFriend = async person => {
    if (adding.current || ['pending', 'accepted'].includes(friendshipStatus(person))) return;
    adding.current = true;
    setAddingId(person.id);
    try {
      const status = await requestOrAcceptFriend(person);
      const update = people => people.map(p => p.id === person.id
        ? { ...p, isFriend: status === 'accepted', friendship: { status } } : p);
      setPeopleSearch(prev => prev?.results ? { ...prev, results: update(prev.results) } : prev);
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
      if (peopleQuery) setSearchVersion(v => v + 1);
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

  const openSettings = async () => {
    returningFromSettings.current = true;
    try {
      await Linking.openSettings();
    } catch {
      returningFromSettings.current = false;
      showError('Could not open Settings', 'Allow contact access in your device settings or search by name or email.');
    }
  };

  const friendSections = useMemo(() => {
    if (activeTab !== 'friends') return NO_RESULTS;
    const members = new Map(searchResults.map(person => [person.id, person]));
    const term = query.toLowerCase();
    const matches = friends.filter(friend => {
      // An email or full name may match only on the server. Keep that friend in
      // the first section, with the usual public name and friendship controls.
      const matchedByServer = members.delete(friend.id);
      return matchedByServer || !term || matchesName(friend, term);
    });
    const sections = [];
    if (matches.length) sections.push({ key: 'friends', title: 'Your friends', data: matches });
    if (members.size) sections.push({ key: 'members', title: 'On Borrowhood', data: [...members.values()] });
    return sections;
  }, [activeTab, friends, query, searchResults]);

  const renderFriendItem = ({ item }) => (
    <LayeredCard style={styles.card}>
      <HapticPressable pressedBackgroundColor={COLORS.cardHover} style={styles.cardContent}
        onPress={() => navigation.navigate('UserProfile', { id: item.id })}>
        <FriendAvatar user={item} />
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
          <FriendAvatar user={item} />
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

  const renderLocalContact = ({ item }) => (
    <LayeredCard style={styles.card}>
      <InitialsAvatar name={item.name} size={52} style={styles.avatar} />
      <View style={styles.info}>
        <Text maxFontSizeMultiplier={1.4} style={styles.name} numberOfLines={2}>{item.name}</Text>
      </View>
      <HapticPressable style={styles.contactButton} onPress={() => switchTab('search')}
        accessibilityLabel={`Search by name or email for ${item.name}`}>
        <Text maxFontSizeMultiplier={1.4} style={styles.contactButtonText}>Search</Text>
      </HapticPressable>
      {ENABLE_PROFILE_SHARING && !!item.phone && (
        <HapticPressable style={styles.contactButton} onPress={() => handleInvite(item)}
          accessibilityLabel={`Invite ${item.name}`}>
          <Text maxFontSizeMultiplier={1.4} style={styles.contactButtonText}>Invite by text</Text>
        </HapticPressable>
      )}
    </LayeredCard>
  );

  const renderRequestItem = ({ item }) => (
    <LayeredCard style={styles.requestCard}>
      <HapticPressable pressedBackgroundColor={COLORS.cardHover} style={[styles.cardContent, styles.requestPerson]}
        onPress={() => navigation.navigate('UserProfile', { id: item.id })}>
        <FriendAvatar user={item} />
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

  const fromContacts = { label: 'From contacts', icon: 'people', onPress: () => switchTab('contacts') };
  const discoveryActions = [
    fromContacts,
    { label: 'My QR code', icon: 'qr-code', onPress: () => navigation.navigate('MyQRCode') },
    ...(ENABLE_PROFILE_SHARING ? [
      { label: 'Invite by text', icon: 'paper-plane', onPress: () => handleInvite() },
    ] : []),
  ];

  const renderDiscoveryAction = action => (
    <HapticPressable key={action.label} accessibilityLabel={action.label} onPress={action.onPress} style={styles.discoveryAction}>
      <Ionicons name={action.icon} size={18} color={COLORS.primary} />
      <Text maxFontSizeMultiplier={1.4} style={styles.discoveryLabel}>{action.label}</Text>
    </HapticPressable>
  );

  const searchField = (
    <View style={styles.searchInputContainer}>
      <Ionicons name="search" size={18} color={COLORS.textMuted} />
      <TextInput ref={searchInputRef} style={styles.searchInput}
        placeholder={filteringContacts ? 'Saved or profile name' : activeTab === 'friends' ? 'Name or email' : 'Search by name or email'}
        placeholderTextColor={COLORS.textMuted} testID="Friends.search.input"
        accessibilityLabel={filteringContacts ? 'Filter contacts by saved or profile name' : activeTab === 'friends' ? 'Search Borrowhood by name or email' : 'Search people by name or email'}
        value={search} onChangeText={setSearch} autoFocus={activeTab === 'search'}
        returnKeyType={filteringContacts ? 'done' : 'search'} onSubmitEditing={filteringContacts ? undefined : submitSearch}
        autoCapitalize="none" autoCorrect={false} />
      {!!search && <HapticPressable style={styles.clearSearch} onPress={() => setSearch('')} accessibilityLabel="Clear search">
        <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
      </HapticPressable>}
    </View>
  );
  const limitedAccess = contactsPermission?.accessPrivileges === 'limited';
  const findByName = (
    <HapticPressable onPress={() => switchTab('search')} style={styles.discoveryAction}>
      <Ionicons name="search" size={18} color={COLORS.primary} />
      <Text style={styles.discoveryLabel}>Search by name or email</Text>
    </HapticPressable>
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
              {activeTab === 'friends' ? (
                <HapticPressable accessibilityLabel="Search" onPress={submitSearch} style={styles.toolbarButton}>
                  <Text maxFontSizeMultiplier={1.4} style={styles.toolbarButtonText}>Search</Text>
                </HapticPressable>
              ) : (
                <HapticPressable accessibilityLabel="Add friends" onPress={() => setAddFriendsVisible(true)} style={styles.toolbarButton}>
                  <Ionicons name="add" size={22} color={COLORS.surface} />
                  <Text style={styles.toolbarButtonText}>Add</Text>
                </HapticPressable>
              )}
            </View>
            {activeTab === 'friends' && !query && (
              <View style={styles.discoveryActions}>
                {discoveryActions.map(renderDiscoveryAction)}
              </View>
            )}
          </>
        )}
      </View>

      {(activeTab === 'search' || (filteringContacts && (contactMatches.length > 0 || otherContacts.length > 0))) && (
        <View style={styles.searchContainer}>{searchField}</View>
      )}
      {((activeTab === 'contacts' && contactsError) || searchError) && (
        <View style={styles.errorRow}>
          <Text accessibilityRole="alert" style={styles.errorText}>
            {activeTab === 'contacts' ? 'Couldn’t check contacts for matches.' : 'Couldn’t search for people.'}
          </Text>
          <ActionButton label="Retry" onPress={activeTab === 'contacts' ? fetchContactMatches : submitSearch} />
        </View>
      )}
      {loadError && <View style={styles.errorRow}>
        <Text style={styles.errorText} accessibilityRole="alert">Couldn't load {activeTab === 'friends' ? 'friends' : 'friend requests'}. Please try again.</Text>
        <ActionButton label="Retry" onPress={onRefresh} loading={isRefreshing} accessibilityLabel="Retry friends" />
      </View>}

      {activeTab === 'friends' && (
        <SectionList keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
          sections={friendSections}
          stickySectionHeadersEnabled={false}
          renderSectionHeader={({ section }) => peopleQuery ? (
            <Text accessibilityRole="header" style={styles.sectionHeader}>{section.title}</Text>
          ) : null}
          renderItem={row => row.section.key === 'friends' ? renderFriendItem(row) : renderSearchItem(row)}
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

          ListFooterComponent={isSearching ? (
            <ActivityIndicator accessibilityLabel="Searching Borrowhood" size="large" color={COLORS.spinner} />
          ) : query && !peopleQuery ? (
            <Text style={styles.emptySubtitle}>Enter at least 2 characters to search Borrowhood.</Text>
          ) : null}
          ListEmptyComponent={isSearching || searchError || friendsError || (query && !peopleQuery) ? null :
            isLoading ? <View style={styles.emptyContainer}><ActivityIndicator size="large" color={COLORS.spinner} /></View> : (
              <View style={styles.emptyContainer}>
                <HeroIcon icon="people-outline" size={80} />
                <Text style={styles.emptyTitle}>{query ? 'No results found' : 'Good neighbors start with a hello'}</Text>
                <Text style={styles.emptySubtitle}>
                  {query ? 'Try their full signup email. If you saved them under another name, check your contacts.'
                    : 'Search by name or email. If you saved someone under a different name, try From contacts.'}
                </Text>
                {!!query && renderDiscoveryAction(fromContacts)}
              </View>
            )}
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
          {contactsPermission && contactsPermission.status !== 'granted' ? (
            <View style={styles.utilityIntro}>
              <Text style={styles.utilityTitle}>Allow contact access</Text>
              <Text style={styles.utilitySubtitle}>
                Allow contact access in Settings to find friends by phone number, or search without sharing contacts.
              </Text>
              <HapticPressable scaleDown={0.97} haptic={null} style={styles.settingsButton} onPress={openSettings}>
                <Text maxFontSizeMultiplier={1.4} style={styles.settingsButtonText}>Open Settings</Text>
              </HapticPressable>
              {findByName}
            </View>
          ) : isLoadingContacts || (!contactsFetched && contactsPermission === null) ? (
            <View style={styles.emptyContainer}>
              <ActivityIndicator size="large" color={COLORS.spinner} />
              <Text style={styles.emptySubtitle}>Checking your contacts...</Text>
            </View>
          ) : (
            <SectionList keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
              sections={contactSections}
              stickySectionHeadersEnabled={false}
              renderSectionHeader={({ section }) => (
                <View>
                  <Text accessibilityRole="header" style={styles.sectionHeader}>{section.title}</Text>
                  {section.key === 'local' && (
                    <Text style={styles.contactHint}>No phone match. Try the name or email they used to sign up.</Text>
                  )}
                </View>
              )}
              renderItem={row => row.section.key === 'members' ? renderContactItem(row) : renderLocalContact(row)}
              keyExtractor={(item, index) => String(item.id ?? index)}
              contentContainerStyle={styles.listContent}
              refreshControl={
                <RefreshControl
                  refreshing={isRefreshing}
                  onRefresh={onRefresh}
                  tintColor={COLORS.spinner}
                  colors={[COLORS.spinner]}
                />
              }
              ListHeaderComponent={limitedAccess || contactsError ? (
                <View>
                  {limitedAccess && <Text style={styles.sectionHeader}>Only selected contacts are available.</Text>}
                  {findByName}
                </View>
              ) : null}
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
                    {query ? 'Try a different saved or profile name.' : 'Try searching by name or scanning a friend’s QR code.'}
                  </Text>
                  {!limitedAccess && findByName}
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
            <View style={!peopleQuery ? styles.utilityIntro : styles.emptyContainer}>
              {isSearching ? (
                <ActivityIndicator size="large" color={COLORS.spinner} />
              ) : !peopleQuery ? (
                <>
                  <Text style={styles.utilityTitle}>Search for people</Text>
                  <Text style={styles.utilitySubtitle}>
                    Enter at least 2 letters of a name or a full email address.
                  </Text>
                </>
              ) : (
                <>
                  <HeroIcon icon="person-outline" size={80} />
                  <Text style={styles.emptyTitle}>No results found</Text>
                  <Text style={styles.emptySubtitle}>
                    Try their signup name or full email address.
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
          ...discoveryActions.map(action => ({ ...action, icon: <Ionicons name={action.icon} size={30} color={COLORS.primary} /> })),
          { label: 'Search people', icon: <Ionicons name="search" size={30} color={COLORS.primary} />, onPress: () => switchTab('search') },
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

function FriendAvatar({ user }) {
  return <NeighborAvatar name={[user.firstName, user.lastName].filter(Boolean).join(' ')}
    userId={user.id} uri={user.profilePhotoUrl} size={52} style={styles.avatar} />;
}

const styles = StyleSheet.create({
  navigationArea: { paddingHorizontal: SPACING.lg, paddingBottom: SPACING.sm, gap: SPACING.md, maxWidth: 760, width: '100%', alignSelf: 'center' },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  requestCount: { ...TYPOGRAPHY.subheadline, color: COLORS.textSecondary, flex: 1, fontWeight: '500', fontFamily: 'DMSans_500Medium', },
  toolbarButton: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACING.xs, paddingHorizontal: SPACING.lg, paddingVertical: SPACING.sm, backgroundColor: COLORS.primary, borderRadius: RADIUS.full },
  toolbarButtonText: { ...TYPOGRAPHY.subheadline, color: COLORS.surface },
  discoveryActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: SPACING.xl },
  discoveryAction: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
  discoveryLabel: { ...TYPOGRAPHY.buttonSmall, color: COLORS.primary },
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
  contactHint: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary, marginBottom: SPACING.md },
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
  contactButton: {
    maxWidth: '45%', minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.primaryMuted,
  },
  contactButtonText: {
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
