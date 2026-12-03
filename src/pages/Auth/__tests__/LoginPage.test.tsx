import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import LoginPage from '../LoginPage';

// Mock ScheduleContext so activeYear is provided
vi.mock('../../../context/ScheduleContext', () => ({
  useSchedule: () => ({
    activeYear: '2081/2082',
  }),
}));

describe('LoginPage Component', () => {
  const mockOnLogin = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = vi.fn();
  });

  it('renders login form with all inputs and submit button', () => {
    render(<LoginPage onLogin={mockOnLogin} />);

    expect(screen.getByRole('heading', { name: /Sign In/i })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Username/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Password/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sign In/i })).toBeInTheDocument();
    expect(screen.getByDisplayValue('2081/2082')).toBeInTheDocument();
  });

  it('validates required fields before submitting', async () => {
    const user = userEvent.setup();
    render(<LoginPage onLogin={mockOnLogin} />);

    const submitBtn = screen.getByRole('button', { name: /Sign In/i });
    await user.click(submitBtn);

    expect(
      screen.getByText(/Please enter both username and password/i)
    ).toBeInTheDocument();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('toggles password visibility when clicking eye button', async () => {
    const user = userEvent.setup();
    render(<LoginPage onLogin={mockOnLogin} />);

    const passwordInput = screen.getByPlaceholderText(/Password/i);
    expect(passwordInput).toHaveAttribute('type', 'password');

    const toggleBtn = screen.getByRole('button', { name: /Show password/i });
    await user.click(toggleBtn);

    expect(passwordInput).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: /Hide password/i })).toBeInTheDocument();
  });

  it('successfully submits and calls onLogin with token', async () => {
    const user = userEvent.setup();
    (global.fetch as any).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ token: 'mock-jwt-token-12345' }),
    });

    render(<LoginPage onLogin={mockOnLogin} />);

    await user.type(screen.getByPlaceholderText(/Username/i), 'admin');
    await user.type(screen.getByPlaceholderText(/Password/i), 'password123');
    await user.click(screen.getByRole('button', { name: /Sign In/i }));

    await waitFor(() => {
      expect(mockOnLogin).toHaveBeenCalledWith('mock-jwt-token-12345');
    });
  });

  it('displays error message when login fails', async () => {
    const user = userEvent.setup();
    (global.fetch as any).mockResolvedValueOnce({
      ok: false,
      json: async () => ({ error: 'Invalid username or password' }),
    });

    render(<LoginPage onLogin={mockOnLogin} />);

    await user.type(screen.getByPlaceholderText(/Username/i), 'admin');
    await user.type(screen.getByPlaceholderText(/Password/i), 'wrongpassword');
    await user.click(screen.getByRole('button', { name: /Sign In/i }));

    await waitFor(() => {
      expect(screen.getByText('Invalid username or password')).toBeInTheDocument();
    });
    expect(mockOnLogin).not.toHaveBeenCalled();
  });
});
