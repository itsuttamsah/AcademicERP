export const templateMeta = { id: '4in1', label: '4-in-1 Monthly Bill', type: 'bill' };

export function buildHTML({ bills = [], schoolInfo = {}, config = {} }) {
  let logoUrl = (config.show_school_logo !== false && (schoolInfo.logo || schoolInfo.document_logo || '')) ? schoolInfo.logo || schoolInfo.document_logo : '';
  if (logoUrl && !logoUrl.startsWith('http') && !logoUrl.startsWith('data:')) {
    const base = schoolInfo.baseUrl || '';
    logoUrl = `${base}${logoUrl.startsWith('/') ? '' : '/'}${logoUrl}`;
  }

  const schoolName = schoolInfo.name || schoolInfo.school_name || schoolInfo.displayName || '';
  const schoolAddress = schoolInfo.address || '';
  const phone = schoolInfo.phone || schoolInfo.contact || '';

  const MONTHS = [
    'Baishakh', 'Jestha', 'Ashadh', 'Shrawan',
    'Bhadau', 'Ashwin', 'Kartik', 'Mangsir',
    'Poush', 'Magh', 'Falgun', 'Chaitra'
  ];

  // Helper to generate a single bill container HTML with inline CSS
  const buildContainerHTML = (bill) => {
    if (!bill) {
      return `<div style="width: 49%; height: 90mm; visibility: hidden; opacity: 0; border: none;"></div>`;
    }

    const billMonthName = MONTHS[bill.billing_month - 1] || String(bill.billing_month);

    let rows = [];
    let rowIdx = 1;

    if (config.show_previous_dues && bill.previous_balance && Number(bill.previous_balance) > 0) {
      rows.push({
        sno: rowIdx++,
        particular: config.opening_dues_heading || 'Previous Due',
        amount: Number(bill.previous_balance).toFixed(config.no_of_decimals ?? 2)
      });
    }

    if (config.show_itemized_fee_breakdown && bill.items && Array.isArray(bill.items)) {
      bill.items.forEach(item => {
        const itemAmount = Number(item.amount || 0);
        if (itemAmount > 0) {
          rows.push({
            sno: rowIdx++,
            particular: item.name,
            amount: itemAmount.toFixed(config.no_of_decimals ?? 2)
          });
        }
      });
    }

    if (bill.fine_amount && Number(bill.fine_amount) > 0) {
      rows.push({
        sno: rowIdx++,
        particular: 'Fine',
        amount: Number(bill.fine_amount).toFixed(config.no_of_decimals ?? 2)
      });
    }

    if (bill.discount_amount && Number(bill.discount_amount) > 0) {
      rows.push({
        sno: rowIdx++,
        particular: 'Discount',
        amount: `-${Number(bill.discount_amount).toFixed(config.no_of_decimals ?? 2)}`
      });
    }

    // Ensure at least 4 rows for consistent card height, using clean blanks
    while (rows.length < 4) {
      rows.push({
        sno: '&nbsp;',
        particular: '&nbsp;',
        amount: '&nbsp;'
      });
    }

    const tableRowsHtml = rows.map((r, idx) => {
      const isLast = idx === rows.length - 1;
      const borderBottom = isLast ? '1px solid #1e293b' : '1px solid #cbd5e1';
      return `
        <tr>
          <td style="border-bottom: ${borderBottom}; border-right: 1px solid #cbd5e1; padding: 3px 4px; text-align: center; width: 12%; font-size: 8.5px; line-height: 1.35; vertical-align: middle; color: #334155;">${r.sno}</td>
          <td style="border-bottom: ${borderBottom}; border-right: 1px solid #cbd5e1; padding: 3px 6px; text-align: left; width: 58%; font-size: 8.5px; line-height: 1.35; vertical-align: middle; color: #0f172a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${r.particular}</td>
          <td style="border-bottom: ${borderBottom}; padding: 3px 6px; text-align: right; width: 30%; font-size: 8.5px; line-height: 1.35; vertical-align: middle; color: #0f172a; white-space: nowrap;">${r.amount}</td>
        </tr>
      `;
    }).join('');

    return `
      <div style="width: 49%; display: flex; flex-direction: column; border: 1.5px solid #64748b; border-radius: 4px; padding: 8px 10px; height: 90mm; box-sizing: border-box; justify-content: space-between; font-family: Arial, Helvetica, sans-serif; background: #fff;">
          <!-- Header: Logo & School Information -->
          <div style="display: flex; flex-direction: row; align-items: center; text-align: center; gap: 6px;">
              <div style="width: 42px; height: 38px; flex-shrink: 0; display: flex; align-items: center; justify-content: center;">
                  ${logoUrl ? `<img src="${logoUrl}" alt="Logo" style="width: 100%; height: 100%; object-fit: contain;" crossorigin="anonymous">` : '<div style="width: 38px; height: 38px; background: #cbd5e1; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 8px; color: #64748b;">LOGO</div>'}
              </div>
              <div style="display: flex; flex-direction: column; justify-content: center; flex: 1; text-align: center; min-width: 0;">
                  <div style="font-size: 13px; font-family: Cambria, Georgia, serif; text-transform: uppercase; line-height: 1.15; font-weight: 700; color: #000; letter-spacing: 0.2px;">${schoolName}</div>
                  <div style="font-size: 10px; color: #475569; font-family: 'Monotype Corsiva', cursive; margin-top: 1px;">${schoolAddress}</div>
                  ${config.billing_heading ? `<div style="font-size: 12px; font-weight: 700; margin-top: 1px; color: #0f172a; letter-spacing: 0.5px;">${config.billing_heading}</div>` : `<div style="font-size: 12px; font-weight: 700; margin-top: 1px; color: #0f172a; letter-spacing: 0.5px;">CLAIM BILL</div>`}
              </div>
          </div>
          <hr style="width: 100%; border: none; border-top: 1.5px solid #334155; margin: 3px 0 4px 0;">
          
          <!-- Student & Bill Meta Information Grid -->
          <div style="width: 100%; padding: 0 2px; box-sizing: border-box;">
              <table style="width: 100%; table-layout: fixed; border-collapse: separate; border-spacing: 0; font-size: 9px; line-height: 1.4;">
                  <tr>
                      <td style="width: 13%; font-weight: 600; color: #475569; padding: 1.5px 0; white-space: nowrap; vertical-align: bottom;">Name:</td>
                      <td style="width: 37%; font-weight: 700; color: #0f172a; padding: 1.5px 4px 1.5px 2px; border-bottom: 1px dotted #94a3b8; vertical-align: bottom; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${bill.student?.name || ''}</td>
                      <td style="width: 15%; font-weight: 600; color: #475569; padding: 1.5px 0 1.5px 8px; white-space: nowrap; vertical-align: bottom;">Std ID:</td>
                      <td style="width: 35%; font-weight: 700; color: #0f172a; padding: 1.5px 0; border-bottom: 1px dotted #94a3b8; vertical-align: bottom; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${bill.student?.registration_no || bill.student?.student_id || bill.student?.id || ''}</td>
                  </tr>
                  <tr>
                      <td style="font-weight: 600; color: #475569; padding: 1.5px 0; white-space: nowrap; vertical-align: bottom;">Class:</td>
                      <td style="font-weight: 700; color: #0f172a; padding: 1.5px 4px 1.5px 2px; border-bottom: 1px dotted #94a3b8; vertical-align: bottom; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${bill.student?.class_name || ''}${bill.student?.section_name ? '-' + bill.student.section_name : ''}</td>
                      <td style="font-weight: 600; color: #475569; padding: 1.5px 0 1.5px 8px; white-space: nowrap; vertical-align: bottom;">Bill of:</td>
                      <td style="font-weight: 700; color: #0f172a; padding: 1.5px 0; border-bottom: 1px dotted #94a3b8; vertical-align: bottom; white-space: nowrap;">${billMonthName}${bill.academic_year ? ', ' + bill.academic_year : ''}</td>
                  </tr>
                  <tr>
                      <td style="font-weight: 600; color: #475569; padding: 1.5px 0; white-space: nowrap; vertical-align: bottom;">Father:</td>
                      <td style="font-weight: 700; color: #0f172a; padding: 1.5px 4px 1.5px 2px; border-bottom: 1px dotted #94a3b8; vertical-align: bottom; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${bill.student?.father_name || '—'}</td>
                      <td style="font-weight: 600; color: #475569; padding: 1.5px 0 1.5px 8px; white-space: nowrap; vertical-align: bottom;">Ledger No:</td>
                      <td style="font-weight: 700; color: #0f172a; padding: 1.5px 0; border-bottom: 1px dotted #94a3b8; vertical-align: bottom; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${bill.student?.ledger_pana_no || bill.student?.roll_no || '—'}</td>
                  </tr>
              </table>
          </div>

          <!-- Fee Particulars Table -->
          <div style="width: 100%; padding: 0 2px; box-sizing: border-box;">
              <table style="width: 100%; table-layout: fixed; border-collapse: separate; border-spacing: 0; border: 1px solid #1e293b; border-radius: 2px;">
                  <thead>
                    <tr style="background: #f1f5f9;">
                        <th style="border-bottom: 1px solid #1e293b; border-right: 1px solid #1e293b; padding: 3px 4px; font-weight: 700; text-align: center; width: 12%; font-size: 9px; line-height: 1.35; vertical-align: middle; color: #0f172a;">S.No</th>
                        <th style="border-bottom: 1px solid #1e293b; border-right: 1px solid #1e293b; padding: 3px 6px; font-weight: 700; text-align: left; width: 58%; font-size: 9px; line-height: 1.35; vertical-align: middle; color: #0f172a;">Particulars</th>
                        <th style="border-bottom: 1px solid #1e293b; padding: 3px 6px; font-weight: 700; text-align: right; width: 30%; font-size: 9px; line-height: 1.35; vertical-align: middle; color: #0f172a;">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${tableRowsHtml}
                  </tbody>
                  <tfoot>
                    <tr style="background: #f8fafc;">
                        <th colspan="2" style="border-right: 1px solid #1e293b; padding: 3.5px 6px; font-weight: 700; text-align: right; font-size: 9.5px; line-height: 1.35; vertical-align: middle; color: #0f172a;">Net Payable</th>
                        <th style="padding: 3.5px 6px; font-weight: 700; text-align: right; font-size: 9.5px; line-height: 1.35; vertical-align: middle; color: #0f172a;">${Number(bill.net_payable || 0).toFixed(config.no_of_decimals ?? 2)}</th>
                    </tr>
                  </tfoot>
              </table>
          </div>

          ${config.billing_notes ? `<div style="font-size: 8px; text-align: center; color: #64748b; margin: 1px 0;">${config.billing_notes}</div>` : ''}

          <!-- Footer: Contact & Signature Line -->
          <div style="display: flex; font-size: 9px; justify-content: space-between; align-items: flex-end; padding: 0 2px;">
              <div>
                  <div style="font-size: 8.5px; color: #64748b;">Contact:</div>
                  <div style="font-weight: 600; color: #0f172a; font-size: 9px; margin-top: 1px;">${phone}</div>
              </div>
              <div style="text-align: center; display: flex; flex-direction: column; align-items: center;">
                  <div style="border-top: 1px solid #1e293b; width: 95px; margin-bottom: 2px;"></div>
                  ${config.show_signature_line !== false ? `<span style="font-size: 8.5px; font-weight: 600; color: #0f172a;">Accountant</span>` : ''}
              </div>
          </div>
      </div>
    `;
  };

  // Chunk bills into groups of 6 (each group is a full A4 page, 2 cols x 3 rows)
  const pagesHtml = [];
  for (let i = 0; i < bills.length; i += 6) {
    const chunk = bills.slice(i, i + 6);

    pagesHtml.push(`
      <div style="width: 210mm; height: 295mm; min-height: 295mm; background: white; padding: 6mm; box-sizing: border-box; display: flex; flex-direction: column; justify-content: space-between; font-family: Arial, Helvetica, sans-serif; ${i > 0 ? 'page-break-before: always;' : ''}">
        <div style="display: flex; justify-content: space-between; height: 91mm;">
          ${buildContainerHTML(chunk[0])}
          ${buildContainerHTML(chunk[1])}
        </div>
        <div style="display: flex; justify-content: space-between; height: 91mm;">
          ${buildContainerHTML(chunk[2])}
          ${buildContainerHTML(chunk[3])}
        </div>
        <div style="display: flex; justify-content: space-between; height: 91mm;">
          ${buildContainerHTML(chunk[4])}
          ${buildContainerHTML(chunk[5])}
        </div>
      </div>
    `);
  }

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>Fee Bills</title>
      <style>
        * {
          box-sizing: border-box;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        body {
          margin: 0;
          padding: 0;
          background: #fff;
          font-family: Arial, Helvetica, sans-serif;
        }
        table {
          border-collapse: separate;
          border-spacing: 0;
        }
        @page {
          size: A4 portrait;
          margin: 0;
        }
      </style>
    </head>
    <body>
      ${pagesHtml.join('')}
    </body>
    </html>
  `;
}
