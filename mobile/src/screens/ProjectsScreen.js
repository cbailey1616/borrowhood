import { useTopReservedSpace } from '../context/ReservedRegionsContext';
import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { UNSTABLE_usePreventRemove as usePreventRemove } from '@react-navigation/native';
import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
import { View, Text, StyleSheet, ActivityIndicator, Keyboard, Platform, useWindowDimensions } from 'react-native';
import useTabReselect from '../hooks/useTabReselect';
import BorrowhoodRefreshScrollView from '../components/BorrowhoodRefreshScrollView';
import TextInput from '../components/AppTextInput';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { useError } from '../context/ErrorContext';
import api from '../services/api';
import useNavigationTask from '../hooks/useNavigationTask';
import Icon from '../components/Icon';
import ProjectItemIllustration from '../components/ProjectItemIllustration';
import PlanSwipeRow from '../components/PlanSwipeRow';
import IdeasList, { NewPlanButton } from '../components/IdeasList';
import PlanChecklistRow from '../components/PlanChecklistRow';
import HapticPressable from '../components/HapticPressable';
import ActionButton from '../components/ActionButton';
import ActionSheet from '../components/ActionSheet';
import { ThemedAlert } from '../components/ThemedAlert';
import ShimmerImage from '../components/ShimmerImage';
import { formatCalendarDate } from '../utils/calendarDate';
import { projectProgress, projectItemState, progressLabel } from '../utils/projectProgress';
import { resolveProjectSlot } from '../utils/projectRequest';
import { COLORS, TYPOGRAPHY } from '../utils/config';

