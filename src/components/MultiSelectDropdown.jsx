import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Search, X, Check } from 'lucide-react';

/**
 * A standardized, multi-select dropdown component for the ERP system.
 * Allows selecting multiple options with checkboxes.
 */
const MultiSelectDropdown = ({
  options = [],
  value = [],
  onChange,
  placeholder = "Select...",
  className,
  hideSearch = false,
  menuPortalTarget = null,
  showTags = true,
  displayMode = "tags"
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef(null);
  const [portalCoords, setPortalCoords] = useState(null);
  const coordsRef = useRef(null);
  const rafRef = useRef(null);

  // Always portal into document.body (unless caller overrides) so the menu
  // floats above table/overflow containers instead of getting clipped or
  // repositioned when an ancestor scrolls.
  const effectivePortalTarget = menuPortalTarget || (typeof document !== 'undefined' ? document.body : null);

  // Normalize options to { value, label } format
  const normalizedOptions = options.map(opt => 
    typeof opt === 'object' ? opt : { value: opt, label: opt }
  );

  const filtered = normalizedOptions.filter(opt => 
    (opt.label || '').toString().toLowerCase().includes(search.toLowerCase())
  );

  const selectedOptions = normalizedOptions.filter(opt => value.includes(opt.value));
  
  const getDisplayValue = () => {
    if (value.length === 0) return placeholder;
    if (value.length === 1) return selectedOptions[0].label;
    if (value.length === normalizedOptions.length) return "All Selected";
    return `${value.length} Selected`;
  };

  useEffect(() => {
    const handleClickOutside = (e) => {
      const dropdownElement = effectivePortalTarget && isOpen ? document.querySelector('.ms-portal-dropdown') : null;
      if (dropdownElement && dropdownElement.contains(e.target)) return;
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
        setSearch('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, effectivePortalTarget]);

  useEffect(() => {
    const computeCoords = () => {
      if (!containerRef.current) return null;
      const rect = containerRef.current.getBoundingClientRect();
      return {
        top: rect.bottom,
        left: rect.left,
        width: rect.width
      };
    };

    const setCoordsIfChanged = (nextCoords) => {
      if (!nextCoords) return;
      const prev = coordsRef.current;
      const changed = !prev
        || Math.abs(prev.left - nextCoords.left) > 0.5
        || Math.abs(prev.top - nextCoords.top) > 0.5
        || Math.abs(prev.width - nextCoords.width) > 0.5;
      if (changed) {
        coordsRef.current = nextCoords;
        setPortalCoords(nextCoords);
      }
    };

    const scheduleCoordsUpdate = () => {
      if (rafRef.current) return;
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        setCoordsIfChanged(computeCoords());
      });
    };

    if (isOpen && effectivePortalTarget && containerRef.current) {
      scheduleCoordsUpdate();
      const handleScroll = (e) => {
        const dropdownElement = document.querySelector('.ms-portal-dropdown');
        if (dropdownElement && dropdownElement.contains(e.target)) return;
        scheduleCoordsUpdate();
      };
      window.addEventListener('resize', scheduleCoordsUpdate);
      window.addEventListener('scroll', handleScroll, true);
      return () => {
        window.removeEventListener('resize', scheduleCoordsUpdate);
        window.removeEventListener('scroll', handleScroll, true);
        if (rafRef.current) {
          window.cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
      };
    }
    return undefined;
  }, [isOpen, effectivePortalTarget]);

  const toggleOption = (optionValue) => {
    const newValue = value.includes(optionValue)
      ? value.filter(v => v !== optionValue)
      : [...value, optionValue];
    onChange(newValue);
  };

  const selectAll = () => {
    if (value.length === normalizedOptions.length) {
      onChange([]);
    } else {
      onChange(normalizedOptions.map(opt => opt.value));
    }
  };

  return (
    <div 
      className={`searchable-select multi-select ${className || ''}`} 
      ref={containerRef} 
      style={{ position: 'relative', width: '100%', outline: 'none' }}
    >
      <div 
        className="ss-display" 
        onClick={() => setIsOpen(!isOpen)}
        style={{
          minHeight: '34px', 
          border: '1px solid var(--gray-border)', 
          borderRadius: '4px',
          padding: '4px 10px', 
          background: '#fff', 
          display: 'flex', 
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '6px',
          justifyContent: 'space-between', 
          cursor: 'pointer', 
          fontSize: '13px',
          borderColor: isOpen ? 'var(--primary)' : 'var(--gray-border)',
          transition: 'all 0.2s',
          boxShadow: isOpen ? '0 0 0 1px var(--primary)' : 'none'
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', flex: 1, minWidth: 0 }}>
          {selectedOptions.length === 0 ? (
            <span style={{ color: '#9ca3af' }}>{placeholder}</span>
          ) : !showTags || displayMode === 'summary' ? (
            <span style={{ color: '#0f172a', fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {getDisplayValue()}
            </span>
          ) : (
            selectedOptions.map((opt, index) => (
              <div 
                key={`${opt.value}-${index}`}
                onClick={(e) => { e.stopPropagation(); toggleOption(opt.value); }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: 'var(--primary)',
                  color: '#fff',
                  padding: '2px 8px',
                  borderRadius: '4px',
                  fontSize: '12px',
                  fontWeight: '500'
                }}
              >
                {opt.label}
                <X size={12} strokeWidth={3} />
              </div>
            ))
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          {value.length > 0 && (
            <div 
              onClick={(e) => { e.stopPropagation(); onChange([]); }}
              style={{ 
                width: '18px', height: '18px', borderRadius: '50%', background: '#f1f5f9',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                marginRight: '4px'
              }}
            >
              <X size={10} color="#64748b" />
            </div>
          )}
          <ChevronDown size={14} color="#64748b" style={{ transform: isOpen ? 'rotate(180deg)' : 'none', transition: '0.2s', flexShrink: 0 }} />
        </div>
      </div>

      {isOpen && (effectivePortalTarget ? createPortal(
        <div className="ss-dropdown ms-portal-dropdown" style={{
          position: 'fixed',
          top: portalCoords?.top,
          left: portalCoords?.left,
          width: portalCoords?.width,
          background: '#fff',
          border: '1px solid var(--primary)',
          borderTop: 'none',
          borderRadius: '0 0 4px 4px',
          boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)',
          zIndex: 1201,
          overflow: 'hidden',
          marginTop: '-1px'
        }}>
          {!hideSearch && (
            <div style={{ padding: '8px', background: '#fff' }}>
              <div style={{ position: 'relative' }}>
                <input 
                  autoFocus
                  type="text" 
                  placeholder="Search..."
                  value={search} 
                  onChange={e => setSearch(e.target.value)}
                  style={{ 
                    border: '1px solid #e2e8f0', 
                    borderRadius: '4px',
                    outline: 'none', 
                    width: '100%', 
                    padding: '6px 10px 6px 30px',
                    fontSize: '13px'
                  }}
                />
                <Search size={14} color="#94a3b8" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
              </div>
            </div>
          )}

          <div 
            onClick={selectAll}
            style={{ 
              padding: '8px 12px', fontSize: '12px', fontWeight: '600', color: 'var(--primary)',
              background: '#f8fafc', borderBottom: '1px solid #f1f5f9', cursor: 'pointer'
            }}
          >
            {value.length === normalizedOptions.length ? "Deselect All" : "Select All"}
          </div>

          <div className="ss-list" style={{ maxHeight: '200px', overflowY: 'auto' }}>
            {filtered.length === 0 ? (
              <div style={{ padding: '20px', fontSize: '12.5px', color: '#94a3b8', textAlign: 'center' }}>
                No options found
              </div>
            ) : (
              filtered.map((opt, index) => (
                <div 
                  key={`${opt.value}-${index}`}
                  onClick={() => toggleOption(opt.value)}
                  style={{
                    padding: '8px 12px', 
                    fontSize: '13px', 
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    background: value.includes(opt.value) ? '#f0f9fa' : '#fff',
                    borderBottom: '1px solid #f8fafc'
                  }}
                >
                  <div style={{
                    width: '16px', height: '16px', border: '1px solid',
                    borderColor: value.includes(opt.value) ? 'var(--primary)' : '#cbd5e1',
                    borderRadius: '3px', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: value.includes(opt.value) ? 'var(--primary)' : '#fff',
                    transition: '0.1s'
                  }}>
                    {value.includes(opt.value) && <Check size={12} color="#fff" strokeWidth={3} />}
                  </div>
                  <span style={{ color: value.includes(opt.value) ? 'var(--primary)' : '#334155', fontWeight: value.includes(opt.value) ? '600' : '400' }}>
                    {opt.label}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>, effectivePortalTarget
      ) : (
        <div className="ss-dropdown" style={{
          position: 'absolute', 
          top: '100%', 
          left: 0, 
          right: 0, 
          background: '#fff',
          border: '1px solid var(--primary)', 
          borderTop: 'none',
          borderRadius: '0 0 4px 4px',
          boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)', 
          zIndex: 5000, 
          overflow: 'hidden',
          marginTop: '-1px'
        }}>
          {!hideSearch && (
            <div style={{ padding: '8px', background: '#fff' }}>
              <div style={{ position: 'relative' }}>
                <input 
                  autoFocus
                  type="text" 
                  placeholder="Search..."
                  value={search} 
                  onChange={e => setSearch(e.target.value)}
                  style={{ 
                    border: '1px solid #e2e8f0', 
                    borderRadius: '4px',
                    outline: 'none', 
                    width: '100%', 
                    padding: '6px 10px 6px 30px',
                    fontSize: '13px'
                  }}
                />
                <Search size={14} color="#94a3b8" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
              </div>
            </div>
          )}

          <div 
            onClick={selectAll}
            style={{ 
              padding: '8px 12px', fontSize: '12px', fontWeight: '600', color: 'var(--primary)',
              background: '#f8fafc', borderBottom: '1px solid #f1f5f9', cursor: 'pointer'
            }}
          >
            {value.length === normalizedOptions.length ? "Deselect All" : "Select All"}
          </div>

          <div className="ss-list" style={{ maxHeight: '200px', overflowY: 'auto' }}>
            {filtered.length === 0 ? (
              <div style={{ padding: '20px', fontSize: '12.5px', color: '#94a3b8', textAlign: 'center' }}>
                No options found
              </div>
            ) : (
              filtered.map((opt, index) => (
                <div 
                  key={`${opt.value}-${index}`}
                  onClick={() => toggleOption(opt.value)}
                  style={{
                    padding: '8px 12px', 
                    fontSize: '13px', 
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    background: value.includes(opt.value) ? '#f0f9fa' : '#fff',
                    borderBottom: '1px solid #f8fafc'
                  }}
                >
                  <div style={{
                    width: '16px', height: '16px', border: '1px solid',
                    borderColor: value.includes(opt.value) ? 'var(--primary)' : '#cbd5e1',
                    borderRadius: '3px', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: value.includes(opt.value) ? 'var(--primary)' : '#fff',
                    transition: '0.1s'
                  }}>
                    {value.includes(opt.value) && <Check size={12} color="#fff" strokeWidth={3} />}
                  </div>
                  <span style={{ color: value.includes(opt.value) ? 'var(--primary)' : '#334155', fontWeight: value.includes(opt.value) ? '600' : '400' }}>
                    {opt.label}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      ))}
    </div>
  );
};

export default MultiSelectDropdown;
