import { useEffect, useRef, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import PopupLayer from './PopupLayer';
import { attachConsentPresenter } from '../services/legalConsent';
import { COLORS, TYPOGRAPHY, LEGAL_BASE_URL, PRIVACY_URL } from '../utils/config';

export default function LegalConsentHost() {
  const [prompt, setPrompt] = useState(null);
  useEffect(() => attachConsentPresenter(setPrompt), []);
  return prompt ? <ConsentDialog key={prompt.id} prompt={prompt} /> : null;
}

function ConsentDialog({ prompt }) {
  const isRisk = prompt.kind === 'risk';
  const [checked, setChecked] = useState(false);
  const [visible, setVisible] = useState(true);
  const [linkError, setLinkError] = useState('');
  const answer = useRef(null);

  const close = accepted => {
    if (answer.current !== null || (accepted && !checked)) return;
    answer.current = accepted;
    // Wait for iOS to dismiss before presenting the next required dialog.
    if (Platform.OS === 'ios') setVisible(false);
    else prompt.finish(accepted);
  };

  const open = async path => {
    setLinkError('');
    const url = path === '/privacy' ? PRIVACY_URL : LEGAL_BASE_URL + path;
    try { await Linking.openURL(url); }
    catch { setLinkError('Unable to open the page. Copy this link to your browser or cancel and try later. ' + url); }
  };

  return (
    <PopupLayer visible={visible}
      onRequestClose={() => close(false)} onDismiss={() => prompt.finish(answer.current === true)}>
      <SafeAreaView style={styles.page} accessibilityViewIsModal onAccessibilityEscape={() => close(false)}>
        <ScrollView contentContainerStyle={styles.content} testID="Legal.scroll">
          <Text style={styles.version}>Borrowhood · {prompt.version}</Text>
          <Text accessibilityRole="header" style={styles.title}>
            {isRisk ? 'Before you exchange items' : 'Review the Terms of Service'}
          </Text>
          <Text style={styles.body}>{prompt.statement}</Text>
          <Pressable testID="Legal.terms" accessibilityRole="link" style={styles.linkArea}
            onPress={() => open(prompt.termsPath)}>
            <Text style={styles.link}>Read the full Terms of Service</Text>
          </Pressable>
          <Pressable testID="Legal.privacy" accessibilityRole="link" style={styles.linkArea}
            onPress={() => open(prompt.privacyPath)}>
            <Text style={styles.link}>Read the Privacy Policy</Text>
          </Pressable>
          {!!linkError && <Text selectable accessibilityRole="alert" style={styles.error}>{linkError}</Text>}
          <Pressable testID="Legal.checkbox" accessibilityRole="checkbox" accessibilityState={{ checked }}
            style={styles.choice} onPress={() => setChecked(value => !value)}>
            <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
              style={[styles.box, checked && styles.selected]}>
              {checked && <Text allowFontScaling={false} style={styles.mark}>✓</Text>}
            </View>
            <Text style={styles.label}>
              {isRisk ? 'I understand and accept these exchange risks.' : 'I agree to the Borrowhood Terms of Service.'}
            </Text>
          </Pressable>
          <Pressable testID="Legal.continue" disabled={!checked} accessibilityRole="button"
            accessibilityState={{ disabled: !checked }} onPress={() => close(true)}
            style={[styles.button, !checked && styles.disabled]}>
            <Text style={[styles.buttonLabel, !checked && styles.inactive]}>
              {isRisk ? 'Acknowledge and continue' : 'Agree and continue'}
            </Text>
          </Pressable>
          <Pressable testID="Legal.cancel" accessibilityRole="button" onPress={() => close(false)} style={styles.cancel}>
            <Text style={styles.link}>Cancel</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </PopupLayer>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.surface },
  content: { flexGrow: 1, width: '100%', maxWidth: 620, alignSelf: 'center', padding: 24, justifyContent: 'center' },
  version: { ...TYPOGRAPHY.subheadline, color: COLORS.textSecondary, marginBottom: 10 },
  title: { ...TYPOGRAPHY.h1, color: COLORS.text, marginBottom: 16 },
  body: { ...TYPOGRAPHY.chatBody, color: COLORS.text, marginBottom: 12 },
  linkArea: { minHeight: 48, justifyContent: 'center', paddingVertical: 8 },
  link: { ...TYPOGRAPHY.headline, color: COLORS.primaryDark, textDecorationLine: 'underline' },
  error: { ...TYPOGRAPHY.body, color: COLORS.danger, marginVertical: 8 },
  choice: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 20, marginTop: 8,
    borderTopWidth: 1, borderTopColor: COLORS.border },
  box: { height: 26, width: 26, borderWidth: 2, borderColor: COLORS.primaryDark, borderRadius: 6,
    alignItems: 'center', justifyContent: 'center' },
  selected: { backgroundColor: COLORS.primaryDark },
  mark: { color: COLORS.surface, fontSize: TYPOGRAPHY.h3.fontSize, lineHeight: 21 },
  label: { ...TYPOGRAPHY.headline, flex: 1, color: COLORS.text },
  button: { backgroundColor: COLORS.primaryDark, borderRadius: 14, padding: 16, alignItems: 'center' },
  buttonLabel: { ...TYPOGRAPHY.button, color: COLORS.surface, textAlign: 'center' },
  disabled: { backgroundColor: COLORS.surfaceElevated },
  inactive: { color: COLORS.textSecondary },
  cancel: { alignItems: 'center', padding: 16, marginTop: 6 },
});
