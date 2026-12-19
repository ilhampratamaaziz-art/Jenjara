import { useState } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotionConfig } from 'framer-motion';
import { describe, expect, it, vi } from 'vitest';
import { Modal } from '../components/ui/Modal';

function InlineCallbackHarness({ onCloseSpy }: { onCloseSpy?: () => void }) {
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState('opt-1');
  const [summary, setSummary] = useState('');
  const [reason, setReason] = useState('');

  return (
    <MotionConfig reducedMotion="user">
      <button type="button" onClick={() => setOpen(true)}>
        Buka Modal Uji
      </button>
      {/* Inline arrow function intentionally reproduces real callers (DelegationsPage, GovernancePage, etc.) */}
      <Modal
        open={open}
        onClose={() => {
          onCloseSpy?.();
          setOpen(false);
        }}
        title="Modal Uji Fokus"
        description="Deskripsi modal pengujian fokus keyboard."
      >
        <form className="space-y-3">
          <select
            aria-label="Pilihan awal"
            value={choice}
            onChange={(e) => setChoice(e.target.value)}
          >
            <option value="opt-1">Pilihan 1</option>
            <option value="opt-2">Pilihan 2</option>
          </select>
          <input
            aria-label="Ringkasan uji"
            type="text"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
          />
          <textarea
            aria-label="Alasan uji"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </form>
      </Modal>
    </MotionConfig>
  );
}

describe('Modal shared focus management & Escape listener regression', () => {
  it('sets initial focus on open, preserves focus while typing in input & textarea with inline onClose, and restores focus on close', async () => {
    const user = userEvent.setup();
    render(<InlineCallbackHarness />);

    const trigger = screen.getByRole('button', { name: 'Buka Modal Uji' });
    trigger.focus();
    expect(trigger).toHaveFocus();

    await user.click(trigger);

    const selectEl = await screen.findByLabelText('Pilihan awal');
    await waitFor(() => {
      expect(selectEl).toHaveFocus();
    });

    // Type multiple characters into controlled <input>
    const inputEl = screen.getByLabelText('Ringkasan uji');
    await user.click(inputEl);
    await user.type(inputEl, 'Usulan kebijakan baru');
    expect(inputEl).toHaveValue('Usulan kebijakan baru');
    expect(inputEl).toHaveFocus();
    expect(selectEl).not.toHaveFocus();

    // Type multiple characters into controlled <textarea>
    const textareaEl = screen.getByLabelText('Alasan uji');
    await user.click(textareaEl);
    await user.type(textareaEl, 'Penyesuaian batas persetujuan tahunan.');
    expect(textareaEl).toHaveValue('Penyesuaian batas persetujuan tahunan.');
    expect(textareaEl).toHaveFocus();
    expect(selectEl).not.toHaveFocus();

    // Close via Escape and verify focus restoration to trigger
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(trigger).toHaveFocus();
  });

  it('closes via close button and restores focus to trigger', async () => {
    const user = userEvent.setup();
    render(<InlineCallbackHarness />);

    const trigger = screen.getByRole('button', { name: 'Buka Modal Uji' });
    await user.click(trigger);
    await screen.findByRole('dialog');

    await user.click(screen.getByRole('button', { name: 'Tutup dialog' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(trigger).toHaveFocus();
  });

  it('closes via backdrop click', async () => {
    const user = userEvent.setup();
    render(<InlineCallbackHarness />);

    await user.click(screen.getByRole('button', { name: 'Buka Modal Uji' }));
    const dialog = await screen.findByRole('dialog');
    const backdrop = dialog.firstElementChild as HTMLElement;
    await user.click(backdrop);

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('does not duplicate Escape keydown listeners when opened and closed repeatedly', async () => {
    const user = userEvent.setup();
    const onCloseSpy = vi.fn();
    render(<InlineCallbackHarness onCloseSpy={onCloseSpy} />);

    const trigger = screen.getByRole('button', { name: 'Buka Modal Uji' });

    for (let cycle = 1; cycle <= 3; cycle += 1) {
      await user.click(trigger);
      await screen.findByRole('dialog');

      // Force inline onClose re-creation via controlled typing before pressing Escape
      const inputEl = screen.getByLabelText('Ringkasan uji');
      await user.type(inputEl, 'x');

      await user.keyboard('{Escape}');
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      });
      expect(onCloseSpy).toHaveBeenCalledTimes(cycle);
    }

    // Escape pressed while modal is closed must NOT call onCloseSpy again
    await user.keyboard('{Escape}');
    expect(onCloseSpy).toHaveBeenCalledTimes(3);
  });
});
