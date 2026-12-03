import { useMemo } from 'react';

/**
 * Standardized Editor configuration for the administrative portal.
 * Ensures consistent typography and styling across UI components.
 */
export const useEditorConfig = (placeholder = 'Type your content here...', height = 400) => {
  return useMemo(() => ({
    readonly: false,
    placeholder: placeholder,
    height: height,
    style: {
      background: '#fff',
      fontFamily: 'Inter, sans-serif'
    }
  }), [placeholder, height]);
};

export const useMinimalEditorConfig = (placeholder = 'Short description...', height = 150) => {
  return useMemo(() => ({
    readonly: false,
    placeholder: placeholder,
    height: height,
    style: {
      background: '#fff',
      fontFamily: 'Inter, sans-serif'
    }
  }), [placeholder, height]);
};

export const useHeroEditorConfig = (placeholder = 'Enter main slogan text...', height = 300) => {
  return useMemo(() => ({
    readonly: false,
    placeholder: placeholder,
    height: height,
    style: {
      background: '#0f172a',
      color: '#ffffff',
      fontSize: '28px',
      fontFamily: 'Inter, sans-serif'
    }
  }), [placeholder, height]);
};
