import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

interface MobilePageHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  showBack?: boolean;
  rightAction?: React.ReactNode;
  /** Sticky controls to render below the gradient header (search, dropdowns, etc.) */
  stickyControls?: React.ReactNode;
}

export const MobilePageHeader: React.FC<MobilePageHeaderProps> = ({
  title,
  subtitle,
  onBack,
  showBack = true,
  rightAction,
  stickyControls,
}) => {
  const navigate = useNavigate();

  const handleBackClick = () => {
    if (onBack) onBack();
    else navigate(-1);
  };

  return (
    <div
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 100,
        width: '100%',
      }}
    >
      {/* Teal Gradient Header */}
      <div
        style={{
          background: 'linear-gradient(135deg, #1387ad 0%, #0e9baf 60%, #45b8c0 100%)',
          padding: 'max(42px, calc(16px + env(safe-area-inset-top, 24px))) 16px 14px',
          color: '#ffffff',
          borderRadius: '0 0 20px 20px',
          boxShadow: '0 4px 12px rgba(19, 135, 173, 0.25)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {showBack && (
            <button
              type="button"
              onClick={handleBackClick}
              style={{
                background: 'rgba(255, 255, 255, 0.2)',
                border: '1px solid rgba(255, 255, 255, 0.3)',
                borderRadius: '50%',
                width: '40px',
                height: '40px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                cursor: 'pointer',
                flexShrink: 0,
                transition: 'background 0.2s ease',
              }}
              aria-label="Go Back"
            >
              <ArrowLeft size={20} strokeWidth={2.5} />
            </button>
          )}

          <div style={{ flex: 1, minWidth: 0 }}>
            <h1
              style={{
                margin: 0,
                fontSize: '19px',
                fontWeight: '800',
                color: '#ffffff',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                lineHeight: '1.3',
              }}
            >
              {title}
            </h1>
            {subtitle && (
              <p
                style={{
                  margin: '3px 0 0',
                  fontSize: '12.5px',
                  color: 'rgba(255, 255, 255, 0.85)',
                  fontWeight: '600',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {subtitle}
              </p>
            )}
          </div>

          {rightAction && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0, marginLeft: '8px' }}>
              {rightAction}
            </div>
          )}
        </div>
      </div>

      {/* Sticky Controls Panel (search, dropdowns, etc.) */}
      {stickyControls && (
        <div
          style={{
            background: '#ffffff',
            padding: '12px 16px',
            borderBottom: '1px solid #e2e8f0',
            boxShadow: '0 2px 6px rgba(0,0,0,0.04)',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            width: '100%',
            boxSizing: 'border-box',
          }}
        >
          {stickyControls}
        </div>
      )}
    </div>
  );
};

export default MobilePageHeader;
