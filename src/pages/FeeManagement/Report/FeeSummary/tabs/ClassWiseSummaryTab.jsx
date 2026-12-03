import React, { useState, useEffect, useMemo } from 'react';
import SearchableSelect from '@/components/SearchableSelect';
import apiClient from '@/utils/apiClient';
import { Download, Printer, Info, X } from 'lucide-react';
import AlertModal from '@/components/AlertModal';
import * as XLSX from '@e965/xlsx';

const NEPALI_MONTHS = [
  'BAISHAKH', 'JESTHA', 'ASHADH', 'SHRAWAN',
  'BHADAU', 'ASHWIN', 'KARTIK', 'MANGSIR',
  'POUSH', 'MAGH', 'FALGUN', 'CHAITRA'
];

const ClassWiseSummaryTab = () => {
  const [fromMonth, setFromMonth] = useState('');
  const [toMonth, setToMonth] = useState('');
  const [studentStatus, setStudentStatus] = useState('');
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);

  // Modal State
  const [selectedClassRow, setSelectedClassRow] = useState(null);
  const [modalData, setModalData] = useState([]);
  const [modalLoading, setModalLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [alertModal, setAlertModal] = useState({ show: false, type: 'warning', title: '', message: '' });

  const fetchClassSummary = async () => {
    if (!fromMonth || !toMonth || !studentStatus) {
      setAlertModal({
        show: true,
        type: 'warning',
        title: 'Selection Required',
        message: 'Please select From Month, To Month, and Student Status.'
      });
      return;
    }
    setLoading(true);
    try {
      const fromIdx = NEPALI_MONTHS.indexOf(fromMonth) + 1;
      const toIdx = NEPALI_MONTHS.indexOf(toMonth) + 1;
      
      const result = await apiClient.get(
        `/api/fee-summary/class-wise?fromMonth=${fromIdx}&toMonth=${toIdx}&studentStatus=${studentStatus}`
      );
      setData(result || []);
    } catch (err) {
      console.error(err);
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  const monthOptions = NEPALI_MONTHS.map(m => ({ value: m, label: m }));

  const openDetailModal = async (row) => {
    setSelectedClassRow(row);
    setShowModal(true);
    setModalLoading(true);
    try {
      const fromIdx = fromMonth ? NEPALI_MONTHS.indexOf(fromMonth) + 1 : 1;
      const toIdx = toMonth ? NEPALI_MONTHS.indexOf(toMonth) + 1 : 12;

      const result = await apiClient.get(
        `/api/fee-summary/class-detail?class_id=${row.class_id}&section_id=${row.section_id || ''}&fromMonth=${fromIdx}&toMonth=${toIdx}&studentStatus=${studentStatus}`
      );
      setModalData(result || []);
    } catch (err) {
      console.error(err);
      setModalData([]);
    } finally {
      setModalLoading(false);
    }
  };

  // Calculate main table totals
  const totals = useMemo(() => {
    return data.reduce((acc, curr) => {
      acc.totalStudents += Number(curr.total_students) || 0;
      acc.expectedFees += Number(curr.expected_fees) || 0;
      acc.discountGiven += Number(curr.discount_given) || 0;
      acc.totalCollected += Number(curr.total_collected) || 0;
      acc.totalDues += Number(curr.total_dues) || 0;
      return acc;
    }, { totalStudents: 0, expectedFees: 0, discountGiven: 0, totalCollected: 0, totalDues: 0 });
  }, [data]);

  // Calculate modal table totals
  const modalTotals = useMemo(() => {
    return modalData.reduce((acc, curr) => {
      acc.totalStudent += Number(curr.total_student) || 0;
      acc.totalAmount += Number(curr.total_amount) || 0;
      acc.disAmount += Number(curr.dis_amount) || 0;
      acc.creditPaid += Number(curr.credit_paid) || 0;
      acc.remBalance += Number(curr.rem_balance) || 0;
      return acc;
    }, { totalStudent: 0, totalAmount: 0, disAmount: 0, creditPaid: 0, remBalance: 0 });
  }, [modalData]);

  const formatCurrency = (val) => Number(val || 0).toLocaleString('en-US', { minimumFractionDigits: 2 });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      <AlertModal
        show={alertModal.show}
        type={alertModal.type}
        title={alertModal.title}
        message={alertModal.message}
        onClose={() => setAlertModal(prev => ({ ...prev, show: false }))}
      />
      
      {/* ── Filter Bar ───────────────────────────────────────────── */}
      <div style={{ marginBottom: '14px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '12px 16px' }}>
        {/* Row 1 — Labels */}
        <div style={{ display: 'grid', gridTemplateColumns: '180px 180px 180px', gap: '16px', marginBottom: '6px' }}>
          <label style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>
            From Month <span style={{ color: '#dc2626' }}>*</span>
          </label>
          <label style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>
            To Month <span style={{ color: '#dc2626' }}>*</span>
          </label>
          <label style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>
            Select Status <span style={{ color: '#dc2626' }}>*</span>
          </label>
        </div>

        {/* Row 2 — Fields + Load Button + Icons */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: '16px', alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ width: 180 }}>
              <SearchableSelect options={monthOptions} value={fromMonth} onChange={setFromMonth} placeholder="Select Month" />
            </div>

            <div style={{ width: 180 }}>
              <SearchableSelect options={monthOptions} value={toMonth} onChange={setToMonth} placeholder="Select Month" />
            </div>

            <div style={{ width: 180 }}>
              <SearchableSelect 
                options={[
                  { value: 'all', label: 'All' },
                  { value: 'active', label: 'Active' },
                  { value: 'left', label: 'Left' }
                ]} 
                value={studentStatus} 
                onChange={setStudentStatus} 
                placeholder="Select Status" 
              />
            </div>

            <button 
              type="button"
              onClick={fetchClassSummary}
              style={{
                padding: '0 22px',
                backgroundColor: '#0096ab',
                color: '#fff',
                border: 'none',
                borderRadius: '4px',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
                height: '36px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              Load
            </button>
          </div>

          {/* Action icons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              title="Download Excel"
              onClick={() => {
                if (data.length === 0) return;
                const wsData = [
                  ['Class & Section', 'Total Students', 'Expected Fees', 'Discount Given', 'Total Collected', 'Total Dues'],
                  ...data.map(r => [
                    `${r.class_name || ''} - ${r.section_name || ''}`,
                    r.total_students,
                    r.expected_fees,
                    r.discount_given,
                    r.total_collected,
                    r.total_dues
                  ])
                ];
                const ws = XLSX.utils.aoa_to_sheet(wsData);
                const wb = XLSX.utils.book_new();
                XLSX.utils.book_append_sheet(wb, ws, 'ClassSummary');
                XLSX.writeFile(wb, 'Class_Wise_Fee_Summary.xlsx');
              }}
              style={{
                width: '36px',
                height: '36px',
                background: '#fff',
                border: '1px solid #cbd5e1',
                borderRadius: '4px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#475569',
                cursor: 'pointer'
              }}
            >
              <Download size={16} />
            </button>

            <button
              type="button"
              title="Print"
              onClick={() => window.print()}
              style={{
                width: '36px',
                height: '36px',
                background: '#fff',
                border: '1px solid #cbd5e1',
                borderRadius: '4px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#475569',
                cursor: 'pointer'
              }}
            >
              <Printer size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Main Table */}
      {loading ? (
        <div style={{ padding: '30px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
          Loading class-wise summary...
        </div>
      ) : (
        <div className="data-table-wrap" style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <div className="data-table-container" style={{ flex: 1, overflowX: 'auto', overflowY: 'auto', overscrollBehavior: 'contain', background: '#fff', border: '1px solid #cbd5e1', borderRadius: '2px' }}>
            <table className="exact-ledger-table data-table" style={{ width: '100%', minWidth: '950px', borderCollapse: 'collapse', fontSize: '13px', background: '#fff' }}>
              <thead style={{ position: 'sticky', top: 0, zIndex: 5 }}>
                <tr style={{ background: '#e2e8f0', height: '40px' }}>
                  <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'center', width: '60px' }}>S.No</th>
                  <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'left' }}>Classes</th>
                  <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'center', width: '90px' }}>Section</th>
                  <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'center', width: '110px' }}>Total Student</th>
                  <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'right' }}>Total Amount (Dr.)</th>
                  <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'right' }}>Dis. Amount</th>
                  <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'right' }}>Credit (Paid)</th>
                  <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'right' }}>Rem. Balance</th>
                  <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: 'none', borderBottom: '1px solid #cbd5e1', textAlign: 'center', width: '80px' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {data.length === 0 ? (
                  <tr>
                    <td colSpan="9" style={{ textAlign: 'center', padding: '36px 20px', color: '#94a3b8', fontSize: '13px' }}>
                      No data found for the selected filter criteria.
                    </td>
                  </tr>
                ) : (
                  data.map((row, index) => (
                    <tr key={`${row.class_id}-${row.section_id}-${index}`} style={{ height: '42px' }}>
                      <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', textAlign: 'center', fontWeight: 600 }}>{index + 1}</td>
                      <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', fontWeight: 600 }}>{row.class_name || 'Play Group'}</td>
                      <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', textAlign: 'center', fontWeight: 600 }}>{row.section_name || 'A'}</td>
                      <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', textAlign: 'center', fontWeight: 600 }}>{row.total_students}</td>
                      <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', textAlign: 'right', fontWeight: 600 }}>{formatCurrency(row.expected_fees)}</td>
                      <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', textAlign: 'right', fontWeight: 600 }}>{formatCurrency(row.discount_given)}</td>
                      <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', textAlign: 'right', fontWeight: 600 }}>{formatCurrency(row.total_collected)}</td>
                      <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', textAlign: 'right', fontWeight: 600 }}>{formatCurrency(row.total_dues)}</td>
                      <td style={{ padding: '10px 16px', borderRight: 'none', borderBottom: '1px solid #cbd5e1', textAlign: 'center' }}>
                        <button
                          type="button"
                          onClick={() => openDetailModal(row)}
                          style={{
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            color: '#0096ab',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: '2px'
                          }}
                          title="View Details"
                        >
                          <div style={{
                            width: '22px',
                            height: '22px',
                            borderRadius: '50%',
                            backgroundColor: '#0096ab',
                            color: '#fff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '13px',
                            fontWeight: '700',
                            fontFamily: 'serif'
                          }}>
                            i
                          </div>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot style={{ position: 'sticky', bottom: 0, zIndex: 5 }}>
                <tr style={{ background: '#e2e8f0', height: '40px' }}>
                  <td style={{ background: '#e2e8f0', borderRight: '1px solid #cbd5e1', borderTop: '1px solid #cbd5e1' }}></td>
                  <td style={{ background: '#e2e8f0', color: '#0583ad', fontWeight: 700, fontSize: '13px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderTop: '1px solid #cbd5e1', textAlign: 'left' }}>TOTAL</td>
                  <td style={{ background: '#e2e8f0', borderRight: '1px solid #cbd5e1', borderTop: '1px solid #cbd5e1' }}></td>
                  <td style={{ background: '#e2e8f0', color: '#0583ad', fontWeight: 700, fontSize: '13px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderTop: '1px solid #cbd5e1', textAlign: 'center' }}>{totals.totalStudents}</td>
                  <td style={{ background: '#e2e8f0', color: '#0583ad', fontWeight: 700, fontSize: '13px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderTop: '1px solid #cbd5e1', textAlign: 'right' }}>{formatCurrency(totals.expectedFees)}</td>
                  <td style={{ background: '#e2e8f0', color: '#0583ad', fontWeight: 700, fontSize: '13px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderTop: '1px solid #cbd5e1', textAlign: 'right' }}>{formatCurrency(totals.discountGiven)}</td>
                  <td style={{ background: '#e2e8f0', color: '#0583ad', fontWeight: 700, fontSize: '13px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderTop: '1px solid #cbd5e1', textAlign: 'right' }}>{formatCurrency(totals.totalCollected)}</td>
                  <td style={{ background: '#e2e8f0', color: '#0583ad', fontWeight: 700, fontSize: '13px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderTop: '1px solid #cbd5e1', textAlign: 'right' }}>{formatCurrency(totals.totalDues)}</td>
                  <td style={{ background: '#e2e8f0', borderRight: 'none', borderTop: '1px solid #cbd5e1' }}></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* POPUP DETAIL MODAL */}
      {showModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          zIndex: 99999,
          display: 'grid',
          placeItems: 'center',
          padding: '20px'
        }}>
          <div style={{
            background: '#f0f9ff',
            width: '92%',
            maxWidth: '1000px',
            margin: 'auto',
            borderRadius: '4px',
            boxShadow: '0 10px 25px rgba(0,0,0,0.25)',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            maxHeight: '85vh'
          }}>
            
            {/* Modal Header */}
            <div style={{
              background: '#0096ab',
              color: '#fff',
              padding: '12px 20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 600, color: '#fff' }}>
                Fee Summary of Class {selectedClassRow?.class_name}-{selectedClassRow?.section_name}
              </h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  title="Download"
                  style={{
                    width: '32px',
                    height: '32px',
                    background: '#fff',
                    border: 'none',
                    borderRadius: '2px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#334155',
                    cursor: 'pointer'
                  }}
                >
                  <Download size={16} />
                </button>

                <button
                  type="button"
                  title="Print"
                  style={{
                    width: '32px',
                    height: '32px',
                    background: '#fff',
                    border: 'none',
                    borderRadius: '2px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#334155',
                    cursor: 'pointer'
                  }}
                >
                  <Printer size={16} />
                </button>

                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  title="Close"
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#fff',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginLeft: '8px'
                  }}
                >
                  <X size={24} />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '16px 20px 24px 20px', overflowY: 'auto', flex: 1 }}>
              {modalLoading ? (
                <div style={{ padding: '30px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
                  Loading class fee breakdown...
                </div>
              ) : (
                <div style={{ border: '1px solid #cbd5e1', borderRadius: '2px', background: '#fff', overflowX: 'auto' }}>
                  <table className="exact-ledger-table data-table" style={{ width: '100%', minWidth: '850px', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ background: '#e2e8f0', height: '40px' }}>
                        <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'center', width: '50px' }}>S.No</th>
                        <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'left' }}>Fee Items</th>
                        <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'left' }}>Ledger</th>
                        <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'center', width: '100px' }}>Total Student</th>
                        <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'right' }}>Total Amount (Dr.)</th>
                        <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'right' }}>Dis. Amount</th>
                        <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'right' }}>Credit (Paid)</th>
                        <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'right' }}>Rem. Balance</th>
                        <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: 'none', borderBottom: '1px solid #cbd5e1', textAlign: 'center' }}>Upto Month</th>
                      </tr>
                    </thead>
                    <tbody>
                      {modalData.length === 0 ? (
                        <tr>
                          <td colSpan="9" style={{ textAlign: 'center', padding: '24px 16px', color: '#94a3b8', fontSize: '13px' }}>
                            No fee item records found for this class.
                          </td>
                        </tr>
                      ) : (
                        modalData.map((mRow, mIdx) => (
                          <tr key={mRow.fee_item_id || mIdx} style={{ height: '42px' }}>
                            <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', textAlign: 'center', fontWeight: 600 }}>{mIdx + 1}</td>
                            <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', fontWeight: 600 }}>{mRow.fee_items}</td>
                            <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', fontWeight: 600 }}>{mRow.ledger}</td>
                            <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', textAlign: 'center', fontWeight: 600 }}>{mRow.total_student}</td>
                            <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', textAlign: 'right', fontWeight: 600 }}>{formatCurrency(mRow.total_amount)}</td>
                            <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', textAlign: 'right', fontWeight: 600 }}>{formatCurrency(mRow.dis_amount)}</td>
                            <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', textAlign: 'right', fontWeight: 600 }}>{formatCurrency(mRow.credit_paid)}</td>
                            <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', textAlign: 'right', fontWeight: 600 }}>{formatCurrency(mRow.rem_balance)}</td>
                            <td style={{ padding: '10px 16px', borderRight: 'none', borderBottom: '1px solid #cbd5e1', textAlign: 'center', fontSize: '13px', fontWeight: 600, color: '#0088cc' }}>{mRow.upto_month}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                    <tfoot>
                      <tr style={{ background: '#e2e8f0', height: '40px' }}>
                        <td style={{ background: '#e2e8f0', borderRight: '1px solid #cbd5e1', borderTop: '1px solid #cbd5e1' }}></td>
                        <td style={{ background: '#e2e8f0', color: '#0583ad', fontWeight: 700, fontSize: '13px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderTop: '1px solid #cbd5e1', textAlign: 'left' }}>TOTAL</td>
                        <td style={{ background: '#e2e8f0', borderRight: '1px solid #cbd5e1', borderTop: '1px solid #cbd5e1' }}></td>
                        <td style={{ background: '#e2e8f0', color: '#0583ad', fontWeight: 700, fontSize: '13px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderTop: '1px solid #cbd5e1', textAlign: 'center' }}>{modalTotals.totalStudent}</td>
                        <td style={{ background: '#e2e8f0', color: '#0583ad', fontWeight: 700, fontSize: '13px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderTop: '1px solid #cbd5e1', textAlign: 'right' }}>{formatCurrency(modalTotals.totalAmount)}</td>
                        <td style={{ background: '#e2e8f0', color: '#0583ad', fontWeight: 700, fontSize: '13px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderTop: '1px solid #cbd5e1', textAlign: 'right' }}>{formatCurrency(modalTotals.disAmount)}</td>
                        <td style={{ background: '#e2e8f0', color: '#0583ad', fontWeight: 700, fontSize: '13px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderTop: '1px solid #cbd5e1', textAlign: 'right' }}>{formatCurrency(modalTotals.creditPaid)}</td>
                        <td style={{ background: '#e2e8f0', color: '#0583ad', fontWeight: 700, fontSize: '13px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderTop: '1px solid #cbd5e1', textAlign: 'right' }}>{formatCurrency(modalTotals.remBalance)}</td>
                        <td style={{ background: '#e2e8f0', color: '#0583ad', fontWeight: 700, fontSize: '13px', padding: '10px 16px', borderRight: 'none', borderTop: '1px solid #cbd5e1', textAlign: 'center' }}>
                          {modalData[0]?.upto_month || 'Baishakh'}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>

          </div>
        </div>
      )}

    </div>
  );
};

export default ClassWiseSummaryTab;
