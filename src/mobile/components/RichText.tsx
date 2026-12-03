import React from 'react';
import DOMPurify from 'dompurify';

const sanitize = (html: string): string => {
  if (!html) return '';
  return DOMPurify.sanitize(html);
};

interface RichTextProps {
  html?: string;
  className?: string;
  style?: React.CSSProperties;
}

const RichText: React.FC<RichTextProps> = ({ html, className, style }) => {
  if (!html) return null;
  return (
    <div
      className={className}
      style={style}
      dangerouslySetInnerHTML={{ __html: sanitize(html) }}
    />
  );
};

export default RichText;
