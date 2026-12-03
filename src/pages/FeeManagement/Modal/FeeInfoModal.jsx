import React, { useState, useEffect } from 'react';
import './FeeInfoModal.css';

const FeeInfoModal = ({
  student,
  totalOutstandingAll,
  totalPaidTillDate,
  allBills,
  allCharges,
  allDiscounts,
  allReceiptsFull,
  monthNamesList,
  onClose,
  rows,
  sibs,
  familyMode,
  familyContext,
}) => {
  const [activeTab, setActiveTab] = useState(familyMode ? 'family' : 'outstanding');

  useEffect(() => {
    if (familyMode && !['family', 'outstanding', 'bills', 'charges', 'discounts', 'receipts'].includes(activeTab)) {
      setActiveTab('family');
    }
  }, [familyMode, activeTab]);

  const summary = familyMode && familyContext?.summary ? familyContext.summary : null;
  const familyMembers = familyMode && familyContext?.familyMembers ? familyContext.familyMembers : [];

  return (
    <div className="fee-info-modal-backdrop" onClick={onClose}>
      <div className="fee-info-modal-content" onClick={e => e.stopPropagation()}>
        <button className="fee-info-modal-close" onClick={onClose} title="Close">&times;</button>
        <h3 className="fee-info-modal-title">{familyMode ? 'Family Fee Details' : 'Fee Details'} — {student?.first_name || ''} {student?.last_name || ''}</h3>
        <div className="fee-info-modal-meta">
          <span>Class-Sec: <strong>{student?.class_name || 'N/A'}{student?.section_name ? `-${student?.section_name}` : ''}</strong></span>
          <span>Regd. No.: <strong>{student?.registration_no || student?.id || 'N/A'}</strong></span>
        </div>

        <div className="fee-info-stat-grid">
          <div className="fee-info-stat">
            <span className="fee-info-stat-label">{familyMode ? 'Family Outstanding' : 'Total Outstanding'}</span>
            <span className="fee-info-stat-val red">{(summary?.totalOutstandingAll ?? totalOutstandingAll).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
          <div className="fee-info-stat">
            <span className="fee-info-stat-label">{familyMode ? 'Family Paid Till Date' : 'Total Paid Till Date'}</span>
            <span className="fee-info-stat-val green">{(summary?.totalPaidTillDate ?? totalPaidTillDate).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
          <div className="fee-info-stat">
            <span className="fee-info-stat-label">{familyMode ? 'Family Bills' : 'Total Bills Generated'}</span>
            <span className="fee-info-stat-val">{familyMode ? (summary?.totalBillsGenerated ?? allBills.length) : allBills.length}</span>
          </div>
          <div className="fee-info-stat">
            <span className="fee-info-stat-label">{familyMode ? 'Family Receipts' : 'Total Receipts Issued'}</span>
            <span className="fee-info-stat-val">{familyMode ? (summary?.totalReceiptsIssued ?? allReceiptsFull.length) : allReceiptsFull.length}</span>
          </div>
        </div>

        <div className="fee-info-tab-bar">
          <button type="button" className={`fee-info-tab-button${activeTab === 'outstanding' ? ' active' : ''}`} onClick={() => setActiveTab('outstanding')}>
            Current Outstanding
          </button>
          {familyMode && (
            <button type="button" className={`fee-info-tab-button${activeTab === 'family' ? ' active' : ''}`} onClick={() => setActiveTab('family')}>
              Family Member Breakdown
            </button>
          )}
          <button type="button" className={`fee-info-tab-button${activeTab === 'bills' ? ' active' : ''}`} onClick={() => setActiveTab('bills')}>
            Bills Generated
          </button>
          <button type="button" className={`fee-info-tab-button${activeTab === 'charges' ? ' active' : ''}`} onClick={() => setActiveTab('charges')}>
            All Charges
          </button>
          <button type="button" className={`fee-info-tab-button${activeTab === 'discounts' ? ' active' : ''}`} onClick={() => setActiveTab('discounts')}>
            Discounts Given
          </button>
          <button type="button" className={`fee-info-tab-button${activeTab === 'receipts' ? ' active' : ''}`} onClick={() => setActiveTab('receipts')}>
            Receipt / Payment History
          </button>
        </div>

        <div className="fee-info-tab-panel">
          {activeTab === 'outstanding' && (
            <>
              <div className="fee-info-table-title">Current Outstanding (by item)</div>
              {rows.filter(r => !r.isCustom).length > 0 ? (
                <table className="fee-info-table mb-16">
                  <thead>
                    <tr>
                      <th>Fee Item</th>
                      <th>Previous Dues</th>
                      <th>Current Dues</th>
                      <th>Total Dues</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.filter(r => !r.isCustom).map(r => {
                      const p = Number(r.previous_dues || 0);
                      const c = Number(r.current_dues || 0) + Number(r.projected_dues || 0);
                      return (
                        <tr key={r.id}>
                          <td className="fee-info-item-name">{r.item_name}</td>
                          <td>{p.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          <td>{c.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          <td>{(p + c).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                <div className="no-receipts-msg mb-16">No outstanding fee items.</div>
              )}
            </>
          )}

          {activeTab === 'family' && familyMode && (
            <>
              <div className="fee-info-table-title">Family Member Breakdown</div>
              {familyMembers.length > 0 ? familyMembers.map((member, index) => {
                const m = member.student || {};
                return (
                  <div key={m.id || index} style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '10px 12px', marginBottom: '10px', background: '#f8fafc' }}>
                    <div style={{ fontWeight: 700, color: '#0f172a', marginBottom: '4px' }}>
                      {m.first_name || ''} {m.last_name || ''}
                      <span style={{ color: '#64748b', fontWeight: 600, marginLeft: '6px' }}>
                        ({m.registration_no || m.id || 'N/A'})
                      </span>
                    </div>
                    <div style={{ fontSize: '12px', color: '#475569', marginBottom: '8px' }}>
                      {m.class_name || 'N/A'}{m.section_name ? `-${m.section_name}` : ''}
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px', marginBottom: '8px' }}>
                      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '7px' }}>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>Outstanding</div>
                        <div style={{ fontWeight: 700, color: '#dc2626' }}>{Number(member.totalOutstanding || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                      </div>
                      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '7px' }}>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>Bills</div>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>{member.billCount || 0}</div>
                      </div>
                      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '7px' }}>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>Receipts</div>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>{member.receiptCount || 0}</div>
                      </div>
                    </div>
                    <div style={{ fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>Charge Breakdown</div>
                    {member.outstandingItems && member.outstandingItems.length > 0 ? (
                      <ul style={{ margin: '0 0 0 16px', padding: 0, color: '#334155' }}>
                        {member.outstandingItems.map((item, itemIndex) => (
                          <li key={`${m.id || index}-${itemIndex}`} style={{ marginBottom: '4px' }}>
                            <span style={{ fontWeight: 600 }}>{item.item_name}</span>: {Number(item.amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <div style={{ fontSize: '12px', color: '#64748b' }}>No outstanding charges recorded.</div>
                    )}
                  </div>
                );
              }) : (
                <div className="no-receipts-msg">No family member data found.</div>
              )}
            </>
          )}

          {activeTab === 'bills' && (
            <>
              <div className="fee-info-table-title">Bills Generated ({allBills.length})</div>
              {allBills.length > 0 ? (
                <div className="fee-info-scroll-table">
                  <table className="fee-info-table">
                    <thead>
                      <tr>
                        <th>Bill No.</th>
                        <th>Month</th>
                        <th>Bill Date</th>
                        <th>Discount</th>
                        <th>Fine</th>
                        <th>Net Payable</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allBills.map(b => (
                        <tr key={b.id}>
                          <td className="fee-info-item-name">{b.bill_no}</td>
                          <td className="fee-info-item-name">{monthNamesList[b.billing_month - 1] || `Month ${b.billing_month}`}</td>
                          <td className="fee-info-item-name">{b.bill_date ? String(b.bill_date).split('T')[0] : '—'}</td>
                          <td>{Number(b.discount_amount || 0) > 0 ? Number(b.discount_amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—'}</td>
                          <td>{Number(b.fine_amount || 0) > 0 ? Number(b.fine_amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—'}</td>
                          <td>{Number(b.net_payable || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="no-receipts-msg">No bills generated yet.</div>
              )}
            </>
          )}

          {activeTab === 'charges' && (
            <>
              <div className="fee-info-table-title">All Charges — What & When ({allCharges.length})</div>
              {allCharges.length > 0 ? (
                <div className="fee-info-scroll-table">
                  <table className="fee-info-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Charged For</th>
                        <th>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allCharges.map(d => (
                        <tr key={d.id}>
                          <td className="fee-info-item-name">{d.date ? String(d.date).split('T')[0] : '—'}</td>
                          <td className="fee-info-item-name">{d.particulars}</td>
                          <td>{Number(d.amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="no-receipts-msg">No charges recorded yet.</div>
              )}
            </>
          )}

          {activeTab === 'discounts' && (
            <>
              <div className="fee-info-table-title">Discounts Given ({allDiscounts.length})</div>
              {allDiscounts.length > 0 ? (
                <div className="fee-info-scroll-table">
                  <table className="fee-info-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Applied To</th>
                        <th>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allDiscounts.map(d => (
                        <tr key={d.id}>
                          <td className="fee-info-item-name">{d.date ? String(d.date).split('T')[0] : '—'}</td>
                          <td className="fee-info-item-name">{d.particulars}</td>
                          <td>{Number(d.amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="no-receipts-msg">No discounts applied.</div>
              )}
            </>
          )}

          {activeTab === 'receipts' && (
            <>
              <div className="fee-info-table-title">Receipt / Payment History ({allReceiptsFull.length})</div>
              {allReceiptsFull.length > 0 ? (
                <div className="fee-info-scroll-table">
                  <table className="fee-info-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Receipt No.</th>
                        <th>Amount</th>
                        <th>Remarks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allReceiptsFull.map(r => (
                        <tr key={r.id}>
                          <td className="fee-info-item-name">{r.date ? String(r.date).split('T')[0] : '—'}</td>
                          <td className="fee-info-item-name">{r.receipt_no || `R-${r.id}`}</td>
                          <td>{Number(r.amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          <td className="fee-info-item-name">{r.remarks || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="no-receipts-msg">No receipts issued yet.</div>
              )}
            </>
          )}
        </div>

        {sibs.length > 0 && (
          <div className="fee-info-siblings-note">
            This student has {sibs.length} sibling{sibs.length > 1 ? 's' : ''} linked in the system.
          </div>
        )}
      </div>
    </div>
  );
};

export default FeeInfoModal;
