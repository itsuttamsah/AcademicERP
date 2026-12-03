import React, { useMemo, useState } from 'react';
import { Eye } from 'lucide-react';
import apiClient from '@/utils/apiClient';
import { Spinner } from '@/components/ui/Spinner';
import './FeeInfoModal.css';

const GroupFeeInfo = ({
  student,
  familyMembers = [],
  familyContext = null,
  totalOutstandingAll = 0,
  totalPaidTillDate = 0,
  allBills = [],
  allReceiptsFull = [],
  allCharges = [],
  allDiscounts = [],
  monthNamesList = [],
  onClose,
  rows = [],
  academicYear
}) => {
  const summary = familyContext?.summary || null;
  const selectedElder = familyContext?.elderStudent || student || {};
  const [selectedMember, setSelectedMember] = useState(null);
  const [activeMainTab, setActiveMainTab] = useState('students');
  const [detailTab, setDetailTab] = useState('structure');
  
  // State for fetched fee mapping items of the selected student
  const [feeItemsDetails, setFeeItemsDetails] = useState([]);
  const [loadingDetails, setLoadingDetails] = useState(false);

  const memberCount = familyMembers.length || 0;
  const selectedMemberDetail = selectedMember || null;
  const selectedStudent = selectedMemberDetail?.student || selectedMemberDetail || {};
  const selectedOpeningBalance = Number(selectedMemberDetail?.openingBalance || 0);
  const selectedBills = Array.isArray(selectedMemberDetail?.bills) ? selectedMemberDetail.bills : [];

  const summaryCards = useMemo(() => [
    {
      label: 'Total Outstanding',
      value: (summary?.totalOutstandingAll ?? totalOutstandingAll) || 0,
      type: 'outstanding'
    },
    {
      label: 'Total Paid Till Date',
      value: (summary?.totalPaidTillDate ?? totalPaidTillDate) || 0,
      type: 'paid'
    },
    {
      label: 'Total Bills Generated',
      value: summary?.totalBillsGenerated ?? allBills.length ?? 0,
      type: 'text'
    },
    {
      label: 'Total Receipts Issued',
      value: summary?.totalReceiptsIssued ?? allReceiptsFull.length ?? 0,
      type: 'text'
    }
  ], [summary, totalOutstandingAll, totalPaidTillDate, allBills.length, allReceiptsFull.length]);

  const openDetail = async (member) => {
    setSelectedMember(member);
    setDetailTab('structure');
    setFeeItemsDetails([]);
    setLoadingDetails(true);
    try {
      const m = member.student || member;
      const data = await apiClient.get(`/api/fee-mappings/individual/${m.id}?academic_year=${academicYear || '2083'}`);
      setFeeItemsDetails(data.feeItems || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingDetails(false);
    }
  };

  const closeDetail = () => {
    setSelectedMember(null);
    setFeeItemsDetails([]);
  };

  // Combine and sort charges across all family members
  const combinedCharges = useMemo(() => {
    const charges = [];
    familyMembers.forEach(member => {
      const m = member.student || member;
      const debits = Array.isArray(member.debits) ? member.debits : [];
      debits.forEach((d, idx) => {
        if (d.type === 'debit') {
          charges.push({
            id: d.id || `charge-${m.id}-${idx}`,
            studentName: `${m.first_name || ''} ${m.last_name || ''}`,
            particulars: d.particulars,
            date: d.date,
            amount: d.amount
          });
        }
      });
    });
    return charges.sort((a, b) => new Date(a.date) - new Date(b.date));
  }, [familyMembers]);

  // Use the combined group bills from familyContext summary
  const combinedBills = useMemo(() => {
    return summary?.groupBills || allBills || [];
  }, [summary, allBills]);

  // Use the combined group receipts from familyContext
  const combinedReceipts = useMemo(() => {
    return familyContext?.groupReceipts || allReceiptsFull || [];
  }, [familyContext, allReceiptsFull]);

  return (
    <>
      <div className="fee-info-modal-backdrop" onClick={onClose}>
        <div className="fee-info-modal-content group-fee-info-content" style={{ width: '840px' }} onClick={e => e.stopPropagation()}>
          <button className="fee-info-modal-close" onClick={onClose} title="Close">&times;</button>

          <h3 className="fee-info-modal-title">Fee Details-Members ({memberCount})</h3>

          <div className="fee-info-stat-grid">
            {summaryCards.map((card, idx) => (
              <div className="fee-info-stat" key={idx}>
                <span className="fee-info-stat-label">{card.label}</span>
                <span className={`fee-info-stat-val ${card.type === 'outstanding' ? 'red' : card.type === 'paid' ? 'green' : ''}`}>{
                  typeof card.value === 'number'
                    ? Number(card.value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                    : Number(card.value || 0)
                }</span>
              </div>
            ))}
          </div>

          <div className="fee-info-tab-bar">
            <button type="button" className={`fee-info-tab-button${activeMainTab === 'students' ? ' active' : ''}`} onClick={() => setActiveMainTab('students')}>Students</button>
            <button type="button" className={`fee-info-tab-button${activeMainTab === 'charges' ? ' active' : ''}`} onClick={() => setActiveMainTab('charges')}>All Charges</button>
            <button type="button" className={`fee-info-tab-button${activeMainTab === 'bills' ? ' active' : ''}`} onClick={() => setActiveMainTab('bills')}>Bill Generated</button>
            <button type="button" className={`fee-info-tab-button${activeMainTab === 'receipts' ? ' active' : ''}`} onClick={() => setActiveMainTab('receipts')}>Receipt History</button>
          </div>

          <div className="fee-info-tab-panel">
            {activeMainTab === 'students' && (
              <div className="fee-info-scroll-table">
                <table className="fee-info-table">
                  <thead>
                    <tr>
                      <th style={{ width: '100px' }}>St. Id</th>
                      <th>Student</th>
                      <th style={{ width: '100px' }}>Class</th>
                      <th style={{ width: '120px' }}>Section</th>
                      <th style={{ width: '140px' }}>Total</th>
                      <th style={{ width: '110px' }}>View Detail</th>
                    </tr>
                  </thead>
                  <tbody>
                    {familyMembers.length > 0 ? familyMembers.map((member, idx) => {
                      const m = member.student || member;
                      const total = Number(member.totalOutstanding || 0);

                      return (
                        <tr key={m.id || idx}>
                          <td style={{ textAlign: 'center' }}>{m.registration_no || m.id || 'N/A'}</td>
                          <td className="fee-info-item-name">{m.first_name || ''} {m.last_name || ''}</td>
                          <td style={{ textAlign: 'center' }}>{m.class_name || 'N/A'}</td>
                          <td style={{ textAlign: 'center' }}>{m.section_name || 'N/A'}</td>
                          <td>{total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          <td style={{ textAlign: 'center' }}>
                            <button className="fee-info-eye-button" onClick={() => openDetail(member)} title="View details" style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#2ea3c2', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                              <Eye size={18} aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      );
                    }) : (
                      <tr>
                        <td colSpan="6" className="no-receipts-msg">No family members found.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {activeMainTab === 'charges' && (
              <div className="fee-info-scroll-table">
                <table className="fee-info-table">
                  <thead>
                    <tr>
                      <th style={{ width: '60px' }}>S.No.</th>
                      <th>Student</th>
                      <th>Charge Particulars</th>
                      <th style={{ width: '120px' }}>Date</th>
                      <th style={{ width: '140px' }}>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {combinedCharges.length > 0 ? combinedCharges.map((c, idx) => (
                      <tr key={c.id || idx}>
                        <td style={{ textAlign: 'center' }}>{idx + 1}</td>
                        <td className="fee-info-item-name">{c.studentName}</td>
                        <td className="fee-info-item-name">{c.particulars}</td>
                        <td style={{ textAlign: 'center' }}>{c.date ? String(c.date).split('T')[0] : '—'}</td>
                        <td>{Number(c.amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      </tr>
                    )) : (
                      <tr>
                        <td colSpan="5" className="no-receipts-msg">No charges found.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {activeMainTab === 'bills' && (
              <div className="fee-info-scroll-table">
                <table className="fee-info-table">
                  <thead>
                    <tr>
                      <th style={{ width: '120px' }}>Bill No.</th>
                      <th style={{ width: '120px' }}>Month</th>
                      <th style={{ width: '130px' }}>Bill Date</th>
                      <th style={{ width: '120px' }}>Discount</th>
                      <th style={{ width: '110px' }}>Fine</th>
                      <th style={{ width: '150px' }}>Net Payable</th>
                    </tr>
                  </thead>
                  <tbody>
                    {combinedBills.length > 0 ? combinedBills.map((b, idx) => (
                      <tr key={b.id || idx}>
                        <td className="fee-info-item-name" style={{ textAlign: 'center' }}>{b.bill_no}</td>
                        <td className="fee-info-item-name" style={{ textAlign: 'center' }}>{monthNamesList[b.billing_month - 1] || `Month ${b.billing_month}`}</td>
                        <td style={{ textAlign: 'center' }}>{b.bill_date ? String(b.bill_date).split('T')[0] : '—'}</td>
                        <td>{Number(b.discount_amount || 0) > 0 ? Number(b.discount_amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—'}</td>
                        <td>{Number(b.fine_amount || 0) > 0 ? Number(b.fine_amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—'}</td>
                        <td>{Number(b.net_payable || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      </tr>
                    )) : (
                      <tr>
                        <td colSpan="6" className="no-receipts-msg">No bills generated yet.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {activeMainTab === 'receipts' && (
              <div className="fee-info-scroll-table">
                <table className="fee-info-table">
                  <thead>
                    <tr>
                      <th style={{ width: '130px' }}>Receipt No.</th>
                      <th style={{ width: '130px' }}>Date</th>
                      <th style={{ width: '140px' }}>Reference No.</th>
                      <th style={{ width: '130px' }}>Paid Via</th>
                      <th style={{ width: '130px' }}>Discount</th>
                      <th style={{ width: '150px' }}>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {combinedReceipts.length > 0 ? combinedReceipts.map((r, idx) => (
                      <tr key={r.id || idx}>
                        <td className="fee-info-item-name" style={{ textAlign: 'center' }}>{r.receipt_no || `REC-${r.id}`}</td>
                        <td style={{ textAlign: 'center' }}>{r.date || r.entry_date ? String(r.date || r.entry_date).split('T')[0] : '—'}</td>
                        <td style={{ textAlign: 'center' }}>{r.reference_no || '—'}</td>
                        <td style={{ textAlign: 'center' }}>{r.cash_bank_ledger || '—'}</td>
                        <td>{Number(r.discount_amount || 0) > 0 ? Number(r.discount_amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—'}</td>
                        <td>{Number(r.amount || r.paid_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      </tr>
                    )) : (
                      <tr>
                        <td colSpan="6" className="no-receipts-msg">No receipts issued yet.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {selectedMember && (
        <div className="fee-info-modal-backdrop" onClick={closeDetail}>
          <div className="fee-info-modal-content fee-info-detail-content" style={{ width: '740px' }} onClick={e => e.stopPropagation()}>
            <button className="fee-info-modal-close" onClick={closeDetail} title="Close">&times;</button>
            <h3 className="fee-info-modal-title">Fee Details of {selectedStudent.first_name || ''} {selectedStudent.last_name || ''}</h3>
            <div className="fee-info-modal-meta">
              <span>Class-Sec: <strong>{selectedStudent.class_name || 'N/A'}{selectedStudent.section_name ? `-${selectedStudent.section_name}` : ''}</strong></span>
              <span>Regd No.: <strong>{selectedStudent.registration_no || selectedStudent.id || 'N/A'}</strong></span>
            </div>

            <div className="fee-info-tab-bar">
              <button type="button" className={`fee-info-tab-button${detailTab === 'structure' ? ' active' : ''}`} onClick={() => setDetailTab('structure')}>Fee Mapping</button>
              <button type="button" className={`fee-info-tab-button${detailTab === 'charges' ? ' active' : ''}`} onClick={() => setDetailTab('charges')}>Calculated Charges</button>
            </div>

            <div className="fee-info-tab-panel">
              {detailTab === 'structure' && (
                <>
                  <div className="fee-info-table-title">Fee Mapping</div>
                  <div className="fee-info-scroll-table">
                    {loadingDetails ? (
                      <Spinner container text="Loading fee mapping details…" />
                    ) : (
                      <table className="fee-info-table">
                        <thead>
                          <tr>
                            <th style={{ width: '60px' }}>S. No.</th>
                            <th>Fee Items</th>
                            <th style={{ width: '120px' }}>Charge</th>
                            <th style={{ width: '120px' }}>Discount</th>
                            <th style={{ width: '120px' }}>Payable</th>
                            <th style={{ width: '120px' }}>Month</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedOpeningBalance > 0 && (
                            <tr>
                              <td style={{ textAlign: 'center' }}>1</td>
                              <td className="fee-info-item-name">Opening Balance</td>
                              <td>{Number(selectedOpeningBalance).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                              <td>0.00</td>
                              <td>{Number(selectedOpeningBalance).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                              <td style={{ textAlign: 'center' }}>Opening</td>
                            </tr>
                          )}

                          {feeItemsDetails.length > 0 ? feeItemsDetails.map((item, idx) => {
                            const charge = item.override ? item.override.amount : item.class_amount;
                            const isWaived = item.override ? item.override.is_waived : false;
                            const discount = isWaived ? charge : 0;
                            const payable = charge - discount;
                            
                            return (
                              <tr key={item.fee_item_id || idx}>
                                <td style={{ textAlign: 'center' }}>{selectedOpeningBalance > 0 ? idx + 2 : idx + 1}</td>
                                <td className="fee-info-item-name">{item.name || 'Fee Item'}</td>
                                <td>{charge.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                <td>{discount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                <td>{payable.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                <td style={{ textAlign: 'center' }}>{item.month || 'Every Month'}</td>
                              </tr>
                            );
                          }) : (
                            <tr>
                              <td colSpan="6" className="no-receipts-msg">No fee mapping found.</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    )}
                  </div>
                </>
              )}

              {detailTab === 'charges' && (
                <>
                  <div className="fee-info-table-title">Calculated Charges</div>
                  <div className="fee-info-scroll-table">
                    <table className="fee-info-table">
                      <thead>
                        <tr>
                          <th style={{ width: '60px' }}>S. No.</th>
                          <th>Fee Items</th>
                          <th style={{ width: '120px' }}>Date</th>
                          <th style={{ width: '140px' }}>Payable</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedBills.length > 0 ? selectedBills.map((bill, idx) => (
                          <tr key={bill.id || idx}>
                            <td style={{ textAlign: 'center' }}>{idx + 1}</td>
                            <td className="fee-info-item-name">{bill.bill_no || bill.particulars || 'Bill Charge'}</td>
                            <td style={{ textAlign: 'center' }}>{bill.bill_date ? String(bill.bill_date).split('T')[0] : '—'}</td>
                            <td>{Number(bill.net_payable || bill.amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          </tr>
                        )) : (
                          <tr>
                            <td colSpan="4" className="no-receipts-msg">No calculated charges found.</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default GroupFeeInfo;
