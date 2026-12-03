import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Calendar } from 'lucide-react';
import NepaliDate from 'nepali-date-converter';
import { useSchedule } from '../context/ScheduleContext';
import { formatDate, normalizeDate } from '../utils/formatters';

const BS_MONTH_NAMES_NEP = [
  "वैशाख", "जेठ", "असार", "साउन", "भदौ", "असोज",
  "कार्तिक", "मंसिर", "पुस", "माघ", "फागुन", "चैत"
];

const NEPALI_WEEKDAYS = ['आ', 'सो', 'मं', 'बु', 'बि', 'शु', 'श'];

const toNepaliNumber = (num) => {
  const nepaliDigits = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];
  return num.toString().split('').map(digit => nepaliDigits[digit] || digit).join('');
};

// `mode` is explicit and authoritative: 'bs' (default) or 'ad'.
// Previously this component tried to *infer* whether `value` was an AD or BS
// date by checking `year.startsWith('20') && year < 2070`. That heuristic is
// unsound: BS years are currently also in the 20xx range (e.g. 2063, 2081),
// so a perfectly ordinary BS date of birth like 2063-03-08 would be
// misclassified as AD, silently corrupting the conversion. The caller
// always knows which calendar a given field represents, so it's passed in
// directly instead of guessed.
const NepaliDatePicker = ({ value, onChange, placeholder, className, style, usePortal = false, mode: explicitMode }) => {
  const { schoolInfo } = useSchedule();

  // Follow General Configuration page settings:
  // If `mode` is explicitly passed (e.g. mode="ad" or mode="bs"), use it.
  // Otherwise default to General Configuration base_date_style ('A.D.' -> 'ad', 'B.S.' -> 'bs').
  const defaultMode = (schoolInfo?.base_date_style === 'A.D.' || schoolInfo?.base_date_style === 'AD') ? 'ad' : 'bs';
  const mode = explicitMode || defaultMode;

  const config = {
    date_format: schoolInfo?.date_format || 'YYYY-MM-DD',
    date_separator: schoolInfo?.date_separator || '-'
  };

  const [isOpen, setIsOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState(null); // 'month' or 'year'
  const [inputValue, setInputValue] = useState(normalizeDate(value));
  const [popupPos, setPopupPos] = useState({ top: 0, left: 0 });
  const containerRef = useRef(null);
  const popupRef = useRef(null);
  const yearListRef = useRef(null);

  // Parse incoming value into BS date parts.
  const parseParts = (v) => {
    if (!v) return null;
    const norm = normalizeDate(v);
    const parts = norm.split('-');
    if (parts.length !== 3) return null;

    let y = parseInt(parts[0]);
    let m = parseInt(parts[1]) - 1;
    let d = parseInt(parts[2]);

    if (mode === 'ad') {
      try {
        const [adY, adM, adD] = norm.split('-').map(Number);
        const adDate = new Date(adY, adM - 1, adD);
        const nd = NepaliDate.fromAD(adDate);
        return { y: nd.getYear(), m: nd.getMonth(), d: nd.getDate() };
      } catch (err) {
        return null;
      }
    }

    return { y, m, d };
  };

  const [viewState, setViewState] = useState(() => {
    const p = parseParts(value);
    const today = new NepaliDate();
    return { y: p ? p.y : today.getYear(), m: p ? p.m : today.getMonth() };
  });

  // Sync internal input value when external value changes
  useEffect(() => {
    const p = parseParts(value);
    if (p) {
      const sep = config.date_separator || '-';
      setInputValue(`${p.y}${sep}${String(p.m + 1).padStart(2, '0')}${sep}${String(p.d).padStart(2, '0')}`);
      setViewState({ y: p.y, m: p.m });
    } else {
      setInputValue('');
    }
  }, [value, mode, config.date_separator]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      const clickedOutsideContainer = containerRef.current && !containerRef.current.contains(e.target);
      const clickedOutsidePopup = popupRef.current ? !popupRef.current.contains(e.target) : true;

      if (clickedOutsideContainer && clickedOutsidePopup) {
        setIsOpen(false);
        setActiveDropdown(null);
      }
    };

    const handleScroll = (e) => {
      if (isOpen && usePortal) {
        if (!popupRef.current || !popupRef.current.contains(e.target)) {
          setIsOpen(false);
          setActiveDropdown(null);
        }
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('scroll', handleScroll, true);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [isOpen, usePortal]);

  const handleToggle = () => {
    if (isOpen) {
      setIsOpen(false);
      setActiveDropdown(null);
      return;
    }
    if (containerRef.current && usePortal) {
      const rect = containerRef.current.getBoundingClientRect();
      setPopupPos({
        top: rect.bottom + window.scrollY + 5,
        left: rect.left + window.scrollX
      });
    }
    setIsOpen(true);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Tab' || e.key === 'Escape') {
      setIsOpen(false);
      setActiveDropdown(null);
    }
  };

  const getDaysInMonth = (y, m) => {
    for (let d = 32; d >= 28; d--) {
      try {
        const test = new NepaliDate(y, m, d);
        if (test.getYear() === y && test.getMonth() === m && test.getDate() === d) return d;
      } catch (e) { }
    }
    return 30;
  };

  const handleInputChange = (e) => {
    const raw = e.target.value;
    const sep = config.date_separator || '-';
    const isDeleting = e.nativeEvent?.inputType?.startsWith('delete') || raw.length < inputValue.length;

    // Extract numeric digits
    let digits = raw.replace(/[^0-9]/g, '');

    if (digits.length === 0) {
      setInputValue('');
      onChange('');
      return;
    }

    // 1. Year (max 4 digits)
    let yStr = digits.slice(0, 4);

    // 2. Month (digits 5 & 6, max 12)
    let mStr = '';
    if (digits.length >= 5) {
      if (digits.length === 5 && !isDeleting) {
        const firstM = parseInt(digits[4]);
        if (firstM > 1) {
          digits = digits.slice(0, 4) + '0' + digits.slice(4);
        }
      }

      if (digits.length >= 6) {
        let mNum = parseInt(digits.slice(4, 6));
        if (mNum > 12) mNum = 12;
        if (mNum === 0) mNum = 1;
        mStr = String(mNum).padStart(2, '0');
      } else {
        mStr = digits.slice(4, 5);
      }
    }

    // 3. Day (digits 7 & 8, max 32 / max days in month)
    let dStr = '';
    if (digits.length >= 7) {
      if (digits.length === 7 && !isDeleting) {
        const firstD = parseInt(digits[6]);
        if (firstD > 3) {
          digits = digits.slice(0, 6) + '0' + digits.slice(6);
        }
      }

      if (digits.length >= 8) {
        let dNum = parseInt(digits.slice(6, 8));
        const yNum = parseInt(yStr) || new NepaliDate().getYear();
        const mNum = mStr ? parseInt(mStr) - 1 : 0;
        const maxDays = getDaysInMonth(yNum, mNum);

        if (dNum > maxDays) dNum = maxDays;
        if (dNum === 0) dNum = 1;
        dStr = String(dNum).padStart(2, '0');
      } else {
        dStr = digits.slice(6, 7);
      }
    }

    // Reconstruct input format
    let val = yStr;
    if (digits.length > 4 || mStr) {
      val += sep + mStr;
    } else if (!isDeleting && digits.length === 4) {
      val += sep;
    }

    if (digits.length > 6 || dStr) {
      val += sep + dStr;
    } else if (!isDeleting && digits.length === 6 && mStr.length === 2) {
      val += sep;
    }

    setInputValue(val);

    // Auto-save if we have a complete valid 8-digit date
    if (yStr.length === 4 && mStr.length === 2 && dStr.length === 2) {
      const y = parseInt(yStr);
      const m = parseInt(mStr) - 1;
      const d = parseInt(dStr);

      try {
        const test = new NepaliDate(y, m, d);
        if (test.getYear() === y && test.getMonth() === m && test.getDate() === d) {
          const bsStr = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

          if (mode === 'ad') {
            const ad = test.getAD();
            const pad = (n) => n.toString().padStart(2, '0');
            onChange(`${ad.year}-${pad(ad.month + 1)}-${pad(ad.date)}`);
          } else {
            onChange(bsStr);
          }
          setViewState({ y, m });
        }
      } catch (err) { }
    }
  };


  const safeYear = (viewState.y >= 2000 && viewState.y <= 2090) ? viewState.y : new NepaliDate().getYear();
  const safeMonth = (viewState.m >= 0 && viewState.m <= 11) ? viewState.m : new NepaliDate().getMonth();
  const daysInMonth = getDaysInMonth(safeYear, safeMonth);
  const firstDay = new NepaliDate(safeYear, safeMonth, 1).getDay();

  const days = [];
  for (let i = 0; i < firstDay; i++) days.push(null);
  for (let i = 1; i <= daysInMonth; i++) days.push(i);

  // Use safeYear/safeMonth in the view navigation state
  if (viewState.y !== safeYear || viewState.m !== safeMonth) {
    // Silently correct the view to today if out of range
  }

  const handleDateClick = (day) => {
    const y = viewState.y;
    const m = viewState.m + 1;
    const d = day;
    const bsStr = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

    // Calendar clicks always select a BS date (the grid is always BS).
    // If this field's mode is 'ad', convert that BS selection to AD before
    // emitting; otherwise emit the BS string directly. No more guessing
    // from the year of the previous `value`.
    if (mode === 'ad') {
      const nd = new NepaliDate(y, m - 1, d);
      const ad = nd.getAD();
      const pad = (n) => n.toString().padStart(2, '0');
      onChange(`${ad.year}-${pad(ad.month + 1)}-${pad(ad.date)}`);
    } else {
      onChange(bsStr);
    }

    setIsOpen(false);
  };

  const changeMonth = (delta) => {
    let nextM = viewState.m + delta;
    let nextY = viewState.y;
    if (nextM > 11) { nextM = 0; nextY++; }
    else if (nextM < 0) { nextM = 11; nextY--; }
    setViewState({ y: nextY, m: nextM });
  };

  const years = [];
  for (let i = 2000; i <= 2100; i++) years.push(i);

  const renderPopupContent = () => (
    <div
      className="nep-dp-popup"
      ref={popupRef}
      style={usePortal ? { position: 'absolute', top: popupPos.top, left: popupPos.left, zIndex: 999999 } : {}}
    >

      <div className="nep-dp-header">
        <button type="button" onClick={() => changeMonth(-1)} className="nep-dp-nav-btn">
          <ChevronLeft size={16} />
        </button>

        <div className="nep-dp-selectors">
          <div className="nep-dp-sel-wrap">
            <div
              className="nep-dp-sel-val"
              onClick={() => setActiveDropdown(activeDropdown === 'month' ? null : 'month')}
            >
              {BS_MONTH_NAMES_NEP[viewState.m]}
            </div>
            {activeDropdown === 'month' && (
              <div className="nep-dp-sel-list">
                {BS_MONTH_NAMES_NEP.map((name, i) => (
                  <div key={i} className="nep-dp-sel-item" onClick={() => { setViewState(p => ({ ...p, m: i })); setActiveDropdown(null); }}>
                    {name}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="nep-dp-sel-wrap" style={{ width: '80px' }}>
            <div
              className="nep-dp-sel-val"
              onClick={() => setActiveDropdown(activeDropdown === 'year' ? null : 'year')}
            >
              {toNepaliNumber(viewState.y)}
            </div>
            {activeDropdown === 'year' && (
              <div className="nep-dp-sel-list" ref={yearListRef}>
                {years.map(y => (
                  <div key={y} className={`nep-dp-sel-item ${viewState.y === y ? 'active' : ''}`} onClick={() => { setViewState(p => ({ ...p, y: y })); setActiveDropdown(null); }}>
                    {toNepaliNumber(y)}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <button type="button" onClick={() => changeMonth(1)} className="nep-dp-nav-btn">
          <ChevronRight size={16} />
        </button>
      </div>

      <div className="nep-dp-grid">
        {NEPALI_WEEKDAYS.map((d, i) => (
          <div key={i} className={`nep-dp-weekday ${i === 6 ? 'saturday' : ''}`}>{d}</div>
        ))}
        {days.map((day, idx) => {
          const matches = parseParts(value);
          const isSelected = day && matches && matches.y === viewState.y && matches.m === viewState.m && matches.d === day;
          return (
            <div
              key={idx}
              className={`nep-dp-day ${day ? '' : 'empty'} ${isSelected ? 'selected' : ''} ${day && (idx % 7 === 6) ? 'saturday' : ''}`}
              onClick={() => day && handleDateClick(day)}
            >
              {day ? toNepaliNumber(day) : ''}
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="nep-dp-container" ref={containerRef}>
      <div className="nep-dp-input-wrap">
        <input
          type="text"
          value={inputValue}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onClick={handleToggle}
          placeholder={placeholder || "yyyy-mm-dd"}
          className={className}
          style={style}
        />
        <Calendar
          size={16}
          className="nep-dp-icon"
          onClick={handleToggle}
        />
      </div>

      {isOpen && (
        <>
          <div className="nep-dp-backdrop" onClick={() => { setIsOpen(false); setActiveDropdown(null); }} />
          {usePortal ? createPortal(renderPopupContent(), document.body) : renderPopupContent()}
        </>
      )}

      <style>{`
        .nep-dp-container { position: relative; width: 100%; font-family: 'IBM Plex Sans', sans-serif; }
        .nep-dp-input-wrap { position: relative; display: flex; align-items: center; }
        .nep-dp-input-wrap input { 
          width: 100%; 
          height: 34px; 
          padding-right: 35px !important; 
          padding-left: 10px !important; 
          text-align: left; 
          border: 1px solid #cbd5e1; 
          border-radius: 2px;
          outline: none; 
          font-size: 13px;
          color: #1e293b;
          background: #fff;
          transition: border-color 0.2s;
        }
        .nep-dp-input-wrap input:focus { border-color: var(--primary); }
        .nep-dp-input-wrap input:hover { border-color: #94a3b8; }
        .nep-dp-icon { position: absolute; right: 10px; top: 50%; transform: translateY(-50%); color: #94a3b8; cursor: pointer; }
        
        .nep-dp-popup {
          position: absolute; top: calc(100% + 5px); left: 0; z-index: 999999;
          background: white; border: 1px solid #cbd5e1; border-radius: 4px;
          box-shadow: 0 10px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.1); 
          padding: 0; width: 245px; overflow: hidden;
        }
        
        .nep-dp-backdrop {
          display: none;
        }

        @media (max-width: 1024px) {
          .nep-dp-backdrop {
            display: block;
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(0, 0, 0, 0.4);
            backdrop-filter: blur(2px);
            z-index: 999998;
          }
          
          .nep-dp-popup {
            position: fixed !important;
            top: 50% !important;
            left: 50% !important;
            transform: translate(-50%, -50%) !important;
            box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.2) !important;
            border-radius: 8px !important;
            z-index: 9999999 !important;
          }
        }
        
        .nep-dp-header {
          display: flex; justify-content: space-between; align-items: center;
          padding: 8px; background: var(--primary); gap: 6px;
        }
        .nep-dp-nav-btn {
          width: 23px; height: 23px; display: flex; align-items: center; justify-content: center;
          background: rgba(255,255,255,0.2); border-radius: 4px; color: white; cursor: pointer; border: none;
          transition: background 0.2s; flex-shrink: 0;
        }
        .nep-dp-nav-btn svg { width: 14px; height: 14px; }
        .nep-dp-nav-btn:hover { background: rgba(255,255,255,0.3); }
        
        .nep-dp-selectors { display: flex; gap: 4px; flex: 1; min-width: 0; }
        .nep-dp-sel-wrap { position: relative; flex: 1; min-width: 0; }
        .nep-dp-sel-val {
          height: 25px; background: white; border-radius: 4px; display: flex;
          align-items: center; justify-content: center; font-size: 12px; font-weight: 600;
          color: #1e293b; cursor: pointer; padding: 0 3px;
        }
        .nep-dp-sel-list {
          position: absolute; top: 100%; left: 0; right: 0; background: white;
          max-height: 165px; overflow-y: auto; border: 1px solid #e2e8f0;
          border-radius: 4px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1); z-index: 1000000;
          margin-top: 2px;
        }
        .nep-dp-sel-item { padding: 5px 9px; font-size: 12.5px; cursor: pointer; }
        .nep-dp-sel-item:hover { background: #f1f5f9; color: #3b82f6; }
        .nep-dp-sel-item.active { background: #eff6ff; color: #3b82f6; font-weight: 700; }
        
        .nep-dp-grid { display: grid; grid-template-columns: repeat(7, 1fr); padding: 6px; }
        .nep-dp-weekday { text-align: center; font-size: 11px; font-weight: 700; color: #64748b; padding: 4px 0; }
        .nep-dp-weekday.saturday { color: #ef4444; }
        .nep-dp-day {
          text-align: center; padding: 6px 0; font-size: 12px; cursor: pointer;
          border-radius: 4px; transition: 0.2s; border: 1px solid #f1f5f9; margin: 1px;
        }
        .nep-dp-day.saturday { color: #ef4444; }
        .nep-dp-day:hover:not(.empty) { background: #eff6ff; border-color: #bfdbfe; color: #3b82f6; }
        .nep-dp-day.selected { background: #ffeb3b !important; color: #1e293b !important; font-weight: 700; border-color: #fdd835; }
        .nep-dp-day.empty { cursor: default; border: none; opacity: 0; }
      `}</style>
    </div>
  );
};

export default NepaliDatePicker;