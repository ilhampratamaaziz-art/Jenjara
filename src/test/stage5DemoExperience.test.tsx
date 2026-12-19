import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotionConfig } from 'framer-motion';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { DemoOrientationBanner } from '../components/demo/DemoOrientationBanner';
import { SettingsModal } from '../components/shell/SettingsModal';
import {
  clearDemoGuideSeenFlag,
  DEMO_GUIDE_SEEN_KEY,
  readDemoGuideSeenFlag,
} from '../core/demoGuideStorage';
import { applyApprovedRuleChange, DEFAULT_APPROVAL_RULES } from '../core/routingEngine';
import { STORAGE_KEY } from '../core/persistence';
import type { DemoRuleChangeRequest } from '../core/types';
import { HelpPage } from '../pages/HelpPage';
import { RouteSimulatorPage } from '../pages/RouteSimulatorPage';
import { useWorkspaceStore } from '../store/useWorkspaceStore';

const FORBIDDEN_TECH_TERMS = /\b(Supabase|RPC|RLS|Zustand|LocalStorage)\b/i;

describe('Tahap 5 — Demo Experience & Jury-Friendly Improvements', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearDemoGuideSeenFlag();
    useWorkspaceStore.getState().resetDemoData();
    useWorkspaceStore.setState({ settingsModalOpen: false });
  });

  it('shows DemoOrientationBanner once without technical jargon and persists dismissal separately from workspace data', async () => {
    const user = userEvent.setup();
    const initialWorkspaceRaw = window.localStorage.getItem(STORAGE_KEY);

    const { container, unmount } = render(
      <MemoryRouter>
        <DemoOrientationBanner />
      </MemoryRouter>,
    );

    const banner = screen.getByTestId('demo-orientation-banner');
    expect(banner).toBeInTheDocument();
    expect(within(banner).getByText('Mode Simulasi Tanpa Login')).toBeInTheDocument();
    expect(container.textContent ?? '').not.toMatch(FORBIDDEN_TECH_TERMS);

    await user.click(within(banner).getByRole('button', { name: 'Lewati' }));
    expect(screen.queryByTestId('demo-orientation-banner')).not.toBeInTheDocument();
    expect(window.localStorage.getItem(DEMO_GUIDE_SEEN_KEY)).toBe('1');
    expect(readDemoGuideSeenFlag()).toBe(true);
    // Workspace state must remain untouched
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe(initialWorkspaceRaw);

    unmount();

    // Does not reappear on subsequent render/visit
    render(
      <MemoryRouter>
        <DemoOrientationBanner />
      </MemoryRouter>,
    );
    expect(screen.queryByTestId('demo-orientation-banner')).not.toBeInTheDocument();
  });

  it('renders HelpPage with 8 scenarios, Persona Guide (including Maker/Checker note), persona switch, and status legends without technical jargon', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <MotionConfig reducedMotion="user">
        <MemoryRouter initialEntries={['/bantuan']}>
          <HelpPage />
        </MemoryRouter>
      </MotionConfig>,
    );

    // Default tab: Skenario Demo (8)
    expect(screen.getByRole('tab', { name: /Skenario Demo/i })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText(/Membuat pengajuan baru sebagai Pemohon/i)).toBeInTheDocument();
    expect(screen.getByText(/Memeriksa Audit Trail/i)).toBeInTheDocument();
    expect(container.textContent ?? '').not.toMatch(FORBIDDEN_TECH_TERMS);

    // Switch to Panduan Persona tab
    await user.click(screen.getByRole('tab', { name: /Panduan Persona/i }));
    expect(screen.getByText(/Tentang Maker & Checker/i)).toBeInTheDocument();
    expect(screen.getByText(/bukan peran akun baru yang terpisah/i)).toBeInTheDocument();
    expect(container.textContent ?? '').not.toMatch(FORBIDDEN_TECH_TERMS);

    // Switch persona directly from guide card
    const switchButtons = screen.getAllByRole('button', { name: /Gunakan Persona Ini/i });
    expect(switchButtons.length).toBeGreaterThanOrEqual(3);
    await user.click(switchButtons[0]);
    expect(useWorkspaceStore.getState().activePersonaId).toBe('usr-ku-01');

    // Switch to Panduan & Status tab
    await user.click(screen.getByRole('tab', { name: /Panduan & Status/i }));
    expect(screen.getByText('Status Delegasi')).toBeInTheDocument();
    expect(screen.getByText('Status Usulan Aturan')).toBeInTheDocument();
    expect(screen.getByText('Terjadwal')).toBeInTheDocument();
    expect(screen.getByText('Kedaluwarsa')).toBeInTheDocument();
    expect(container.textContent ?? '').not.toMatch(FORBIDDEN_TECH_TERMS);
  });

  it('regenerates rule descriptions cleanly when Maker-Checker rule changes are applied', () => {
    const req: DemoRuleChangeRequest = {
      id: 'rcr-desc-test',
      ruleId: 'rule-tier-2',
      ruleName: 'Jalur 2 Tingkat (Menengah)',
      currentVersion: 1,
      proposedVersion: 2,
      proposedMinAmount: 1_000_000,
      proposedMaxAmount: 7_000_000,
      summary: 'Naikkan batas ke Rp7 juta.',
      reason: 'Pengujian sinkronisasi deskripsi aturan.',
      makerId: 'usr-mgr-01',
      makerName: 'Nadia Kusuma, M.M.',
      makerRole: 'Manajer',
      status: 'APPROVED',
      createdAt: new Date().toISOString(),
    };

    const updated = applyApprovedRuleChange(DEFAULT_APPROVAL_RULES, req);
    const tier2 = updated.find((r) => r.id === 'rule-tier-2')!;
    const tier3 = updated.find((r) => r.id === 'rule-tier-3')!;
    expect(tier2.description).toContain('Rp7.000.000');
    expect(tier2.description).not.toContain('Rp5.000.000');
    expect(tier3.description).toContain('Rp7.000.000');
    expect(tier3.description).not.toContain('Rp5.000.000');

    // RouteSimulatorPage active rules summary box reflects live updated rules
    useWorkspaceStore.setState({ rules: updated });
    render(
      <MotionConfig reducedMotion="user">
        <MemoryRouter initialEntries={['/simulator-jalur']}>
          <RouteSimulatorPage />
        </MemoryRouter>
      </MotionConfig>,
    );
    const activeBox = screen.getByText(/Aturan aktif \(sesuai tata kelola\)/i).closest('div')?.parentElement;
    expect(activeBox).not.toBeNull();
    expect(within(activeBox!).getByText(/Rp1\.000\.000 – < Rp7\.000\.000/i)).toBeInTheDocument();
    expect(within(activeBox!).getByText(/≥ Rp7\.000\.000/i)).toBeInTheDocument();
    expect(within(activeBox!).queryByText(/Rp5\.000\.000/)).not.toBeInTheDocument();
  });

  it('shows Demo summary counts and confirmation flow before resetting simulation data in SettingsModal', async () => {
    const user = userEvent.setup();
    useWorkspaceStore.getState().createSubmission({
      title: 'Pengajuan Sebelum Reset',
      type: 'Operasional & ATK',
      amount: 450_000,
      unitId: 'unit-ti',
      description: 'Uji reset data simulasi di SettingsModal.',
      saveAsDraft: true,
    });
    expect(useWorkspaceStore.getState().submissions).toHaveLength(13);

    useWorkspaceStore.setState({ settingsModalOpen: true });
    render(
      <MotionConfig reducedMotion="user">
        <SettingsModal />
      </MotionConfig>,
    );

    expect(screen.getByText('Ringkasan Data Demo')).toBeInTheDocument();
    expect(screen.getByText('Delegasi')).toBeInTheDocument();
    expect(screen.getByText('Usulan Aturan')).toBeInTheDocument();
    expect(screen.getByText(/Tidak memengaruhi data produksi/i)).toBeInTheDocument();
    expect(screen.queryByText(STORAGE_KEY)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reset Data Simulasi' }));
    expect(screen.getByRole('button', { name: 'Ya, Reset Sekarang' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ya, Reset Sekarang' }));

    expect(useWorkspaceStore.getState().submissions).toHaveLength(12);
    expect(useWorkspaceStore.getState().settingsModalOpen).toBe(false);
  });
});
