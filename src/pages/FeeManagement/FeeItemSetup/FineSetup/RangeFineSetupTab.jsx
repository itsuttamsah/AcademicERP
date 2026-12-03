import React, { useState, useEffect } from 'react';
import AlertModal from '@/components/AlertModal';
import './RangeFineSetup.css';
import Button, { TableDeleteButton } from '@/components/ui/Button';
import { apiClient } from '@/utils/apiClient';

const selectStyle = {
  height: '34px',
  padding: '0 8px',
  borderRadius: '4px',
  border: '1px solid #cbd5e1',
  fontSize: '12px',
  background: '#fff',
  color: '#334155',
  width: '100%',
  cursor: 'pointer',
  outline: 'none',
};

const numInputStyle = {
  width: '100%',
  padding: '7px 10px',
  borderRadius: '4px',
  border: '1px solid #e2e8f0',
  textAlign: 'right',
  fontSize: '13px',
  background: '#fff',
};

const CLASS_ORDER = [
  'Play Group', 'Nursery', 'L.K.G', 'LKG', 'U.K.G', 'UKG',
  'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6',
  'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12',
];

const RangeFineSetupTab = () => {
  const [isActiveRangeFine, setIsActiveRangeFine] = useState(false);
  const [settingsList, setSettingsList] = useState([]);
  const [fineMasters, setFineMasters] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Global header dropdowns
  const [conditionType, setConditionType] = useState('Fine Skip Days');
  const [fineBasis, setFineBasis] = useState('Amount');
  const [fineFrequency, setFineFrequency] = useState('Each Month');
  const [rebateBasis, setRebateBasis] = useState('Amount');
  const [rebateFrequency, setRebateFrequency] = useState('Each Month');

  const isFineSkipDays = conditionType === 'Fine Skip Days';

  // Range modal
  const [modalOpen, setModalOpen] = useState(false);
  const [modalClassIndex, setModalClassIndex] = useState(null);
  const [modalRanges, setModalRanges] = useState([]);

  // Alerts
  const [alertModal, setAlertModal] = useState({ show: false, type: 'success', title: '', message: '' });
  const showAlert = (type, title, message) => setAlertModal({ show: true, type, title, message });
  const closeAlert = () => setAlertModal((prev) => ({ ...prev, show: false }));

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [g, rangeData, masters] = await Promise.all([
        apiClient.get('/api/fee-fines/global-settings').catch(() => null),
        apiClient.get('/api/fee-fines/range-settings').catch(() => []),
        apiClient.get('/api/fee-fines/master').catch(() => []),
      ]);

      if (masters) {
        setFineMasters((Array.isArray(masters) ? masters : []).filter(master => master.is_active));
      }

      if (g) {
        setIsActiveRangeFine(g.active_range_fine === 'true');
        if (g.condition_type) setConditionType(g.condition_type);
        if (g.fine_basis) setFineBasis(g.fine_basis);
        if (g.fine_frequency) setFineFrequency(g.fine_frequency);
        if (g.rebate_basis) setRebateBasis(g.rebate_basis);
        if (g.rebate_frequency) setRebateFrequency(g.rebate_frequency);
      }

      if (rangeData) {
        const sorted = (Array.isArray(rangeData) ? rangeData : []).sort((a, b) => {
          const ai = CLASS_ORDER.indexOf(a.class_name);
          const bi = CLASS_ORDER.indexOf(b.class_name);
          return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
        });
        setSettingsList(sorted);
      }
    } catch {
      showAlert('danger', 'Error', 'Failed to fetch settings.');
    } finally {
      setLoading(false);
    }
  };

  const handleFieldChange = (index, field, value) => {
    setSettingsList(prev => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  const openRangeModal = (index) => {
    setModalClassIndex(index);
    setModalRanges((settingsList[index].ranges || []).map(r => ({ ...r })));
    setModalOpen(true);
  };

  const addRangeRow = () => setModalRanges(prev => [...prev, { days_from: '', days_to: '', amount: '' }]);
  const removeRangeRow = (i) => setModalRanges(prev => prev.filter((_, idx) => idx !== i));
  const handleRangeFieldChange = (i, field, value) => {
    setModalRanges(prev => {
      const copy = [...prev];
      copy[i] = { ...copy[i], [field]: value };
      return copy;
    });
  };

  const saveModalRanges = () => {
    for (const r of modalRanges) {
      if (r.days_from === '' || r.days_to === '' || r.amount === '') {
        showAlert('danger', 'Validation Error', 'All fields in every range row must be filled in.');
        return;
      }
      if (Number(r.days_from) > Number(r.days_to)) {
        showAlert('danger', 'Validation Error', '"Days From" cannot be greater than "Days To".');
        return;
      }
    }
    setSettingsList(prev => {
      const copy = [...prev];
      copy[modalClassIndex] = { ...copy[modalClassIndex], ranges: modalRanges };
      return copy;
    });
    setModalOpen(false);
  };

  const handleSaveAll = async () => {
    setSaving(true);
    try {
      await Promise.all([
        apiClient.post('/api/fee-fines/global-settings', {
          active_range_fine: String(isActiveRangeFine),
          condition_type: conditionType,
          fine_basis: fineBasis,
          fine_frequency: fineFrequency,
          rebate_basis: rebateBasis,
          rebate_frequency: rebateFrequency,
        }),
        apiClient.post('/api/fee-fines/range-settings', { settings: settingsList }),
      ]);

      showAlert('success', 'Saved!', 'Range wise fine settings saved successfully.');
      fetchData();
    } catch (err) {
      showAlert('danger', 'Error', err.message || 'Failed to save.');
    } finally {
      setSaving(false);
    }
  };

  const thBase = {
    padding: '10px 12px',
    fontWeight: 600,
    fontSize: '11px',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    color: '#475569',
    background: '#f8fafc',
    borderBottom: '1px solid #e2e8f0',
    borderRight: '1px solid #e2e8f0',
    textAlign: 'center',
    whiteSpace: 'nowrap',
  };

  const tdBase = {
    padding: '8px 10px',
    borderBottom: '1px solid #f1f5f9',
    borderRight: '1px solid #f1f5f9',
    verticalAlign: 'middle',
    fontSize: '13px',
  };

  return (
    <>
      <AlertModal
        show={alertModal.show} type={alertModal.type}
        title={alertModal.title} message={alertModal.message}
        onClose={closeAlert}
      />

      {/* ── Range Modal ──────────────────────────────────────────────── */}
      {modalOpen && (
        <div className="range-fine-modal" style={{
          position: 'fixed', inset: 0,
          background: 'rgba(15,23,42,0.45)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 9999, padding: '16px',
        }}>
          <div className="range-fine-modal__panel" style={{
            background: '#fff', width: '100%', maxWidth: '580px',
            borderRadius: '10px', boxShadow: '0 20px 60px rgba(0,0,0,0.18)',
            overflow: 'hidden',
          }}>
            {/* Modal header */}
            <div className="range-fine-modal__header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 20px', borderBottom: '1px solid #e2e8f0', background: '#f8fafc' }}>
              <div>
                <p style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: '#1e293b' }}>Fine Day Ranges</p>
                <span style={{ fontSize: '12px', color: 'var(--primary)', fontWeight: 500 }}>
                  {settingsList[modalClassIndex]?.class_name}
                </span>
              </div>
              <button className="range-fine-modal__close" type="button" onClick={() => setModalOpen(false)} aria-label="Close fine day ranges"
                style={{ border: 'none', background: 'none', fontSize: '22px', color: '#94a3b8', cursor: 'pointer', lineHeight: 1 }}>
                &times;
              </button>
            </div>

            {/* Modal body */}
            <div className="range-fine-modal__body" style={{ padding: '20px', maxHeight: '320px', overflowY: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    {['S.No.', 'Days From', 'Days To', 'Amount (Rs.)', 'Action'].map(h => (
                      <th key={h} style={{ ...thBase, background: '#f1f5f9' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {modalRanges.length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ textAlign: 'center', padding: '28px', color: '#94a3b8', fontStyle: 'italic', fontSize: '13px' }}>
                        No ranges configured. Click "+ Add Row" to begin.
                      </td>
                    </tr>
                  ) : modalRanges.map((r, i) => (
                    <tr key={i} style={{ background: i % 2 === 0 ? '#fff' : '#f8fafc' }}>
                      <td style={{ ...tdBase, textAlign: 'center', fontWeight: 500, color: '#64748b', width: '50px' }}>{i + 1}</td>
                      <td style={tdBase}>
                        <input type="number" value={r.days_from} min="0" placeholder="1"
                          onChange={(e) => handleRangeFieldChange(i, 'days_from', e.target.value)}
                          style={{ ...numInputStyle, textAlign: 'center' }}
                        />
                      </td>
                      <td style={tdBase}>
                        <input type="number" value={r.days_to} min="0" placeholder="5"
                          onChange={(e) => handleRangeFieldChange(i, 'days_to', e.target.value)}
                          style={{ ...numInputStyle, textAlign: 'center' }}
                        />
                      </td>
                      <td style={tdBase}>
                        <input type="number" value={r.amount} min="0" placeholder="0"
                          onChange={(e) => handleRangeFieldChange(i, 'amount', e.target.value)}
                          style={numInputStyle}
                        />
                      </td>
                      <td style={{ ...tdBase, textAlign: 'center', width: '60px' }}>
                        <div className="tbl-action-btns" style={{ justifyContent: 'center' }}>
                          <TableDeleteButton onClick={() => removeRangeRow(i)} title="Remove row" />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="range-fine-modal__add" style={{ marginTop: '12px' }}>
                <Button type="button" variant="outline" onClick={addRangeRow} style={{ fontSize: '13px' }}>
                  + Add Row
                </Button>
              </div>
            </div>

            {/* Modal footer */}
            <div className="range-fine-modal__footer" style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', padding: '14px 20px', borderTop: '1px solid #e2e8f0', background: '#f8fafc' }}>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
              <button type="button" className="btn btn-success" onClick={saveModalRanges}>Save Ranges</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Main Panel ─────────────────────────────────────────────── */}
      <div className="form-section range-fine-setup">

        {/* Top bar */}
        <div className="range-fine-setup__toolbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
          <div className="range-fine-setup__heading">
            <div>
              <h2>Range Fine Rules</h2>
              <p>Apply escalating late fees based on overdue days for each class.</p>
            </div>
            <span className={`range-fine-setup__status${isActiveRangeFine ? ' is-active' : ''}`}>
              <span aria-hidden="true" />
              {isActiveRangeFine ? 'Active' : 'Inactive'}
            </span>
          </div>
          <label className="range-fine-setup__toggle" style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', userSelect: 'none' }}>
            <input type="checkbox" checked={isActiveRangeFine}
              onChange={(e) => setIsActiveRangeFine(e.target.checked)}
              style={{ width: '16px', height: '16px', accentColor: 'var(--primary)' }}
            />
            <span>Enable automatic range fines</span>
          </label>
          <button type="button" className="btn btn-primary range-fine-setup__save" onClick={handleSaveAll} disabled={saving || loading}>
            {saving ? 'Saving…' : 'Save Settings'}
          </button>
        </div>

        {/* Table */}
        <div className="range-fine-setup__table data-table-wrap" style={{ marginTop: 0 }}>
          <div className="data-table-container" style={{ overflowX: 'auto' }}>
            <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: isFineSkipDays ? '1060px' : '800px' }}>

              {/* ── Group header row ── */}
              <thead>
                <tr>
                  <th rowSpan={2} style={{ ...thBase, width: '55px', verticalAlign: 'middle', textAlign: 'center', borderRight: '1px solid #e2e8f0' }}>S.No.</th>
                  <th rowSpan={2} style={{ ...thBase, minWidth: '120px', textAlign: 'left', verticalAlign: 'middle', borderRight: '2px solid #e2e8f0' }}>Class Wise</th>
                  <th rowSpan={2} style={{ ...thBase, minWidth: '180px', verticalAlign: 'middle', borderRight: '2px solid #e2e8f0' }}>Fine Master</th>
                  <th style={{ ...thBase, width: '160px', borderRight: '2px solid #e2e8f0' }}>Condition As Per</th>
                  <th colSpan={isFineSkipDays ? 2 : 1} style={{ ...thBase, color: '#1d4ed8', background: '#eff6ff', borderRight: '2px solid #e2e8f0' }}>
                    Fine on the basis of
                  </th>
                  {isFineSkipDays && (
                    <th style={{ ...thBase, color: '#166534', background: '#f0fdf4', borderRight: '1px solid #e2e8f0' }}>
                      Rebate on the basis of
                    </th>
                  )}
                </tr>

                {/* ── Global control dropdowns row ── */}
                <tr>
                  {/* Condition dropdown */}
                  <td style={{ ...thBase, borderRight: '2px solid #e2e8f0', padding: '6px 8px', background: '#fff' }}>
                    <select value={conditionType} onChange={(e) => setConditionType(e.target.value)} style={selectStyle}>
                      <option value="Fine Skip Days">Fine Skip Days</option>
                      <option value="Minimum Dues">Minimum Dues</option>
                    </select>
                  </td>

                  {/* Fine Basis + Freq */}
                  <td style={{ ...thBase, padding: '6px 8px', background: '#f5f9ff', borderRight: '1px solid #e2e8f0' }}>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <select value={fineBasis} onChange={(e) => setFineBasis(e.target.value)} style={selectStyle}>
                        <option value="Amount">Amount</option>
                        <option value="Percentage">Percentage</option>
                      </select>
                      <select value={fineFrequency} onChange={(e) => setFineFrequency(e.target.value)} style={selectStyle}>
                        <option value="Each Month">Each Month</option>
                        <option value="One Time">One Time</option>
                      </select>
                    </div>
                  </td>

                  {/* Fine Value + Range label (only Fine Skip Days) OR empty header for Minimum Dues fine value */}
                  {isFineSkipDays && (
                    <td style={{ ...thBase, padding: '6px 10px', background: '#f5f9ff', borderRight: '2px solid #e2e8f0', color: '#94a3b8', fontStyle: 'italic', fontSize: '10px' }}>
                      Value &amp; Range
                    </td>
                  )}

                  {/* Rebate (only Fine Skip Days) */}
                  {isFineSkipDays && (
                    <td style={{ ...thBase, padding: '6px 8px', background: '#f5fef5', borderRight: '1px solid #e2e8f0' }}>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <select value={rebateBasis} onChange={(e) => setRebateBasis(e.target.value)} style={selectStyle}>
                          <option value="Amount">Amount</option>
                          <option value="Percentage">Percentage</option>
                        </select>
                        <select value={rebateFrequency} onChange={(e) => setRebateFrequency(e.target.value)} style={selectStyle}>
                          <option value="Each Month">Each Month</option>
                          <option value="One Time">One Time</option>
                        </select>
                      </div>
                    </td>
                  )}
                </tr>
              </thead>

              {/* ── Data rows ── */}
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={isFineSkipDays ? 7 : 5} style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                      Loading setup…
                    </td>
                  </tr>
                ) : settingsList.length === 0 ? (
                  <tr>
                    <td colSpan={isFineSkipDays ? 7 : 5} style={{ textAlign: 'center', padding: '40px', color: '#94a3b8', fontStyle: 'italic' }}>
                      No classes found.
                    </td>
                  </tr>
                ) : settingsList.map((row, index) => (
                  <tr key={row.class_id} style={{ background: index % 2 === 0 ? '#fff' : '#f8fafc' }}>

                    {/* S.No */}
                    <td style={{ ...tdBase, textAlign: 'center', color: '#64748b', fontWeight: 500, width: '55px', borderRight: '1px solid #e2e8f0' }}>
                      {index + 1}
                    </td>

                    {/* Class name */}
                    <td style={{ ...tdBase, fontWeight: 600, color: 'var(--primary-dark)', borderRight: '2px solid #e2e8f0' }}>
                      {row.class_name}
                    </td>

                    <td style={{ ...tdBase, borderRight: '2px solid #e2e8f0' }}>
                      <select value={row.fine_id || ''}
                        onChange={(e) => handleFieldChange(index, 'fine_id', e.target.value || null)}
                        style={selectStyle}>
                        <option value="">Select fine master</option>
                        {fineMasters.map(master => (
                          <option key={master.id} value={master.id}>{master.name}</option>
                        ))}
                      </select>
                    </td>

                    {/* Condition value (skip days / minimum dues) */}
                    <td style={{ ...tdBase, width: '160px', borderRight: '2px solid #e2e8f0' }}>
                      <input type="number" value={row.skip_days} min="0" placeholder="0"
                        onChange={(e) => handleFieldChange(index, 'skip_days', e.target.value)}
                        style={numInputStyle}
                      />
                    </td>

                    {/* Fine value */}
                    <td style={{ ...tdBase, borderRight: isFineSkipDays ? '1px solid #e2e8f0' : '1px solid #e2e8f0' }}>
                      <input type="number" value={row.fine_value} min="0" placeholder="0"
                        onChange={(e) => handleFieldChange(index, 'fine_value', e.target.value)}
                        style={numInputStyle}
                      />
                    </td>

                    {/* Range button + Rebate (Fine Skip Days only) */}
                    {isFineSkipDays && (
                      <>
                        <td style={{ ...tdBase, textAlign: 'center', width: '110px', borderRight: '2px solid #e2e8f0' }}>
                          <button
                            type="button"
                            className="btn btn-success"
                            onClick={() => openRangeModal(index)}
                            style={{ padding: '5px 14px', fontSize: '12px', fontWeight: 600 }}
                          >
                            Range{row.ranges?.length > 0 ? ` (${row.ranges.length})` : ''}
                          </button>
                        </td>
                        <td style={{ ...tdBase, borderRight: '1px solid #e2e8f0' }}>
                          <input type="number" value={row.rebate_value} min="0" placeholder="0"
                            onChange={(e) => handleFieldChange(index, 'rebate_value', e.target.value)}
                            style={numInputStyle}
                          />
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
};

export default RangeFineSetupTab;
