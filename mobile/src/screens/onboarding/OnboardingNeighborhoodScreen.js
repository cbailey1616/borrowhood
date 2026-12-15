import { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Pressable, ScrollView, KeyboardAvoidingView, Platform, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import TextInput from '../../components/AppTextInput';
import HapticPressable from '../../components/HapticPressable';
import OnboardingLayout from '../../components/OnboardingLayout';
import PopupLayer from '../../components/PopupLayer';
import SheetDismissArea from '../../components/SheetDismissArea';
import { Ionicons } from '../../components/Icon';
import { useAuth } from '../../context/AuthContext';
import useNavigationTask from '../../hooks/useNavigationTask';
import { setWelcomeNeighborhood } from '../../utils/welcomeNeighborhood';
import api from '../../services/api';
import { COLORS, RADIUS, TYPOGRAPHY } from '../../utils/config';

function memberLabel(count) {
  if (!Number.isInteger(count) || count < 0) return 'Member count unavailable';
  return String(count) + (count === 1 ? ' neighbor' : ' neighbors');
}

function actionLabel(selected, empty, loadError) {
  if (loadError) return 'Retry';
  if (empty) return 'Create a neighborhood';
  if (!selected) return 'Choose a neighborhood';
  if (selected.isMember || selected.rejoinStatus === 'pending') return 'Continue';
  if (selected.rejoinStatus === 'removed') return `Request to rejoin ${selected.name}`;
  return `Join ${selected.name}`;
}

export default function OnboardingNeighborhoodScreen({ navigation }) {
  const { user, refreshUser } = useAuth();
  const startTask = useNavigationTask(navigation, `${user?.id}:${user?.city}:${user?.state}`);
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const action = useRef(false);
  const loadVersion = useRef(0);
  const joined = useRef(null);
  const [neighborhoods, setNeighborhoods] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [createError, setCreateError] = useState('');

  const load = useCallback(async () => {
    const isCurrent = startTask();
    const version = ++loadVersion.current;
    setLoading(true); setLoadError('');
    try {
      if (!user?.city || !user?.state) throw new Error('Go back and add your town and state first.');
      // Discovery uses the town saved in step one, never device coordinates.
      const result = await api.getCommunities();
      if (!isCurrent() || version !== loadVersion.current) return;
      if (!Array.isArray(result)) throw new Error('Could not load neighborhoods. Please try again.');
      setNeighborhoods(result);
      setSelectedId(previous => result.some(item => item.id === previous)
        ? previous : result.find(item => item.isMember)?.id || null);
    } catch (err) {
      if (isCurrent() && version === loadVersion.current) setLoadError(err.message || 'Could not load neighborhoods. Please try again.');
    } finally {
      if (isCurrent() && version === loadVersion.current) setLoading(false);
    }
  }, [startTask, user?.city, user?.state]);
  useEffect(() => {
    load();
    const unsubscribe = navigation?.addListener?.('focus', load);
    return () => unsubscribe?.();
  }, [load, navigation]);

  const empty = !loading && !loadError && neighborhoods.length === 0;
  const query = search.trim().toLocaleLowerCase();
  const showSearch = neighborhoods.length > 4 || search.length > 0;
  const matches = neighborhoods.filter(item => item.name?.toLocaleLowerCase().includes(query));
  const selected = matches.find(item => item.id === selectedId);
  useEffect(() => {
    if (selectedId != null && !selected) setSelectedId(null);
  }, [selectedId, selected]);

  const advance = async isCurrent => {
    if (!isCurrent()) return;
    // RootNavigator opens the feed after the account refresh. ID checks stay
    // available from Profile and on actions that need a verified identity.
    await api.completeOnboarding();
    if (isCurrent()) {
      if (joined.current && joined.current.userId === user?.id) setWelcomeNeighborhood(user.id, joined.current.group);
      await refreshUser();
    }
  };
  const proceed = async (skip = false) => {
    if (action.current) return;
    if (!skip && !selected) return;
    const isCurrent = startTask();
    action.current = true; setBusy(true); setError('');
    try {
      if (!skip && !selected.isMember && selected.rejoinStatus !== 'pending') {
        await api.joinCommunity(selected.id);
        if (!isCurrent()) return;
        joined.current = { userId: user?.id, group: selected };
        // Keep the membership if completing setup or refreshing needs a retry.
        setNeighborhoods(items => items.map(item => item.id === selected.id ? { ...item, isMember: true } : item));
      }
      await advance(isCurrent);
    } catch (err) {
      if (isCurrent() && !skip && err.code === 'REJOIN_APPROVAL_REQUIRED') {
        setNeighborhoods(items => items.map(item => item.id === selected.id ? { ...item, isMember: false, rejoinStatus: 'pending' } : item));
      } else if (isCurrent()) setError(err.message || 'Could not continue. Please try again.');
    } finally {
      action.current = false;
      setBusy(false);
    }
  };
  const openCreate = () => { setName(''); setDescription(''); setCreateError(''); setCreateOpen(true); };
  const closeCreate = () => { if (!action.current) setCreateOpen(false); };
  const create = async () => {
    if (action.current) return;
    if (name.trim().length < 3) { setCreateError('Use at least 3 characters for the neighborhood name.'); return; }
    const isCurrent = startTask();
    action.current = true; setBusy(true); setCreateError(''); setError('');
    let created = false;
    try {
      const result = await api.createCommunity({ name: name.trim(), ...(description.trim() ? { description: description.trim() } : {}) });
      if (!isCurrent()) return;
      if (!result?.id) throw new Error('Could not confirm the new neighborhood. Please try again.');
      // The server adds the creator as organizer. Do not send a second join.
      const neighborhood = { id: result.id, name: name.trim(), memberCount: 1, isMember: true };
      joined.current = { userId: user?.id, group: neighborhood };
      created = true;
      setNeighborhoods(items => [neighborhood, ...items]); setSelectedId(result.id);
      setSearch(''); setCreateOpen(false);
      await advance(isCurrent);
    } catch (err) {
      if (isCurrent()) (created ? setError : setCreateError)(err.message || 'Could not create the neighborhood. Please try again.');
    } finally {
      action.current = false;
      setBusy(false);
    }
  };

  return <>
    <OnboardingLayout step={2} keyboardAvoiding
      title="Find your neighborhood" description={empty ? 'You can start a group here or join one later from Profile.' : 'Join a local group to borrow items and chat. You choose who sees each post.'}
      onBack={() => navigation.navigate('OnboardingTown')} busy={busy}
      buttonTestID="Onboarding.Neighborhood.continue"
      buttonLabel={actionLabel(selected, empty, loadError)} onContinue={loadError ? load : empty ? openCreate : () => proceed()}
      disabled={loading || (!loadError && !empty && !selected)} error={error}
      secondaryActions={<HapticPressable testID="Onboarding.Neighborhood.skip" accessibilityRole="button" disabled={busy} onPress={() => proceed(true)} style={styles.linkButton}>
        <Text style={styles.link}>Join later</Text>
      </HapticPressable>}>
      <View style={styles.location}><Ionicons name="location-outline" size={22} illustrated={false} color={COLORS.primary} />
        <Text maxFontSizeMultiplier={1.4} style={styles.locationText}>{[user?.city, user?.state].filter(Boolean).join(', ')}</Text></View>
      {loading ? <ActivityIndicator style={styles.loading} color={COLORS.spinner} accessibilityLabel="Finding neighborhoods" />
        : loadError ? <View style={styles.emptyCard}>
          <Ionicons name="refresh-outline" size={22} illustrated={false} color={COLORS.primary} />
          <Text style={styles.emptyTitle}>Couldn’t load neighborhoods</Text>
          <Text style={styles.detail} accessibilityRole="alert">{loadError}</Text>
        </View> : empty ? <View style={styles.emptyCard}>
          <Ionicons name="home" size={48} illustrated />
          <Text style={styles.emptyTitle}>No neighborhoods nearby yet</Text>
          <Text style={styles.detail}>Start with a few neighbors you know.</Text>
        </View> : <>
          {showSearch && <View style={styles.search}>
            <Ionicons name="search" size={22} illustrated={false} color={COLORS.primary} />
            <TextInput accessibilityLabel="Search neighborhoods" placeholder="Search neighborhoods" placeholderTextColor={COLORS.textMuted}
              value={search} onChangeText={setSearch} editable={!busy} style={styles.searchInput} autoCorrect={false} />
          </View>}
          {!matches.length && <Text style={styles.noMatch}>No matching neighborhoods. Try another name.</Text>}
          {!!matches.length && <View style={styles.listRows}>
            {matches.map((item, index) => <View key={item.id}>
              <HapticPressable accessibilityRole="radio" scaleDown={1}
                accessibilityLabel={`${item.name}, ${memberLabel(item.memberCount)}${item.isMember ? ', joined' : item.rejoinStatus === 'pending' ? ', approval requested' : item.rejoinStatus === 'removed' ? ', steward approval required' : ''}`}
                accessibilityHint={item.id === selectedId ? item.description?.trim() : undefined}
                accessibilityState={{ checked: item.id === selectedId, disabled: busy }} disabled={busy}
                pressedBackgroundColor={COLORS.cardHover}
                onPress={() => setSelectedId(item.id)} style={[styles.row, item.id === selectedId && styles.selected]}>
                <Ionicons name="home-outline" size={22} color={COLORS.primary} />
                <View style={styles.rowContent}><Text style={styles.rowTitle}>{item.name}</Text>
                  <Text style={styles.detail}>{memberLabel(item.memberCount)}{item.isMember ? ' · Joined' : item.rejoinStatus === 'pending' ? ' · Approval requested' : item.rejoinStatus === 'removed' ? ' · Steward approval required' : ''}</Text>
                  {item.id === selectedId && !!item.description?.trim() &&
                    <Text numberOfLines={2} style={styles.detail}>{item.description.trim()}</Text>}
                </View>
                <Ionicons name={item.id === selectedId ? 'checkmark-circle-outline' : 'ellipse-outline'} size={22} illustrated={false} color={COLORS.primary} />
                {index < matches.length - 1 && <View style={styles.rowSeparator} />}
              </HapticPressable>
              {item.id === selectedId && !item.isMember && !item.rejoinStatus && (
                <View style={styles.visibility} accessibilityLiveRegion="polite">
                  <Ionicons name="people" illustrated={false} color={COLORS.primary} size={21} />
                  <Text style={[styles.detail, styles.notice]}>Members can see you joined. Your pickup address stays private.</Text>
                </View>
              )}
              {item.id === selectedId && item.rejoinStatus === 'pending' && <Text style={styles.detail} accessibilityLiveRegion="polite">Waiting for a neighborhood steward. You can continue setting up your account.</Text>}
            </View>)}
          </View>}
          <HapticPressable accessibilityRole="button" disabled={busy} onPress={openCreate} style={styles.linkButton}>
            <Text style={styles.link}>Create a neighborhood</Text>
          </HapticPressable>
        </>}
    </OnboardingLayout>
    {createOpen && <PopupLayer visible onRequestClose={closeCreate}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined} onAccessibilityEscape={closeCreate}>
        <Pressable style={StyleSheet.absoluteFill} onPress={closeCreate} accessible={false} />
        <View style={[styles.createSheet, { maxHeight: height - insets.top - 20, paddingBottom: Math.max(insets.bottom, 20) }]} accessibilityViewIsModal>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.createContent}>
            <SheetDismissArea onDismiss={closeCreate}>
              <View style={styles.sheetHeader}><Text accessibilityRole="header" style={styles.sheetTitle}>Create a neighborhood</Text>
                <HapticPressable accessibilityRole="button" accessibilityLabel="Close" disabled={busy} onPress={closeCreate} style={styles.close}>
                  <Ionicons name="close" size={22} illustrated={false} color={COLORS.primary} /></HapticPressable></View>
            </SheetDismissArea>
            <Text style={styles.detail}>{[user?.city, user?.state].filter(Boolean).join(', ')}</Text>
            <Text maxFontSizeMultiplier={1.4} style={styles.fieldLabel}>Neighborhood name</Text>
            <TextInput accessibilityLabel="Neighborhood name" value={name} onChangeText={setName} editable={!busy}
              maxLength={100} placeholder="e.g. Oak Street" placeholderTextColor={COLORS.textMuted} style={styles.input} autoCapitalize="words" />
            <Text maxFontSizeMultiplier={1.4} style={styles.fieldLabel}>Description (optional)</Text>
            <TextInput accessibilityLabel="Description (optional)" value={description} onChangeText={setDescription} editable={!busy}
              maxLength={1000} multiline style={[styles.input, styles.description]} placeholder="Tell neighbors about your area" placeholderTextColor={COLORS.textMuted} />
            {!!createError && <Text accessibilityRole="alert" style={styles.error}>{createError}</Text>}
            <HapticPressable accessibilityRole="button" accessibilityLabel="Create neighborhood" disabled={busy} scaleDown={0.97}
              accessibilityState={{ disabled: busy, busy }} onPress={create} style={styles.createButton}>
              {busy ? <ActivityIndicator color={COLORS.surface} /> : <Text maxFontSizeMultiplier={1.4} style={styles.createLabel}>Create neighborhood</Text>}
            </HapticPressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </PopupLayer>}
  </>;
}
const styles = StyleSheet.create({
  visibility: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 8, paddingVertical: 8, gap: 10 },
  notice: { flex: 1 },
  location: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 16 },
  locationText: { ...TYPOGRAPHY.buttonSmall, color: COLORS.text, flexShrink: 1 , },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, marginBottom: 12 },
  searchInput: { ...TYPOGRAPHY.body, color: COLORS.text, flex: 1, minHeight: 50 },
  loading: { padding: 40 },
  emptyCard: { paddingVertical: 24, alignItems: 'center', gap: 14 },
  emptyTitle: { ...TYPOGRAPHY.title3, color: COLORS.primary, textAlign: 'center' },
  detail: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary },
  noMatch: { ...TYPOGRAPHY.body, color: COLORS.textSecondary, paddingVertical: 24, textAlign: 'center' },
  listRows: { marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 10, minHeight: 68 },
  selected: { backgroundColor: COLORS.primaryMuted, borderRadius: RADIUS.sm },
  rowSeparator: { position: 'absolute', left: 44, right: 0, bottom: 0, height: StyleSheet.hairlineWidth, backgroundColor: COLORS.separator },
  rowContent: { flex: 1, gap: 5 },
  rowTitle: { ...TYPOGRAPHY.headline, color: COLORS.primary },
  linkButton: { alignItems: 'center', justifyContent: 'center', minHeight: 48, padding: 10 },
  link: { ...TYPOGRAPHY.button, color: COLORS.primary, textAlign: 'center', textDecorationLine: 'underline' , },
  overlay: { flex: 1, backgroundColor: COLORS.overlay, justifyContent: 'flex-end' },
  createSheet: { backgroundColor: COLORS.background, borderTopLeftRadius: RADIUS.xl, borderTopRightRadius: RADIUS.xl, width: '100%', maxWidth: 560, alignSelf: 'center' },
  createContent: { padding: 24, gap: 12 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sheetTitle: { ...TYPOGRAPHY.title2, color: COLORS.primary, flex: 1 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  fieldLabel: { ...TYPOGRAPHY.buttonSmall, color: COLORS.text, marginTop: 10 , },
  input: { ...TYPOGRAPHY.body, color: COLORS.text, minHeight: 52, padding: 14, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surface, borderRadius: RADIUS.md },
  description: { minHeight: 88, textAlignVertical: 'top' },
  error: { ...TYPOGRAPHY.footnote, color: COLORS.danger },
  createButton: { minHeight: 54, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.md, padding: 14, backgroundColor: COLORS.primary, marginTop: 12 },
  createLabel: { ...TYPOGRAPHY.button, color: COLORS.surface, textAlign: 'center' },
});
