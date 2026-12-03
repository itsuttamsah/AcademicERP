// src/services/examAttendanceService.js
// Exam Attendance API service

import API_URL from '../config/api';
import { authHeaders } from '../utils/authUtils';

const getHeaders = () => ({
  'Content-Type': 'application/json',
  ...authHeaders(),
});

const examAttendanceService = {
  /**
   * Fetch individual attendance for a given exam & date
   * @param {{ exam_id: number, date: string, class_id?: number, section_id?: number, academic_year?: string }} params
   * @returns {Promise<Array>}
   */
  async fetchAttendance({ exam_id, date, class_id, section_id, academic_year }) {
    const qs = new URLSearchParams();
    if (exam_id) qs.set('exam_id', exam_id);
    if (date) qs.set('date', date);
    if (class_id) qs.set('class_id', class_id);
    if (section_id) qs.set('section_id', section_id);
    if (academic_year) qs.set('academic_year', academic_year);
    const res = await fetch(`${API_URL}/api/exam-attendance/attendance?${qs.toString()}`, {
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error('Failed to fetch exam attendance');
    return res.json();
  },

  /**
   * Save individual attendance records
   * @param {{ exam_id: number, class_id?: number, section_id?: number, date: string, academic_year?: string, records: Array }} payload
   */
  async saveAttendance(payload) {
    const res = await fetch(`${API_URL}/api/exam-attendance/attendance`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('Failed to save exam attendance');
    return res.json();
  },

  /**
   * Fetch student-wise bulk attendance summary for a class/section and exam
   * @param {{ exam_type_id: number, class_id: number, section_id?: number, academic_year?: string }} params
   * @returns {Promise<{ students: Array, meta: { from_date: string, to_date: string, working_days: number } }>}
   */
  async fetchBulkSummary({ exam_type_id, class_id, section_id, academic_year }) {
    const qs = new URLSearchParams();
    if (exam_type_id) qs.set('exam_type_id', exam_type_id);
    qs.set('class_id', class_id);
    if (section_id) qs.set('section_id', section_id);
    if (academic_year) qs.set('academic_year', academic_year);
    const res = await fetch(`${API_URL}/api/exam-attendance/bulk-summary?${qs.toString()}`, {
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error('Failed to fetch bulk attendance summary');
    return res.json();
  },

  /**
   * Save student-wise bulk attendance summary
   * @param {{ exam_type_id: number, class_id: number, section_id?: number, academic_year?: string, from_date: string, to_date: string, working_days: number, records: Array }} payload
   */
  async saveBulkSummary(payload) {
    const res = await fetch(`${API_URL}/api/exam-attendance/bulk-summary`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('Failed to save bulk attendance summary');
    return res.json();
  },

  /**
   * Fetch bulk (class/section-level) attendance
   * @param {{ exam_id: number, date: string, academic_year?: string }} params
   * @returns {Promise<Array>}
   */
  async fetchBulk({ exam_id, date, academic_year }) {
    const qs = new URLSearchParams();
    if (exam_id) qs.set('exam_id', exam_id);
    if (date) qs.set('date', date);
    if (academic_year) qs.set('academic_year', academic_year);
    const res = await fetch(`${API_URL}/api/exam-attendance/bulk?${qs.toString()}`, {
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error('Failed to fetch bulk exam attendance');
    return res.json();
  },

  /**
   * Save bulk attendance records
   * @param {{ exam_id: number, date: string, academic_year?: string, records: Array }} payload
   */
  async saveBulk(payload) {
    const res = await fetch(`${API_URL}/api/exam-attendance/bulk`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('Failed to save bulk exam attendance');
    return res.json();
  },

  /**
   * Fetch attendance class summary report for an exam
   * @param {{ exam_id: number, class_id?: number, section_id?: number }} params
   * @returns {Promise<Array>}
   */
  async fetchReport({ exam_id, class_id, section_id }) {
    const qs = new URLSearchParams();
    if (exam_id) qs.set('exam_id', exam_id);
    if (class_id) qs.set('class_id', class_id);
    if (section_id) qs.set('section_id', section_id);
    const res = await fetch(`${API_URL}/api/exam-attendance/report/class-summary?${qs.toString()}`, {
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error('Failed to fetch exam attendance report');
    return res.json();
  },
};

export default examAttendanceService;
