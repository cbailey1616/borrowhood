import React, { useEffect, useLayoutEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';

// Retain only measurements when large image refs leave the decode cache.
// A recycled row can then reserve its original height while it reloads.
const ratios = new Map();
const MAX_RATIOS = 256;
const washes = new WeakMap();

function PhotoWash({ decoded }) {
  const [hash, setHash] = useState(() => washes.get(decoded));
  useEffect(() => {
    if (hash || typeof Image.generateThumbhashAsync !== 'function') return;
    let active = true;
    // Generate a tiny color preview from the same pixels, never a second URL load.
    Image.generateThumbhashAsync(decoded).then(value => {
      washes.set(decoded, value);
      if (active) setHash(value);
    }).catch(() => {}); // Keep the neutral surface if the optional preview fails.
    return () => { active = false; };
  }, [decoded, hash]);
  if (!hash) return null;
  return <Image source={{ thumbhash: hash }} style={StyleSheet.absoluteFill}
    contentFit="fill" transition={0} accessible={false} pointerEvents="none" />;
}

export default function AdaptivePhotoFrame({ imageKey, decoded, loaded, range, style, children }) {
  // On iOS an ImageRef can render without onLoad. The URL fallback reports its
  // dimensions via the native load event instead.
  const size = decoded || loaded;
  const ratio = size?.width > 0 && size?.height > 0 ? size.width / size.height : null;
  const measured = Number.isFinite(ratio) && ratio > 0 ? ratio : null;
  useLayoutEffect(() => {
    if (!measured) return;
    ratios.delete(imageKey);
    ratios.set(imageKey, measured);
    if (ratios.size > MAX_RATIOS) ratios.delete(ratios.keys().next().value);
  }, [imageKey, measured]);

  const natural = measured ?? ratios.get(imageKey) ?? 1;
  const aspectRatio = Math.max(range.min, Math.min(range.max, natural));
  return (
    <View style={[style, { aspectRatio }]}>
      {decoded && Math.abs(natural / aspectRatio - 1) > 0.01 && <PhotoWash decoded={decoded} />}
      {children}
    </View>
  );
}
