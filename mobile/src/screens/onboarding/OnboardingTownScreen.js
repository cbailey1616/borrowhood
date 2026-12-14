import TextInput from '../../components/AppTextInput';
import { useRef, useState } from 'react';
import { View, Text, Keyboard, ActivityIndicator, StyleSheet } from 'react-native';
import { Picker } from '@react-native-picker/picker';
import * as Location from 'expo-location';
import HapticPressable from '../../components/HapticPressable';
import OnboardingLayout from '../../components/OnboardingLayout';
import { Ionicons } from '../../components/Icon';
import { useAuth } from '../../context/AuthContext';
import useNavigationTask from '../../hooks/useNavigationTask';
import api from '../../services/api';
import { COLORS, RADIUS, TYPOGRAPHY } from '../../utils/config';
import { US_STATES, normalizeUSState, stateName } from '../../utils/usStates';

export default function OnboardingTownScreen({ navigation }) {
  const { user, refreshUser } = useAuth();
  const startTask = useNavigationTask(navigation, user?.id);
  // Results require the current visit; loading flags follow the action lock
  // until it is released, including when navigation has blurred this screen.
  const action = useRef(null);
  const locked = user?.isVerified === true;
  const [city, setCity] = useState(user?.city || '');
  const [state, setState] = useState(normalizeUSState(user?.state));
  const [statePickerOpen, setStatePickerOpen] = useState(false);
  const [firstName, setFirstName] = useState(user?.firstName || '');
  const [editName, setEditName] = useState(!user?.firstName?.trim() || locked);
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');
  const [focusedField, setFocusedField] = useState(null);
  const locate = async () => {
    if (action.current || locked) return;
    const isCurrent = startTask();
    action.current = 'location';
    Keyboard.dismiss(); setStatePickerOpen(false);
    setLocating(true); setError('');
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!isCurrent()) return;
      if (permission.status !== 'granted') throw new Error('Enter your town and state manually to continue without location access.');
      const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      if (!isCurrent()) return;
      const [address] = await Location.reverseGeocodeAsync(coords);
      if (!isCurrent()) return;
      const town = address?.city;
      const stateCode = normalizeUSState(address?.region);
      if (!town || !stateCode) throw new Error('Could not identify your town. Enter it manually.');
      setCity(town); setState(stateCode);
    } catch (e) { if (isCurrent()) setError(e.message || 'Could not find your town. Enter it manually.'); }
    finally { action.current = null; setLocating(false); }
  };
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
          <TextInput accessibilityLabel="Town or city" value={city} onChangeText={setCity}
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
          <Picker accessibilityLabel="State" testID="Onboarding.statePicker" selectedValue={state} onValueChange={setState}
            enabled={!busy && !locating} style={styles.picker} itemStyle={styles.pickerItem} dropdownIconColor={COLORS.primary}>
            <Picker.Item label="Choose state" value="" color={COLORS.textSecondary} />
            {US_STATES.map(([code, name]) => <Picker.Item key={code} label={name} value={code} color={COLORS.text} />)}
          </Picker>
          <HapticPressable accessibilityRole="button" style={styles.pickerDone} onPress={() => setStatePickerOpen(false)}>
            <Text style={styles.link}>Done</Text>
          </HapticPressable>
        </View>}
        {!locked && <HapticPressable accessibilityRole="button" accessibilityLabel="Use my current location"
          testID="Onboarding.Town.useLocation"
          accessibilityState={{ disabled: locating || busy, busy: locating }}
          disabled={locating || busy} onPress={locate} style={styles.locationButton}>
          {locating ? <ActivityIndicator color={COLORS.spinner} /> : <Ionicons name="location-outline" size={20} illustrated={false} color={COLORS.primary} />}
          <Text style={styles.locationText}>{locating ? 'Finding your town…' : 'Use my current location'}</Text>
        </HapticPressable>}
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
  locationButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: -8 },
  locationText: { ...TYPOGRAPHY.button, color: COLORS.primary, flexShrink: 1 },
  privacyNote: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 4 },
  privacyText: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary, flex: 1 },
});
