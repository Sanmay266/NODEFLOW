import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { MemoryRouter } from 'react-router-dom';
import AuthContext from '../../contexts/AuthContext';
import Sidebar from './Sidebar';

const mockAuthContext = {
  user: { email: 'test@example.com' },
  logout: jest.fn()
};

const TestWrapper = ({ children, initialRoute = '/dashboard' }) => (
  <MemoryRouter initialEntries={[initialRoute]}>
    <AuthContext.Provider value={mockAuthContext}>
      {children}
    </AuthContext.Provider>
  </MemoryRouter>
);

describe('Sidebar integration', () => {
  test('renders navigation links', () => {
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    expect(screen.getByRole('navigation', { name: /main navigation/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /overview/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /workflows/i })).toBeInTheDocument();
  });
});
