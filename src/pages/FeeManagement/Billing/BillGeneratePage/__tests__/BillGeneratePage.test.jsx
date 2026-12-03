import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import BillGeneratePage from '../BillGeneratePage';

// Mock ScheduleContext
vi.mock('../../../../../context/ScheduleContext', () => ({
  useSchedule: () => ({
    activeYear: '2081/2082',
    selectedYearObj: { year_name: '2081/2082' },
  }),
}));

// Mock sub-tabs
vi.mock('../GenerateDuesTab', () => ({
  default: () => <div data-testid="generate-dues-tab">Generate Dues Tab Content</div>,
}));

describe('BillGeneratePage Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = vi.fn().mockImplementation((url) => {
      if (url.includes('/api/bill-setup-config')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ enable_generate_due_bill_generation: true }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: async () => ([]),
      });
    });
  });

  const renderComponent = () => {
    return render(
      <BrowserRouter>
        <BillGeneratePage />
      </BrowserRouter>
    );
  };

  it('renders tab buttons properly', async () => {
    renderComponent();

    expect(screen.getByRole('button', { name: /GENERATE DUES/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /REPORT/i })).toBeInTheDocument();
  });

  it('renders Generate Dues tab by default', async () => {
    renderComponent();

    await waitFor(() => {
      expect(screen.getByTestId('generate-dues-tab')).toBeInTheDocument();
    });
  });

  it('switches to Report tab when clicked', async () => {
    const user = userEvent.setup();
    renderComponent();

    const reportTabBtn = screen.getByRole('button', { name: /REPORT/i });
    await user.click(reportTabBtn);

    await waitFor(() => {
      expect(reportTabBtn).toHaveClass('active');
    });
  });
});
