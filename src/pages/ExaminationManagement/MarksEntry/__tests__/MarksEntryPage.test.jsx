import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import MarksEntryPage from '../MarksEntryPage';

// Mock sub-tabs to keep unit test isolated and fast
vi.mock('../ClassWiseMarksTab', () => ({
  default: () => <div data-testid="class-wise-tab">Class Wise Marks Content</div>,
}));
vi.mock('../SubjectWiseMarksTab', () => ({
  default: () => <div data-testid="subject-wise-tab">Subject Wise Marks Content</div>,
}));
vi.mock('../StudentWiseMarksTab', () => ({
  default: () => <div data-testid="student-wise-tab">Student Wise Marks Content</div>,
}));
vi.mock('../TeacherWiseMarksTab', () => ({
  default: () => <div data-testid="teacher-wise-tab">Teacher Wise Marks Content</div>,
}));
vi.mock('../MarkSubmittedStatusTab', () => ({
  default: () => <div data-testid="status-tab">Mark Submitted Status Content</div>,
}));
vi.mock('../ImportMarksTab', () => ({
  default: () => <div data-testid="import-tab">Import Marks Content</div>,
}));

describe('MarksEntryPage Component', () => {
  const renderWithRouter = (initialPath = '/exam/marks-entry') => {
    return render(
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route path="/exam/marks-entry/*" element={<MarksEntryPage />} />
        </Routes>
      </MemoryRouter>
    );
  };

  it('renders all tab navigation items', () => {
    renderWithRouter();

    expect(screen.getByText('CLASS WISE')).toBeInTheDocument();
    expect(screen.getByText('SUBJECT WISE')).toBeInTheDocument();
    expect(screen.getByText('STUDENT WISE')).toBeInTheDocument();
    expect(screen.getByText('TEACHER WISE')).toBeInTheDocument();
    expect(screen.getByText('MARK SUBMITTED STATUS')).toBeInTheDocument();
    expect(screen.getByText('IMPORT MARKS')).toBeInTheDocument();
  });

  it('activates and renders Class Wise tab by default', () => {
    renderWithRouter('/exam/marks-entry');

    expect(screen.getByTestId('class-wise-tab')).toBeInTheDocument();
    expect(screen.getByText('Class Wise Marks Content')).toBeInTheDocument();
  });

  it('activates and renders Subject Wise tab when path is /exam/marks-entry/subject', () => {
    renderWithRouter('/exam/marks-entry/subject');

    expect(screen.getByTestId('subject-wise-tab')).toBeInTheDocument();
    expect(screen.getByText('Subject Wise Marks Content')).toBeInTheDocument();
  });

  it('activates and renders Import Marks tab when path is /exam/marks-entry/import', () => {
    renderWithRouter('/exam/marks-entry/import');

    expect(screen.getByTestId('import-tab')).toBeInTheDocument();
    expect(screen.getByText('Import Marks Content')).toBeInTheDocument();
  });
});
