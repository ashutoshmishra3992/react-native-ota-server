import { describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { AuthProvider } from '../context/AuthContext';
import { LoginPage } from './LoginPage';

describe('LoginPage', () => {
  it('renders Sign In view and toggles to Create Account with password confirmation check', async () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/login']}>
          <LoginPage />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(screen.getByText('Sign in to AirOTA Dashboard')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Create one' }));
    expect(screen.getByText('Create your AirOTA account')).toBeInTheDocument();

    const emailInput = screen.getByPlaceholderText('alex@company.com');
    const passwordInputs = screen.getAllByPlaceholderText('••••••••');
    expect(passwordInputs.length).toBe(2);

    fireEvent.change(emailInput, { target: { value: 'dev@acme.com' } });
    fireEvent.change(passwordInputs[0]!, { target: { value: 'secret123' } });
    fireEvent.change(passwordInputs[1]!, { target: { value: 'mismatch' } });

    fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));
    expect(
      await screen.findByText('Passwords do not match. Please re-enter.')
    ).toBeInTheDocument();
  });
});
