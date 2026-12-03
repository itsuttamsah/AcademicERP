import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle, Info, X } from 'lucide-react';
import MobileButton from './MobileButton';

export interface MobileConfirmModalProps {
  open: boolean;
  title: string;
  message: React.ReactNode;
  confirmText?: string;
  cancelText?: string;
  confirmVariant?: 'primary' | 'danger' | 'secondary' | 'success';
  icon?: 'warning' | 'danger' | 'info' | 'success' | React.ReactNode;
  isLoading?: boolean;
  onConfirm?: () => void;
  onClose: () => void;
  hideCancel?: boolean;
}

export const MobileConfirmModal: React.FC<MobileConfirmModalProps> = ({
  open,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  confirmVariant = 'primary',
  icon,
  isLoading = false,
  onConfirm,
  onClose,
  hideCancel = false,
}) => {
  if (!open) return null;

  const renderIcon = () => {
    if (!icon) return null;
    if (typeof icon !== 'string') return icon;

    const baseStyle = { width: 44, height: 44, borderRadius: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 12 };
    switch (icon) {
      case 'danger':
        return (
          <div style={{ ...baseStyle, background: '#fee2e2', color: '#dc2626' }}>
            <AlertCircle size={24} />
          </div>
        );
      case 'warning':
        return (
          <div style={{ ...baseStyle, background: '#fef3c7', color: '#d97706' }}>
            <AlertTriangle size={24} />
          </div>
        );
      case 'success':
        return (
          <div style={{ ...baseStyle, background: '#dcfce7', color: '#16a34a' }}>
            <CheckCircle size={24} />
          </div>
        );
      case 'info':
      default:
        return (
          <div style={{ ...baseStyle, background: '#e0f2fe', color: '#0284c7' }}>
            <Info size={24} />
          </div>
        );
    }
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        background: 'rgba(15, 23, 42, 0.65)',
        backdropFilter: 'blur(5px)',
        WebkitBackdropFilter: 'blur(5px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 18px',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 380,
          background: '#ffffff',
          borderRadius: 20,
          overflow: 'hidden',
          boxShadow: '0 20px 50px rgba(15, 23, 42, 0.25)',
          animation: 'confirmModalIn 0.22s cubic-bezier(0.34, 1.36, 0.64, 1)',
          display: 'flex',
          flexDirection: 'column',
          padding: '22px 20px 18px',
          boxSizing: 'border-box',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          {renderIcon()}
          <button
            onClick={onClose}
            style={{
              marginLeft: 'auto',
              background: '#f1f5f9',
              border: 'none',
              borderRadius: '50%',
              width: 30,
              height: 30,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: '#64748b',
            }}
          >
            <X size={16} />
          </button>
        </div>

        <h3 style={{ margin: '0 0 8px', fontSize: 17, fontWeight: 800, color: '#0f172a', lineHeight: 1.3 }}>
          {title}
        </h3>

        <div style={{ fontSize: 13.5, color: '#475569', lineHeight: 1.5, marginBottom: 20 }}>
          {message}
        </div>

        <div style={{ display: 'flex', gap: 10, width: '100%' }}>
          {!hideCancel && (
            <div style={{ flex: 1 }}>
              <MobileButton
                variant="secondary"
                fullWidth
                disabled={isLoading}
                onClick={onClose}
              >
                {cancelText}
              </MobileButton>
            </div>
          )}
          {onConfirm && (
            <div style={{ flex: 1 }}>
              <MobileButton
                variant={confirmVariant === 'danger' ? 'danger' : confirmVariant === 'success' ? 'success' : 'primary'}
                fullWidth
                isLoading={isLoading}
                onClick={onConfirm}
              >
                {confirmText}
              </MobileButton>
            </div>
          )}
        </div>
      </div>

      <style>{`
        @keyframes confirmModalIn {
          from { transform: scale(0.9); opacity: 0; }
          to   { transform: scale(1);   opacity: 1; }
        }
      `}</style>
    </div>
  );
};

export default MobileConfirmModal;
