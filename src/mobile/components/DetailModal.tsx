import React from 'react';
import { X } from 'lucide-react';
import RichText from './RichText';

interface DetailModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  image?: string;
  html?: string;
}

const DetailModal: React.FC<DetailModalProps> = ({ open, onClose, title, subtitle, image, html }) => {
  if (!open) return null;

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 9999,
        background: 'rgba(15, 23, 42, 0.55)',
        backdropFilter: 'blur(4px)',
        WebkitBackdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 16px',
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 480,
          maxHeight: '80vh',
          background: '#fff',
          borderRadius: 20,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 12px 40px rgba(15, 23, 42, 0.22)',
          animation: 'detailModalIn 0.22s cubic-bezier(0.34, 1.36, 0.64, 1)',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '18px 18px 12px' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 800, color: '#0f172a', lineHeight: 1.3 }}>{title}</h3>
            {subtitle && <p style={{ margin: '3px 0 0', fontSize: 12.5, color: '#64748b', fontWeight: 600 }}>{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            style={{
              background: '#f1f5f9', border: 'none', borderRadius: '50%',
              width: 32, height: 32, display: 'flex', alignItems: 'center',
              justifyContent: 'center', flexShrink: 0, cursor: 'pointer',
            }}
          >
            <X size={16} color="#475569" />
          </button>
        </div>

        {/* Divider */}
        <div style={{ height: 1, background: '#f1f5f9', margin: '0 18px' }} />

        {/* Scrollable Body */}
        <div style={{ overflowY: 'auto', padding: '16px 18px 24px' }}>
          {image && (
            <img
              src={image}
              alt=""
              style={{ width: '100%', borderRadius: 14, marginBottom: 14, display: 'block', maxHeight: 200, objectFit: 'cover' }}
            />
          )}
          <RichText html={html} className="mob-richtext" />
        </div>
      </div>

      <style>{`
        @keyframes detailModalIn {
          from { transform: scale(0.88); opacity: 0; }
          to   { transform: scale(1);    opacity: 1; }
        }
      `}</style>
    </div>
  );
};

export default DetailModal;
