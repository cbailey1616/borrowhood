import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import SkeletonShape from './SkeletonLoader';
import { getDecodedImage, loadDecodedImage } from '../utils/decodedImageCache';
import { imageIdentity } from '../utils/imageIdentity';
import Icon from './Icon';
import ItemPhotoPlaceholder from './ItemPhotoPlaceholder';
import AdaptivePhotoFrame from './AdaptivePhotoFrame';
import { COLORS } from '../utils/config';

export default function ShimmerImage({ source, placeholderIcon = 'image', category, title, placeholder, ...props }) {
  const src = source && typeof source === 'object' && 'uri' in source ? source.uri : source;
  if (!src || (typeof src === 'string' && src.startsWith('https://via.placeholder.com/'))) {
    return <PhotoFallback style={props.style} icon={placeholderIcon} label={props.accessibilityLabel} category={category} title={title} placeholder={placeholder} />;
  }
  // A different photo gets its own state and native view. Changing recyclingKey
  // on an existing iOS ImageRef view can clear the image after source renders it.
  const key = imageIdentity(src);
  return <Photo key={typeof key === 'string' || typeof key === 'number' ? key : undefined} src={src} placeholderIcon={placeholderIcon} category={category} title={title} placeholder={placeholder} {...props} />;
}

function PhotoFallback({ style, icon, label = 'Photo unavailable', category, title, placeholder }) {
  if (placeholder) return placeholder;
  if (icon !== 'person') return <ItemPhotoPlaceholder category={category} title={title} icon={icon} style={style} accessibilityLabel={label} />;
  const width = StyleSheet.flatten(style)?.width;
  return <View accessibilityLabel={label} accessibilityRole="image" style={[style, styles.fallback]}>
    <Icon name={icon} size={typeof width === 'number' ? Math.min(44, width * 0.55) : 32} />
  </View>;
}

function Photo({ src, style, placeholderIcon, category, title, placeholder, onError, onLoad, aspectRatioRange, ...imageProps }) {
  // Small avatars use Expo's image cache without evicting decoded listing photos.
  const canDecode = placeholderIcon !== 'person' && typeof src === 'string' && typeof Image.loadAsync === 'function';
  const nativeSource = useMemo(() => {
    const key = imageIdentity(src);
    return key !== src ? { uri: src, cacheKey: key } : src;
  }, [src]);
  // A mounted view owns its decoded image. Another screen may evict and reload
  // this URL in the bounded cache; that must not replace an already visible ref.
  const [decoded, setDecoded] = useState(() => canDecode ? getDecodedImage(src) : null);
  const [decodeFailed, setDecodeFailed] = useState(false);
  useEffect(() => {
    if (!canDecode || decoded || decodeFailed) return;
    const cached = getDecodedImage(src);
    if (cached) {
      // The cache can finish loading between render and this effect. Publish
      // that result instead of skipping both the load and the state update.
      setDecoded(cached);
      return;
    }
    let active = true;
    loadDecodedImage(src).then(image => {
      if (active) setDecoded(image);
    }).catch(() => {
      if (active) setDecodeFailed(true);
    });
    return () => { active = false; };
  }, [src, canDecode, decoded, decodeFailed]);
  const [loaded, setLoaded] = useState(null);
  const [failedUri, setFailedUri] = useState(null);

  const handleLoad = useCallback(event => {
    const { width, height } = event?.source || {};
    setLoaded(aspectRatioRange ? { width, height } : true);
    setFailedUri(null);
    onLoad?.(event);
  }, [onLoad, aspectRatioRange]);

  if (failedUri === src) return <PhotoFallback style={style} icon={placeholderIcon} category={category} title={title} placeholder={placeholder} />;

  // Flatten style to extract width/height/borderRadius for the skeleton
  const flatStyle = StyleSheet.flatten(style) || {};
  const layers = (
    <>
      {!decoded && !loaded && (
        <SkeletonShape
          width="100%"
          height="100%"
          borderRadius={flatStyle.borderRadius || 0}
          style={StyleSheet.absoluteFill}
        />
      )}
      <Image
        // Let the decoder own the initial load. Sending the URL as well starts
        // an independent native load and later replaces it with the decoded ref.
        source={decoded || (!canDecode || decodeFailed ? nativeSource : null)}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        cachePolicy="memory-disk"
        transition={0}
        onLoad={handleLoad}
        onError={event => { setFailedUri(src); onError?.(event); }}
        {...imageProps}
      />
    </>
  );
  if (!aspectRatioRange) return <View style={[style, styles.container]}>{layers}</View>;
  return (
    <AdaptivePhotoFrame style={[style, styles.container]} range={aspectRatioRange}
      imageKey={imageIdentity(src)} decoded={decoded} loaded={loaded}>
      {layers}
    </AdaptivePhotoFrame>
  );
}

const styles = StyleSheet.create({
  fallback: { backgroundColor: COLORS.surfaceElevated, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  container: {
    overflow: 'hidden',
  },
});
