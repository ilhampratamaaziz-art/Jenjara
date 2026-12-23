import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { INTRO_SEEN_SESSION_KEY } from '../components/intro/introStorage';
import { useWorkspaceStore } from '../store/useWorkspaceStore';

describe('JENJARA Direct Demo Entry Flow (Intro -> Cinematic Reveal -> Dashboard)', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.localStorage.clear();
    window.history.pushState({}, '', '/');
    vi.restoreAllMocks();
  });

  it('enters Demo Dashboard directly on Masuk without intermediate LoginPage and skips Intro on refresh', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);

    // Step 1: First-entry Intro
    expect(screen.getByTestId('first-entry-intro')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'JENJARA' })).toBeInTheDocument();
    expect(screen.getByText('Sistem Persetujuan Organisasi')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Coba Demo/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Email Organisasi/i)).not.toBeInTheDocument();

    // Clicking Masuk initializes Demo Mode directly and reveals Dashboard cleanly
    await user.click(screen.getByRole('button', { name: /^Masuk$/i }));

    await waitFor(() => {
      expect(screen.getByText(/Selamat datang kembali/i)).toBeInTheDocument();
    });
    expect(window.sessionStorage.getItem(INTRO_SEEN_SESSION_KEY)).toBe('1');
    expect(window.sessionStorage.getItem('jenjara_demo_entry_v1')).toBe('1');
    expect(screen.queryByTestId('first-entry-intro')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Masuk ke JENJARA/i })).not.toBeInTheDocument();
    unmount();

    // Repeat visit / refresh in same browser session skips Intro & enters Dashboard directly
    render(<App />);
    expect(screen.queryByTestId('first-entry-intro')).not.toBeInTheDocument();
    expect(screen.getByText(/Selamat datang kembali/i)).toBeInTheDocument();
  });

  it('keeps Intro mounted with retry when Demo initialization throws an error', async () => {
    const user = userEvent.setup();
    const originalReset = useWorkspaceStore.getState().resetDemoEntryPersona;
    const resetSpy = vi
      .spyOn(useWorkspaceStore.getState(), 'resetDemoEntryPersona')
      .mockImplementationOnce(() => {
        throw new Error('Simulasi gangguan inisialisasi');
      })
      .mockImplementation(() => {
        originalReset();
      });

    render(<App />);

    await user.click(screen.getByRole('button', { name: /^Masuk$/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Simulasi gangguan inisialisasi/i);
    });
    expect(screen.getByTestId('first-entry-intro')).toBeInTheDocument();
    expect(screen.queryByText(/Selamat datang kembali/i)).not.toBeInTheDocument();
    expect(window.sessionStorage.getItem(INTRO_SEEN_SESSION_KEY)).toBeNull();

    // Retry succeeds cleanly
    await user.click(screen.getByRole('button', { name: /Coba Lagi/i }));

    await waitFor(() => {
      expect(screen.getByText(/Selamat datang kembali/i)).toBeInTheDocument();
    });
    expect(resetSpy).toHaveBeenCalledTimes(2);
    expect(window.sessionStorage.getItem(INTRO_SEEN_SESSION_KEY)).toBe('1');
  });

  it('opens direct Demo sub-routes like /dokumentasi without trapping visitors behind FirstEntryIntro', async () => {
    window.history.pushState({}, '', '/dokumentasi');
    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Dokumentasi & Arsitektur/i })).toBeInTheDocument();
    });
    expect(screen.queryByTestId('first-entry-intro')).not.toBeInTheDocument();
  });
});
