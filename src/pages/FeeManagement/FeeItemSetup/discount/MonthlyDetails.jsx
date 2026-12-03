import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import Button from '@/components/ui/Button';

const MONTHS = [
  'Baishakh', 'Jestha', 'Ashadh', 'Shrawan', 'Bhadau', 'Ashwin',
  'Kartik', 'Mangsir', 'Poush', 'Magh', 'Falgun', 'Chaitra'
];

const monthIndex = value => {
  if (typeof value === 'number') return value >= 1 && value <= 12 ? value - 1 : -1;
  const normalized = String(value || '').trim().toLowerCase();
  return MONTHS.findIndex(month => month.toLowerCase() === normalized);
};

const MonthlyDetails = ({ open, feeItem, selectedMonths = [], onSave, onClose }) => {
  const [checkedMonths, setCheckedMonths] = useState(selectedMonths);

  const allowedMonths = useMemo(() => {
    if (!feeItem) return [];
    if (feeItem.all_months) return MONTHS;
    const configuredMonths = Array.isArray(feeItem.selected_months) ? feeItem.selected_months : [];
    return configuredMonths.map(month => MONTHS[monthIndex(month)]).filter(Boolean);
  }, [feeItem]);

  const isRestricted = Boolean(feeItem?.one_time) || !feeItem?.all_months;

  useEffect(() => {
    const allowed = new Set(allowedMonths);
    setCheckedMonths(selectedMonths.filter(month => allowed.has(month)));
  }, [allowedMonths, selectedMonths]);

  if (!open) return null;

  const toggleMonth = month => {
    if (!allowedMonths.includes(month)) return;
    setCheckedMonths(previous => previous.includes(month)
      ? previous.filter(item => item !== month)
      : [...previous, month]);
  };

  const handleSave = () => {
    onSave(checkedMonths);
    onClose();
  };

  return <div className="monthly-details-backdrop" role="presentation">
    <section className="monthly-details-modal" role="dialog" aria-modal="true" aria-labelledby="monthly-details-title">
      <header className="monthly-details-header">
        <h2 id="monthly-details-title">Month Details</h2>
        <button type="button" className="monthly-details-close" onClick={onClose} aria-label="Close month details"><X size={20} /></button>
      </header>
      <div className="monthly-details-body">
        <div className="monthly-details-meta">
          <strong>{feeItem?.fee_head_name || 'Fee Item'}</strong>
          {feeItem && feeItem.class_amount !== undefined && <span>Charge: {Number(feeItem.class_amount || 0).toLocaleString()}</span>}
          {feeItem?.one_time && <span>One-time applicable</span>}
        </div>
        {!feeItem ? <div className="monthly-details-empty">Select a Fee Item first.</div> : !allowedMonths.length ? <div className="monthly-details-empty">No applicable months are configured for this Fee Item.</div> : <div className="monthly-details-grid">{MONTHS.map(month => <label key={month} className={`monthly-details-month${allowedMonths.includes(month) ? '' : ' is-disabled'}`}><input type="checkbox" checked={checkedMonths.includes(month)} disabled={!allowedMonths.includes(month)} onChange={() => toggleMonth(month)} /><span>{month}</span></label>)}</div>}
      </div>
      <footer className="monthly-details-footer"><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="button" variant="primary" onClick={handleSave} disabled={!feeItem || !allowedMonths.length}>Save</Button></footer>
    </section>
  </div>;
};

export default MonthlyDetails;
