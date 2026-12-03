import React from 'react';
import './Spinner.css';

const SIZE_MAP = {
  xs: 14,
  sm: 18,
  md: 28,
  lg: 42,
  xl: 56,
};

export const Spinner = ({
  size = 'md',
  color = 'var(--primary, #0583ad)',
  trackColor = 'currentColor',
  thickness = 3.6,
  text = null,
  textPosition = 'bottom',
  inline = false,
  fullPage = false,
  container = false,
  className = '',
  style = {},
  textStyle = {},
}) => {
  const pixelSize = typeof size === 'number' ? size : SIZE_MAP[size] || SIZE_MAP.md;
  const isLarge = pixelSize >= 36;
  const strokeWidth = thickness || (pixelSize <= 16 ? 4 : 3.5);

  const wrapClasses = [
    'medhavan-spinner-wrap',
    `direction-${textPosition}`,
    inline ? 'is-inline' : '',
    fullPage ? 'is-fullpage' : '',
    container && !inline && !fullPage ? 'is-container' : '',
    className,
  ].filter(Boolean).join(' ');

  return (
    <div className={wrapClasses} style={style} role="status" aria-live="polite">
      <svg
        className="medhavan-spinner-svg"
        width={pixelSize}
        height={pixelSize}
        viewBox="0 0 50 50"
        style={{ color }}
      >
        {/* Background Track Circle */}
        <circle
          className="medhavan-spinner-track"
          cx="25"
          cy="25"
          r="20"
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        {/* Animated Progress Ring */}
        <circle
          className="medhavan-spinner-circle"
          cx="25"
          cy="25"
          r="20"
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
        />
      </svg>
      {text && (
        <span
          className="medhavan-spinner-text"
          style={{
            fontSize: isLarge ? '14px' : pixelSize <= 18 ? '12px' : '13px',
            ...textStyle,
          }}
        >
          {text}
        </span>
      )}
    </div>
  );
};

// Convenience component for table loading states
export const TableSpinner = ({
  colSpan = 1,
  text = 'Loading records...',
  size = 'md',
  height = '140px',
  color,
}) => (
  <tr>
    <td
      colSpan={colSpan}
      style={{
        textAlign: 'center',
        padding: '30px 15px',
        height,
        verticalAlign: 'middle',
        background: 'transparent',
      }}
    >
      <Spinner size={size} text={text} color={color} />
    </td>
  </tr>
);

// Convenience component for page & route fallbacks
export const PageLoader = ({ text = 'Loading...' }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 'calc(100vh - 140px)',
      width: '100%',
      boxSizing: 'border-box',
    }}
  >
    <Spinner size="lg" text={text} textPosition="bottom" />
  </div>
);

export default Spinner;
