import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  todayBS,
  getDaysInBSMonth,
  getFirstDayOfWeekBS,
  formatBSDate,
  toNepaliNum,
  BS_MONTH_NAMES_NP,
  BS_MONTH_NAMES_EN,
} from '../utils/nepaliCalendar';

const WEEKDAYS_NEP = ['आइत', 'सोम', 'मंगल', 'बुध', 'बिहि', 'शुक्र', 'शनि'];
const WEEKDAYS_EN  = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function NepaliCalendarWidget({ events = [] }) {
  const today   = todayBS();   // { year, month (1-indexed), day }
  const todayAD = new Date();

  // view uses 1-indexed month to match our utils
  const [view, setView] = useState({ y: today.year, m: today.month });
  const [lang, setLang] = useState('en'); // 'nep' | 'en'

  const daysInMonth = getDaysInBSMonth(view.y, view.m);
  const firstDay    = getFirstDayOfWeekBS(view.y, view.m); // 0=Sun..6=Sat

  // Build cell array: nulls for padding + day numbers
  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let i = 1; i <= daysInMonth; i++) cells.push(i);

  const goPrev = () => {
    let m = view.m - 1, y = view.y;
    if (m < 1) { m = 12; y--; }
    setView({ y, m });
  };

  const goNext = () => {
    let m = view.m + 1, y = view.y;
    if (m > 12) { m = 1; y++; }
    setView({ y, m });
  };

  const goToday = () => setView({ y: today.year, m: today.month });

  const isToday = (d) =>
    d && view.y === today.year && view.m === today.month && d === today.day;

  const isViewingToday = view.y === today.year && view.m === today.month;

  // month names are 0-indexed arrays; view.m is 1-indexed so subtract 1
  const monthName = lang === 'nep' ? BS_MONTH_NAMES_NP[view.m - 1] : BS_MONTH_NAMES_EN[view.m - 1];
  const wdays     = lang === 'nep' ? WEEKDAYS_NEP : WEEKDAYS_EN;
  const dayLbl    = (d) => lang === 'nep' ? toNepaliNum(d) : String(d);

  // Today header string
  const todayHeader = lang === 'nep'
    ? formatBSDate(today, { nepali: true })
    : `${today.day} ${BS_MONTH_NAMES_EN[today.month - 1]} ${today.year} BS`;

  // Check if a day has an event
  const hasEvent = (d) => {
    if (!d || !events.length) return false;
    return events.some(ev => {
      const parts = (ev.event_date_bs || '').split('-');
      if (parts.length < 3) return false;
      return (
        parseInt(parts[0]) === view.y &&
        parseInt(parts[1]) === view.m &&
        parseInt(parts[2]) === d
      );
    });
  };

  const isHoliday = (d) => {
    if (!d || !events.length) return false;
    return events.some(ev => {
      const parts = (ev.event_date_bs || '').split('-');
      if (parts.length < 3) return false;
      return (
        parseInt(parts[0]) === view.y &&
        parseInt(parts[1]) === view.m &&
        parseInt(parts[2]) === d &&
        ev.is_holiday
      );
    });
  };

  return (
    <div className="nc-widget">
      {/* Header: today's BS date */}
      <div className="nc-top">
        <div>
          <div className="nc-today-bs">{todayHeader}</div>
          <div className="nc-today-ad">
            {todayAD.toLocaleDateString('en-GB', {
              weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
            })}
          </div>
        </div>
        <button
          className={`nc-lang-toggle ${lang === 'en' ? 'active' : ''}`}
          onClick={() => setLang(l => l === 'nep' ? 'en' : 'nep')}
          title="Toggle language"
        >
          {lang === 'nep' ? 'EN' : 'NP'}
        </button>
      </div>

      {/* Month navigation */}
      <div className="nc-nav">
        <button className="nc-nav-btn" onClick={goPrev}><ChevronLeft size={15} /></button>
        <div className="nc-month-label">
          <span className="nc-month-name">{monthName}</span>
          <span className="nc-year-num">{lang === 'nep' ? toNepaliNum(view.y) : view.y} BS</span>
        </div>
        <button className="nc-nav-btn" onClick={goNext}><ChevronRight size={15} /></button>
      </div>

      {/* Weekday headers */}
      <div className="nc-grid nc-weekdays">
        {wdays.map((w, i) => (
          <div key={i} className={`nc-wday ${i === 6 ? 'saturday' : ''}`}>{w}</div>
        ))}
      </div>

      {/* Days grid */}
      <div className="nc-grid nc-days">
        {cells.map((d, i) => (
          <div
            key={i}
            className={[
              'nc-day',
              !d           ? 'nc-empty'    : '',
              isToday(d)   ? 'nc-today'    : '',
              isHoliday(d) ? 'nc-holiday'  : '',
              hasEvent(d)  ? 'nc-has-event': '',
              d && (i % 7 === 6) ? 'nc-saturday' : '',
            ].join(' ').trim()}
          >
            {d ? dayLbl(d) : ''}
            {hasEvent(d) && <span className="nc-dot" />}
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="nc-legend">
        <span><span className="nc-dot-legend event" />Events</span>
        <span><span className="nc-dot-legend holiday" />Holiday</span>
        <span><span className="nc-dot-legend today-dot" />Today</span>
      </div>

      {/* Back to today */}
      {!isViewingToday && (
        <div className="nc-footer">
          <button className="nc-today-btn" onClick={goToday}>Back to Today</button>
        </div>
      )}
    </div>
  );
}