export default function ProjectsScreen({ route, navigation, embedded = false }) {
  const scrollRef = useRef(null);
  useTabReselect(embedded ? navigation : null, animated => {
    const view = scrollRef.current;
    if (view?.scrollToPosition) view.scrollToPosition(0, 0, animated);
    else view?.scrollTo?.({ y: 0, animated });
  });
  const [promotedId, setPromotedId] = useState(null);
  const id = route.params?.id || promotedId;
  const templateId = route.params?.templateId;
  const newCustom = !!route.params?.custom;
  const creating = newCustom && !id;
  const isPlan = !!(id || templateId || newCustom);
  const { user } = useAuth();
  const { showError } = useError();
  const insets = useSafeAreaInsets();
  const reservedBottom = useTopReservedSpace();
  const tabBarHeight = useContext(BottomTabBarHeightContext) || 0;
  const { width, fontScale } = useWindowDimensions();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(false);
  const [planName, setPlanName] = useState('');
  const nameInput = useRef(null);
  const [conflict, setConflict] = useState(null);
  const [saved, setSaved] = useState(null);
  const [editedItem, setEditedItem] = useState(null),
    [editedLabel, setEditedLabel] = useState('');
  const startNavigationTask = useNavigationTask(
    navigation,
    `${user?.id}:${id || templateId || (newCustom ? 'custom' : 'ideas')}`
  );
  const [data, setData] = useState(null),
    [error, setError] = useState(false),
    [busy, setBusy] = useState(false),
    [refreshing, setRefreshing] = useState(false);
  const [sheet, setSheet] = useState(null),
    [custom, setCustom] = useState('');
  const generation = useRef(0),
    mutating = useRef(false);
  const dirty = !!data?.preview && (
    !!planName.trim() || !!custom.trim() ||
    data.items.length !== data.originalLabels.length ||
    data.items.some((item, index) => item.owned || item.label !== data.originalLabels[index]) ||
    (!!editedItem && editedLabel !== data.items.find(item => item.id === editedItem)?.label)
  );
  usePreventRemove(dirty && !saved, ({ data: event }) => {
    const isCurrent = startNavigationTask();
    ThemedAlert.alert('Leave this plan?', 'Your checklist hasn’t been saved yet.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard changes', style: 'destructive', onPress: () => {
        if (isCurrent()) navigation.dispatch(event.action);
      } },
    ]);
  });
  // Allow replacement only after the unsaved-changes guard has been lifted.
  useEffect(() => {
    if (saved?.isCurrent()) navigation.replace('Projects', { id: saved.id });
  }, [saved, navigation]);
  const load = useCallback(async () => {
    const current = ++generation.current;
    try {
      let result;
      let ideasUnavailable = false;
      if (id) {
        result = await api.getProject(id);
      } else if (newCustom) {
        result = { name: 'New plan', templateId: 'custom', preview: true, items: [], originalLabels: [] };
      } else {
        // A catalog outage should never lock a neighbor out of a saved plan.
        // Require the saved list before offering a template to avoid duplicates.
        const [ideas, saved] = await Promise.all([api.getProjectIdeas().catch(() => null), api.getProjects()]);
        ideasUnavailable = !ideas;
        result = [ideas || [], saved];
      }
      if (templateId && !id) {
        const saved = result[1].find((p) => p.templateId === templateId);
        if (saved) {
          result = await api.getProject(saved.id);
          if (current === generation.current) setPromotedId(saved.id);
        } else {
          const idea = result[0].find((p) => p.id === templateId);
          if (!idea) throw new Error('Idea not found');
          result = {
            ...idea,
            templateId,
            preview: true,
            originalLabels: idea.items.map(item => item.label),
            items: idea.items.map((item, index) => ({
              ...item,
              id: `preview-${templateId}-${index}`,
              owned: false,
            })),
          };
        }
      }
      if (current === generation.current) {
        setData((previous) => {
          if (id || !result.preview || previous?.templateId !== result.templateId) return result;
          // Refresh availability on return without overwriting an unsaved edit.
          const byLabel = new Map(result.items.map((item) => [item.label, item]));
          return {
            ...previous,
            items: previous.items.map((item) => {
              const latest = byLabel.get(item.label);
              if (!latest) return item;
              const { matches, nearbyCount, nearbyHasMore } = latest;
              return { ...item, matches, nearbyCount, nearbyHasMore };
            }),
          };
        });
        setError(!isPlan && ideasUnavailable ? 'ideas' : false);
      }
    } catch {
      if (current === generation.current) setError(true);
    } finally {
      if (current === generation.current) setRefreshing(false);
    }
  }, [id, templateId, newCustom, isPlan, user?.id]);
  useEffect(() => {
    setData(null);
    setSaved(null);
    setConflict(null);
    setPlanName('');
    setCustom('');
    setSheet(null);
    setEditing(false);
    setAdding(false);
    setEditedItem(null);
    load();
    const off = navigation.addListener('focus', load);
    return () => {
      generation.current++;
      off?.();
    };
  }, [load, navigation]);
  const mutate = async (task, { refresh = true } = {}) => {
    if (mutating.current) return;
    mutating.current = true;
    setBusy(true);
    const isCurrent = startNavigationTask();
    try {
      await task();
      if (refresh) await load();
    } catch (e) {
      if (!isCurrent()) return;
      if (creating && e.code === 'PLAN_NAME_TAKEN' && e.projectId) {
        Keyboard.dismiss();
        setConflict(e.projectId);
      } else {
        showError({ message: e.message || 'Couldn’t update your plan. Try again.' });
      }
    } finally {
      mutating.current = false;
      setBusy(false);
    }
  };
  // Explicit saves and implicit saves when linking an exchange must include
  // the same draft, even if the last item is still in the input.
  const draftItems = () => [
    ...data.items.map(({ label, owned }) => ({ label, owned: !!owned })),
    ...(custom.trim() ? [{ label: custom.trim(), owned: false }] : []),
  ];
  const save = () => {
    const items = draftItems();
    if (items.length > 20) return showError({ message: 'A plan can have up to 20 items.' });
    if (new Set(items.map(i => i.label.toLowerCase())).size !== items.length)
      return showError({ message: 'That item is already on your list.' });
    const isCurrent = startNavigationTask();
    return mutate(async () => {
      const project = await api.createProject({
        templateId: newCustom ? 'custom' : templateId,
        ...(newCustom ? { name: planName.trim() } : {}),
        items,
      });
      if (isCurrent()) setSaved({ id: project.id, isCurrent });
    }, { refresh: false });
  };
  const setOwned = (item, owned) =>
    id
      ? mutate(() => api.updateProjectItem(id, item.id, { owned }))
      : setData((p) => ({ ...p, items: p.items.map((i) => (i.id === item.id ? { ...i, owned } : i)) }));
  const removeItem = (item) =>
    id
      ? mutate(() => api.deleteProjectItem(id, item.id))
      : setData((p) => ({ ...p, items: p.items.filter((i) => i.id !== item.id) }));
  const requestRemoveItem = (item) =>
    item.transactionId ? setSheet({ type: 'removeItem', item }) : removeItem(item);
  const planContext = (item) =>
    id
      ? { projectId: id, projectItemId: item.id }
      : {
          projectDraft: {
            templateId: newCustom ? 'custom' : templateId,
            ...(newCustom ? { name: planName.trim() } : {}),
            items: draftItems(),
            label: item.label,
          },
        };
  const openExchanges = async (item) => {
    if (mutating.current) return;
    mutating.current = true;
    setBusy(true);
    const current = generation.current;
    try {
      const response = await api.getTransactions({ role: 'borrower' });
      const exchanges = (response?.transactions ?? response ?? []).filter(
        (t) =>
          t.isBorrower &&
          (!t.listingType || t.listingType === 'lend') &&
          ['pending', 'approved', 'paid', 'picked_up', 'return_pending'].includes(t.status) &&
          !Number(t.rentalFee) &&
          !Number(t.depositAmount)
      );
      if (current === generation.current) setSheet({ type: 'exchanges', item, exchanges });
    } catch (e) {
      showError({ message: e.message || 'Couldn’t load your exchanges. Try again.' });
    } finally {
      mutating.current = false;
      setBusy(false);
    }
  };
  const linkExchange = async (item, exchange) => {
    const isCurrent = startNavigationTask();
    let linkedProjectId;
    await mutate(async () => {
      const slot = await resolveProjectSlot(api, planContext(item));
      await api.linkProjectExchange(slot.projectId, slot.itemId, exchange.id);
      linkedProjectId = slot.projectId;
    });
    if (!id && linkedProjectId && isCurrent()) setPromotedId(linkedProjectId);
  };
  const editItem = (item) => {
    setEditedItem(item.id);
    setEditedLabel(item.label);
  };
  const saveItem = () => {
    const label = editedLabel.trim();
    if (!label) return;
    if (data.items.some((i) => i.id !== editedItem && i.label.toLowerCase() === label.toLowerCase()))
      return showError({ message: 'That item is already on your list.' });
    const finish = () => {
      Keyboard.dismiss();
      setEditedItem(null);
    };
    return id
      ? mutate(async () => {
          await api.updateProjectItem(id, editedItem, { label });
          finish();
        })
      : (setData((p) => ({
          ...p,
          items: p.items.map((i) => (i.id === editedItem ? { ...i, label, icon: 'basket', matches: [] } : i)),
        })),
        finish());
  };
  const addItem = () => {
    const label = custom.trim();
    if (data.items.length >= 20) return showError({ message: 'A plan can have up to 20 items.' });
    if (data.items.some((i) => i.label.toLowerCase() === label.toLowerCase()))
      return showError({ message: 'That item is already on your list.' });
    const finish = () => {
      Keyboard.dismiss();
      setCustom('');
      setAdding(false);
    };
    return id
      ? mutate(async () => {
          await api.addProjectItem(id, { label });
          finish();
        })
      : (setData((p) => ({
          ...p,
          items: [...p.items, { id: `custom-${Date.now()}`, label, icon: 'basket', owned: false, matches: [] }],
        })),
        finish());
  };
  const horizontal = { paddingLeft: Math.max(insets.left, 20), paddingRight: Math.max(insets.right, 20) };
  const header = !embedded && (
    <View style={[styles.navigation, horizontal, { paddingTop: Math.max(reservedBottom, insets.top) }]}>
      <HapticPressable
        pressedBackgroundColor={COLORS.cardHover}
        accessibilityRole="button"
        accessibilityLabel="Back"
        style={styles.back}
        onPress={() =>
          navigation.canGoBack?.() !== false
            ? navigation.goBack()
            : navigation.navigate('Main', { screen: 'Ideas' })
        }
      >
        <Icon name="chevron-back" size={24} />
      </HapticPressable>
      {!isPlan && <NewPlanButton navigation={navigation} />}
    </View>
  );
  if (!data)
    return (
      <View style={styles.page}>
        {header}
        <View style={styles.center}>
          {error ? (
            <>
              <Text style={styles.body}>Couldn’t load your plans.</Text>
              <ActionButton label="Try again" onPress={load} />
            </>
          ) : (
            <ActivityIndicator color={COLORS.spinner} />
          )}
        </View>
      </View>
    );
  const progress = isPlan ? projectProgress(data.items) : null;
  const compact = width < 360 || fontScale > 1.2;
  const gridColumns = width >= 700 && fontScale < 1.5 ? (width >= 1200 ? 3 : 2) : 1;
  const gridCellWidth =
    gridColumns === 1
      ? '100%'
      : Math.floor(
          (width - horizontal.paddingLeft - horizontal.paddingRight - 16 * (gridColumns - 1)) / gridColumns
        );
  const checklistColumns = creating ? 1 : gridColumns;
  const openMatches = (item) =>
    item.matches.length
      ? setSheet({ type: 'matches', item })
      : navigation.navigate('CreateRequest', { initialTitle: item.label, projectItemId: item.id });
  return (
    <>
      <BorrowhoodRefreshScrollView
        ref={scrollRef}
        testID="Projects.scroll"
        style={styles.page}
        contentContainerStyle={{ paddingBottom: Math.max(embedded ? tabBarHeight : 0, insets.bottom) + 24 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        enableOnAndroid
        extraScrollHeight={Platform.OS === 'ios' ? 32 : 16}
        refreshing={refreshing}
        onRefresh={() => {
          setRefreshing(true);
          load();
        }}
      >
        {header}
        <View testID="Projects.content" style={[styles.content, horizontal, creating && styles.readableContent]}>
          {error && error !== 'ideas' && <ActionButton label="Couldn’t refresh. Try again" onPress={load} />}
          {!embedded && (
            <Text accessibilityRole="header" style={styles.title}>
              {creating ? 'New plan' : isPlan ? data.name : 'Ideas'}
            </Text>
          )}
          {!isPlan ? (
            <>
              <IdeasList
                ideas={data[0]}
                plans={data[1]}
                navigation={navigation}
                busy={busy}
                compact={compact || (gridColumns > 1 && gridCellWidth < 340)}
                cellWidth={gridCellWidth}
                onRemove={(project) => setSheet({ type: 'removeSaved', project })}
              />
              {error === 'ideas' && (
                <ActionButton variant="secondary" label="Retry nearby checklists" onPress={load} />
              )}
            </>
          ) : (
            <>
              <View style={creating ? styles.builder : undefined}>
                {creating && (
                  <View style={styles.nameField}>
                    <Text maxFontSizeMultiplier={1.4} style={styles.label}>
                      Plan name
                    </Text>
                    <TextInput
                      ref={nameInput}
                      accessibilityLabel="Plan name"
                      editable={!busy}
                      value={planName}
                      onChangeText={setPlanName}
                      maxLength={80}
                      placeholder="e.g. Backyard cookout"
                      placeholderTextColor={COLORS.textMuted}
                      style={styles.input}
                    />
                  </View>
                )}
                <View style={creating ? styles.builderHeading : styles.summary}>
                  <View style={styles.summaryHeading}>
                    <Text style={[styles.headingText, { flex: 1 }]}>
                      {creating ? 'What you’ll need' : 'Your checklist'}
                    </Text>
                    {!!data.items.length && (
                      <HapticPressable
                        haptic="selection"
                        pressedBackgroundColor={COLORS.cardHover}
                        disabled={busy}
                        accessibilityRole="button"
                        accessibilityLabel={editing ? 'Finish editing checklist' : 'Edit checklist'}
                        onPress={() => setEditing(!editing)}
                        style={styles.editControl}
                      >
                        <Icon name={editing ? 'selection-check' : 'pencil'} size={17} />
                        <Text maxFontSizeMultiplier={1.4} style={styles.editText}>
                          {editing ? 'Done' : 'Edit list'}
                        </Text>
                      </HapticPressable>
                    )}
                  </View>
                  {!data.items.length ? (
                    <Text style={styles.body}>Add what you need for this plan.</Text>
                  ) : creating ? (
                    !editing && <Text style={styles.hint}>Check off what you already have.</Text>
                  ) : (
                    <>
                      <Text style={styles.body}>{progressLabel(progress)}</Text>
                      <View
                        accessibilityRole="progressbar"
                        accessibilityValue={{ min: 0, max: progress.total, now: progress.covered }}
                        style={styles.track}
                      >
                        <View
                          style={[
                            styles.fill,
                            { width: `${progress.total ? (progress.covered / progress.total) * 100 : 0}%` },
                          ]}
                        />
                      </View>
                      {!editing && data.items.some((item) => !item.transactionId && !item.owned) && (
                        <Text style={styles.hint}>Check off what you already have.</Text>
                      )}
                    </>
                  )}
                </View>
                <View style={[styles.checklist, checklistColumns > 1 && styles.checklistGrid]}>
                  {data.items.map((item) => {
                    return (
                      <View key={item.id} style={{ width: checklistColumns > 1 ? gridCellWidth : '100%' }}>
                        <PlanSwipeRow
                          label={item.label}
                          backgroundColor={COLORS.surface}
                          disabled={busy || editedItem === item.id}
                          onRemove={() => requestRemoveItem(item)}
                        >
                          <View style={styles.item}>
                            {editedItem === item.id ? (
                              <View style={styles.itemEditor}>
                                <Text maxFontSizeMultiplier={1.4} style={styles.label}>
                                  Item name
                                </Text>
                                <TextInput
                                  accessibilityLabel="Checklist item name"
                                  value={editedLabel}
                                  onChangeText={setEditedLabel}
                                  maxLength={60}
                                  autoFocus
                                  style={styles.input}
                                />
                                <View style={styles.editorActions}>
                                  <ActionButton
                                    label="Cancel"
                                    disabled={busy}
                                    onPress={() => {
                                      Keyboard.dismiss();
                                      setEditedItem(null);
                                    }}
                                    style={styles.editorButton}
                                  />
                                  <ActionButton
                                    haptic="light"
                                    label="Save item"
                                    variant="primary"
                                    disabled={busy || !editedLabel.trim()}
                                    onPress={saveItem}
                                    style={styles.editorButton}
                                  />
                                </View>
                              </View>
                            ) : (
                              <PlanChecklistRow
                                item={item}
                                creating={creating}
                                editing={editing}
                                busy={busy}
                                onOptions={() => setSheet({ type: 'item', item })}
                                onRemove={() => requestRemoveItem(item)}
                                onOwned={() => setOwned(item, !item.owned)}
                                onFind={() => openMatches(item)}
                                onRequest={() => navigation.navigate('RequestDetail', { id: item.wantedRequestId })}
                                onExchange={() =>
                                  navigation.navigate('TransactionDetail', { id: item.transactionId })
                                }
                                onReset={() => mutate(() => api.resetProjectItem(id, item.id))}
                              />
                            )}
                          </View>
                        </PlanSwipeRow>
                      </View>
                    );
                  })}
                </View>
                {!creating && !adding ? (
                  <ActionButton
                    label="Add item"
                    icon="add"
                    style={styles.addButton}
                    onPress={() => setAdding(true)}
                  />
                ) : (
                  <View style={creating ? styles.builderAdd : styles.summary}>
                    {!creating && (
                      <Text maxFontSizeMultiplier={1.4} style={styles.label}>
                        Add an item
                      </Text>
                    )}
                    <TextInput
                      accessibilityLabel="Add a checklist item"
                      editable={!busy}
                      placeholder="e.g. Folding chairs"
                      placeholderTextColor={COLORS.textMuted}
                      value={custom}
                      onChangeText={setCustom}
                      maxLength={60}
                      returnKeyType="done"
                      onSubmitEditing={() => !busy && custom.trim() && addItem()}
                      style={styles.input}
                    />
                    <ActionButton
                      haptic="light"
                      disabled={busy || !custom.trim()}
                      label="Add item"
                      icon="add"
                      onPress={addItem}
                    />
                  </View>
                )}
              </View>
              {!id && (
                <ActionButton
                  haptic="light"
                  testID="Projects.savePlan"
                  disabled={busy || !!editedItem || (newCustom && !planName.trim())}
                  loading={busy}
                  label="Save plan"
                  variant="primary"
                  style={styles.planButton}
                  onPress={save}
                />
              )}
              {id && (
                <>
                  {data.items.some((item) => item.transactionId) && (
                    <ActionButton
                      label="Pickups and returns"
                      style={styles.planButton}
                      onPress={() => setSheet({ type: 'plan' })}
                    />
                  )}
                  <HapticPressable
                    pressedBackgroundColor={COLORS.cardHover}
                    accessibilityRole="button"
                    style={styles.remove}
                    onPress={() => setSheet({ type: 'remove' })}
                  >
                    <Text style={styles.hint}>Remove plan</Text>
                  </HapticPressable>
                </>
              )}
            </>
          )}
        </View>
      </BorrowhoodRefreshScrollView>
      {!!conflict && (
        <ActionSheet
          variant="confirmation"
          isVisible
          title="You already have a plan with this name"
          message="Rename this one to keep both. If you open the saved plan, tap Back to return to this draft."
          onClose={() => setConflict(null)}
          actions={[
            {
              label: 'Rename new plan',
              primary: true,
              onPress: () => nameInput.current?.focus(),
            },
            {
              label: 'Open existing',
              onPress: () => navigation.push('Projects', { id: conflict }),
            },
          ]}
        />
      )}
      <ActionSheet
        key={sheet?.type || 'closed'}
        variant={sheet?.type === 'item' ? 'item' : 'menu'}
        icon={
          sheet?.type === 'item' ? (
            <ProjectItemIllustration label={sheet.item.label} icon={sheet.item.icon} size={56} />
          ) : undefined
        }
        isVisible={!!sheet}
        onClose={() => setSheet((current) => (current === sheet ? null : current))}
        title={
          ['matches', 'item', 'exchanges'].includes(sheet?.type)
            ? sheet.item.label
            : sheet?.type === 'plan'
              ? 'Pickup & return plan'
              : sheet?.type === 'removeItem'
                ? `Remove ${sheet.item.label}?`
                : 'Remove this plan?'
        }
        message={
          sheet?.type === 'exchanges'
            ? sheet.exchanges.length
              ? 'Choose the borrow for this checklist item.'
              : 'No active borrows yet.'
            : sheet?.type === 'item' && sheet.item.transactionId
              ? 'Removing this item keeps its request or exchange active in Your exchanges.'
              : sheet?.type === 'removeItem'
                ? 'This removes it from your checklist. Its request or exchange stays active in Your exchanges.'
                : ['remove', 'removeSaved'].includes(sheet?.type)
                  ? 'This removes your checklist. Existing requests and exchanges stay active.'
                  : sheet?.type === 'matches' && !sheet.item.matches.length
                    ? 'No matching items right now. Check again later or ask your neighbors in Wanted.'
                    : sheet?.type === 'plan' && !data.items?.some((i) => i.transactionId)
                      ? 'Your requests will appear here after you choose an item and send a request.'
                      : undefined
        }
        actions={
          sheet?.type === 'item'
            ? [
                ...(sheet.item.transactionId
                  ? [
                      {
                        label: 'View exchange',
                        icon: <Icon name="swap-horizontal" size={24} />,
                        onPress: () => navigation.navigate('TransactionDetail', { id: sheet.item.transactionId }),
                      },
                    ]
                  : [
                      {
                        label: 'Edit item',
                        icon: <Icon name="pencil" size={28} />,
                        onPress: () => editItem(sheet.item),
                      },
                      ...(!sheet.item.owned
                        ? [
                            {
                              label: 'Use an existing exchange',
                              icon: <Icon name="handshake" size={28} />,
                              onPress: () => openExchanges(sheet.item),
                            },
                          ]
                        : []),
                    ]),
                {
                  label: 'Remove item',
                  destructive: true,
                  icon: <Icon name="trash" size={27} color={COLORS.danger} illustrated={false} />,
                  onPress: () => requestRemoveItem(sheet.item),
                },
              ]
            : sheet?.type === 'exchanges'
              ? sheet.exchanges.map((exchange) => ({
                  label: `${exchange.listing.title} · ${projectItemState({ transactionId: exchange.id, transactionStatus: exchange.status }).label}`,
                  icon: <Icon name="swap-horizontal" size={24} />,
                  onPress: () => linkExchange(sheet.item, exchange),
                }))
              : sheet?.type === 'matches'
                ? sheet.item.matches.map((listing) => ({
                    label: listing.title,
                    icon: (
                      <ShimmerImage
                        source={{ uri: listing.photoUrl }}
                        placeholderIcon={sheet.item.icon}
                        category={listing.category}
                        title={listing.title}
                        style={{ width: 36, height: 36, borderRadius: 8 }}
                      />
                    ),
                    onPress: () =>
                      navigation.navigate('ListingDetail', { id: listing.id, ...planContext(sheet.item) }),
                  }))
                : sheet?.type === 'plan'
                  ? (data.items || [])
                      .filter((i) => i.transactionId)
                      .map((item) => ({
                        label: `${item.label} · ${projectItemState(item).label}${item.endDate && ['approved', 'paid', 'picked_up'].includes(item.transactionStatus) ? ` · Return by ${formatCalendarDate(item.endDate, { month: 'short', day: 'numeric' })}` : ''}`,
                        icon: <ProjectItemIllustration label={item.label} icon={item.icon} size={34} />,
                        onPress: () => navigation.navigate('TransactionDetail', { id: item.transactionId }),
                      }))
                  : sheet?.type === 'removeItem'
                    ? [
                        {
                          label: 'Remove from checklist',
                          destructive: true,
                          onPress: () => removeItem(sheet.item),
                        },
                      ]
                    : sheet?.type === 'removeSaved'
                      ? [
                          {
                            label: 'Remove plan',
                            destructive: true,
                            onPress: () => mutate(() => api.deleteProject(sheet.project.id)),
                          },
                        ]
                      : sheet?.type === 'remove'
                        ? [
                            {
                              label: 'Remove checklist',
                              destructive: true,
                              onPress: () => {
                                const isCurrent = startNavigationTask();
                                return mutate(async () => {
                                  await api.deleteProject(id);
                                  if (isCurrent()) navigation.goBack();
                                });
                              },
                            },
                          ]
                        : []
        }
      />
    </>
  );
}
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.surface },
  navigation: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  back: { width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  content: { paddingTop: 14, gap: 22, width: '100%', alignSelf: 'center' },
  readableContent: { maxWidth: 760 },
  center: { flex: 1, backgroundColor: COLORS.surface, alignItems: 'center', justifyContent: 'center', gap: 16 },
  title: { ...TYPOGRAPHY.largeTitle, color: COLORS.text },
  headingText: { ...TYPOGRAPHY.title3, color: COLORS.text },
  label: { ...TYPOGRAPHY.headline, color: COLORS.text },
  body: { ...TYPOGRAPHY.subheadline, color: COLORS.textSecondary },
  hint: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary },
  checklistGrid: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', columnGap: 16 },
  editControl: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  editText: { ...TYPOGRAPHY.buttonSmall, color: COLORS.primary },
  summary: { gap: 10, paddingBottom: 16 },
  builder: { gap: 4 },
  nameField: {
    gap: 10,
    paddingBottom: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  builderHeading: { gap: 8, paddingTop: 16 },
  builderAdd: { gap: 10, paddingTop: 16 },
  summaryHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  track: { height: 5, backgroundColor: COLORS.checklist.track, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 5, backgroundColor: COLORS.primary, borderRadius: 3 },
  checklist: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border },
  item: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: COLORS.border },
  itemEditor: { gap: 10, paddingVertical: 12 },
  editorActions: { flexDirection: 'row', gap: 10 },
  editorButton: { flex: 1 },
  addButton: { borderWidth: 0, backgroundColor: COLORS.surface, alignSelf: 'flex-start', paddingHorizontal: 0 },
  planButton: { minHeight: 52 },
  remove: { padding: 12, alignItems: 'center', minHeight: 44 },
  input: {
    ...TYPOGRAPHY.body,
    color: COLORS.text,
    minHeight: 50,
    padding: 12,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
});
