import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import HapticPressable from './HapticPressable';
import Icon from './Icon';
import { COLORS, TYPOGRAPHY } from '../utils/config';
import { formatCalendarDate } from '../utils/calendarDate';
import { projectItemState } from '../utils/projectProgress';

// The checkbox always means "I already have it". Linked exchanges have their
// own status and can only be changed through the exchange flow.
export default function PlanChecklistRow({
  item,
  creating,
  editing,
  busy,
  onOptions,
  onRemove,
  onOwned,
  onFind,
  onRequest,
  onExchange,
  onReset,
}) {
  const state = projectItemState(item);
  const linked = !!item.transactionId;
  const nearby = !!item.matches?.length;
  const needsItem = !creating && !editing && !linked && !item.owned;
  const requestOnly = needsItem && !nearby && !!item.wantedRequestId;
  const due =
    linked && item.endDate && ['approved', 'paid', 'picked_up'].includes(item.transactionStatus)
      ? formatCalendarDate(item.endDate, { month: 'short', day: 'numeric' })
      : null;
  return (
    <View style={styles.row}>
      {!editing && !linked && (
        <HapticPressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: !!item.owned, disabled: busy }}
          accessibilityLabel={`I have ${item.label}`}
          onPress={onOwned}
          disabled={busy}
          haptic="selection"
          style={styles.control}
        >
          <Icon
            name={item.owned ? 'selection-check' : 'selection-check-empty'}
            illustrated={!!item.owned}
            size={27}
          />
        </HapticPressable>
      )}
      {linked && !editing && (
        <View style={styles.control}>
          <Icon name={state.covered ? 'basket' : 'time'} size={23} />
        </View>
      )}
      <View style={styles.copy}>
        {needsItem ? (
          <HapticPressable
            accessibilityLabel={requestOnly ? `View request for ${item.label}` : nearby ? `Find ${item.label}` : `Ask neighbors for ${item.label}`}
            accessibilityHint={nearby || requestOnly ? state.label : 'Opens a Wanted draft'}
            onPress={requestOnly ? onRequest : onFind}
            disabled={busy}
            style={styles.titleRow}
          >
            <Text style={styles.title}>{item.label}</Text>
            <View style={styles.subtitle}>
              <Text style={styles.link}>{nearby || requestOnly ? state.label : 'Ask neighbors'}</Text>
              <Icon name="chevron-forward" size={16} />
            </View>
          </HapticPressable>
        ) : (
          <HapticPressable
            accessibilityLabel={`Edit or remove ${item.label}`}
            disabled={busy}
            accessibilityHint={[(linked || item.owned) && state.label, due && `Return by ${due}`]
              .filter(Boolean)
              .join('. ')}
            onPress={onOptions}
            style={styles.titleRow}
          >
            <Text style={styles.title}>{item.label}</Text>
            {(linked || item.owned) && <Text style={styles.detail}>{state.label}</Text>}
            {!!due && <Text style={styles.detail}>Return by {due}</Text>}
          </HapticPressable>
        )}
        {!!item.wantedRequestId && !editing && !requestOnly && (
          <HapticPressable accessibilityLabel={`View request for ${item.label}`} onPress={onRequest} style={styles.find}>
            <Text style={styles.link}>Asked · View request</Text>
          </HapticPressable>
        )}
        {linked && (
          <View style={styles.links}>
            <HapticPressable
              accessibilityLabel={`View exchange for ${item.label}`}
              onPress={onExchange}
              style={styles.find}
            >
              <Text style={styles.link}>View exchange</Text>
            </HapticPressable>
            {!editing && state.ended && (
              <HapticPressable onPress={onReset} disabled={busy} style={styles.find}>
                <Text style={styles.link}>Find another</Text>
              </HapticPressable>
            )}
          </View>
        )}
      </View>
      <HapticPressable
        accessibilityLabel={editing ? `Remove ${item.label}` : `Options for ${item.label}`}
        onPress={editing ? onRemove : onOptions}
        disabled={busy}
        style={styles.control}
      >
        <Icon
          name={editing ? 'trash' : 'ellipsis-horizontal'}
          size={23}
          illustrated={false}
          color={editing ? COLORS.danger : COLORS.primary}
        />
      </HapticPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 6, gap: 6 },
  control: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, minWidth: 0 },
  titleRow: { minHeight: 44, justifyContent: 'center', gap: 3, paddingVertical: 6 },
  title: { ...TYPOGRAPHY.headline, color: COLORS.text },
  detail: { ...TYPOGRAPHY.bodySmall, color: COLORS.textSecondary },
  subtitle: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  links: { flexDirection: 'row', columnGap: 18, flexWrap: 'wrap' },
  find: { flexDirection: 'row', alignSelf: 'flex-start', alignItems: 'center', minHeight: 44, gap: 3 },
  link: { ...TYPOGRAPHY.buttonSmall, color: COLORS.primary, flexShrink: 1 },
});
