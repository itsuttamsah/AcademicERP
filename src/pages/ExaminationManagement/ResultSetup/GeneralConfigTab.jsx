import React, { useState, useEffect } from 'react';
import { Save, RefreshCcw } from 'lucide-react';
import { useSchedule } from '@/context/ScheduleContext';
import SearchableSelect from '@/components/SearchableSelect';
import AlertModal from '@/components/AlertModal';
import apiClient from '@/utils/apiClient';
import { confirmDialog, alertDialog } from '@/components/ConfirmDialog';
// ── Shared UI Components ─────────────────────────────────────────────────────

const ConfigCard = ({ title, children }) => (
  <div style={{ border: '1.5px solid #e2e8f0', borderRadius: '6px', background: '#fff', height: '100%', display: 'flex', flexDirection: 'column', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
    <div style={{ background: 'linear-gradient(135deg,#f1f5f9,#e8f0fb)', padding: '10px 16px', borderBottom: '1.5px solid #e2e8f0', display: 'flex', alignItems: 'center' }}>
      <h3 style={{ fontSize: '13px', fontWeight: '700', color: 'var(--primary)', margin: 0, letterSpacing: '0.3px' }}>{title}</h3>
    </div>
    <div style={{ padding: '16px', flex: 1, display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {children}
    </div>
  </div>
);

const ChkRow = ({ label, checked, onChange }) => (
  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', userSelect: 'none' }}>
    <div style={{
      width: '16px', height: '16px',
      border: `2px solid ${checked ? 'var(--primary)' : '#94a3b8'}`,
      borderRadius: '3px',
      background: checked ? 'var(--primary)' : '#fff',
      display: 'flex', justifyContent: 'center', alignItems: 'center',
      transition: 'all 0.15s ease', flexShrink: 0
    }}>
      {checked && <div style={{ width: '4px', height: '8px', border: 'solid white', borderWidth: '0 2px 2px 0', transform: 'rotate(45deg)', marginBottom: '2px' }} />}
      <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} style={{ display: 'none' }} />
    </div>
    <span style={{ fontSize: '13px', color: '#334155', fontWeight: '500' }}>{label}</span>
  </label>
);

const ToggleSwitch = ({ label, value, onChange }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', borderBottom: '1px solid #f1f5f9', gap: '12px' }}>
    <span style={{ fontSize: '13px', color: '#334155', flex: 1, fontWeight: '500', lineHeight: '1.4' }}>{label}</span>
    <div
      onClick={() => onChange(!value)}
      style={{
        display: 'inline-flex', alignItems: 'center', borderRadius: '20px',
        width: '60px', height: '26px', position: 'relative', flexShrink: 0,
        background: value ? 'var(--primary)' : '#cbd5e1',
        cursor: 'pointer', transition: 'background 0.3s'
      }}
    >
      <div style={{
        position: 'absolute', width: '20px', height: '20px',
        background: '#fff', borderRadius: '50%',
        boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
        left: value ? '36px' : '3px', transition: 'left 0.3s'
      }} />
      <span style={{
        fontSize: '9px', fontWeight: '900', position: 'absolute',
        color: value ? '#fff' : '#64748b',
        left: value ? '7px' : '28px',
        userSelect: 'none', letterSpacing: '0.5px'
      }}>
        {value ? 'YES' : 'NO'}
      </span>
    </div>
  </div>
);

const ClasswiseTable = ({ classes, values, onChange, options, label }) => (
  <div style={{ marginTop: '8px', border: '1.5px solid #e2e8f0', borderRadius: '4px', background: '#fff' }}>
    <div style={{ maxHeight: '220px', overflowY: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
        <thead style={{ position: 'sticky', top: 0, zIndex: 5 }}>
          <tr style={{ background: '#f8fafc' }}>
            <th style={{ padding: '8px 12px', textAlign: 'left', color: '#475569', fontWeight: '700', borderBottom: '1.5px solid #e2e8f0', width: '40%', fontSize: '11px' }}>CLASS</th>
            <th style={{ padding: '8px 12px', textAlign: 'left', color: '#475569', fontWeight: '700', borderBottom: '1.5px solid #e2e8f0', fontSize: '11px' }}>{label}</th>
          </tr>
        </thead>
        <tbody>
          {classes.map((cls, idx) => (
            <tr key={cls.id} style={{ borderBottom: idx === classes.length - 1 ? 'none' : '1px solid #f1f5f9' }}>
              <td style={{ padding: '8px 12px', color: '#334155', fontWeight: '600', fontSize: '12px' }}>{cls.name || cls.class_name}</td>
              <td style={{ padding: '8px 12px' }}>
                <SearchableSelect
                  options={options}
                  value={values[cls.id] || options[0]?.value}
                  onChange={v => onChange(cls.id, v)}
                  hideSearch={true}
                  menuPortalTarget={document.body}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);

const FailStarTable = ({ classes, values, onChange }) => (
  <div style={{ marginTop: '8px', border: '1.5px solid #e2e8f0', borderRadius: '4px', background: '#fff' }}>
    <div style={{ maxHeight: '220px', overflowY: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
        <thead style={{ position: 'sticky', top: 0, zIndex: 5 }}>
          <tr style={{ background: '#f8fafc' }}>
            <th style={{ padding: '8px 12px', textAlign: 'left', color: '#475569', fontWeight: '700', borderBottom: '1.5px solid #e2e8f0', width: '40%', fontSize: '11px' }}>CLASS</th>
            <th style={{ padding: '8px 12px', textAlign: 'left', color: '#475569', fontWeight: '700', borderBottom: '1.5px solid #e2e8f0', fontSize: '11px' }}>SHOW * IN</th>
          </tr>
        </thead>
        <tbody>
          {classes.map((cls, idx) => {
            const row = values[cls.id] || { th: false, pr: false, both: false };
            return (
              <tr key={cls.id} style={{ borderBottom: idx === classes.length - 1 ? 'none' : '1px solid #f1f5f9' }}>
                <td style={{ padding: '10px 12px', color: '#334155', fontWeight: '600', fontSize: '12px' }}>{cls.name || cls.class_name}</td>
                <td style={{ padding: '10px 12px' }}>
                  <div style={{ display: 'flex', gap: '16px' }}>
                    <ChkRow label="TH" checked={row.th} onChange={v => onChange(cls.id, 'th', v)} />
                    <ChkRow label="PR" checked={row.pr} onChange={v => onChange(cls.id, 'pr', v)} />
                    <ChkRow label="BOTH" checked={row.both} onChange={v => onChange(cls.id, 'both', v)} />
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  </div>
);

const ConditionTable = ({ classes, values, onChange, formulas, results }) => (
  <div style={{ marginTop: '8px', border: '1.5px solid #e2e8f0', borderRadius: '4px', background: '#fff' }}>
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', minWidth: '700px' }}>
        <thead>
          <tr style={{ background: '#f1f5f9' }}>
            <th rowSpan="2" style={{ padding: '8px 12px', fontSize: '11px', fontWeight: '800', color: '#475569', borderBottom: '1.5px solid #e2e8f0', borderRight: '1.5px solid #e2e8f0', textAlign: 'left' }}>CLASS</th>
            <th colSpan="2" style={{ padding: '8px 12px', fontSize: '11px', fontWeight: '800', color: '#475569', borderBottom: '1px solid #e2e8f0', textAlign: 'center', borderRight: '1.5px solid #e2e8f0' }}>CONDITION 1</th>
            <th colSpan="2" style={{ padding: '8px 12px', fontSize: '11px', fontWeight: '800', color: '#475569', borderBottom: '1px solid #e2e8f0', textAlign: 'center' }}>CONDITION 2</th>
          </tr>
          <tr style={{ background: '#f1f5f9' }}>
            <th style={{ padding: '6px 8px', fontSize: '10px', fontWeight: '700', color: '#64748b', borderBottom: '1.5px solid #e2e8f0', textAlign: 'left' }}>FORMULA</th>
            <th style={{ padding: '6px 8px', fontSize: '10px', fontWeight: '700', color: '#64748b', borderBottom: '1.5px solid #e2e8f0', textAlign: 'left', borderRight: '1.5px solid #e2e8f0' }}>RESULT</th>
            <th style={{ padding: '6px 8px', fontSize: '10px', fontWeight: '700', color: '#64748b', borderBottom: '1.5px solid #e2e8f0', textAlign: 'left' }}>FORMULA</th>
            <th style={{ padding: '6px 8px', fontSize: '10px', fontWeight: '700', color: '#64748b', borderBottom: '1.5px solid #e2e8f0', textAlign: 'left' }}>RESULT</th>
          </tr>
        </thead>
        <tbody>
          {classes.map((cls) => {
            const row = values[cls.id] || { formula1: 'None', result1: 'Fail', formula2: 'None', result2: 'Pass' };
            return (
              <tr key={cls.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '6px 10px', fontWeight: '700', color: '#334155', borderRight: '1px solid #f1f5f9', fontSize: '12px' }}>{cls.name || cls.class_name}</td>
                <td style={{ padding: '5px 8px', verticalAlign: 'middle' }}>
                  <SearchableSelect options={formulas} value={row.formula1} onChange={v => onChange(cls.id, 'formula1', v)} hideSearch={true} menuPortalTarget={document.body} />
                </td>
                <td style={{ padding: '5px 8px', verticalAlign: 'middle', borderRight: '1px solid #f1f5f9' }}>
                  <SearchableSelect options={results} value={row.result1} onChange={v => onChange(cls.id, 'result1', v)} hideSearch={true} menuPortalTarget={document.body} />
                </td>
                <td style={{ padding: '5px 8px', verticalAlign: 'middle' }}>
                  <SearchableSelect options={formulas} value={row.formula2} onChange={v => onChange(cls.id, 'formula2', v)} hideSearch={true} menuPortalTarget={document.body} />
                </td>
                <td style={{ padding: '5px 8px', verticalAlign: 'middle' }}>
                  <SearchableSelect options={results} value={row.result2} onChange={v => onChange(cls.id, 'result2', v)} hideSearch={true} menuPortalTarget={document.body} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  </div>
);

// ── Main Component ────────────────────────────────────────────────────────────

const GeneralConfigTab = () => {
  const { classes = [] } = useSchedule();

  const defaultConfig = {
    // Rank
    showRankForFail: false,
    rankAsAll: 'PercentageWise',
    rankForClasswise: false,
    rankClasswise: {},
    // Division
    showDivisionForFail: false,
    divisionType: 'PercentageWise',
    // Comment
    allowSubjectwiseComment: false,
    commentAsAll: 'PercentageWise',
    commentForClasswise: false,
    commentClasswise: {},
    // GPA
    gpaFormula: 'AverageOfSubjectGPA',
    gpaClasswise: false,
    gpaClasswiseData: {},
    gradeHideGPA: '',
    gradeHideGPACount: 0,
    gradeHideSubjectGPA: '',
    activeMajorMinor: false,
    // Symbol
    resultPass: 'PASS',
    resultFail: 'FAIL',
    resultPassGrace: 'PASS',
    absentSymbol: 'AB',
    withheldSymbol: 'W',
    noOfDecimal: 0,
    symbolReExam: '',
    resultPassReExam: '',
    resultFailReExam: '',
    resultAbsent: 'FAIL',
    resultWithheld: 'W',
    symbolDisqualified: 'DQ',
    symbolExpelled: 'EX',
    // Grace Marks
    allowGraceEntryStudentWise: false,
    allowGraceEntrySubjectWise: false,
    allowGraceEntryClassWise: false,
    allowGraceEntryTeacherWise: true,
    maxGracePerSubject: 0,
    maxTotalGrace: 0,
    maxSubjectsForGrace: 0,
    allowMarksVerification: true,
    // Ledger & Marksheet
    showStudentPhoto: false,
    showQRCode: false,
    showSNInLedger: true,
    showAttendanceInLedger: true,
    showRankInMarksheet: true,
    showGradePointInMarksheet: true,
    // Fail star
    failStarTH: false,
    failStarPR: false,
    failStarBOTH: false,
    failStarClasswise: false,
    failStarClasswiseData: {},
    // Condition
    conditionAll: { formula1: 'FailInTHPassInTotal', result1: 'Fail', formula2: 'None', result2: 'Pass' },
    conditionClasswise: false,
    conditionClasswiseData: {},
    // General toggles
    calcECA: false,
    allowExtraSubject: false,
    allSubjectClassTeacher: false,
    marksheetBeforeResultTeacher: false,
    marksheetBeforeResultClassTeacher: false,
    marksheetBeforeResultAdmin: false,
    tabulationBeforeResultTeacher: false,
    tabulationBeforeResultClassTeacher: false,
    tabulationBeforeResultAdmin: false,
    includeReExamRegular: false,
    allowClasswiseDivGrade: false,
    allowExamTypeGrade: false,
  };

  const [config, setConfig] = useState(defaultConfig);
  const [loading, setLoading] = useState(false);
  const [modal, setModal] = useState({ show: false, title: '', message: '', type: 'success' });

  const updateConfig = (key, value) => setConfig(prev => ({ ...prev, [key]: value }));

  const fetchConfig = async () => {
    try {
      setLoading(true);
      const data = await apiClient.get('/api/exam-setup/general-config');
      if (data && Object.keys(data).length > 0) {
        setConfig(prev => ({ ...prev, ...data }));
      }
    } catch (err) {
      console.error('Failed to fetch exam setup config', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchConfig(); }, []);

  const handleSave = async () => {
    try {
      setLoading(true);
      await apiClient.post('/api/exam-setup/general-config', config);
      setModal({ show: true, title: 'Success', message: 'Configuration saved successfully!', type: 'success' });
    } catch (err) {
      setModal({ show: true, title: 'Error', message: err.message, type: 'danger' });
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async () => {
    if (await confirmDialog('Reset all changes? This will reload the last saved settings.')) {
      fetchConfig();
    }
  };

  const RANK_OPTIONS = [
    { value: 'PercentageWise', label: 'Percentage Wise' },
    { value: 'GPAWise', label: 'GPA Wise' },
    { value: 'RankWise', label: 'Rank Wise' },
  ];
  const GPA_OPTIONS = [
    { value: 'AverageOfSubjectGPA', label: 'Average of Subject GPA' },
    { value: 'GPAAsFullMark', label: 'GPA as Full Mark' },
  ];
  const FAIL_FORMULA_OPTIONS = [
    { value: 'FailInTHPassInTotal', label: 'Fail in TH and Pass in Total' },
    { value: 'FailInPRPassInTotal', label: 'Fail in PR and Pass in Total' },
    { value: 'FailInBothPassInTotal', label: 'Fail in Both and Pass in Total' },
    { value: 'FailInTotal', label: 'Fail in Total' },
    { value: 'None', label: 'None' },
  ];
  const RESULT_OPTIONS = [
    { value: 'Fail', label: 'Fail' },
    { value: 'Pass', label: 'Pass' },
  ];

  const SYMBOL_FIELDS = [
    ['resultPass', 'Result For Pass Student'],
    ['resultFail', 'Result For Fail Student'],
    ['resultPassGrace', 'Result for Pass With Grace Mark'],
    ['absentSymbol', 'Absent Symbol'],
    ['withheldSymbol', 'With Held Symbol'],
    ['noOfDecimal', 'No. of Decimal'],
    ['symbolReExam', 'Symbol For ReExam'],
    ['resultPassReExam', 'Result For Pass Student (ReExam)'],
    ['resultFailReExam', 'Result For Fail Student (ReExam)'],
    ['resultAbsent', 'Result For Absent Student'],
    ['resultWithheld', 'Result For Withheld Student'],
    ['symbolDisqualified', 'Symbol For Disqualified'],
    ['symbolExpelled', 'Symbol For Expelled'],
  ];

  const GENERAL_TOGGLES = [
    ['calcECA', 'Do you want to Calculate ECA subject in Result?'],
    ['allowExtraSubject', 'Do you want to Allow extra subject in Subject Mapping?'],
    ['allSubjectClassTeacher', 'Allow all subject mark entries for Class Teacher login?'],
    ['marksheetBeforeResultTeacher', 'Show Marksheet before Result DateTime in Teacher Login?'],
    ['marksheetBeforeResultClassTeacher', 'Show Marksheet before Result DateTime in Class Teacher Login?'],
    ['marksheetBeforeResultAdmin', 'Show Marksheet before Result DateTime in Admin Login?'],
    ['tabulationBeforeResultTeacher', 'Show Tabulation before Result DateTime in Teacher Login?'],
    ['tabulationBeforeResultClassTeacher', 'Show Tabulation before Result DateTime in Class Teacher Login?'],
    ['tabulationBeforeResultAdmin', 'Show Tabulation before Result DateTime in Admin Login?'],
    ['includeReExamRegular', 'Include re-exam marks in the regular exam?'],
    ['allowClasswiseDivGrade', 'Allow class wise Division & Grade Setup?'],
    ['allowExamTypeGrade', 'Allow Exam Type wise Grade Setup?'],
    ['allowGpaFromCredits', 'Calculate GPA from Subject Credits?'],
  ];

  if (loading && !config.resultPass) {
    return (
      <div style={{ padding: '60px', textAlign: 'center', color: '#64748b', fontSize: '14px' }}>
        Loading configuration...
      </div>
    );
  }

  return (
    <div className="animate-fadeIn" style={{ padding: 'var(--tab-content-padding)', background: '#f8fafc', overflowY: 'auto', maxHeight: 'calc(100vh - 160px)' }}>

      {/* 2-column grid for cards */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', alignItems: 'start', marginBottom: '16px' }}>

        {/* ── LEFT COLUMN ────────────────────────────────────────────────── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

          <ConfigCard title="Student Rank">
            <ChkRow label="Show Rank for Fail Student" checked={config.showRankForFail} onChange={v => updateConfig('showRankForFail', v)} />
            <div>
              <label style={labelStyle}>Show Rank as (For all Classes)</label>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                <div style={{ flex: 1 }}>
                  <SearchableSelect options={RANK_OPTIONS} value={config.rankAsAll} onChange={v => updateConfig('rankAsAll', v)} hideSearch={true} menuPortalTarget={document.body} />
                </div>
                <ChkRow label="Classwise" checked={config.rankForClasswise} onChange={v => updateConfig('rankForClasswise', v)} />
              </div>
            </div>
            {config.rankForClasswise && (
              <ClasswiseTable classes={classes} options={RANK_OPTIONS} label="RANK AS" values={config.rankClasswise} onChange={(cid, v) => setConfig(c => ({ ...c, rankClasswise: { ...c.rankClasswise, [cid]: v } }))} />
            )}
          </ConfigCard>

          <ConfigCard title="Division">
            <ChkRow label="Show Division for Fail Student" checked={config.showDivisionForFail} onChange={v => updateConfig('showDivisionForFail', v)} />
            <div>
              <label style={labelStyle}>Division Type</label>
              <SearchableSelect options={RANK_OPTIONS} value={config.divisionType} onChange={v => updateConfig('divisionType', v)} hideSearch={true} menuPortalTarget={document.body} />
            </div>
          </ConfigCard>

          <ConfigCard title="Comment">
            <ChkRow label="Allow Subjectwise Comment" checked={config.allowSubjectwiseComment} onChange={v => updateConfig('allowSubjectwiseComment', v)} />
            <div>
              <label style={labelStyle}>Show Comment as (For all Classes)</label>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                <div style={{ flex: 1 }}>
                  <SearchableSelect options={RANK_OPTIONS} value={config.commentAsAll} onChange={v => updateConfig('commentAsAll', v)} hideSearch={true} menuPortalTarget={document.body} />
                </div>
                <ChkRow label="Classwise" checked={config.commentForClasswise} onChange={v => updateConfig('commentForClasswise', v)} />
              </div>
            </div>
            {config.commentForClasswise && (
              <ClasswiseTable classes={classes} options={RANK_OPTIONS} label="COMMENT AS" values={config.commentClasswise} onChange={(cid, v) => setConfig(c => ({ ...c, commentClasswise: { ...c.commentClasswise, [cid]: v } }))} />
            )}
          </ConfigCard>

          <ConfigCard title="GPA Configuration">
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>GPA Formula (For all Classes)</label>
                <SearchableSelect options={GPA_OPTIONS} value={config.gpaFormula} onChange={v => updateConfig('gpaFormula', v)} hideSearch={true} menuPortalTarget={document.body} />
              </div>
              <div style={{ paddingTop: '20px' }}>
                <ChkRow label="Classwise" checked={config.gpaClasswise} onChange={v => updateConfig('gpaClasswise', v)} />
              </div>
            </div>
            {config.gpaClasswise && (
              <ClasswiseTable classes={classes} options={GPA_OPTIONS} label="GPA FORMULA" values={config.gpaClasswiseData} onChange={(cid, v) => setConfig(c => ({ ...c, gpaClasswiseData: { ...c.gpaClasswiseData, [cid]: v } }))} />
            )}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div>
                <label style={labelStyle}>Grade (Hide GPA Value)</label>
                <input type="text" value={config.gradeHideGPA} onChange={e => updateConfig('gradeHideGPA', e.target.value)} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Min Grade Count</label>
                <input type="number" value={config.gradeHideGPACount} onChange={e => updateConfig('gradeHideGPACount', e.target.value)} style={inputStyle} />
              </div>
            </div>
            <ChkRow label="Active Major Minor Grading System" checked={config.activeMajorMinor} onChange={v => updateConfig('activeMajorMinor', v)} />
          </ConfigCard>
        </div>

        {/* ── RIGHT COLUMN ───────────────────────────────────────────────── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

          <ConfigCard title="Symbol">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {SYMBOL_FIELDS.map(([key, label]) => (
                <div key={key} style={{ display: 'grid', gridTemplateColumns: '1.5fr 2fr', alignItems: 'center', gap: '12px' }}>
                  <label style={{ fontSize: '12.5px', fontWeight: '500', color: '#475569' }}>{label}</label>
                  <input
                    type={key === 'noOfDecimal' ? 'number' : 'text'}
                    value={config[key]}
                    onChange={e => updateConfig(key, e.target.value)}
                    style={inputStyle}
                  />
                </div>
              ))}
            </div>
          </ConfigCard>

          <ConfigCard title="Grace Marks">
            <ChkRow label="Allow Grace Mark Entry Student Wise" checked={config.allowGraceEntryStudentWise} onChange={v => updateConfig('allowGraceEntryStudentWise', v)} />
            <ChkRow label="Allow Grace Mark Entry Subject Wise" checked={config.allowGraceEntrySubjectWise} onChange={v => updateConfig('allowGraceEntrySubjectWise', v)} />
            <ChkRow label="Allow Grace Mark Entry Class Wise" checked={config.allowGraceEntryClassWise} onChange={v => updateConfig('allowGraceEntryClassWise', v)} />
            <ChkRow label="Allow Grace Mark Entry Teacher Wise" checked={config.allowGraceEntryTeacherWise} onChange={v => updateConfig('allowGraceEntryTeacherWise', v)} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px', marginTop: '4px' }}>
              <div>
                <label style={labelStyle}>Max Mark / Sub</label>
                <input type="number" value={config.maxGracePerSubject} onChange={e => updateConfig('maxGracePerSubject', e.target.value)} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Max Total Grace</label>
                <input type="number" value={config.maxTotalGrace} onChange={e => updateConfig('maxTotalGrace', e.target.value)} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Max Subjects</label>
                <input type="number" value={config.maxSubjectsForGrace} onChange={e => updateConfig('maxSubjectsForGrace', e.target.value)} style={inputStyle} />
              </div>
            </div>
          </ConfigCard>

          <ConfigCard title="Ledger & Marksheet Settings">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <ChkRow label="Show Student Photo in Marksheet" checked={config.showStudentPhoto} onChange={v => updateConfig('showStudentPhoto', v)} />
              <ChkRow label="Show QR Code in Marksheet" checked={config.showQRCode} onChange={v => updateConfig('showQRCode', v)} />
              <ChkRow label="Show S.N. in Tabulation Ledger" checked={config.showSNInLedger} onChange={v => updateConfig('showSNInLedger', v)} />
              <ChkRow label="Show Attendance in Tabulation Ledger" checked={config.showAttendanceInLedger} onChange={v => updateConfig('showAttendanceInLedger', v)} />
              <ChkRow label="Show Rank in Marksheet" checked={config.showRankInMarksheet} onChange={v => updateConfig('showRankInMarksheet', v)} />
              <ChkRow label="Show Grade Point in Marksheet" checked={config.showGradePointInMarksheet} onChange={v => updateConfig('showGradePointInMarksheet', v)} />
            </div>
          </ConfigCard>

          <ConfigCard title="Show * for Fail Subject">
            <label style={labelStyle}>For all Classes</label>
            <div style={{ display: 'flex', gap: '20px', alignItems: 'center' }}>
              <ChkRow label="TH" checked={config.failStarTH} onChange={v => updateConfig('failStarTH', v)} />
              <ChkRow label="PR" checked={config.failStarPR} onChange={v => updateConfig('failStarPR', v)} />
              <ChkRow label="BOTH" checked={config.failStarBOTH} onChange={v => updateConfig('failStarBOTH', v)} />
              <div style={{ marginLeft: 'auto' }}>
                <ChkRow label="For Classwise" checked={config.failStarClasswise} onChange={v => updateConfig('failStarClasswise', v)} />
              </div>
            </div>
            {config.failStarClasswise && (
              <FailStarTable
                classes={classes}
                values={config.failStarClasswiseData}
                onChange={(cid, f, v) => setConfig(c => ({ ...c, failStarClasswiseData: { ...c.failStarClasswiseData, [cid]: { ...(c.failStarClasswiseData[cid] || {}), [f]: v } } }))}
              />
            )}
          </ConfigCard>
        </div>
      </div>

      {/* ── Full Width: Condition for Fail/Pass ──────────────────────────── */}
      <div style={{ marginBottom: '16px' }}>
        <ConfigCard title="Condition for Fail / Pass">
          <label style={labelStyle}>Set Result as (For all Classes)</label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0', border: '1.5px solid #e2e8f0', borderRadius: '4px', overflow: 'hidden', marginBottom: '10px' }}>
            <div style={{ borderRight: '1.5px solid #e2e8f0' }}>
              <div style={{ background: '#f8fafc', padding: '6px', borderBottom: '1px solid #e2e8f0', textAlign: 'center', fontSize: '10px', fontWeight: '900', color: '#475569' }}>CONDITION 1</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr' }}>
                <div style={{ padding: '8px', borderRight: '1px solid #f1f5f9' }}>
                  <label style={{ fontSize: '9px', fontWeight: '800', color: '#94a3b8', display: 'block', marginBottom: '4px' }}>FORMULA</label>
                  <SearchableSelect options={FAIL_FORMULA_OPTIONS} value={config.conditionAll.formula1} onChange={v => setConfig(c => ({ ...c, conditionAll: { ...c.conditionAll, formula1: v } }))} hideSearch={true} menuPortalTarget={document.body} />
                </div>
                <div style={{ padding: '8px' }}>
                  <label style={{ fontSize: '9px', fontWeight: '800', color: '#94a3b8', display: 'block', marginBottom: '4px' }}>RESULT</label>
                  <SearchableSelect options={RESULT_OPTIONS} value={config.conditionAll.result1} onChange={v => setConfig(c => ({ ...c, conditionAll: { ...c.conditionAll, result1: v } }))} hideSearch={true} menuPortalTarget={document.body} />
                </div>
              </div>
            </div>
            <div>
              <div style={{ background: '#f8fafc', padding: '6px', borderBottom: '1px solid #e2e8f0', textAlign: 'center', fontSize: '10px', fontWeight: '900', color: '#475569' }}>CONDITION 2</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr' }}>
                <div style={{ padding: '8px', borderRight: '1px solid #f1f5f9' }}>
                  <label style={{ fontSize: '9px', fontWeight: '800', color: '#94a3b8', display: 'block', marginBottom: '4px' }}>FORMULA</label>
                  <SearchableSelect options={FAIL_FORMULA_OPTIONS} value={config.conditionAll.formula2} onChange={v => setConfig(c => ({ ...c, conditionAll: { ...c.conditionAll, formula2: v } }))} hideSearch={true} menuPortalTarget={document.body} />
                </div>
                <div style={{ padding: '8px' }}>
                  <label style={{ fontSize: '9px', fontWeight: '800', color: '#94a3b8', display: 'block', marginBottom: '4px' }}>RESULT</label>
                  <SearchableSelect options={RESULT_OPTIONS} value={config.conditionAll.result2} onChange={v => setConfig(c => ({ ...c, conditionAll: { ...c.conditionAll, result2: v } }))} hideSearch={true} menuPortalTarget={document.body} />
                </div>
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <ChkRow label="For Classwise" checked={config.conditionClasswise} onChange={v => updateConfig('conditionClasswise', v)} />
          </div>
          {config.conditionClasswise && (
            <ConditionTable
              classes={classes}
              formulas={FAIL_FORMULA_OPTIONS}
              results={RESULT_OPTIONS}
              values={config.conditionClasswiseData}
              onChange={(cid, f, v) => setConfig(c => ({ ...c, conditionClasswiseData: { ...c.conditionClasswiseData, [cid]: { ...(c.conditionClasswiseData[cid] || {}), [f]: v } } }))}
            />
          )}
        </ConfigCard>
      </div>

      {/* ── Full Width: General Toggles ───────────────────────────────────── */}
      <div style={{ marginBottom: '24px' }}>
        <ConfigCard title="General Settings">
          <div style={{ border: '1.5px solid #e2e8f0', borderRadius: '4px', overflow: 'hidden' }}>
            {GENERAL_TOGGLES.map(([key, label]) => (
              <ToggleSwitch key={key} label={label} value={!!config[key]} onChange={v => updateConfig(key, v)} />
            ))}
          </div>
        </ConfigCard>
      </div>

      {/* ── Action Buttons ────────────────────────────────────────────────── */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: '12px' }}>
        <button
          onClick={handleReset}
          disabled={loading}
          style={{ height: '38px', padding: '0 24px', backgroundColor: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', borderRadius: '4px', cursor: 'pointer', fontWeight: '600', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}
        >
          <RefreshCcw size={14} />
          Reset
        </button>
        <button
          onClick={handleSave}
          disabled={loading}
          style={{ height: '38px', padding: '0 28px', background: 'var(--primary)', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: '600', fontSize: '13px', opacity: loading ? 0.7 : 1, display: 'flex', alignItems: 'center', gap: '6px' }}
        >
          <Save size={14} />
          {loading ? 'Saving...' : 'Save Configuration'}
        </button>
      </div>

      <AlertModal
        show={modal.show}
        title={modal.title}
        message={modal.message}
        type={modal.type}
        onClose={() => setModal({ ...modal, show: false })}
      />
    </div>
  );
};

// ── Styles ────────────────────────────────────────────────────────────────────
const labelStyle = {
  fontSize: '11px', color: '#64748b', fontWeight: '700',
  display: 'block', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.3px'
};

const inputStyle = {
  width: '100%', height: '32px', border: '1px solid #cbd5e1',
  borderRadius: '3px', padding: '0 10px', fontSize: '13px',
  color: '#334155', outline: 'none', background: '#fff',
  boxSizing: 'border-box'
};

export default GeneralConfigTab;
