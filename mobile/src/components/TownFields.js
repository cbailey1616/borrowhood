import { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, Keyboard, AppState, Linking, ActivityIndicator, StyleSheet } from 'react-native';
import { Picker } from '@react-native-picker/picker';
import TextInput from './AppTextInput';
import HapticPressable from './HapticPressable';
import { Ionicons } from './Icon';
import { COLORS, RADIUS, TYPOGRAPHY } from '../utils/config';
import { US_STATES, stateName } from '../utils/usStates';
import { findTown } from '../utils/townLocation';

const locationHelp = {
  blocked: 'Location access is off for Borrowhood. Allow it in Settings or enter your town and state.',
  denied: 'Enter your town and state manually to continue without location access.',
  servicesOff: 'Location Services are off. Turn them on in device settings or enter your town and state.',
  noTown: 'We couldn’t match this location to a town. Enter your town and state or try again.',
  unavailable: 'We couldn’t find your location. Enter your town and state or try again.',
  settingsFailed: 'Open Settings on your device to allow location access, or enter your town and state.',
};

// Both screens store only a reviewed town and state. Share the submit lock so
// a lookup and a save can never race, even on two taps in the same frame.
export default function TownFields({
  city, state, onChange, locked, busy, startTask, action, locationStatus, setLocationStatus,
  onLocate, testID,
}) {
  const [statePickerOpen, setStatePickerOpen] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const settingsVisit = useRef(null);
  const locating = locationStatus === 'locating';
  const locationMessage = locationHelp[locationStatus];
  const blocked = locationStatus === 'blocked';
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
    setLocationStatus('locating'); onLocate?.();
    let status = '';
    try {
      const result = await findTown(isCurrent, fromSettings);
      if (!isCurrent()) return;
      if (result.issue) status = result.issue;
      else {
        onChange({ city: result.city, state: result.state });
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
  }, [action, locked, startTask, onChange, onLocate, setLocationStatus]);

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
  return (
    <>
      <View style={styles.field}>
        <Text maxFontSizeMultiplier={1.4} style={styles.label}>Town or city</Text>
        <TextInput accessibilityLabel="Town or city" value={city} onChangeText={text => { clearLocation(); onChange({ city: text }); }}
          editable={!locked && !busy && !locating} autoCapitalize="words" autoCorrect={false}
          textContentType="addressCity" maxLength={100}
          onFocus={() => setFocusedField('city')} onBlur={() => setFocusedField(null)}
          style={[styles.input, focusedField === 'city' && styles.focusedInput]}
          placeholder="Enter your town" placeholderTextColor={COLORS.textMuted} />
      </View>
      <View style={styles.field}>
        <Text maxFontSizeMultiplier={1.4} style={styles.label}>State</Text>
        <HapticPressable accessibilityRole="button" accessibilityLabel="Choose state"
          accessibilityValue={{ text: stateName(state) || state || 'No state selected' }}
          accessibilityState={{ expanded: statePickerOpen, disabled: locked || busy || locating }}
          disabled={locked || busy || locating} style={[styles.input, styles.stateField, statePickerOpen && styles.focusedInput]}
          onPress={() => { Keyboard.dismiss(); setStatePickerOpen(open => !open); }}>
          <Text style={[styles.stateText, !state && { color: COLORS.textMuted }]}>{stateName(state) || state || 'Choose state'}</Text>
          <Ionicons name={statePickerOpen ? 'chevron-up' : 'chevron-down'} size={22} illustrated={false} color={COLORS.primary} />
        </HapticPressable>
      </View>
      {statePickerOpen && <View style={styles.pickerCard}>
        <Picker accessibilityLabel="State" testID={testID + '.statePicker'} selectedValue={state}
          onValueChange={code => { clearLocation(); onChange({ state: code }); }}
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
          <HapticPressable testID={testID + '.Town.useLocation'} disabled={busy}
            onPress={blocked ? openSettings : () => locate()} style={styles.locationRow}>
            <Ionicons name={blocked ? 'settings-outline' : 'location-outline'} size={20} illustrated={false} color={COLORS.primary} />
            <Text style={styles.locationText}>{blocked ? 'Open Settings' : locationMessage ? 'Try again' : 'Use my current location'}</Text>
          </HapticPressable>
        </>}
      </View>}
    </>
  );
}
const styles = StyleSheet.create({
  field: { gap: 8 },
  label: { ...TYPOGRAPHY.buttonSmall, color: COLORS.text, },
  input: { ...TYPOGRAPHY.headline, minHeight: 52, padding: 14, backgroundColor: COLORS.white,
    borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, color: COLORS.text },
  focusedInput: { borderColor: COLORS.primary, backgroundColor: COLORS.surface },
  stateField: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  stateText: { ...TYPOGRAPHY.headline, flex: 1, color: COLORS.text },
  pickerCard: { backgroundColor: COLORS.surface, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.primary, overflow: 'hidden' },
  picker: { color: COLORS.text, backgroundColor: COLORS.surface },
  pickerItem: { fontWeight: '400', fontFamily: 'DMSans_400Regular', color: COLORS.text, fontSize: TYPOGRAPHY.title3.fontSize },
  pickerDone: { minHeight: 48, justifyContent: 'center', alignItems: 'center', borderTopWidth: 1, borderTopColor: COLORS.border },
  link: { ...TYPOGRAPHY.button, color: COLORS.primary, },
  location: { marginTop: -8 },
  locationRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 },
  locationHelp: { ...TYPOGRAPHY.bodySmall, color: COLORS.text },
  cancel: { minHeight: 44, paddingHorizontal: 8, marginLeft: 'auto', justifyContent: 'center' },
  locationText: { ...TYPOGRAPHY.button, color: COLORS.primary, flexShrink: 1 },
});
