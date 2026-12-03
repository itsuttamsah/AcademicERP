import React, { useState, useEffect, useRef, useMemo } from 'react';
import apiClient from '@/utils/apiClient';
import AlertModal from '@/components/AlertModal';
import TableControls from '@/components/TableControls';
import Button from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import FeeMappingTable from '../components/FeeMappingTable';

const CLASS_RULE_FEE_HEADS = new Set([
  'General Fees',
  'Admission Fee',
  'Examination Fee',
  'Day Boarders Fee',
]);

const ClassRulesTab = ({ onDataLoaded, academicYearId, isReadOnly }) => {
  const [classes, setClasses] = useState([]);
  const [feeItems, setFeeItems] = useState([]);
  const [mappings, setMappings] = useState({});
  const [loading, setLoading] = useState(true);
  const [initialLoading, setInitialLoading] = useState(true);
  const [resetting, setResetting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [error, setError] = useState(null);
  const [columnTotals, setColumnTotals] = useState({});
  const [alertConfig, setAlertConfig] = useState({ show: false, title: '', message: '', type: 'info' });

  // The search/toolbar row's real height varies (wraps on narrow screens),
  // so measure it and publish it as a CSS variable — the sticky table
  // header reads this to know exactly how far down to sit.
  const controlsRowRef = useRef(null);
  useEffect(() => {
    const el = controlsRowRef.current;
    if (!el) return;
    const updateHeight = () => {
      document.documentElement.style.setProperty('--feemapping-controls-height', `${el.offsetHeight}px`);
    };
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Tracks which academicYearId the data currently in state actually
  // belongs to. academicYearId (the prop) can change the instant the
  // navbar year switcher fires, before the corresponding fetch resolves —
  // this ref lets handleSave tell the difference between "loaded" and
  // "still loading a different year".
  const loadedYearRef = useRef(null);

  // Always holds the CURRENT academicYearId, independent of any single
  // fetchData closure — a plain comparison against the closed-over prop
  // would always be true (it's the same captured value on both sides),
  // so in-flight requests need this to detect that the year moved on.
  const currentYearIdRef = useRef(academicYearId);
  useEffect(() => {
    currentYearIdRef.current = academicYearId;
  }, [academicYearId]);

  const fetchData = async () => {
    if (!academicYearId) { setLoading(false); return; }
    setLoading(true);
    const requestedYearId = academicYearId;
    try {
      const data = await apiClient.get(`/api/fee-mappings/class-rules?academic_year=${academicYearId}`);

      // If the year changed again while this request was in flight, drop
      // this response — a newer fetch for the current year is already on
      // the way (or has already landed) and must win.
      if (requestedYearId !== currentYearIdRef.current) return;

      const allowedFeeItems = (data.feeItems || []).filter(item => CLASS_RULE_FEE_HEADS.has(item.head_for));
      setClasses(data.classes || []);
      setFeeItems(allowedFeeItems);
      setMappings(data.mappings || {});
      loadedYearRef.current = requestedYearId;
      calculateTotals(data.classes, allowedFeeItems, data.mappings);

      // Update top-level stats
      if (onDataLoaded) {
        onDataLoaded(
          allowedFeeItems.length,
          data.lastUpdated || new Date().toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }),
          data.updatedBy || 'Admin'
        );
      }
    } catch (err) {
      console.error('[ClassRulesTab] fetchData failed:', err);
      setAlertConfig({ show: true, title: 'Error', message: err.message, type: 'danger' });
    } finally {
      setLoading(false);
      setInitialLoading(false);
    }
  };

  const handleReset = async () => {
    if (loading || resetting) return;
    setResetting(true);
    try {
      // Clear all amounts to 0
      const clearedMappings = {};
      const flatMappings = [];
      classes.forEach(cls => {
        clearedMappings[cls.id] = {};
        feeItems.forEach(fi => {
          clearedMappings[cls.id][fi.id] = '0';
          flatMappings.push({ class_id: cls.id, fee_item_id: fi.id, amount: 0 });
        });
      });

      // Save zeroed values to database
      await apiClient.post(`/api/fee-mappings/class-rules?academic_year=${academicYearId}`, {
        mappings: flatMappings,
        academic_year: academicYearId
      });

      setMappings(clearedMappings);
      calculateTotals(classes, feeItems, clearedMappings);
      setAlertConfig({ show: true, title: 'Reset Complete', message: 'All fee amounts have been reset to 0 and saved to the database.', type: 'success' });
    } catch (err) {
      setAlertConfig({ show: true, title: 'Error', message: 'Reset failed: ' + err.message, type: 'danger' });
    } finally {
      setResetting(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [academicYearId]);

  const calculateTotals = (clsList, items, maps) => {
    const totals = {};
    items.forEach(item => {
      let sum = 0;
      clsList.forEach(cls => {
        const val = maps[cls.id]?.[item.id];
        if (val && !isNaN(val)) {
          sum += Number(val);
        }
      });
      totals[item.id] = sum;
    });
    setColumnTotals(totals);
  };

  const handleInputChange = (classId, feeItemId, value) => {
    if (value !== '' && !/^\d*\.?\d*$/.test(value)) return;

    setMappings(prev => {
      const newMappings = { ...prev, [classId]: { ...prev[classId], [feeItemId]: value } };
      calculateTotals(classes, feeItems, newMappings);
      return newMappings;
    });
  };

  const handleSave = async () => {
    if (!academicYearId) {
      setAlertConfig({ show: true, title: 'No Academic Year Selected', message: 'Please select an academic year before saving.', type: 'danger' });
      return;
    }
    // The grid's local edits may still belong to whichever year was loaded
    // last — if the navbar switch fired but the refetch for the new year
    // hasn't landed yet, loadedYearRef won't match academicYearId. Saving
    // here would write the old year's typed values under the new year's id.
    if (loadedYearRef.current !== academicYearId) {
      setAlertConfig({ show: true, title: 'Still Loading', message: 'Still loading this academic year\'s data — please wait a moment and try again.', type: 'danger' });
      return;
    }
    setSaving(true);
    try {
      const flatMappings = [];
      classes.forEach(cls => {
        feeItems.forEach(item => {
          const amount = mappings[cls.id]?.[item.id];
          if (amount !== undefined && amount !== '') {
            flatMappings.push({ class_id: cls.id, fee_item_id: item.id, amount: Number(amount) });
          }
        });
      });

      await apiClient.post(`/api/fee-mappings/class-rules?academic_year=${academicYearId}`, {
        mappings: flatMappings,
        academic_year: academicYearId
      });

      // Don't trust the locally-typed values as "what's saved" — pull the
      // confirmed state back from the server so the grid reflects reality,
      // not just an optimistic assumption that the write landed as typed.
      await fetchData();
      setAlertConfig({ show: true, title: 'Success', message: 'Changes saved successfully!', type: 'success' });
    } catch (err) {
      setAlertConfig({ show: true, title: 'Error', message: 'Error saving changes: ' + err.message, type: 'danger' });
    } finally {
      setSaving(false);
    }
  };

  const filteredClasses = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return classes;

    return classes.filter(cls => {
      const haystack = [
        cls.name,
        cls.class_name,
        cls.class_code,
        cls.section_name,
        cls.code,
        cls.id
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystack.includes(query);
    });
  }, [classes, searchTerm]);

  const handleExport = () => {
    if (classes.length === 0 || feeItems.length === 0) return;
    const headers = ['Class / Fee Item', ...feeItems.map(fi => fi.fee_head_name), 'Total Fee'];
    const rows = filteredClasses.map(cls => {
      const row = [cls.name];
      let rowTotal = 0;
      feeItems.forEach(fi => {
        const val = Number(mappings[cls.id]?.[fi.id] || 0);
        row.push(val);
        rowTotal += val;
      });
      row.push(rowTotal);
      return row;
    });

    const csvContent = [headers, ...rows].map(r => r.map(c => `"${c}"`).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Class_Fee_Rules_${academicYearId}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!academicYearId) {
    return <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>Select an academic year above to view or set class fee rules.</div>;
  }
  if (initialLoading) return <Spinner container text="Loading class rules..." />;
  if (error) return <div style={{ padding: '40px', textAlign: 'center', color: '#ef4444' }}>{error}</div>;

  const totalCols = feeItems.length + 2;

  // Custom Info Icon SVG
  const InfoIcon = () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#0052cc" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginLeft: '4px' }}><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Top Actions Bar */}
      <style>{`
        .feemapping-controls .tbl-search { margin-left: 10px; }
      `}</style>
      <div ref={controlsRowRef} className="feemapping-controls feemapping-controls-sticky">
        <TableControls
          searchValue={searchTerm}
          onSearchChange={(value) => setSearchTerm(value)}
          hideAdd={true}
          hideEntries={true}
          hideExport={true}
          hidePrint={true}
          extraControls={
            <div style={{ background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: '6px', padding: '8px 15px', display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--primary)', fontSize: '13px', fontWeight: '500' }}>
              <InfoIcon />
              Enter amount in each cell to set fee for the class.
            </div>
          }
          rightControls={
            <>
              <Button type="button" onClick={handleExport} variant="outline" style={{ gap: '6px' }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                Export
              </Button>
              <Button
                type="button"
                onClick={handleReset}
                disabled={resetting || loading}
                variant="outline"
                style={{ minWidth: '90px', opacity: (resetting || loading) ? 0.7 : 1, cursor: (resetting || loading) ? 'not-allowed' : 'pointer' }}
              >
                {resetting ? 'Resetting...' : 'Reset'}
              </Button>
              <Button onClick={handleSave} disabled={saving || loading || isReadOnly} variant="primary" style={{ minWidth: '110px', opacity: (saving || loading || isReadOnly) ? 0.7 : 1, cursor: isReadOnly ? 'not-allowed' : 'pointer' }}>
                {saving ? 'Saving...' : isReadOnly ? 'Year Closed' : 'Save Changes'}
              </Button>
            </>
          }
        />
      </div>

      {/* Matrix Table */}
      <FeeMappingTable>
        <table className="data-table">
          <thead className="sticky-thead">
            <tr>
              <th className="sticky-col" style={{ position: 'sticky', left: 0, background: '#f8fafc' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', color: 'var(--primary)', fontSize: '12px', fontWeight: '700' }}>
                  CLASS / FEE ITEM
                </div>
              </th>
              {feeItems.map(item => (
                <th key={item.id}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                      <span style={{ fontSize: '11px', fontWeight: '700', color: '#475569' }}>{item.name.toUpperCase()}</span>
                      <span style={{ color: '#64748b', fontSize: '10px', marginTop: '2px', fontWeight: '500' }}>(Rs.)</span>
                    </div>
                  </div>
                </th>
              ))}
              <th>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <span style={{ fontSize: '11px', fontWeight: '700', color: '#16a34a' }}>TOTAL FEE</span>
                  <span style={{ fontSize: '10px', color: '#16a34a', marginTop: '2px', fontWeight: '500' }}>(Rs.)</span>
                </div>
              </th>
            </tr>
          </thead>
          <tbody>
            {filteredClasses.length === 0 ? (
              <tr>
                <td colSpan={totalCols} style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>No classes match your search.</td>
              </tr>
            ) : (
              filteredClasses.map((cls) => {
                let rowTotal = 0;
                feeItems.forEach(item => {
                  const val = mappings[cls.id]?.[item.id];
                  if (val && !isNaN(val)) rowTotal += Number(val);
                });

                return (
                  <tr key={cls.id}>
                    <td style={{ position: 'sticky', left: 0, background: '#fff', zIndex: 10, fontWeight: '600', color: '#1e293b' }}>
                      <div style={{ display: 'flex', alignItems: 'center' }}>
                        {cls.name}
                      </div>
                    </td>

                    {feeItems.map(item => {
                      const val = mappings[cls.id]?.[item.id] !== undefined ? mappings[cls.id][item.id] : '';
                      return (
                        <td key={item.id} style={{ padding: '6px 12px' }}>
                          <input
                            type="text"
                            value={val === 0 ? '0' : val}
                            onChange={(e) => handleInputChange(cls.id, item.id, e.target.value)}
                            onFocus={(e) => e.target.select()}
                            disabled={isReadOnly}
                            style={{
                              width: '100%',
                              padding: '8px 12px',
                              border: val !== '' && val !== 0 && val !== '0' ? '1px solid #3b82f6' : '1px solid #e2e8f0',
                              background: isReadOnly ? '#f8fafc' : (val !== '' && val !== 0 && val !== '0' ? '#fefce8' : '#fff'),
                              borderRadius: '4px',
                              textAlign: 'right',
                              fontSize: '13px',
                              outline: 'none',
                              color: isReadOnly ? '#94a3b8' : '#1e293b',
                              cursor: isReadOnly ? 'not-allowed' : 'text',
                              transition: 'all 0.2s'
                            }}
                            onFocusCapture={(e) => {
                              e.target.style.borderColor = '#3b82f6';
                              e.target.style.boxShadow = '0 0 0 1px #3b82f6';
                            }}
                            onBlurCapture={(e) => {
                              const currVal = e.target.value;
                              if (currVal !== '' && currVal !== '0') {
                                e.target.style.borderColor = '#3b82f6';
                              } else {
                                e.target.style.borderColor = '#e2e8f0';
                              }
                              e.target.style.boxShadow = 'none';
                            }}
                          />
                        </td>
                      );
                    })}

                    <td style={{ textAlign: 'right', paddingRight: '24px', fontWeight: '700', color: '#16a34a', fontSize: '14px' }}>
                      {rowTotal.toLocaleString()}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
          <tfoot>
            <tr>
              <th style={{ position: 'sticky', left: 0, zIndex: 10 }}>
                COLUMN TOTAL
              </th>
              {feeItems.map(item => (
                <th key={item.id} style={{ textAlign: 'right', paddingRight: '24px' }}>
                  {(columnTotals[item.id] || 0).toLocaleString()}
                </th>
              ))}
              <th style={{ textAlign: 'right', paddingRight: '24px', color: '#16a34a' }}>
                {Object.values(columnTotals).reduce((a, b) => a + b, 0).toLocaleString()}
              </th>
            </tr>
          </tfoot>
        </table>
      </FeeMappingTable>

      {/* Legend Footer */}
      <div style={{ display: 'flex', alignItems: 'center', padding: '16px 24px', borderTop: '1px solid #e2e8f0', background: '#fff', borderBottomLeftRadius: '8px', borderBottomRightRadius: '8px' }}>
        <div style={{ display: 'flex', gap: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#475569', fontWeight: '500' }}>
            <div style={{ width: '16px', height: '16px', border: '1px solid #fde047', background: '#fefce8', borderRadius: '4px' }}></div>
            Modified
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#475569', fontWeight: '500' }}>
            <div style={{ width: '16px', height: '16px', border: '1px solid #e2e8f0', background: '#f8fafc', borderRadius: '4px' }}></div>
            Zero Value
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#16a34a', fontWeight: '500' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '16px', height: '16px', borderRadius: '50%', border: '1px solid #16a34a' }}>
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
            </div>
            Auto-saved
          </div>
        </div>
      </div>

      <AlertModal
        show={alertConfig.show}
        title={alertConfig.title}
        message={alertConfig.message}
        type={alertConfig.type}
        onClose={() => setAlertConfig({ ...alertConfig, show: false })}
      />
    </div>
  );
};

export default ClassRulesTab;