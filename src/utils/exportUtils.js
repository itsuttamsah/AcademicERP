import * as XLSX from '@e965/xlsx';

/**
 * Exports data to a CSV file.
 * @param {Array} data - The array of objects to export.
 * @param {Array} columns - The column definitions { key, label, getValue }.
 * @param {string} filename - Output filename (without extension).
 */
export const exportToCSV = (data, columns, filename = 'export') => {
  const headers = columns.map(c => c.label).join(',');
  const rows = data.map(row => 
    columns.map(c => {
      const val = typeof c.getValue === 'function' ? c.getValue(row) : row[c.key];
      // Escape quotes and wrap in quotes for CSV safety
      const escaped = String(val || '').replace(/"/g, '""');
      return `"${escaped}"`;
    }).join(',')
  ).join('\n');
  
  const blob = new Blob([headers + '\n' + rows], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}.csv`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

/**
 * Exports data to an Excel file (.xlsx).
 * @param {Array} data - The array of objects to export.
 * @param {Array} columns - The column definitions { key, label, getValue }.
 * @param {string} filename - Output filename (without extension).
 * @param {string} sheetName - Name of the worksheet.
 */
export const exportToExcel = (data, columns, filename = 'export', sheetName = 'Data') => {
  const formattedData = data.map(row => {
    const entry = {};
    columns.forEach(c => {
      entry[c.label] = typeof c.getValue === 'function' ? c.getValue(row) : row[c.key];
    });
    return entry;
  });

  const ws = XLSX.utils.json_to_sheet(formattedData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, `${filename}.xlsx`);
};
