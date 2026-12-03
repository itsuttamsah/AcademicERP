/**
 * useYearFilter
 * ─────────────────────────────────────────────────────────────
 * A tiny helper hook every page can use so they automatically
 * pass the currently-selected academic year to API calls.
 *
 * Usage:
 *
 *   const { selectedYear, yearParam, isReadOnly, yearStatus } = useYearFilter();
 *
 *   // Append to any fetch URL:
 *   fetch(`${API_URL}/api/students?${yearParam}`, { headers })
 *
 *   // Guard write buttons:
 *   <button disabled={isReadOnly}>Add Student</button>
 *
 *   // Check a specific year:
 *   yearStatus('2081-82') // → 'active' | 'closed' | 'future'
 */

import { useMemo } from 'react';
import { useSchedule } from '../context/ScheduleContext';

export const useYearFilter = () => {
  const { selectedYear, isReadOnly, yearStatus, selectedYearObj } = useSchedule();

  // Ready-to-append query string: "academic_year=2081-82"
  const yearParam = useMemo(
    () => `academic_year=${encodeURIComponent(selectedYear || '')}`,
    [selectedYear]
  );

  return {
    selectedYear,
    yearParam,
    isReadOnly,
    yearStatus,
    selectedYearObj,
  };
};
