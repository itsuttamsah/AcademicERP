import { receiptTemplates } from '../Templates/Receipt';

/**
 * Opens a saved fee receipt in a new window and auto-triggers print.
 * Falls back to an inline alert if the browser blocked the popup, since a
 * silently-failed print is worse than telling the accountant to allow popups.
 *
 * @param {Object} receipt      See StandardReceipt.buildHTML's `receipt` shape.
 * @param {Object} schoolInfo   { name, address, phone, logo, baseUrl }
 * @param {string} [templateId] Defaults to the standard receipt layout.
 */
export function printFeeReceipt(receipt, schoolInfo, templateId = 'standard-receipt') {
  const template = receiptTemplates.find(t => t.templateMeta.id === templateId) || receiptTemplates[0];
  const html = template.buildHTML({ receipt, schoolInfo });

  const printWindow = window.open('', '_blank', 'width=700,height=900');
  if (!printWindow) {
    alert('Please allow pop-ups for this site to print the receipt automatically. The payment has already been saved.');
    return;
  }
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();
}

export default printFeeReceipt;
