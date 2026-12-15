import TextInput from '../../components/AppTextInput';
import { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, Keyboard, AppState, Linking, ActivityIndicator, StyleSheet } from 'react-native';
import { Picker } from '@react-native-picker/picker';
import HapticPressable from '../../components/HapticPressable';
import OnboardingLayout from '../../components/OnboardingLayout';
import { Ionicons } from '../../components/Icon';
import { useAuth } from '../../context/AuthContext';
import useNavigationTask from '../../hooks/useNavigationTask';
import api from '../../services/api';
import { COLORS, RADIUS, TYPOGRAPHY } from '../../utils/config';
import { US_STATES, normalizeUSState, stateName } from '../../utils/usStates';
import { findTown } from '../../utils/townLocation';

const locationHelp = {
  blocked: 'Location access is off for Borrowhood. Allow it in Settings or enter your town and state.',
  denied: 'Enter your town and state manually to continue without location access.',
  servicesOff: 'Location Services are off. Turn them on in device settings or enter your town and state.',
  noTown: 'We couldn’t match this location to a town. Enter your town and state or try again.',
  unavailable: 'We couldn’t find your location. Enter your town and state or try again.',
  settingsFailed: 'Open Settings on your device to allow location access, or enter your town and state.',
};

export default function OnboardingTownScreen({ navigation }) {
  const { user, refreshUser } = useAuth();
  const locked = user?.isVerified === true;
  const startTask = useNavigationTask(navigation, `${user?.id}:${locked}`);
  // Results require the current visit; loading flags follow the action lock
  // until it is released, including when navigation has blurred this screen.
  const action = useRef(null);
  const settingsVisit = useRef(null);
  const [city, setCity] = useState(user?.city || '');
  const [state, setState] = useState(normalizeUSState(user?.state));
  const [statePickerOpen, setStatePickerOpen] = useState(false);
  const [firstName, setFirstName] = useState(user?.firstName || '');
  const [editName, setEditName] = useState(!user?.firstName?.trim() || locked);
  const [busy, setBusy] = useState(false);
  const [locationStatus, setLocationStatus] = useState('');
  const locating = locationStatus === 'locating';
  const locationMessage = locationHelp[locationStatus];
  const blocked = locationStatus === 'blocked';
  const [error, setError] = useState('');
  const [focusedField, setFocusedField] = useState(null);
  const clearLocation = () => {
    settingsVisit.current = null;
    if (action.current !== 'save') action.current = null;
    setLocationStatus('');
  };
  const locate = useCallback(async (fromSettings = false) => {
    if (action.current || locked) return;
    const visit = startTask();
    action.current = visit;
    const isCurrent = () => action.current === visit && visit();
    Keyboard.dismiss(); setStatePickerOpen(false);
    setLocationStatus('locating'); setError('');
    let status = '';
    try {
      const result = await findTown(isCurrent, fromSettings);
      if (!isCurrent()) return;
      if (result.issue) status = result.issue;
      else {
        setCity(result.city); setState(result.state);
        status = 'found';
      }
    } catch {
      if (isCurrent()) status = 'unavailable';
    } finally {
      if (action.current === visit) {
        action.current = null;
        setLocationStatus(status);
      }
    }
  }, [locked, startTask]);

  const openSettings = async () => {
    const visit = startTask();
    settingsVisit.current = visit;
    try { await Linking.openSettings(); }
    catch {
      if (settingsVisit.current !== visit) return;
      settingsVisit.current = null;
      if (visit()) setLocationStatus('settingsFailed');
    }
  };
  useEffect(() => {
    // Only resume a lookup the member explicitly sent to Settings.
    const subscription = AppState.addEventListener('change', next => {
      if (next !== 'active' || !settingsVisit.current) return;
      const visit = settingsVisit.current;
      settingsVisit.current = null;
      if (visit()) locate(true);
    });
    return () => subscription.remove();
  }, [locate]);
  const finish = async () => {
    if (action.current) return;
    if (!locked && !firstName.trim()) { setError('Enter your first name.'); return; }
    if (!locked && (!city.trim() || !state.trim())) { setError('Enter your town and state to continue.'); return; }
    const isCurrent = startTask();
    action.current = 'save';
    setBusy(true); setError('');
    try {
      // Store town only: precise device coordinates stay on the device.
      if (!locked) await api.updateProfile({ city: city.trim(), state: state.trim(), firstName: firstName.trim() });
      if (!isCurrent()) return;
      await api.updateOnboardingStep(2);
      if (!isCurrent()) return;
      await refreshUser();
      if (isCurrent()) navigation.navigate('OnboardingNeighborhood');
    } catch { if (isCurrent()) setError('Could not save your details. Check your connection and try again.'); }
    finally { action.current = null; setBusy(false); }
  };
  return (
    <OnboardingLayout step={1} keyboardAvoiding
      title="What’s your town?" description="We use your town and state to find nearby items and neighborhoods."
      buttonTestID="Onboarding.Town.continue" buttonLabel="Continue" onContinue={finish} busy={busy} disabled={locating} error={error}>
      <View style={styles.form}>
        {!editName ? (
          <HapticPressable disabled={busy || locating} accessibilityLabel="Edit first name"
            accessibilityValue={{ text: firstName }} style={styles.nameRow}
            onPress={() => setEditName(true)}>
            <Text style={styles.label}>First name</Text>
            <Text numberOfLines={1} style={styles.name}>{firstName}</Text>
            <Text style={styles.link}>Edit</Text>
          </HapticPressable>
        ) : <View style={styles.field}>
          <Text maxFontSizeMultiplier={1.4} style={styles.label}>Your first name</Text>
          <TextInput accessibilityLabel="Your first name" value={firstName} onChangeText={setFirstName}
            editable={!locked && !busy && !locating} autoCapitalize="words" autoCorrect={false} textContentType="givenName"
            maxLength={100} onFocus={() => setFocusedField('name')} onBlur={() => setFocusedField(null)}
            style={[styles.input, focusedField === 'name' && styles.focusedInput]}
            placeholder="First name" placeholderTextColor={COLORS.textMuted} />
        </View>}
        <View style={styles.field}>
          <Text maxFontSizeMultiplier={1.4} style={styles.label}>Town or city</Text>
          <TextInput accessibilityLabel="Town or city" value={city} onChangeText={text => { clearLocation(); setCity(text); }}
            editable={!locked && !busy && !locating} autoCapitalize="words" autoCorrect={false}
            textContentType="addressCity" maxLength={100}
            onFocus={() => setFocusedField('city')} onBlur={() => setFocusedField(null)}
            style={[styles.input, focusedField === 'city' && styles.focusedInput]}
            placeholder="Enter your town" placeholderTextColor={COLORS.textMuted} />
        </View>
        <View style={styles.field}>
          <Text maxFontSizeMultiplier={1.4} style={styles.label}>State</Text>
          <HapticPressable accessibilityRole="button" accessibilityLabel="Choose state"
            accessibilityValue={{ text: stateName(state) || 'No state selected' }}
            accessibilityState={{ expanded: statePickerOpen, disabled: locked || busy || locating }}
            disabled={locked || busy || locating} style={[styles.input, styles.stateField, statePickerOpen && styles.focusedInput]}
            onPress={() => { Keyboard.dismiss(); setStatePickerOpen(open => !open); }}>
            <Text style={[styles.stateText, !state && { color: COLORS.textMuted }]}>{stateName(state) || 'Choose state'}</Text>
            <Ionicons name={statePickerOpen ? 'chevron-up' : 'chevron-down'} size={22} illustrated={false} color={COLORS.primary} />
          </HapticPressable>
        </View>
        {statePickerOpen && <View style={styles.pickerCard}>
          <Picker accessibilityLabel="State" testID="Onboarding.statePicker" selectedValue={state}
            onValueChange={code => { clearLocation(); setState(code); }}
            enabled={!busy && !locating} style={styles.picker} itemStyle={styles.pickerItem} dropdownIconColor={COLORS.primary}>
            <Picker.Item label="Choose state" value="" color={COLORS.textSecondary} />
            {US_STATES.map(([code, name]) => <Picker.Item key={code} label={name} value={code} color={COLORS.text} />)}
          </Picker>
          <HapticPressable accessibilityRole="button" style={styles.pickerDone} onPress={() => setStatePickerOpen(false)}>
            <Text style={styles.link}>Done</Text>
          </HapticPressable>
        </View>}
        {!locked && <View style={styles.location}>
          {locating ? <View style={styles.locationRow}>
            <ActivityIndicator color={COLORS.spinner} />
            <Text accessibilityLiveRegion="polite" style={styles.locationText}>Finding your town…</Text>
            <HapticPressable accessibilityLabel="Cancel location lookup" onPress={clearLocation} style={styles.cancel}>
              <Text style={styles.link}>Cancel</Text>
            </HapticPressable>
          </View> : locationStatus === 'found' ? <View style={styles.locationRow}>
            <Ionicons name="checkmark-circle" size={20} illustrated={false} color={COLORS.primary} />
            <Text accessibilityLiveRegion="polite" style={styles.locationText}>Found {city}, {state}</Text>
          </View> : <>
            {!!locationMessage && <Text accessibilityRole="alert" style={styles.locationHelp}>{locationMessage}</Text>}
            <HapticPressable testID="Onboarding.Town.useLocation" disabled={busy}
              onPress={blocked ? openSettings : () => locate()} style={styles.locationRow}>
              <Ionicons name={blocked ? 'settings-outline' : 'location-outline'} size={20} illustrated={false} color={COLORS.primary} />
              <Text style={styles.locationText}>{blocked ? 'Open Settings' : locationMessage ? 'Try again' : 'Use my current location'}</Text>
            </HapticPressable>
          </>}
        </View>}
      </View>
      <View style={styles.privacyNote}>
        <Ionicons name="lock-closed-outline" size={18} illustrated={false} color={COLORS.primary} />
        <Text style={styles.privacyText}>{locked ? 'Name and town are locked after verification.' : 'No street address needed. We use just your town and state.'}</Text>
      </View>
    </OnboardingLayout>
  );
}
const styles = StyleSheet.create({
  form: { gap: 20 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48,
    paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.separator },
  name: { ...TYPOGRAPHY.headline, color: COLORS.text, flex: 1 },
  field: { gap: 8 },
  label: { ...TYPOGRAPHY.buttonSmall, color: COLORS.text , },
  input: { ...TYPOGRAPHY.headline, minHeight: 52, padding: 14, backgroundColor: COLORS.white,
    borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, color: COLORS.text },
  focusedInput: { borderColor: COLORS.primary, backgroundColor: COLORS.surface },
  stateField: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  stateText: { ...TYPOGRAPHY.headline, flex: 1, color: COLORS.text },
  pickerCard: { backgroundColor: COLORS.surface, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.primary, overflow: 'hidden' },
  picker: { color: COLORS.text, backgroundColor: COLORS.surface },
  pickerItem: { fontWeight: '400', fontFamily: 'DMSans_400Regular', color: COLORS.text, fontSize: TYPOGRAPHY.title3.fontSize },
  pickerDone: { minHeight: 48, justifyContent: 'center', alignItems: 'center', borderTopWidth: 1, borderTopColor: COLORS.border },
  link: { ...TYPOGRAPHY.button, color: COLORS.primary , },
  location: { marginTop: -8 },
  locationRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 },
  locationHelp: { ...TYPOGRAPHY.bodySmall, color: COLORS.text },
  cancel: { minHeight: 44, paddingHorizontal: 8, marginLeft: 'auto', justifyContent: 'center' },
  locationText: { ...TYPOGRAPHY.button, color: COLORS.primary, flexShrink: 1 },
  privacyNote: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 4 },
  privacyText: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary, flex: 1 },
});
