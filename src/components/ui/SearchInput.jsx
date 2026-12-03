import React from 'react';
import { Search, X } from 'lucide-react';
import './SearchInput.css';

/**
 * Standalone SearchInput Component
 * Faithfully matches the original Medhavan table search design:
 * [ Input field                    ✕ | 🔍 ]
 *
 * @param {string} value - Current input value
 * @param {function} onChange - Value change callback
 * @param {string} placeholder
 * @param {string|number} width - Custom width (default 220px)
 * @param {boolean} disabled
 * @param {function} onClear - Optional callback when clear button is clicked
 */
export const SearchInput = React.forwardRef(({
  value = '',
  onChange,
  placeholder = 'Search',
  width = 220,
  disabled = false,
  onClear,
  className = '',
  style,
  ...props
}, ref) => {
  const handleInputChange = (e) => {
    if (onChange) {
      onChange(e.target.value);
    }
  };

  const handleClear = (e) => {
    e.stopPropagation();
    if (onChange) onChange('');
    if (onClear) onClear();
  };

  const containerWidth = typeof width === 'number' ? `${width}px` : width;

  return (
    <div
      className={`tbl-search ${className}`.trim()}
      style={{ width: containerWidth, ...style }}
    >
      <input
        ref={ref}
        type="text"
        placeholder={placeholder}
        value={value}
        onChange={handleInputChange}
        disabled={disabled}
        style={{ width: '100%' }}
        {...props}
      />

      {value && !disabled && (
        <button
          type="button"
          className="tbl-search-clear"
          onClick={handleClear}
          title="Clear search"
          aria-label="Clear search text"
        >
          <X size={14} />
        </button>
      )}

      <div className="tbl-search-icon" aria-hidden="true">
        <Search size={16} />
      </div>
    </div>
  );
});

SearchInput.displayName = 'SearchInput';

export default SearchInput;
