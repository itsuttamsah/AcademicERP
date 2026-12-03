import React from 'react';
import { Eye, EyeOff } from 'lucide-react';
import SearchableSelect from '@/components/SearchableSelect';
import TableControls from '@/components/TableControls';
import NepaliDatePicker from '@/components/NepaliDatePicker';
import Button from '@/components/ui/Button';

const NEPALI_MONTHS = [
  { value: 1, label: 'Baishakh' },
  { value: 2, label: 'Jestha' },
  { value: 3, label: 'Ashadh' },
  { value: 4, label: 'Shrawan' },
  { value: 5, label: 'Bhadra' },
  { value: 6, label: 'Ashoj' },
  { value: 7, label: 'Kartik' },
  { value: 8, label: 'Mangsir' },
  { value: 9, label: 'Poush' },
  { value: 10, label: 'Magh' },
  { value: 11, label: 'Falgun' },
  { value: 12, label: 'Chaitra' },
];

function getItemTypeLabel(item, monthLabel) {
  switch (item.code) {
    case 'OPENING':
      return 'OPENING (Previous Balance)';
    case 'PREV_BAL':
      return 'DUE (Unpaid Previous Bill)';
    case 'FEE':
      if (item.one_time) return 'Charge (One Time)';
      return `FEE (${monthLabel})`;
    case 'DISC':
      return 'Discount';
    case 'WAIVER':
      return 'Waiver';
    case 'FINE':
      return 'FINE';
    default:
      return item.code;
  }
}

const cardHeader = {
  background: '#1e293b',
  color: '#fff',
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  fontSize: '12px',
  fontWeight: 700,
  padding: '10px 14px',
};

const cardTh = {
  padding: '10px 12px',
  fontWeight: 700,
  color: '#334155',
  background: '#eaf5f5',
  borderBottom: '1px solid #94a3b8',
  fontSize: '12px',
};

const cardTd = {
  padding: '10px 12px',
  fontSize: '12px',
  color: '#334155',
  borderBottom: '1px solid #cbd5e1',
};

