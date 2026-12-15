import React from 'react';
import SwipeActionsRow from './SwipeActionsRow';
import { COLORS } from '../utils/config';

export default function PlanSwipeRow({ children, label, onRemove, disabled = false, backgroundColor = COLORS.background }) {
  return (
    <SwipeActionsRow
      style={{ width: '100%', borderRadius: 16 }}
      backgroundColor={backgroundColor}
      disabled={disabled}
      actions={[{
        label: 'Remove',
        accessibilityLabel: `Swipe remove ${label}`,
        icon: 'trash',
        tone: 'danger',
        onPress: onRemove,
      }]}
    >
      {children}
    </SwipeActionsRow>
  );
}
