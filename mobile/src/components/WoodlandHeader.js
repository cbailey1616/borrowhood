import React from 'react';
import NativeHeader from './NativeHeader';
import WoodlandBackdrop from './WoodlandBackdrop';
import { SPACING } from '../utils/config';

const WOODLAND_TITLE_STYLE = {
  fontFamily: 'DMSans_600SemiBold',
  fontWeight: '600',
  letterSpacing: 0,
};

// The landscape and its lower edge share the page color on every tab.
export default function WoodlandHeader({ titleStyle, titleRowStyle, children, backgroundColor, ...props }) {
  return <NativeHeader {...props} backgroundColor={backgroundColor} backdrop={<WoodlandBackdrop baseColor={backgroundColor} />}
    titleStyle={[WOODLAND_TITLE_STYLE, titleStyle]}
    titleRowStyle={[{ marginBottom: children ? SPACING.md : 0 }, titleRowStyle]}>
    {children}
  </NativeHeader>;
}
