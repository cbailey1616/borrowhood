import { useMemo } from 'react';
import { Image } from 'expo-image';
import { wantedArtwork } from '../assets/wanted-artwork';
import { svgDataUri } from '../utils/svgSource';

export default function WantedDrawing({ item, categories, size = 36 }) {
  // Feed rows carry requestType and categoryId. My items and Details send
  // the type directly and the category name, e.g. "Garden & Outdoor".
  const type = item.requestType || item.type;
  const category = categories?.find(c => c.id === item.categoryId)?.slug ||
    (typeof item.category === 'string' ? item.category.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-') : item.category?.slug);
  const source = useMemo(() => ({
    uri: svgDataUri(wantedArtwork(item.title, category, type)),
  }), [item.title, category, type]);
  return <Image source={source} style={{ width: size, height: size, flexShrink: 0 }}
    testID={`Wanted.drawing.${item.id}`} contentFit="contain" transition={0} accessible={false} />;
}
