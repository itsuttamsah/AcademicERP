import React, { useState } from 'react';
import { ChevronDown, Check, X, Search } from 'lucide-react';

export interface MobileSelectOption {
  value: string;
  label: string;
  subtitle?: string;
}

interface MobileSelectProps {
  options: MobileSelectOption[];
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  label?: string;
  searchable?: boolean;
  disabled?: boolean;
}

export const MobileSelect: React.FC<MobileSelectProps> = ({
  options,
  value,
  onChange,
  placeholder = 'Select option...',
  label,
  searchable = false,
  disabled = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const selectedOption = options.find((o) => o.value === value);

  const filteredOptions = options.filter(
    (o) =>
      o.label.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (o.subtitle && o.subtitle.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const handleSelect = (val: string) => {
    onChange(val);
    setIsOpen(false);
    setSearchTerm('');
  };

  return (
    <div style={{ width: '100%', minWidth: 0 }}>
      {label && (
        <label
          style={{
            display: 'block',
            fontSize: '12px',
            fontWeight: '600',
            color: '#475569',
            marginBottom: '4px',
          }}
        >
          {label}
        </label>
      )}

      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setIsOpen(true)}
        style={{
          width: '100%',
          minWidth: 0,
          boxSizing: 'border-box',
          height: '42px',
          padding: '0 14px',
          background: disabled ? '#f1f5f9' : '#ffffff',
          border: '1.5px solid #cbd5e1',
          borderRadius: '10px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          cursor: disabled ? 'not-allowed' : 'pointer',
          color: selectedOption ? '#0f172a' : '#94a3b8',
          fontSize: '13.5px',
          fontWeight: selectedOption ? '600' : '400',
          transition: 'all 0.2s ease',
          boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
        }}
      >
        <span style={{ minWidth: 0, flex: 1, textAlign: 'left', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown size={16} color="#64748b" style={{ flexShrink: 0, marginLeft: '6px' }} />
      </button>

      {/* Slide-Up Bottom Sheet Modal */}
      {isOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99999,
            background: 'rgba(15, 23, 42, 0.5)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            animation: 'fadeIn 0.2s ease-out',
          }}
          onClick={() => {
            setIsOpen(false);
            setSearchTerm('');
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '430px',
              margin: '0 auto',
              background: '#ffffff',
              borderRadius: '22px 22px 0 0',
              padding: '16px 20px max(28px, calc(16px + env(safe-area-inset-bottom, 0px)))',
              maxHeight: '82vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 -10px 30px rgba(0,0,0,0.18)',
              animation: 'slideUp 0.25s ease-out',
              boxSizing: 'border-box',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Sheet Pull Bar */}
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '12px' }}>
              <div style={{ width: '38px', height: '4px', borderRadius: '4px', background: '#cbd5e1' }} />
            </div>

            {/* Sheet Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '12px',
              }}
            >
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '700', color: '#0f172a' }}>
                {label || placeholder}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  setSearchTerm('');
                }}
                style={{
                  background: '#f1f5f9',
                  border: 'none',
                  borderRadius: '50%',
                  width: '28px',
                  height: '28px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#475569',
                  cursor: 'pointer',
                }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Optional Search Bar */}
            {searchable && (
              <div
                style={{
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '10px',
                  padding: '0 10px',
                  height: '38px',
                  marginBottom: '12px',
                }}
              >
                <Search size={15} color="#94a3b8" style={{ marginRight: '6px' }} />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Filter options..."
                  style={{
                    border: 'none',
                    background: 'transparent',
                    outline: 'none',
                    fontSize: '13px',
                    width: '100%',
                    color: '#0f172a',
                  }}
                />
              </div>
            )}

            {/* Options List */}
            <div
              style={{
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
              }}
            >
              {filteredOptions.length === 0 ? (
                <div style={{ padding: '20px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>
                  No matching options found
                </div>
              ) : (
                filteredOptions.map((opt) => {
                  const isSelected = opt.value === value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleSelect(opt.value)}
                      style={{
                        padding: '12px 14px',
                        borderRadius: '10px',
                        border: 'none',
                        background: isSelected ? '#eff6ff' : 'transparent',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        cursor: 'pointer',
                        textAlign: 'left',
                        transition: 'background 0.15s ease',
                      }}
                    >
                      <div>
                        <div
                          style={{
                            fontSize: '14px',
                            fontWeight: isSelected ? '700' : '500',
                            color: isSelected ? '#2563eb' : '#1e293b',
                          }}
                        >
                          {opt.label}
                        </div>
                        {opt.subtitle && (
                          <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                            {opt.subtitle}
                          </div>
                        )}
                      </div>
                      {isSelected && <Check size={18} color="#2563eb" strokeWidth={2.5} />}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MobileSelect;
