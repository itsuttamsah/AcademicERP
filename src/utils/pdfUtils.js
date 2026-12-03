import html2pdf from 'html2pdf.js';

/**
 * Exports data to a PDF file using html2pdf.
 * @param {Array} data - The array of objects to export.
 * @param {Array} columns - The column definitions { key, label, getValue }.
 * @param {string} title - Title of the report.
 * @param {Object} options - Custom html2pdf options.
 */
export const exportToPDF = (data, columns, title = 'Report', options = {}) => {
  const element = document.createElement('div');
  element.style.padding = '20px';
  element.style.background = '#fff';

  element.innerHTML = `
    <div style="margin-bottom: 20px; text-align: center;">
      <h2 style="margin: 0; color: #1e293b; font-family: 'IBM Plex Sans', sans-serif;">${title}</h2>
      <p style="margin: 5px 0 0 0; color: #64748b; font-size: 12px; font-family: 'IBM Plex Sans', sans-serif;">Generated on ${new Date().toLocaleDateString()}</p>
    </div>
    <table border="1" style="width: 100%; border-collapse: collapse; font-family: 'IBM Plex Sans', sans-serif; font-size: 10px;">
      <thead>
        <tr style="background: #f1f5f9;">
          ${columns.map(c => `<th style="padding: 8px; border: 1px solid #cbd5e1; text-align: left;">${c.label}</th>`).join('')}
        </tr>
      </thead>
      <tbody>
        ${data.map(row => `
          <tr>
            ${columns.map(c => {
    const val = typeof c.getValue === 'function' ? c.getValue(row) : row[c.key];
    return `<td style="padding: 6px; border: 1px solid #e2e8f0;">${val || ''}</td>`;
  }).join('')}
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;

  const defaultOptions = {
    margin: 0.5,
    filename: `${title.replace(/\s+/g, '_')}.pdf`,
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: { scale: 2, useCORS: true, logging: false },
    jsPDF: { unit: 'in', format: 'a4', orientation: 'landscape' },
    ...options
  };

  return html2pdf().from(element).set(defaultOptions).save();
};
