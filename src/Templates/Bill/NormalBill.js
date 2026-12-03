export const templateMeta = { id: 'normal', label: 'Normal Fee Bill', type: 'bill' };

export function buildHTML({ bills = [], schoolInfo = {}, config = {} }) {
  let logoUrl = (config.show_school_logo !== false && (schoolInfo.logo || schoolInfo.document_logo || '')) ? schoolInfo.logo || schoolInfo.document_logo : '';
  if (logoUrl && !logoUrl.startsWith('http') && !logoUrl.startsWith('data:')) {
    const base = schoolInfo.baseUrl || '';
    logoUrl = `${base}${logoUrl.startsWith('/') ? '' : '/'}${logoUrl}`;
  }

  const MONTHS = [
    'Baishakh', 'Jestha', 'Ashadh', 'Shrawan',
    'Bhadau', 'Ashwin', 'Kartik', 'Mangsir',
    'Poush', 'Magh', 'Falgun', 'Chaitra'
  ];

  const pages = bills.map(bill => {
    const itemRows = (bill.items || [])
      .filter(i => Number(i.amount || 0) > 0)
      .map(i => `
        <tr>
          <td style="padding:6px 10px;border:1px solid #cbd5e1;">${i.name}</td>
          <td style="padding:6px 10px;border:1px solid #cbd5e1;text-align:right;">${i.amount.toLocaleString()}</td>
        </tr>
      `).join('');

    const extraRows = [
      bill.previous_balance > 0 ? { label: config.opening_dues_heading || 'Previous Balance', amount: bill.previous_balance } : null,
      bill.discount_amount > 0 ? { label: 'Discount', amount: -bill.discount_amount } : null,
      bill.fine_amount > 0 ? { label: 'Fine', amount: bill.fine_amount } : null,
    ].filter(Boolean).map(r => `
      <tr>
        <td style="padding:6px 10px;border:1px solid #cbd5e1;">${r.label}</td>
        <td style="padding:6px 10px;border:1px solid #cbd5e1;text-align:right;">${r.amount.toLocaleString()}</td>
      </tr>
    `).join('');

    return `
      <div style="page-break-after:always;padding:30px;font-family:Arial,sans-serif;color:#1e293b;background:#fff;max-width:210mm;margin:0 auto;box-sizing:border-box;min-height:297mm;">
        <div style="display: flex; align-items: center; justify-content: center; margin-bottom: 16px; gap: 15px;">
          ${logoUrl ? `<div style="width: 60px; height: 60px;"><img src="${logoUrl}" alt="Logo" style="width: 100%; height: 100%; object-fit: contain;" crossorigin="anonymous"></div>` : ''}
          <div style="text-align:center;">
            <h2 style="margin:0;font-size:22px;text-transform:uppercase;">${schoolInfo?.name || 'School'}</h2>
            <div style="font-size:12px;color:#475569;">${schoolInfo?.address || ''}</div>
            ${config.billing_heading ? `<h3 style="margin:12px 0 0;font-size:16px;">${config.billing_heading}</h3>` : `<h3 style="margin:12px 0 0;text-decoration:underline;font-size:16px;">Fee Bill</h3>`}
          </div>
        </div>
        <table style="width:100%;font-size:13px;margin-bottom:12px;border-collapse:collapse;">
          <tr>
            <td style="padding:4px 0;"><strong>Student:</strong> ${bill.student?.name || ''}</td>
            <td style="padding:4px 0;"><strong>Roll No:</strong> ${bill.student?.roll_no || '—'}</td>
          </tr>
          <tr>
            <td style="padding:4px 0;"><strong>Class - Section:</strong> ${bill.student?.class_name || ''}${bill.student?.section_name ? ' - ' + bill.student.section_name : ''}</td>
            <td style="padding:4px 0;"><strong>Medium:</strong> ${bill.student?.medium || '—'}</td>
          </tr>
          <tr>
            <td style="padding:4px 0;"><strong>Bill No:</strong> ${bill.bill_no}</td>
            <td style="padding:4px 0;"><strong>Billing Month:</strong> ${MONTHS[bill.billing_month - 1] || bill.billing_month}</td>
          </tr>
          <tr>
            <td style="padding:4px 0;"><strong>Bill Date:</strong> ${bill.bill_date || '—'}</td>
            <td style="padding:4px 0;"><strong>Due Date:</strong> ${bill.due_date || '—'}</td>
          </tr>
        </table>
        <table style="width:100%;border-collapse:collapse;font-size:13px;margin-top:10px;">
          <thead>
            <tr style="background:#f1f5f9;">
              <th style="padding:6px 10px;border:1px solid #cbd5e1;text-align:left;">Fee Item</th>
              <th style="padding:6px 10px;border:1px solid #cbd5e1;text-align:right;">Amount (Rs.)</th>
            </tr>
          </thead>
          <tbody>
            ${itemRows}
            ${extraRows}
          </tbody>
          <tfoot>
            <tr style="font-weight:bold;background:#f8fafc;">
              <td style="padding:6px 10px;border:1px solid #cbd5e1;">Net Payable</td>
              <td style="padding:6px 10px;border:1px solid #cbd5e1;text-align:right;">Rs. ${Number(bill.net_payable || 0).toLocaleString(undefined, {minimumFractionDigits: config.no_of_decimals ?? 0, maximumFractionDigits: config.no_of_decimals ?? 2})}</td>
            </tr>
          </tfoot>
        </table>
        ${config.billing_notes ? `<div style="margin-top:10px;font-size:11px;color:#475569;text-align:center;">${config.billing_notes}</div>` : ''}
        <div style="margin-top:12px;font-size:11px;color:#64748b;">Status: ${bill.status.toUpperCase()}</div>
      </div>
    `;
  }).join('');

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>Fee Bills</title>
      <style>
        body { margin: 0; padding: 0; background: #fafafa; }
        @page { size: A4 portrait; margin: 0; }
      </style>
    </head>
    <body>
      ${pages}
    </body>
    </html>
  `;
}
