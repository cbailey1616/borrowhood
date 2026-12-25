import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { COLORS } from '../utils/config';
import { svgDataUri } from '../utils/svgSource';
import Icon from './Icon';
import ShimmerImage from './ShimmerImage';

// Keep the drawings local and share four image sources across all rows.
const accent = artwork => ({ uri: svgDataUri(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
    <g stroke-linecap="round" stroke-linejoin="round">${artwork}</g>
  </svg>`
) });

const palettes = [
  { backgroundColor: COLORS.avatar.sage, source: accent(`
    <path d="M38 99Q27 94 23 81M25 86Q28 80 34 80" fill="none" stroke="#576035" stroke-width="1.3"/>
    <path d="M23 82Q10 78 14 61Q28 68 23 82ZM27 82Q33 70 46 81Q37 89 27 82Z" fill="#909354" stroke="#586138" stroke-width=".8"/>
    <path d="M23 82L16 65M27 82Q34 79 43 81" fill="none" stroke="#656737" stroke-width=".8"/>`) },
  { backgroundColor: COLORS.avatar.honey, source: accent(`
    <path d="M32 98Q22 86 22 66M35 99L39 79" fill="none" stroke="#747B42" stroke-width="1.2"/>
    <path d="M28 90Q19 87 15 79Q24 81 28 90" fill="#969952" stroke="#747B42" stroke-width=".7"/>
    <g fill="#EBB233" stroke="#C58A22" stroke-width=".65">
      <path d="M22 62C14 55 28 51 25 61C33 54 35 68 26 65C32 72 20 76 22 66C16 76 10 63 19 64C9 64 16 53 22 62Z"/>
      <path d="M38 77C33 70 44 70 41 77C48 72 48 83 41 80C45 86 35 87 38 81C31 87 30 76 36 78C29 76 35 70 38 77Z"/>
    </g>
    <circle cx="22" cy="64" r="2.5" fill="#946A24"/><circle cx="39" cy="79" r="1.9" fill="#946A24"/>`) },
  { backgroundColor: COLORS.avatar.mist, source: accent(`
    <path d="M22 92V82M40 99V89" stroke="#496663" stroke-width="2"/>
    <path d="M22 55Q20 63 15 69L19 68L12 78L17 77L9 87H33L26 77L31 78L25 68L29 69Q25 63 22 55Z
      M40 72L35 81L38 80L34 87L37 86L32 93H47L43 86L46 87L42 80L45 81Z" fill="#527D80" stroke="#345C60" stroke-width=".8"/>`) },
  { backgroundColor: COLORS.avatar.clay, source: accent(`
    <g stroke="#995A28" stroke-width=".8">
      <path d="M27 86Q13 85 17 80Q10 76 15 74Q11 67 16 69Q13 57 19 64L21 68Q27 61 25 74Q31 71 27 86Z" fill="#D68D46"/>
      <path d="M34 98Q26 87 18 68M23 79L17 76M24 80L25 74" fill="none"/>
      <path d="M31 81Q29 90 37 93Q45 92 44 81Z" fill="#ECA45B"/>
    </g>
    <path d="M37 76L36 72" stroke="#754325" stroke-width="2"/>
    <path d="M30 82Q31 75 38 76Q46 76 45 83Z" fill="#915630" stroke="#714527" stroke-width=".9"/>`) },
];

function paletteFor(key) {
  let hash = 0;
  for (const char of key) hash = Math.imul(hash, 33) + char.codePointAt(0);
  return palettes[(hash ^ (hash >>> 16)) & 3];
}

// Only the name already visible in this context may contribute letters.
function initialsFor(name) {
  if (/^(?:unknown|neighbor|a neighbor|someone|anonymous|user|member|deleted (?:user|account)|identity hidden|you)$/i.test(name)) return '';
  const letters = name.toUpperCase().split(/\s+/).map(word => word.match(/[\p{L}\p{N}]\p{M}*/u)?.[0]).filter(Boolean);
  return letters.length > 1 ? letters[0] + letters[letters.length - 1] : letters[0] || '';
}

const frame = size => ({ width: size, height: size, borderRadius: size / 2 });

export function InitialsAvatar({ name, userId, size = 40, style, showIllustration, testID, accessibilityLabel, ...props }) {
  const display = (name || '').trim().normalize('NFC');
  const initials = initialsFor(display);
  const palette = paletteFor(String(userId ?? '').trim() || display.toLowerCase());
  const width = StyleSheet.flatten(style)?.width;
  const diameter = typeof width === 'number' ? width : size;
  const illustrated = initials && (showIllustration ?? diameter >= 40);
  return (
    <View testID={testID} accessible={Boolean(accessibilityLabel)} accessibilityLabel={accessibilityLabel}
      accessibilityRole="image" {...props}
      style={[frame(size), style, styles.disc, { backgroundColor: initials ? palette.backgroundColor : COLORS.primaryMuted }]}>
      {illustrated ? <Image source={palette.source} style={StyleSheet.absoluteFill}
        contentFit="contain" transition={0} cachePolicy="memory" accessible={false} /> : null}
      {initials ? (
        <Text accessible={false} numberOfLines={1} adjustsFontSizeToFit allowFontScaling={false}
          style={[styles.initials, { fontSize: Math.round(diameter * .41), paddingBottom: illustrated ? diameter * .07 : 0 }]}>
          {initials}
        </Text>
      ) : <Icon name="person" size={Math.round(diameter * .55)} illustrated={false} color={COLORS.primary} />}
    </View>
  );
}

export default function NeighborAvatar({ name, userId, uri, size = 40, style, showIllustration, testID, accessibilityLabel,
  accessible = Boolean(accessibilityLabel), ...props }) {
  return <ShimmerImage {...props} source={{ uri }} style={[frame(size), style]} placeholderIcon="person"
    accessible={accessible} accessibilityLabel={accessibilityLabel} testID={testID}
    placeholder={<InitialsAvatar name={name} userId={userId} size={size} style={style} testID={testID}
      showIllustration={showIllustration} accessible={accessible} accessibilityLabel={accessibilityLabel} />} />;
}

const styles = StyleSheet.create({
  disc: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  initials: {
    maxWidth: '90%', textAlign: 'center', color: COLORS.avatar.ink, includeFontPadding: false,
    fontFamily: 'DMSans_700Bold', fontWeight: '700',
  },
});