const GenerateDuesTab = ({
  classSections,
  selectedClassId,
  setSelectedClassId,
  selectedMonth,
  setSelectedMonth,
  billDate,
  setBillDate,
  dueDate,
  setDueDate,
  loading,
  handleGeneratePreview,
  previewData,
  entries,
  setEntries,
  searchText,
  setSearchText,
  exportData,
  exportColumns,
  generating,
  handleGenerateBills,
  filteredData,
  selectedStudents,
  setSelectedStudents,
  allSelected,
  handleSelectAll,
  toggleRowExpanded,
  expandedRows,
  formatDec,
  monthLabel,
}) => {
  return (
    <>
      <div className="form-section bill-generate-page__workspace">
        <div className="form-row bill-generate-page__filters" style={{ gap: 15, marginBottom: 1, alignItems: 'flex-end' }}>
          <div className="form-group" style={{ flex: 1.5, marginBottom: 0 }}>
            <label>Class / Section</label>
            <SearchableSelect options={classSections} value={selectedClassId} onChange={setSelectedClassId} placeholder="Select Class" />
          </div>
          <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
            <label>Billing Month</label>
            <SearchableSelect options={NEPALI_MONTHS} value={selectedMonth} onChange={setSelectedMonth} placeholder="Select Month" />
          </div>
          <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
            <label>Bill Date</label>
            <NepaliDatePicker value={billDate} onChange={setBillDate} placeholder="Select Date" style={{ width: '100%' }} />
          </div>
          <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
            <label>Due Date</label>
            <NepaliDatePicker value={dueDate} onChange={setDueDate} placeholder="Select Date" style={{ width: '100%' }} />
          </div>
          <div className="form-group" style={{ flex: 'none', marginBottom: 0 }}>
            <Button type="button" variant="outline" onClick={() => handleGeneratePreview(false, selectedClassId)} disabled={loading} style={{ height: '38px', marginTop: '4px' }}>
              {loading ? 'Loading...' : 'Generate Preview'}
            </Button>
          </div>
        </div>

        {previewData.length > 0 && (
          <div className="bill-generate-page__preview" style={{ marginTop: '2px' }}>
            <TableControls
              showEntries={entries}
              onEntriesChange={setEntries}
              searchValue={searchText}
              onSearchChange={setSearchText}
              data={exportData}
              columns={exportColumns}
              title={`Bills_Preview_${monthLabel}`}
              rightControls={
                <Button type="button" variant="primary" onClick={handleGenerateBills} disabled={generating}>
                  {generating ? 'Generating...' : 'Confirm & Generate Bills'}
                </Button>
              }
            />

            <div className="bill-generate-page__preview-table data-table-wrap" style={{ marginTop: 0 }}>
              <div className="data-table-container" style={{ maxHeight: '600px', overflowY: 'auto' }}>
                <table className="data-table" style={{ width: '100%' }}>
                  <thead>
                    <tr>
                      <th style={{ width: '40px', textAlign: 'center' }}>
                        <input type="checkbox" checked={allSelected} onChange={handleSelectAll} style={{ cursor: 'pointer' }} />
                      </th>
                      <th style={{ width: '50px', textAlign: 'center' }}>View</th>
                      <th style={{ width: '130px', textAlign: 'center' }}>Reg. No.</th>
                      <th style={{ width: '80px', textAlign: 'center' }}>Roll No.</th>
                      <th style={{ width: '130px', textAlign: 'center' }}>Ledger Pana No.</th>
                      <th>Student Name</th>
                      <th style={{ width: '100px', textAlign: 'center' }}>Status</th>
                      <th style={{ width: '120px', textAlign: 'right' }}>Prev. Bal.</th>
                      <th style={{ width: '120px', textAlign: 'right' }}>Current Fee</th>
                      <th style={{ width: '100px', textAlign: 'right' }}>Discount</th>
                      <th style={{ width: '100px', textAlign: 'right' }}>Fine</th>
                      <th style={{ width: '120px', textAlign: 'right' }}>Net Payable</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredData.slice(0, entries === 'all' ? filteredData.length : Number(entries)).map((s, i) => (
                      <React.Fragment key={s.student_id}>
                        <tr style={{ background: i % 2 === 0 ? '#fff' : '#f8fafc' }}>
                          <td style={{ padding: '9px 12px', textAlign: 'center', borderBottom: '1px solid #e2e8f0' }}>
                            <input type="checkbox" checked={selectedStudents[s.student_id] || false}
                                   disabled={!!s.already_billed_via_group}
                                   title={s.already_billed_via_group ? 'Already billed this month via Group Bill Generate — regenerate from that tab instead.' : undefined}
                                   onChange={(e) => setSelectedStudents(prev => ({ ...prev, [s.student_id]: e.target.checked }))}
                                   style={{ cursor: s.already_billed_via_group ? 'not-allowed' : 'pointer' }} />
                          </td>
                          <td style={{ padding: '9px 12px', textAlign: 'center', borderBottom: '1px solid #e2e8f0' }}>
                            <button
                              onClick={() => toggleRowExpanded(s.student_id)}
                              title={expandedRows[s.student_id] ? 'Hide Details' : 'View Breakdown'}
                              style={{
                                background: 'none', border: 'none', cursor: 'pointer', padding: '2px',
                                color: expandedRows[s.student_id] ? 'var(--primary)' : '#94a3b8',
                                transition: 'color 0.15s',
                              }}
                            >
                              {expandedRows[s.student_id] ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                          </td>
                          <td style={{ padding: '9px 12px', textAlign: 'center', color: '#64748b', fontSize: '12px', borderBottom: '1px solid #e2e8f0' }}>{s.registration_no}</td>
                          <td style={{ padding: '9px 12px', textAlign: 'center', color: '#64748b', fontSize: '12px', borderBottom: '1px solid #e2e8f0' }}>{s.roll_no || '-'}</td>
                          <td style={{ padding: '9px 12px', textAlign: 'center', color: '#64748b', fontSize: '12px', borderBottom: '1px solid #e2e8f0' }}>{s.ledger_pana_no || '-'}</td>
                          <td style={{ padding: '9px 12px', fontWeight: 600, color: 'var(--primary-dark)', borderBottom: '1px solid #e2e8f0' }}>
                            {s.student_name}
                          </td>
                          <td style={{ padding: '9px 12px', textAlign: 'center', borderBottom: '1px solid #e2e8f0' }}>
                            {s.already_billed_via_group ? (
                              <span style={{ background: '#fecaca', color: '#991b1b', padding: '2px 8px', borderRadius: '12px', fontSize: '11px', fontWeight: 600 }} title="Billed this month via Group Bill Generate">Billed (Group)</span>
                            ) : s.already_billed ? (
                              <span style={{ background: '#fef08a', color: '#854d0e', padding: '2px 8px', borderRadius: '12px', fontSize: '11px', fontWeight: 600 }}>Already Billed</span>
                            ) : (
                              <span style={{ color: '#94a3b8', fontSize: '11px' }}>Pending</span>
                            )}
                          </td>
                          <td style={{ padding: '9px 12px', textAlign: 'right', color: s.previous_balance > 0 ? '#b91c1c' : '#334155', borderBottom: '1px solid #e2e8f0' }}>{formatDec(s.previous_balance)}</td>
                          <td style={{ padding: '9px 12px', textAlign: 'right', color: '#0f766e', borderBottom: '1px solid #e2e8f0' }}>{formatDec(s.current_fee)}</td>
                          <td style={{ padding: '9px 12px', textAlign: 'right', color: s.discount_amount > 0 ? '#16a34a' : '#334155', borderBottom: '1px solid #e2e8f0' }}>{formatDec(s.discount_amount)}</td>
                          <td style={{ padding: '9px 12px', textAlign: 'right', color: s.fine_amount > 0 ? '#ea580c' : '#334155', borderBottom: '1px solid #e2e8f0' }}>{formatDec(s.fine_amount)}</td>
                          <td style={{ padding: '9px 12px', textAlign: 'right', fontWeight: 700, fontSize: '14px', color: '#0f172a', borderBottom: '1px solid #e2e8f0' }}>{formatDec(s.net_payable)}</td>
                        </tr>
                        {expandedRows[s.student_id] && (
                          <tr>
                            <td colSpan="12" style={{ padding: '16px 20px 24px 60px', background: '#f1f5f9', borderBottom: '2px solid #cbd5e1' }}>
                              <div style={{ maxWidth: '800px', borderRadius: '4px', overflow: 'hidden', border: '1px solid #94a3b8' }}>
                                <div style={cardHeader}>
                                  <span>Balance Record</span>
                                  <span>Upto {monthLabel}, {billDate ? billDate.split('-')[0] : ''}</span>
                                  <span>Generated on: {billDate || '—'}</span>
                                </div>
                                <table style={{ width: '100%', borderCollapse: 'collapse', background: '#fff' }}>
                                  <thead>
                                    <tr>
                                      <th style={{ ...cardTh, width: '35%' }}>Item Description</th>
                                      <th style={{ ...cardTh, width: '40%' }}>Type</th>
                                      <th style={{ ...cardTh, width: '25%', textAlign: 'right' }}>Amount</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {s.fee_breakdown && s.fee_breakdown.map((item, idx) => {
                                      const typeLabel = getItemTypeLabel(item, monthLabel);
                                      return (
                                        <tr key={idx} style={{ background: idx % 2 === 0 ? '#eaf5f5' : '#dff0f0' }}>
                                          <td style={cardTd}>
                                            {item.description}
                                            {item.waived && <span style={{ marginLeft: 6, color: '#16a34a', fontSize: '12px' }}>(Waived)</span>}
                                            {item.override_reason && <span style={{ marginLeft: 6, color: '#64748b', fontSize: '12px', fontStyle: 'italic' }}>— {item.override_reason}</span>}
                                          </td>
                                          <td style={{ ...cardTd, fontStyle: item.one_time ? 'italic' : 'normal' }}>{typeLabel}</td>
                                          <td style={{ ...cardTd, textAlign: 'right', fontWeight: 500 }}>{formatDec(item.amount)}</td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                  <tfoot>
                                    <tr style={{ background: '#f1f5f9' }}>
                                      <td colSpan="2" style={{ ...cardTd, textAlign: 'right', fontWeight: 700, borderTop: '2px solid #94a3b8', borderBottom: 'none' }}>Net Payable</td>
                                      <td style={{ ...cardTd, textAlign: 'right', fontWeight: 800, fontSize: '15px', borderTop: '2px solid #94a3b8', borderBottom: 'none', color: '#0f172a' }}>{formatDec(s.net_payable)}</td>
                                    </tr>
                                  </tfoot>
                                </table>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {previewData.length === 0 && !loading && (
          <div className="bill-generate-page__empty" style={{ textAlign: 'center', padding: '60px 20px', color: '#94a3b8', border: '1px dashed #cbd5e1', borderRadius: '8px', marginTop: '20px' }}>
            <div style={{ fontSize: '16px', fontWeight: 600, color: '#64748b', marginBottom: '8px' }}>No Bill Preview Available</div>
            <div style={{ fontSize: '14px' }}>Select Class, Month, and Dates, then click "Generate Preview"</div>
          </div>
        )}
      </div>
    </>
  );
};

export default GenerateDuesTab;