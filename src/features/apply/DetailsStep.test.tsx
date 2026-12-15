import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '../../lib/i18n';
import { useDraftStore } from '../../store/draftStore';
import { PRESCREEN_FIXTURES } from '../../mocks/fixtures';
import { DetailsStep } from './DetailsStep';

describe('DetailsStep', () => {
  beforeEach(() => {
    useDraftStore.getState().resetDraft();
    useDraftStore.getState().applyPrescreen(PRESCREEN_FIXTURES['201901031904']);
  });

  it('displays ETB welcome back banner and enforces 100% shareholding + confirmation', () => {
    render(
      <MemoryRouter>
        <DetailsStep />
      </MemoryRouter>
    );

    expect(
      screen.getByText(/Welcome back\. We've used your existing records\./i)
    ).toBeInTheDocument();
    expect(
      screen.getAllByText('MAJU JAYA ENGINEERING SDN. BHD').length
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Total: 100%')).toBeInTheDocument();

    // Initially blocked because confirmation box is unchecked
    const continueButtons = screen.getAllByRole('button', { name: /continue/i });
    continueButtons.forEach((btn) => expect(btn).toBeDisabled());

    // Tick confirmation checkbox -> unblocked when shareholding is 100%
    const confirmCheckbox = screen.getByRole('checkbox', {
      name: /i confirm these details are correct/i,
    });
    fireEvent.click(confirmCheckbox);
    // Still blocked until the customer describes the need for the AI advisor
    continueButtons.forEach((btn) => expect(btn).toBeDisabled());
    fireEvent.change(screen.getByLabelText(/tell us what you need the financing for/i), {
      target: { value: 'Buy raw materials for a new supply contract' },
    });
    continueButtons.forEach((btn) => expect(btn).toBeEnabled());

    // Change director shareholding so total != 100% -> blocked again
    const shareInputs = screen.getAllByLabelText(/shareholding percentage/i);
    fireEvent.change(shareInputs[0], { target: { value: '50' } });
    expect(screen.getByText('Total: 90%')).toBeInTheDocument();
    continueButtons.forEach((btn) => expect(btn).toBeDisabled());
  });
});
