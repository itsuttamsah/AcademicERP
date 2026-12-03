import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import TeacherEmployeeDirectoryPage from '../TeacherEmployeeDirectoryPage';

// Mock contexts
vi.mock('../../../context/TeacherContext', () => ({
  useTeacher: () => ({
    token: 'mock-teacher-token',
  }),
}));

vi.mock('../../../../context/ScheduleContext', () => ({
  useSchedule: () => ({
    teachers: [],
  }),
}));

const mockStaffData = [
  {
    id: 1,
    employee_code: 'EMP-001',
    name: 'Shankar Sharma',
    designation: 'Senior Mathematics Teacher',
    department: 'Teaching Staff',
    email: 'shankar@medhavan.edu.np',
    contact_no: '9841000001',
    qualification: 'M.Sc. Mathematics',
    joining_date: '2020-04-14',
    gender: 'male',
  },
  {
    id: 2,
    employee_code: 'EMP-002',
    name: 'Sita Adhikari',
    designation: 'Science Coordinator',
    department: 'Academic Administration',
    email: 'sita@medhavan.edu.np',
    contact_no: '9841000002',
    qualification: 'M.Sc. Physics',
    joining_date: '2019-06-01',
    gender: 'female',
  },
];

describe('TeacherEmployeeDirectoryPage Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockStaffData,
    });
  });

  it('renders standard table controls and DataTable with staff members', async () => {
    render(<TeacherEmployeeDirectoryPage />);

    // Table column headers
    expect(screen.getByRole('columnheader', { name: /EMPLOYEE ID/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /NAME/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /DEPARTMENT/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /DESIGNATION/i })).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Shankar Sharma')).toBeInTheDocument();
      expect(screen.getByText('Sita Adhikari')).toBeInTheDocument();
    });

    // Verify badges and contact details
    expect(screen.getByText('EMP-001')).toBeInTheDocument();
    expect(screen.getByText('Senior Mathematics Teacher')).toBeInTheDocument();
    expect(screen.getByText('shankar@medhavan.edu.np')).toBeInTheDocument();

    // Verify NO admin tabs or delete buttons exist
    expect(screen.queryByText(/ADD EMPLOYEE/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/QUICK REGISTRATION/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /delete/i })).not.toBeInTheDocument();
  });

  it('filters staff using standard project SearchInput', async () => {
    const user = userEvent.setup();
    render(<TeacherEmployeeDirectoryPage />);

    await waitFor(() => {
      expect(screen.getByText('Shankar Sharma')).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText(/Search/i);
    await user.type(searchInput, 'Sita');

    expect(screen.getByText('Sita Adhikari')).toBeInTheDocument();
    expect(screen.queryByText('Shankar Sharma')).not.toBeInTheDocument();
  });

  it('opens read-only profile modal when clicking Info action button', async () => {
    const user = userEvent.setup();
    render(<TeacherEmployeeDirectoryPage />);

    await waitFor(() => {
      expect(screen.getByText('Shankar Sharma')).toBeInTheDocument();
    });

    const infoButtons = screen.getAllByTitle(/View Info/i);
    await user.click(infoButtons[0]);

    // Modal opens with detailed info
    expect(screen.getByText('M.Sc. Mathematics')).toBeInTheDocument();
    expect(screen.getByText('2020-04-14')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Close/i })).toBeInTheDocument();

    // Close modal
    await user.click(screen.getByRole('button', { name: /Close/i }));
    expect(screen.queryByText('M.Sc. Mathematics')).not.toBeInTheDocument();
  });
});
