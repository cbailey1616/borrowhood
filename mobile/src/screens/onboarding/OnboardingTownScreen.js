import TextInput from '../../components/AppTextInput';
import { useCallback, useRef, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import TownFields from '../../components/TownFields';
import HapticPressable from '../../components/HapticPressable';
import OnboardingLayout from '../../components/OnboardingLayout';
import { Ionicons } from '../../components/Icon';
import { useAuth } from '../../context/AuthContext';
import useNavigationTask from '../../hooks/useNavigationTask';
import api from '../../services/api';
import { COLORS, RADIUS, TYPOGRAPHY } from '../../utils/config';
import { normalizeUSState } from '../../utils/usStates';

export default function OnboardingTownScreen({ navigation }) {
  const { user, refreshUser } = useAuth();
  const locked = user?.isVerified === true;
  const startTask = useNavigationTask(navigation, `${user?.id}:${locked}`);
  // Results require the current visit; loading flags follow the action lock
  // until it is released, including when navigation has blurred this screen.
  const action = useRef(null);
  const [city, setCity] = useState(user?.city || '');
  const [state, setState] = useState(normalizeUSState(user?.state));
  const [firstName, setFirstName] = useState(user?.firstName || '');
  const [editName, setEditName] = useState(!user?.firstName?.trim() || locked);
  const [busy, setBusy] = useState(false);
  const [locationStatus, setLocationStatus] = useState('');
  const locating = locationStatus === 'locating';
  const [error, setError] = useState('');
  const [focusedField, setFocusedField] = useState(null);
  const updateTown = useCallback(({ city, state }) => {
    if (city !== undefined) setCity(city);
    if (state !== undefined) setState(state);
  }, []);
  const clearError = useCallback(() => setError(''), []);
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
        <TownFields city={city} state={state} onChange={updateTown} locked={locked} busy={busy}
          startTask={startTask} action={action} locationStatus={locationStatus} setLocationStatus={setLocationStatus}
          onLocate={clearError} testID="Onboarding" />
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
  link: { ...TYPOGRAPHY.button, color: COLORS.primary , },
  privacyNote: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 4 },
  privacyText: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary, flex: 1 },
});
