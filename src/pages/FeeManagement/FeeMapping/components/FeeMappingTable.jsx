import React from 'react';

const FeeMappingTable = ({ children, className = '', style }) => (
  <div
    className={`data-table-container feemapping-table-scroll ${className}`.trim()}
    style={{
      position: 'relative',
      minHeight: '300px',
      height: '70vh',
      width: '100%',
      overflowX: 'auto',
      overflowY: 'auto',
      ...style
    }}
  >
    {children}
  </div>
);

export default FeeMappingTable;
