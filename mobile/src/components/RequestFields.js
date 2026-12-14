import { View, Text, StyleSheet } from 'react-native';
import HapticPressable from './HapticPressable';
import TextInput from './AppTextInput';
import RequestPhotoPicker from './RequestPhotoPicker';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY } from '../utils/config';

export default function RequestFields({ formData, updateField, titleRef, titleError, disabled, children }) {
  const service = formData.type === 'service';
  const label = service ? 'Help needed' : 'Item';
  return (
    <>
      <Text style={styles.heading}>What do you need?</Text>
      <View style={styles.tabs}>
        {[['item', 'An item'], ['service', 'Help']].map(([key, name]) => {
          const selected = formData.type === key;
          return (
            <HapticPressable key={key} accessibilityRole="radio" accessibilityState={{ checked: selected }}
              disabled={disabled} onPress={() => updateField('type', key)} haptic="selection"
              style={[styles.tab, selected && styles.active]}>
              <Text style={[styles.tabText, selected && styles.selected]}>{name}</Text>
            </HapticPressable>
          );
        })}
      </View>
      <Text style={[styles.label, titleError && styles.error]}>{label}</Text>
      <TextInput
        ref={titleRef}
        accessibilityLabel={label}
        style={[styles.input, titleError && styles.invalid]}
        value={formData.title}
        onChangeText={value => updateField('title', value)}
        placeholder={service ? 'Help moving a sofa' : 'Power drill'}
        placeholderTextColor={COLORS.textSecondary}
        maxLength={255}
        autoCapitalize="sentences"
      />
      {titleError && <Text accessibilityRole="alert" style={styles.error}>
        {formData.title.trim() ? 'Use at least 3 characters for the title.'
          : service ? 'What do you need help with?' : 'What do you need to borrow?'}
      </Text>}
      <Text style={styles.label}>Details <Text style={styles.optional}>(optional)</Text></Text>
      <TextInput
        accessibilityLabel="Details"
        style={[styles.input, styles.details]}
        value={formData.description}
        onChangeText={value => updateField('description', value)}
        placeholder={service ? 'How much time will it take?' : 'What will you use it for?'}
        placeholderTextColor={COLORS.textSecondary}
        multiline
        maxLength={2000}
        autoCapitalize="sentences"
      />
      <View style={styles.extras}>
        {!service && <RequestPhotoPicker uri={formData.photoUri}
          onChange={uri => updateField('photoUri', uri)} disabled={disabled} />}
        {children}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  heading: { ...TYPOGRAPHY.title2, color: COLORS.text },
  tabs: { flexDirection: 'row', gap: SPACING.xl, borderBottomColor: COLORS.border,
    borderBottomWidth: StyleSheet.hairlineWidth, marginTop: SPACING.xs },
  tab: { paddingVertical: SPACING.md, minHeight: 48, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  active: { borderBottomColor: COLORS.primary },
  tabText: { ...TYPOGRAPHY.body, color: COLORS.textSecondary },
  selected: { ...TYPOGRAPHY.headline, color: COLORS.primary },
  label: { ...TYPOGRAPHY.headline, color: COLORS.text, marginTop: SPACING.lg, marginBottom: SPACING.sm },
  optional: { ...TYPOGRAPHY.subheadline, color: COLORS.textSecondary },
  input: { ...TYPOGRAPHY.body, borderWidth: 1, borderColor: COLORS.separator, borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md, color: COLORS.text, backgroundColor: COLORS.surface },
  details: { minHeight: 88, textAlignVertical: 'top' },
  error: { ...TYPOGRAPHY.bodySmall, color: COLORS.danger, marginTop: SPACING.sm },
  invalid: { borderColor: COLORS.danger },
  extras: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: SPACING.xl,
    marginTop: SPACING.xs, marginBottom: SPACING.md },
});
