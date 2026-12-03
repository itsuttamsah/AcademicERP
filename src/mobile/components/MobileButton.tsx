import React from 'react';
import { Spinner } from '../../components/ui/Spinner';

export type MobileButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
export type MobileButtonSize = 'sm' | 'md' | 'lg';

interface MobileButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: MobileButtonVariant;
  size?: MobileButtonSize;
  isLoading?: boolean;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const MobileButton: React.FC<MobileButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  fullWidth = false,
  leftIcon,
  rightIcon,
  disabled,
  style,
  className = '',
  ...props
}) => {
  const getVariantStyles = (): React.CSSProperties => {
    switch (variant) {
      case 'primary':
        return {
          background: 'var(--primary)',
          color: 'var(--white)',
          border: 'none',
          boxShadow: '0 2px 4px rgba(5, 131, 173, 0.15)',
        };
      case 'secondary':
        return {
          background: 'var(--secondary)',
          color: 'var(--white)',
          border: 'none',
          boxShadow: '0 2px 4px rgba(10, 47, 75, 0.15)',
        };
      case 'outline':
        return {
          background: 'var(--white)',
          color: 'var(--text-dark)',
          border: '1.5px solid var(--gray-border)',
        };
      case 'danger':
        return {
          background: 'var(--red)',
          color: 'var(--white)',
          border: 'none',
          boxShadow: '0 2px 4px rgba(220, 63, 63, 0.2)',
        };
      case 'ghost':
        return {
          background: 'transparent',
          color: 'var(--text-mid)',
          border: 'none',
        };
      default:
        return {};
    }
  };

  const getSizeStyles = (): React.CSSProperties => {
    switch (size) {
      case 'sm':
        return { height: '34px', padding: '0 12px', fontSize: '12px', borderRadius: '4px' };
      case 'md':
        return { height: '42px', padding: '0 16px', fontSize: '13.5px', borderRadius: '4px' };
      case 'lg':
        return { height: '48px', padding: '0 20px', fontSize: '15px', borderRadius: '4px' };
      default:
        return {};
    }
  };

  const isDisabled = disabled || isLoading;

  return (
    <button
      {...props}
      disabled={isDisabled}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '8px',
        fontWeight: '600',
        cursor: isDisabled ? 'not-allowed' : 'pointer',
        opacity: isDisabled ? 0.6 : 1,
        width: fullWidth ? '100%' : 'auto',
        transition: 'all 0.15s ease',
        userSelect: 'none',
        ...getVariantStyles(),
        ...getSizeStyles(),
        ...style,
      }}
    >
      {isLoading ? (
        <Spinner size={size === 'sm' ? 'xs' : size === 'lg' ? 'sm' : 'xs'} inline color="currentColor" />
      ) : (
        <>
          {leftIcon && <span style={{ display: 'flex', flexShrink: 0 }}>{leftIcon}</span>}
          <span>{children}</span>
          {rightIcon && <span style={{ display: 'flex', flexShrink: 0 }}>{rightIcon}</span>}
        </>
      )}
    </button>
  );
};

export default MobileButton;
