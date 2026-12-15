import { svgDataUri } from '../utils/svgSource';
import { useContentDimensions as useWindowDimensions } from '../context/MainViewportContext';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '../context/AuthContext';
import { COLORS } from '../utils/config';
import FeedWoodlandBackdrop from './FeedWoodlandBackdrop';
import { feedWoodlandSvg, getFeedWoodlandScene } from '../assets/feed-woodland-scenes';

// Read the session's selection; mounting another screen never advances it.
export default function WoodlandBackdrop({ fullScreen = false, baseColor = COLORS.background }) {
  const { width: windowWidth } = useWindowDimensions();
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const width = measuredWidth || windowWidth;
  let feedWoodlandScene = 0;
  try { feedWoodlandScene = useAuth().feedWoodlandScene ?? 0; }
  catch { /* Pre-auth onboarding can render without AuthProvider. */ }
  const scene = getFeedWoodlandScene(feedWoodlandScene);
  const source = useMemo(() => {
    if (!fullScreen) return null;
    const svg = feedWoodlandSvg(feedWoodlandScene, width, 264);
    return { uri: svgDataUri(svg) };
  }, [feedWoodlandScene, width, fullScreen]);
  if (!fullScreen) return <FeedWoodlandBackdrop width={width} sceneIndex={feedWoodlandScene} baseColor={baseColor} />;
  return <View onLayout={({ nativeEvent: { layout } }) => setMeasuredWidth(layout.width)} pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
    <LinearGradient colors={[scene.sky, COLORS.background, scene.sky]} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} />
    <Image source={source} contentFit="cover" contentPosition="bottom" transition={0} accessible={false} style={styles.landscape} />
  </View>;
}
const styles = StyleSheet.create({
  landscape: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 264, opacity: 0.65 },
});
