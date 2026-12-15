import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '../utils/config';
import { projectProgress, progressLabel } from '../utils/projectProgress';
import HapticPressable from './HapticPressable';
import Icon from './Icon';
import PlanSwipeRow from './PlanSwipeRow';
import ProjectIllustration from './ProjectIllustration';

export function NewPlanButton({ navigation, onArtwork = false }) {
  return (
    <HapticPressable
      accessibilityLabel="New plan"
      testID="Ideas.newPlan"
      style={[styles.newPlan, onArtwork && styles.bannerButton]}
      pressedBackgroundColor={COLORS.cardHover}
      onPress={() => navigation.push('Projects', { custom: true })}
    >
      <Icon name="add" size={21} />
      <Text maxFontSizeMultiplier={1.4} style={styles.link}>
        New plan
      </Text>
    </HapticPressable>
  );
}

// The server orders templates by season. Prefer useful local coverage, keeping
// the seasonal order for ties. A dozen listings for one chair cover one need.
export function checklistGroups(ideas, saved) {
  const started = new Set(saved.map((p) => p.templateId));
  const nearby = [],
    other = [];
  for (const idea of ideas) {
    if (started.has(idea.id)) continue;
    const items = idea.items || [];
    const matches = items.filter((item) => item.matches?.length);
    const preview = (matches.length ? matches : items)
      .slice(0, 3)
      .map(({ label }, index) =>
        index ? label.replace(/^[A-Z](?=[a-z])/, (initial) => initial.toLowerCase()) : label
      )
      .join(', ');
    const details =
      items.length === 1 && matches.length
        ? 'Available nearby'
        : matches.length
          ? `${matches.length} of ${items.length} items nearby`
          : null;
    (matches.length ? nearby : other).push({
      idea,
      preview,
      details,
      coverage: matches.length / (items.length || 1),
    });
  }
  nearby.sort((a, b) => b.coverage - a.coverage);
  return { nearby, other };
}

function NearbyPlan({ entry: { idea, preview, details }, navigation, compact, busy }) {
  const count = idea.items.length;
  const action = count === 1 ? 'See the checklist' : `See the ${count}-item list`;
  return (
    <View>
      <Text accessibilityRole="header" style={styles.kicker}>Borrow nearby</Text>
      <HapticPressable
        accessibilityLabel={`View ${idea.name}`}
        accessibilityHint={`${details}. ${preview}. ${action}.`}
        disabled={busy}
        pressedBackgroundColor={COLORS.cardHover}
        onPress={() => navigation.push('Projects', { templateId: idea.id })}
        style={styles.lead}
      >
        <View style={styles.leadTop}>
          <View style={styles.copy}>
            <Text style={styles.leadName}>{idea.name}</Text>
            <Text style={styles.nearby}>{details}</Text>
          </View>
          <ProjectIllustration projectId={idea.id} width={compact ? 90 : 136} height={compact ? 74 : 106} />
        </View>
        {!!preview && <Text style={styles.supplies}>{preview}</Text>}
        <View style={styles.openList}>
          <Text style={styles.openListText}>{action}</Text>
        </View>
      </HapticPressable>
    </View>
  );
}

function Checklists({ title, entries, navigation, cellWidth, compact, busy }) {
  if (!entries.length) return null;
  return (
    <View>
      <Text accessibilityRole="header" style={styles.heading}>
        {title}
      </Text>
      <View style={styles.grid}>
        {entries.map(({ idea, preview, details }) => (
          <HapticPressable
            key={idea.id}
            accessibilityLabel={`View ${idea.name}`}
            accessibilityHint={[preview, details].filter(Boolean).join('. ')}
            disabled={busy}
            pressedBackgroundColor={COLORS.cardHover}
            onPress={() => navigation.push('Projects', { templateId: idea.id })}
            style={[styles.row, { width: cellWidth }]}
          >
            <ProjectIllustration projectId={idea.id} width={compact ? 54 : 68} height={compact ? 44 : 56} />
            <View style={styles.copy}>
              <Text style={styles.name}>{idea.name}</Text>
              {!details && !!preview && (
                <Text style={styles.detail} numberOfLines={2}>
                  {preview}
                </Text>
              )}
              {!!details && <Text style={styles.nearby}>{details}</Text>}
            </View>
            <Icon name="chevron-forward" size={17} color={COLORS.textSecondary} />
          </HapticPressable>
        ))}
      </View>
    </View>
  );
}

const INITIAL_PLANS = 3;

// Existing servers may omit progress. Keep those plans accessible without
// inventing a count. Local preview plans include the actual item array.
function summary(project) {
  return project.progress ?? (project.items ? projectProgress(project.items) : null);
}

function ready(project) {
  const progress = summary(project);
  return progress?.total > 0 && progress.covered === progress.total ? 1 : 0;
}

