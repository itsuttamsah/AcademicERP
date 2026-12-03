import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import ExaminerSchedulePage from '../ExaminerSchedulePage';

// Mock child tabs to isolate tab switching
vi.mock('../ExaminerSetupTab', () => ({
  default: () => <div data-testid="examiner-setup-content">Examiner Setup Tab Content</div>,
}));

vi.mock('../ReExaminerSetupTab', () => ({
  default: () => <div data-testid="re-examiner-setup-content">Re-Examiner Setup Tab Content</div>,
}));

describe('ExaminerSchedulePage Component', () => {
  it('renders tab buttons and displays Examiner Setup tab by default', () => {
    render(<ExaminerSchedulePage />);

    expect(screen.getByRole('button', { name: /^EXAMINER SETUP$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^RE-EXAMINER SETUP$/i })).toBeInTheDocument();
    expect(screen.getByTestId('examiner-setup-content')).toBeInTheDocument();
  });

  it('switches to Re-Examiner Setup tab when clicked', async () => {
    const user = userEvent.setup();
    render(<ExaminerSchedulePage />);

    const reTabBtn = screen.getByRole('button', { name: /RE-EXAMINER SETUP/i });
    await user.click(reTabBtn);

    expect(screen.getByTestId('re-examiner-setup-content')).toBeInTheDocument();
    expect(screen.queryByTestId('examiner-setup-content')).not.toBeInTheDocument();
  });
});
