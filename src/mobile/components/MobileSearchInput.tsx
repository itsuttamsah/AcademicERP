import React from 'react';
import { Search, X, SlidersHorizontal } from 'lucide-react';

interface MobileSearchInputProps {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  onFilterClick?: () => void;
  showFilterButton?: boolean;
  filterActive?: boolean;
  autoFocus?: boolean;
}

export const MobileSearchInput: React.FC<MobileSearchInputProps> = ({
  value,
  onChange,
  placeholder = 'Search...',
  onFilterClick,
  showFilterButton = false,
  filterActive = false,
  autoFocus = false,
}) => {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        width: '100%',
      }}
    >
      <div
        style={{
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          flex: 1,
          background: '#f8fafc',
          border: '1.5px solid #e2e8f0',
          borderRadius: '12px',
          padding: '0 12px',
          height: '42px',
          transition: 'all 0.2s ease',
          boxShadow: '0 1px 2px rgba(0, 0, 0, 0.03)',
        }}
      >
        <Search size={16} color="#94a3b8" style={{ flexShrink: 0, marginRight: '8px' }} />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoFocus={autoFocus}
          style={{
            border: 'none',
            background: 'transparent',
            outline: 'none',
            fontSize: '13.5px',
            color: '#0f172a',
            width: '100%',
            fontWeight: '500',
          }}
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            style={{
              background: '#cbd5e1',
              border: 'none',
              borderRadius: '50%',
              width: '20px',
              height: '20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#ffffff',
              cursor: 'pointer',
              flexShrink: 0,
              marginLeft: '6px',
            }}
            aria-label="Clear Search"
          >
            <X size={12} strokeWidth={2.5} />
          </button>
        )}
      </div>

      {showFilterButton && (
        <button
          type="button"
          onClick={onFilterClick}
          style={{
            height: '42px',
            width: '42px',
            borderRadius: '12px',
            border: filterActive ? '1.5px solid #2563eb' : '1.5px solid #e2e8f0',
            background: filterActive ? '#eff6ff' : '#ffffff',
            color: filterActive ? '#2563eb' : '#475569',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            flexShrink: 0,
            transition: 'all 0.2s ease',
            boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
          }}
          aria-label="Toggle Filters"
        >
          <SlidersHorizontal size={17} />
        </button>
      )}
    </div>
  );
};

export default MobileSearchInput;
