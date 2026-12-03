import React from 'react';
import { X } from 'lucide-react';
import Button from '@/components/ui/Button';
import './ManualBilling.css';

// Read-only "view" popup for a single manual bill
const ManualBillingViewModal = ({ bill, onClose }) => {
  if (!bill) return null;

  const fmt = (n) => Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div className="mb-view-modal-backdrop" onClick={onClose}>
      <div className="mb-view-modal-content" onClick={e => e.stopPropagation()}>
        <div className="mb-view-modal-header">
          <h3>Manual Billing</h3>
          <button className="mb-view-modal-close" onClick={onClose} title="Close"><X size={20} /></button>
        </div>

        <div className="mb-view-modal-meta-row">
          <div><span className="mb-view-label">Bill.No :</span> <strong>{bill.bill_no || '—'}</strong></div>
          <div><span className="mb-view-label">Student Name :</span> <strong>{bill.is_other ? bill.other_name : (bill.student_name || '—')}</strong></div>
          <div><span className="mb-view-label">Redg.No. :</span> <strong>{bill.registration_no || '—'}</strong></div>
          <div><span className="mb-view-label">Roll No. :</span> <strong>{bill.roll_no || '—'}</strong></div>
          <div><span className="mb-view-label">Class/Sec :</span> <strong>{bill.is_other ? bill.other_class_sec : (bill.class_name ? `${bill.class_name}${bill.section_name ? '-' + bill.section_name : ''}` : '—')}</strong></div>
          <div><span className="mb-view-label">Date :</span> <strong>{bill.bill_date || '—'}</strong></div>
        </div>

        <div className="mb-view-modal-meta-row">
          <div><span className="mb-view-label">Billing Type :</span> <strong>{bill.billing_type || '—'}</strong></div>
          {bill.for_month && (
            <div><span className="mb-view-label">For Month :</span> <strong>{bill.for_month}</strong></div>
          )}
          <div><span className="mb-view-label">Total Amount:</span> <strong>{fmt(bill.total_amount)}</strong></div>
        </div>

        <div className="mb-table-wrapper">
          <table className="mb-table">
            <thead>
              <tr>
                <th>S.NO</th>
                <th>FEE ITEM</th>
                <th>QTY.</th>
                <th>RATE</th>
                <th>DIS. %</th>
                <th>DIS.AMT.</th>
                <th>TAX RATE</th>
                <th>TAX AMT.</th>
                <th>RECEIVABLE AMOUNT</th>
              </tr>
            </thead>
            <tbody>
              {(bill.items || []).map((item, idx) => (
                <tr key={idx}>
                  <td className="mb-td-center">{idx + 1}</td>
                  <td className="mb-td-left">{item.fee_name || '—'}</td>
                  <td className="mb-td-center">{Number(item.qty || 0).toFixed(2)}</td>
                  <td className="mb-td-right">{fmt(item.rate)}</td>
                  <td className="mb-td-center">{Number(item.dis_percent || 0).toFixed(2)}</td>
                  <td className="mb-td-right">{fmt(item.dis_amt)}</td>
                  <td className="mb-td-center">{item.tax_rate || 0}</td>
                  <td className="mb-td-center">{item.tax_amt || 0}</td>
                  <td className="mb-td-right">{fmt(item.receivable)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={8} className="mb-total-label">TOTAL :-</td>
                <td className="mb-td-right mb-total-val">{fmt(bill.total_amount)}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="mb-remarks-group">
          <label>Remarks</label>
          <input type="text" value={bill.remarks || ''} readOnly className="mb-readonly" />
        </div>

        <div className="mb-view-modal-actions">
          <Button variant="primary" onClick={onClose}>Close</Button>
        </div>
      </div>
    </div>
  );
};

export default ManualBillingViewModal;
