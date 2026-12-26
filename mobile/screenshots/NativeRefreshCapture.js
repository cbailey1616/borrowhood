import React, { useEffect, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { COLORS } from '../src/utils/config';

export default function NativeRefreshCapture({ remount = false }) {
  const [refreshing, setRefreshing] = useState(false);
  const [generation, setGeneration] = useState(0);
  const [layoutGeneration, setLayoutGeneration] = useState(-1);
  const [contentGeneration, setContentGeneration] = useState(-1);
  const laidOut = generation >= 0 && layoutGeneration === generation && contentGeneration === generation;
  // Wait for the initial *native* scroll view and its contents to lay out
  // before removing it, so even a slow simulator exercises view recycling.
  useEffect(() => {
    if (!remount || generation !== 0 || !laidOut) return;
    const remove = setTimeout(() => { setRefreshing(false); setGeneration(-1); }, 500);
    return () => clearTimeout(remove);
  }, [remount, generation, laidOut]);
  // Use a separate commit with no mounted scroll view before the replacement.
  useEffect(() => {
    if (generation !== -1) return;
    const mount = setTimeout(() => setGeneration(1), 1500);
    return () => clearTimeout(mount);
  }, [generation]);
  // Only advertise readiness after the actual replacement view and its
  // content are measured. A real native pull is still the only way to
  // enter refreshing; a timer never sets refreshing to true.
  const ready = laidOut && generation === (remount ? 1 : 0);
  return <View accessible testID={`RefreshCapture.${refreshing ? 'refreshing' : ready ? 'ready' : 'preparing'}`}
    style={{ flex: 1, backgroundColor: COLORS.background, paddingTop: 80 }}>
    {generation >= 0 && <ScrollView key={generation} style={{ flex: 1 }}
      alwaysBounceVertical bounces contentInsetAdjustmentBehavior="never"
      onLayout={event => {
        const { width, height } = event.nativeEvent.layout;
        if (width > 0 && height > 0) setLayoutGeneration(previous => Math.max(previous, generation));
      }}
      onContentSizeChange={(width, height) => {
        if (width > 0 && height > 0) setContentGeneration(previous => Math.max(previous, generation));
      }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => setRefreshing(true)} tintColor={COLORS.spinner} colors={[COLORS.spinner]} />}>
      <View style={{ height: 1800 }} />
    </ScrollView>}
  </View>;
}
