import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';
import './EntriesSelect.css';

/**
 * Standalone EntriesSelect Component
 * Faithfully matches the original Medhavan segmented design:
 * [ Show | 25 ▾ entries ]
 */
export const EntriesSelect = ({
  value = 25,
  onChange,
  options = [10, 25, 50, 100, 500, 999999],
  prefixText = 'Show',
  suffixText = 'entries',
  className = '',
  style,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (n) => {
    if (onChange) onChange(n);
    setIsOpen(false);
  };

  const displayVal = value === 999999 ? 'All' : value;

  return (
    <div
      className={`show-entries-segmented ${className}`.trim()}
      style={{ overflow: 'visible', ...style }}
    >
      {prefixText && <div className="prefix">{prefixText}</div>}

      <div
        className="dropdown-wrap"
        ref={dropdownRef}
        onClick={() => setIsOpen((prev) => !prev)}
      >
        <div className="display">
          <span className="val">{displayVal}</span>
          <ChevronDown size={14} className="icon" />
          {suffixText && <span className="suffix">{suffixText}</span>}
        </div>

        {isOpen && (
          <div className="dropdown-menu">
            {options.map((n) => {
              const isSelected = value === n;
              const label = n === 999999 ? 'All' : n;

              return (
                <button
                  key={n}
                  type="button"
                  className={`dropdown-item ${isSelected ? 'active' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSelect(n);
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default EntriesSelect;
