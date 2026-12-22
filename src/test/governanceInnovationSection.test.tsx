import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { GovernanceInnovationSection } from '../components/demo/GovernanceInnovationSection';

describe('GovernanceInnovationSection (AXIS 2026 Innovation, Benefit & Feasibility)', () => {
  it('renders positioning headline, supporting copy, and core values without fabricated ROI claims', () => {
    render(
      <MemoryRouter>
        <GovernanceInnovationSection />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole('heading', {
        name: /Beyond Digital Approval: Building Accountable Organizational Governance\./i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/From fragmented administrative processes to structured, transparent, and accountable/i),
    ).toBeInTheDocument();
    expect(screen.getByText('Digital Organizational Governance Platform')).toBeInTheDocument();

    // Ensure no fabricated percentage/savings claims exist
    const text = screen.getByTestId('governance-innovation-section').textContent ?? '';
    expect(text).not.toMatch(/\d+\s*%/);
  });

  it('renders objective 6-dimension comparison table with supporting module and observable benefit', () => {
    render(
      <MemoryRouter>
        <GovernanceInnovationSection />
      </MemoryRouter>,
    );

    const region = screen.getByRole('region', {
      name: /Tabel perbandingan administrasi konvensional dengan JENJARA/i,
    });
    expect(region).toHaveAttribute('tabindex', '0');

    for (const dim of [
      'Pengajuan',
      'Koordinasi & Jalur',
      'Pemeriksaan Kebijakan',
      'Pemantauan',
      'Dokumentasi',
      'Kewenangan',
    ]) {
      expect(within(region).getByText(dim)).toBeInTheDocument();
    }
    expect(within(region).getByText('Fitur Pendukung')).toBeInTheDocument();
    expect(within(region).getByText('Manfaat Operasional')).toBeInTheDocument();
    expect(screen.queryByText('Manfaat Teramati')).not.toBeInTheDocument();
    expect(region.className).toContain('hidden');
    expect(region.className).toContain('md:block');
    expect(
      screen.getByLabelText(/Ringkasan perbandingan administrasi konvensional dengan JENJARA/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/organisasi kecil dengan alur tunggal yang sederhana/i),
    ).toBeInTheDocument();
  });

  it('links all 5 integrated ecosystem modules, explains traceable lifecycle, and separates Demo vs Production capabilities honestly', () => {
    render(
      <MemoryRouter>
        <GovernanceInnovationSection />
      </MemoryRouter>,
    );

    const expectedRoutes = [
      ['/pengajuan-saya', /Request Management/i],
      ['/approval-inbox', /Approval Workflow/i],
      ['/delegasi', /Authority Delegation/i],
      ['/tata-kelola/aturan', /Governance Control Center/i],
      ['/audit-trail', /Audit Trail & Transparency/i],
    ] as const;

    for (const [href, label] of expectedRoutes) {
      const link = screen.getByRole('link', { name: label });
      expect(link).toHaveAttribute('href', href);
    }

    expect(screen.getByText(/Alur Akuntabilitas Keputusan/i)).toBeInTheDocument();
    for (const stage of ['Pengajuan', 'Pemeriksaan', 'Persetujuan', 'Keputusan', 'Audit Trail']) {
      expect(screen.getAllByText(stage).length).toBeGreaterThanOrEqual(1);
    }

    expect(screen.getByText(/Organisasi Mahasiswa/i)).toBeInTheDocument();
    expect(screen.getByText(/Lembaga Pendidikan/i)).toBeInTheDocument();
    expect(screen.getByText(/Institusi Formal/i)).toBeInTheDocument();
    expect(screen.getByText(/Kapabilitas Demo Saat Ini/i)).toBeInTheDocument();
    expect(screen.getByText(/Potensi Kapabilitas Produksi/i)).toBeInTheDocument();
    expect(screen.getByText(/Batasan Transparan Demo Mode/i)).toBeInTheDocument();
  });
});
