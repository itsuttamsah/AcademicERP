/**
 * Opens a print preview window for the provided data.
 * @param {Array} data - The array of objects to print.
 * @param {Array} columns - The column definitions { key, label, getValue }.
 * @param {string} title - Title of the print document.
 */
export const printData = (data, columns, title = 'Print Preview') => {
  const printWindow = window.open('', '_blank');
  
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <title>${title}</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;600&display=swap');
          body { 
            font-family: 'IBM Plex Sans', sans-serif; 
            padding: 40px; 
            color: #2D3333; 
            line-height: 1.5;
          }
          .header { text-align: center; margin-bottom: 30px; }
          .header h1 { margin: 0; font-size: 24px; color: #1e293b; }
          .header p { margin: 5px 0 0 0; color: #64748b; font-size: 14px; }
          
          table { width: 100%; border-collapse: collapse; margin-top: 20px; }
          th, td { border: 1px solid #cbd5e1; padding: 10px; text-align: left; font-size: 12px; }
          th { background-color: #f8fafc; font-weight: 600; }
          tr:nth-child(even) { background-color: #f9fafb; }
          
          @media print {
            body { padding: 0; }
            @page { size: landscape; margin: 1cm; }
            .no-print { display: none; }
            table { page-break-inside: auto; }
            tr { page-break-inside: avoid; page-break-after: auto; }
            thead { display: table-header-group; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>${title}</h1>
          <p>Document Date: ${new Date().toLocaleDateString()}</p>
        </div>
        <table>
          <thead>
            <tr>
              ${columns.map(c => `<th>${c.label}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${data.map(row => `
              <tr>
                ${columns.map(c => {
                  const val = typeof c.getValue === 'function' ? c.getValue(row) : row[c.key];
                  return `<td>${val || ''}</td>`;
                }).join('')}
              </tr>
            `).join('')}
          </tbody>
        </table>
        <script>
          window.onload = () => {
            setTimeout(() => {
              window.print();
            }, 500);
          };
        </script>
      </body>
    </html>
  `;
  
  printWindow.document.write(html);
  printWindow.document.close();
};
