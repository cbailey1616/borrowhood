import React, { useEffect, useRef, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { COLORS } from '../src/utils/config';

function offsetY(event) {
  const value = event.nativeEvent?.contentOffset?.y;
  return Number.isFinite(value) ? value : null;
}

export default function NativeRefreshCapture({ remount = false }) {
  const [refreshing, setRefreshing] = useState(false);
  const [generation, setGeneration] = useState(0);
  const [layoutGeneration, setLayoutGeneration] = useState(-1);
  const [contentGeneration, setContentGeneration] = useState(-1);
  const [lastPull, setLastPull] = useState(null);
  const drag = useRef(null);
  const laidOut = generation >= 0 && layoutGeneration === generation && contentGeneration === generation;
  // Wait for the initial native scroll view and its contents to lay out
  // before removing it, so even a slow simulator exercises view recycling.
  useEffect(() => {
    if (!remount || generation !== 0 || !laidOut) return;
    const remove = setTimeout(() => {
      drag.current = null;
      setLastPull(null);
      setRefreshing(false);
      setGeneration(-1);
    }, 500);
    return () => clearTimeout(remove);
  }, [remount, generation, laidOut]);
  // Use a separate commit with no mounted scroll view before the replacement.
  useEffect(() => {
    if (generation !== -1) return;
    const mount = setTimeout(() => setGeneration(1), 1500);
    return () => clearTimeout(mount);
  }, [generation]);

  const ready = laidOut && generation === (remount ? 1 : 0);
  const phase = refreshing ? 'refreshing' : ready ? 'ready' : 'preparing';

  // Do not group the whole scroll view into one accessibility element. Give
  // XCTest a real, identifiable native text element inside the scroll content
  // to pull from. The status is an independent sibling below the viewport.
  return <View style={{ flex: 1, backgroundColor: COLORS.background, paddingTop: 80 }}>
    {generation >= 0 && <ScrollView key={generation} testID="RefreshCapture.scroll" style={{ flex: 1 }}
      alwaysBounceVertical bounces scrollEventThrottle={16}
      onLayout={event => {
        const { width, height } = event.nativeEvent.layout;
        if (width > 0 && height > 0) setLayoutGeneration(previous => Math.max(previous, generation));
      }}
      onContentSizeChange={(width, height) => {
        if (width > 0 && height > 0) setContentGeneration(previous => Math.max(previous, generation));
      }}
      onScrollBeginDrag={event => {
        const y = offsetY(event);
        drag.current = y == null ? null : { start: y, minimum: y };
        setLastPull('drag in progress');
      }}
      onScroll={event => {
        const y = offsetY(event);
        if (drag.current && y != null) drag.current.minimum = Math.min(drag.current.minimum, y);
      }}
      onScrollEndDrag={event => {
        const y = offsetY(event);
        const current = drag.current;
        const distance = current && Math.round(Math.max(0, current.start - Math.min(current.minimum, y ?? current.minimum)));
        setLastPull(distance == null ? 'drag ended' : `pull ${distance} pt`);
        drag.current = null;
      }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => setRefreshing(true)} tintColor={COLORS.spinner} colors={[COLORS.spinner]} />}>
      <View collapsable={false} style={{ height: 1800, paddingTop: 24 }}>
        <Text accessible testID="RefreshCapture.pullTarget" style={{ color: '#555555', textAlign: 'center', fontSize: 16, lineHeight: 48 }}>
          Pull down to refresh
        </Text>
      </View>
    </ScrollView>}
    {/* Neutral diagnostic text is outside the green-wheel crop. Neither the
        readiness marker nor scroll callbacks can activate the native spinner. */}
    <Text accessible testID={`RefreshCapture.${phase}`} style={{ color: '#555555', textAlign: 'center', fontSize: 12, paddingVertical: 12 }}>
      {phase} · {lastPull ?? 'no drag received'}
    </Text>
  </View>;
}
