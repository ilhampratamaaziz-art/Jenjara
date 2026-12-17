import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { resolveChartCategoryIndex } from '../core/chartUtils';
import { DashboardPage } from '../pages/DashboardPage';

describe('Dashboard Tren Pengajuan Chart Hover Mapping', () => {
  it('maps X coordinates sequentially across all 6 month buckets and boundaries', () => {
    // 600px plot width starting at left=100 -> each bucket spans 100px: [100..200, 200..300, ..., 600..700]
    expect(resolveChartCategoryIndex(50, 100, 600, 6)).toBe(0); // Clamped left -> Jul
    expect(resolveChartCategoryIndex(100, 100, 600, 6)).toBe(0); // Jul
    expect(resolveChartCategoryIndex(199, 100, 600, 6)).toBe(0); // Boundary Jul/Agu
    expect(resolveChartCategoryIndex(201, 100, 600, 6)).toBe(1); // Agu
    expect(resolveChartCategoryIndex(350, 100, 600, 6)).toBe(2); // Sep
    expect(resolveChartCategoryIndex(399, 100, 600, 6)).toBe(2); // Between Sep & Okt -> Sep
    expect(resolveChartCategoryIndex(401, 100, 600, 6)).toBe(3); // Between Sep & Okt -> Okt
    expect(resolveChartCategoryIndex(499, 100, 600, 6)).toBe(3); // Between Okt & Nov -> Okt
    expect(resolveChartCategoryIndex(501, 100, 600, 6)).toBe(4); // Nov
    expect(resolveChartCategoryIndex(650, 100, 600, 6)).toBe(5); // Des
    expect(resolveChartCategoryIndex(750, 100, 600, 6)).toBe(5); // Clamped right -> Des
  });

  it('selects exact month on plot mouseMove including boundaries between Sep-Okt and Okt-Nov', () => {
    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>,
    );

    const plot = screen.getByTestId('trend-chart-plot');
    const summary = screen.getByTestId('trend-chart-summary');

    vi.spyOn(plot, 'getBoundingClientRect').mockReturnValue({
      left: 100,
      top: 0,
      width: 600,
      height: 176,
      right: 700,
      bottom: 176,
      x: 100,
      y: 0,
      toJSON: () => ({}),
    });

    // Default shows latest month (Des)
    expect(summary.textContent).toContain('Des: 9 pengajuan');

    // Hover across Jul -> Agu -> Sep -> Okt -> Nov -> Des, including boundaries
    fireEvent.mouseMove(plot, { clientX: 150 });
    expect(summary.textContent).toContain('Jul: 0 pengajuan');

    fireEvent.mouseMove(plot, { clientX: 250 });
    expect(summary.textContent).toContain('Agu: 0 pengajuan');

    fireEvent.mouseMove(plot, { clientX: 399 });
    expect(summary.textContent).toContain('Sep: 0 pengajuan');

    fireEvent.mouseMove(plot, { clientX: 401 });
    expect(summary.textContent).toContain('Okt: 0 pengajuan');

    fireEvent.mouseMove(plot, { clientX: 501 });
    expect(summary.textContent).toContain('Nov: 3 pengajuan');

    fireEvent.mouseMove(plot, { clientX: 650 });
    expect(summary.textContent).toContain('Des: 9 pengajuan');

    // Mouse leave resets back to latest month (Des)
    fireEvent.mouseMove(plot, { clientX: 350 });
    expect(summary.textContent).toContain('Sep: 0 pengajuan');
    fireEvent.mouseLeave(plot);
    expect(summary.textContent).toContain('Des: 9 pengajuan');
  });
});
