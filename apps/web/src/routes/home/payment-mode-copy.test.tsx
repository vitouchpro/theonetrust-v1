import { render, screen, within } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { routes } from '../../app/routes.tsx';
import { PROOF_CONTENT } from '../../content/proof.ts';
import { DonateClientContext, unavailableDonateClient } from '../../donate/donate-client.ts';
import { UpiPayeeContext, type UpiPayee } from '../../donate/upi.ts';
import { HOME_TEXT, STEPS } from './home-content.ts';

/**
 * The home page never promises a payment route that is off (#160): with Cashfree off it talks
 * about the UPI QR, or about calling the trust when no UPI ID is set.
 */
const payee: UpiPayee = { vpa: 'theonetrust@okaxis', payeeName: 'THEONETRUST' };
const online = { ...unavailableDonateClient, acceptsDonations: true };
const faq = PROOF_CONTENT.faq.items.find((f) => f.id === 'how-to-donate')!;

function renderHome(path: string, accepts: boolean, upi: UpiPayee | null) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <UpiPayeeContext.Provider value={upi}>
      <DonateClientContext.Provider value={accepts ? online : unavailableDonateClient}>
        <RouterProvider router={router} />
      </DonateClientContext.Provider>
    </UpiPayeeContext.Provider>,
  );
}

const steps = () => [...document.querySelectorAll('#how-it-works .hp-step')];
const give = () => document.getElementById('give')!;

describe('home copy follows the payment mode (#160)', () => {
  it('online: Cashfree copy as before, with the "Payment successful" tick', async () => {
    renderHome('/', true, payee);
    await screen.findByRole('heading', { level: 1 });
    expect(within(give()).getByText(HOME_TEXT.donateBody.en)).toBeVisible();
    expect(steps()[2]).toHaveTextContent(STEPS[2]!.body.en);
    expect(steps()[2]!.querySelector('.hp-step__paid')).not.toBeNull();
    expect(document.body).toHaveTextContent(faq.answer.en);
  });

  it('UPI: QR copy in the donate section, steps 1 and 3 and the FAQ; no Cashfree promise', async () => {
    renderHome('/', false, payee);
    await screen.findByRole('heading', { level: 1 });
    // The site cannot see UPI payments, so it never shows "Payment successful".
    expect(steps()[2]!.querySelector('.hp-step__paid')).toBeNull();
    expect(steps()[2]).toHaveTextContent(STEPS[2]!.title.en);
    expect(within(give()).getByText(HOME_TEXT.donateBodyUpi.en)).toBeVisible();
    expect(steps()[0]).toHaveTextContent(STEPS[0]!.byMode!.upi!.en);
    expect(steps()[2]).toHaveTextContent(STEPS[2]!.byMode!.upi!.en);
    expect(document.body).toHaveTextContent(faq.answerByMode!.upi!.en);
    expect(document.getElementById('main')).not.toHaveTextContent(/Cashfree/);
  });

  it('Tamil UPI copy', async () => {
    renderHome('/ta/', false, payee);
    await screen.findByRole('heading', { level: 1 });
    expect(within(give()).getByText(HOME_TEXT.donateBodyUpi.ta)).toBeVisible();
    expect(steps()[2]).toHaveTextContent(STEPS[2]!.byMode!.upi!.ta);
    expect(document.body).toHaveTextContent(faq.answerByMode!.upi!.ta);
    expect(document.getElementById('main')).not.toHaveTextContent(/Cashfree/);
  });

  it('closed: call/WhatsApp copy, and no "Payment successful" tick', async () => {
    renderHome('/', false, null);
    await screen.findByRole('heading', { level: 1 });
    expect(within(give()).getByText(HOME_TEXT.donateBodyClosed.en)).toBeVisible();
    expect(steps()[2]).toHaveTextContent(STEPS[2]!.byMode!.closed!.en);
    expect(steps()[2]).toHaveTextContent(STEPS[2]!.titleByMode!.closed!.en);
    expect(steps()[0]).toHaveTextContent(STEPS[0]!.body.en); // no special copy for step 1
    for (const f of PROOF_CONTENT.faq.items.filter((i) => i.answerByMode?.closed)) {
      expect(document.body).toHaveTextContent(f.answerByMode!.closed!.en);
    }
    expect(document.getElementById('main')).not.toHaveTextContent(/Cashfree|Check again/);
    expect(steps()[2]!.querySelector('.hp-step__paid')).toBeNull();
    expect(document.body).toHaveTextContent(faq.answerByMode!.closed!.en);
  });
});
