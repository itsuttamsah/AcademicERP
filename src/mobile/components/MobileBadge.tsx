import React from 'react';

export type MobileBadgeStatus = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'purple' | 'teal';

interface MobileBadgeProps {
  children: React.ReactNode;
  status?: MobileBadgeStatus;
  size?: 'sm' | 'md';
  showDot?: boolean;
  style?: React.CSSProperties;
}

export const MobileBadge: React.FC<MobileBadgeProps> = ({
  children,
  status = 'neutral',
  size = 'md',
  showDot = false,
  style,
}) => {
  const getColors = () => {
    switch (status) {
      case 'success':
        return { bg: '#dcfce7', text: '#15803d', dot: '#16a34a' };
      case 'danger':
        return { bg: '#fee2e2', text: '#b91c1c', dot: '#dc2626' };
      case 'warning':
        return { bg: '#fef3c7', text: '#b45309', dot: '#d97706' };
      case 'info':
        return { bg: '#dbeafe', text: '#1d4ed8', dot: '#2563eb' };
      case 'purple':
        return { bg: '#f3e8ff', text: '#6b21a8', dot: '#9333ea' };
      case 'teal':
        return { bg: '#ccfbf1', text: '#0f766e', dot: '#14b8a6' };
      case 'neutral':
      default:
        return { bg: '#f1f5f9', text: '#475569', dot: '#64748b' };
    }
  };

  const colors = getColors();
  const isSm = size === 'sm';

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '5px',
        background: colors.bg,
        color: colors.text,
        fontSize: isSm ? '11px' : '12px',
        fontWeight: '600',
        padding: isSm ? '2px 7px' : '4px 10px',
        borderRadius: '20px',
        lineHeight: '1.2',
        whiteSpace: 'nowrap',
        ...style,
      }}
    >
      {showDot && (
        <span
          style={{
            width: isSm ? '5px' : '6px',
            height: isSm ? '5px' : '6px',
            borderRadius: '50%',
            background: colors.dot,
            display: 'inline-block',
            flexShrink: 0,
          }}
        />
      )}
      {children}
    </span>
  );
};

export default MobileBadge;
