import React from 'react';
import { Printer } from 'lucide-react';
import ExportMenu from './ExportMenu';
import { EntriesSelect } from './ui/EntriesSelect';
import { SearchInput } from './ui/SearchInput';
import { exportToCSV, exportToExcel } from '../utils/exportUtils';
import { exportToPDF } from '../utils/pdfUtils';
import { printData } from '../utils/printUtils';

const TableControls = ({
  addButtonLabel = '',
  addButtonDisabled = false,
  onAddClick,
  searchValue = '',
  onSearchChange,
  showEntries = 10,
  onEntriesChange,
  hideAdd = false,
  hideEntries = false,
  hideExport = false,
  hidePrint = false,
  extraControls = null,
  rightControls = null,
  onExcel,
  onCSV,
  onPdf,
  onPrint,
  onTemplate,
  data = [],
  columns = [],
  title = 'Report',
  className = ''
}) => {
  const handleExcel = () => {
    if (onExcel) onExcel();
    else if (data.length > 0 && columns.length > 0) exportToExcel(data, columns, title);
  };

  const handleCSV = () => {
    if (onCSV) onCSV();
    else if (data.length > 0 && columns.length > 0) exportToCSV(data, columns, title);
  };

  const handlePdf = () => {
    if (onPdf) onPdf();
    else if (data.length > 0 && columns.length > 0) exportToPDF(data, columns, title);
  };

  const handlePrint = () => {
    if (onPrint) onPrint();
    else if (data.length > 0 && columns.length > 0) printData(data, columns, title);
  };

  return (
    <div className={`tbl-controls ${className}`.trim()}>
      <div className="tbl-controls-left">
        {!hideEntries && (
          <EntriesSelect
            value={showEntries}
            onChange={onEntriesChange}
            size="md"
          />
        )}

        <SearchInput
          value={searchValue}
          onChange={onSearchChange}
          placeholder="Search"
          width={200}
          size="md"
        />

        {extraControls && (
          <div style={{ marginLeft: 16, display: 'flex', alignItems: 'center' }}>
            {extraControls}
          </div>
        )}
      </div>

      <div className="tbl-controls-right">
        {rightControls && (
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            {rightControls}
          </div>
        )}
        {!hideExport && (
          <ExportMenu
            onExcel={handleExcel}
            onCSV={handleCSV}
            onPDF={handlePdf}
            onTemplate={onTemplate}
          />
        )}
        {!hidePrint && (
          <button className="tbl-icon-btn" title="Print" onClick={handlePrint}>
            <Printer size={16} />
          </button>
        )}
        {!hideAdd && addButtonLabel && (
          <button className="btn-add" onClick={onAddClick} disabled={addButtonDisabled}>
            {addButtonLabel}
          </button>
        )}
      </div>
    </div>
  );
};

export default TableControls;