export default function IdeasList({ ideas, plans, navigation, busy, onRemove, cellWidth, compact }) {
  const [expanded, setExpanded] = useState(false);
  const { nearby, other } = useMemo(() => checklistGroups(ideas, plans), [ideas, plans]);
  const ordered = useMemo(() => [...plans].sort((a, b) => ready(a) - ready(b)), [plans]);
  const visible = expanded ? ordered : ordered.slice(0, INITIAL_PLANS);
  const shared = { navigation, cellWidth, compact, busy };
  const [lead, ...remaining] = nearby;
  return (
    <>
      {!!plans.length && (
        <View>
          <Text accessibilityRole="header" style={styles.heading}>
            Your plans
          </Text>
          {visible.map((project) => {
            const progress = summary(project);
            const details = progress && progressLabel(progress);
            const missing = project.nextItem ?? project.items?.find(
              item => !item.owned && !item.transactionId && !item.wantedRequestId
            )?.label;
            const next = missing && `Still need · ${missing}`;
            const status = [details, next].filter(Boolean).join('. ');
            return (
              <PlanSwipeRow
                key={project.id}
                label={project.name}
                disabled={busy}
                backgroundColor={COLORS.surface}
                onRemove={() => onRemove(project)}
              >
                <HapticPressable
                  accessibilityLabel={project.name}
                  accessibilityValue={status ? { text: status } : undefined}
                  accessibilityActions={[{ name: 'remove', label: 'Remove plan' }]}
                  onAccessibilityAction={(event) => {
                    if (event.nativeEvent.actionName === 'remove') onRemove(project);
                  }}
                  onPress={() => navigation.push('Projects', { id: project.id })}
                  style={[styles.row, styles.saved]}
                  pressedBackgroundColor={COLORS.cardHover}
                >
                  <Icon name="history-ledger" size={25} />
                  <View style={styles.copy}>
                    <Text style={styles.name}>{project.name}</Text>
                    {!!next && <Text style={styles.nearby}>{next}</Text>}
                    {!!details && <Text style={styles.detail}>{details}</Text>}
                  </View>
                  <Icon name="chevron-forward" size={17} color={COLORS.textSecondary} />
                </HapticPressable>
              </PlanSwipeRow>
            );
          })}
          {plans.length > INITIAL_PLANS && (
            <HapticPressable
              style={styles.showAll}
              onPress={() => setExpanded((value) => !value)}
              accessibilityState={{ expanded }}
            >
              <Text style={styles.link}>{expanded ? 'Show fewer plans' : `Show all ${plans.length} plans`}</Text>
              <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={16} />
            </HapticPressable>
          )}
        </View>
      )}
      {!!lead && <NearbyPlan {...shared} entry={lead} />}
      <Checklists {...shared} title={lead ? 'More checklists' : 'Browse checklists'} entries={[...remaining, ...other]} />
      {!plans.length && !ideas.length && <Text style={styles.detail}>Use New plan to make a checklist.</Text>}
    </>
  );
}

const styles = StyleSheet.create({
  newPlan: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4 },
  bannerButton: { paddingHorizontal: SPACING.md, borderRadius: RADIUS.md, backgroundColor: COLORS.materials.thick },
  link: { ...TYPOGRAPHY.button, color: COLORS.primary },
  heading: { ...TYPOGRAPHY.title3, color: COLORS.text, marginBottom: 5 },
  kicker: { ...TYPOGRAPHY.buttonSmall, color: COLORS.primary },
  lead: {
    paddingVertical: SPACING.md, gap: SPACING.md, maxWidth: 600,
    borderBottomWidth: StyleSheet.hairlineWidth, borderColor: COLORS.border,
  },
  leadTop: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  leadName: { ...TYPOGRAPHY.title2, color: COLORS.text },
  supplies: { ...TYPOGRAPHY.body, color: COLORS.textSecondary },
  openList: {
    backgroundColor: COLORS.primary, borderRadius: RADIUS.md, alignSelf: 'flex-start',
    minHeight: 48, justifyContent: 'center', paddingHorizontal: SPACING.xl, paddingVertical: 10,
  },
  openListText: { ...TYPOGRAPHY.button, color: COLORS.surface, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: SPACING.lg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.border,
  },
  saved: { minHeight: 72 },
  copy: { flex: 1, gap: 4, minWidth: 0 },
  name: {
    ...TYPOGRAPHY.headline,
    color: COLORS.text,
    fontFamily: 'DMSans_600SemiBold',
    fontWeight: '600',
    letterSpacing: -0.25,
  },
  detail: { ...TYPOGRAPHY.bodySmall, color: COLORS.textSecondary },
  nearby: { ...TYPOGRAPHY.buttonCaption, color: COLORS.primary },
  showAll: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    marginTop: 4,
  },
});
