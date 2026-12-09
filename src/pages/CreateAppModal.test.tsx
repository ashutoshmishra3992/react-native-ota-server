import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ToastProvider } from '../components/ui/ToastProvider';
import { CreateAppModal } from './CreateAppModal';

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: { uid: 'test_uid', email: 'dev@acme.com', displayName: 'Dev' },
    loading: false,
    isSandboxMode: false,
    loginWithEmail: vi.fn(),
    signupWithEmail: vi.fn(),
    loginWithGoogle: vi.fn(),
    logout: vi.fn(),
  }),
}));

describe('CreateAppModal', () => {
  it('starts with empty package name, validates reverse-DNS, suggests from app name, and toggles platforms', () => {
    render(
      <ToastProvider>
        <CreateAppModal isOpen={true} onClose={vi.fn()} onCreated={vi.fn()} />
      </ToastProvider>
    );

    const nameInput = screen.getByPlaceholderText('e.g. ShopSphere Driver');
    const pkgInput = screen.getByPlaceholderText('e.g. com.example.app') as HTMLInputElement;
    expect(pkgInput.value).toBe('');

    fireEvent.change(nameInput, { target: { value: 'HyperDrive' } });
    fireEvent.click(screen.getByRole('button', { name: /Use com\.company\.hyperdrive/i }));
    expect(pkgInput.value).toBe('com.company.hyperdrive');

    expect(screen.getByText('com.company.hyperdrive.development')).toBeInTheDocument();
    expect(screen.getByText('com.company.hyperdrive.staging')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Android/i }));
    expect(screen.getByText('Unlocks: iOS Only')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '+ Beta' }));
    expect(screen.getByText('com.company.hyperdrive.beta')).toBeInTheDocument();
  });
});
