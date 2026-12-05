import { createContext, useContext } from 'react';
import { formatInr, PAISE_PER_RUPEE, type Paise } from '@theonetrust/contracts';
import type { UiLang } from '../components/ui/ui-strings.ts';
import { useDonateClient } from './donate-client.ts';

/**
 * Giving by UPI QR while online payments are off (#160). The QR only tells the donor's UPI app
 * where to send money; the site never sees the payment and never records it as paid. The trust
 * confirms each gift from its bank statement before sending an acknowledgement.
 */
export interface UpiPayee {
  /** UPI ID (VPA), e.g. trustname@okaxis. */
  vpa: string;
  /** Name the donor's UPI app shows for this account — must be the trust's account name. */
  payeeName: string;
}

/**
 * NPCI VPA shape: handle@psp. This blocks malformed values (and anything that could inject extra
 * link parameters) but cannot catch a typo that still looks like a UPI ID — so the payee name is
 * required and always shown for the donor to check, and the release gate pays ₹1 to the QR.
 */
export const UPI_VPA = /^[a-zA-Z0-9][a-zA-Z0-9._-]{1,254}@[a-zA-Z][a-zA-Z0-9.-]{1,63}$/;

/** Most banks cap one UPI payment at ₹1,00,000; above it the amount is left for the donor. */
export const UPI_MAX_PAISE = (100_000 * PAISE_PER_RUPEE) as Paise;

const NAME_MAX = 60;

/**
 * Reads the trust's UPI account from build settings (Vercel → Environment Variables):
 * VITE_UPI_VPA and VITE_UPI_PAYEE_NAME, both required. Public by design — they are printed on the
 * QR — but set only by the owner. Missing or invalid → null, and no QR is shown.
 */
export function readUpiPayee(
  env: { VITE_UPI_VPA?: string; VITE_UPI_PAYEE_NAME?: string } = import.meta.env,
): UpiPayee | null {
  const vpa = env.VITE_UPI_VPA?.trim() ?? '';
  const name = env.VITE_UPI_PAYEE_NAME?.trim().replace(/\s+/g, ' ') ?? '';
  if (!UPI_VPA.test(vpa) || !name || name.length > NAME_MAX) return null;
  return { vpa, payeeName: name };
}

/** Amount as UPI expects it: rupees with two decimals ("100.00"). */
export function upiAmount(paise: Paise): string {
  return (paise / PAISE_PER_RUPEE).toFixed(2);
}

/**
 * The `upi://pay` link inside the QR. The amount is filled in only when it is a valid gift that
 * UPI can carry in one payment; otherwise the donor types it in the app.
 */
export function upiPayUri(payee: UpiPayee, amountPaise: Paise | null, note: string): string {
  const params = new URLSearchParams({
    pa: payee.vpa,
    pn: payee.payeeName,
    cu: 'INR',
    tn: note,
  });
  if (amountPaise !== null && amountPaise > 0 && amountPaise <= UPI_MAX_PAISE) {
    params.set('am', upiAmount(amountPaise));
  }
  // URLSearchParams writes spaces as "+", which some UPI apps show literally; and the UPI ID keeps
  // its plain "@", as in NPCI's own examples (the VPA pattern allows no other special characters).
  return `upi://pay?${params
    .toString()
    .replace(/\+/g, '%20')
    .replace('pa=' + encodeURIComponent(payee.vpa), `pa=${payee.vpa}`)}`;
}

/** Fill-in WhatsApp message for the acknowledgement: only the amount chosen on this page. */
export function upiAckText(template: string, amountPaise: Paise | null, lang: UiLang): string {
  const amount = amountPaise ? formatInr(amountPaise, lang === 'ta' ? 'ta-IN' : 'en-IN') : '';
  return template.replace('{amount}', amount);
}

/** How the site takes gifts right now. */
export type PaymentMode = 'online' | 'upi' | 'closed';

export function paymentMode(acceptsDonations: boolean, upi: UpiPayee | null): PaymentMode {
  if (acceptsDonations) return 'online';
  return upi ? 'upi' : 'closed';
}

let buildPayee: UpiPayee | null | undefined;
/** The trust's UPI account from this build's settings (read once). */
export function upiPayee(): UpiPayee | null {
  if (buildPayee === undefined) buildPayee = readUpiPayee();
  return buildPayee;
}

/** Tests (and previews) can supply the UPI account; otherwise the build setting is used. */
export const UpiPayeeContext = createContext<UpiPayee | null | undefined>(undefined);

export function useUpiPayee(): UpiPayee | null {
  const injected = useContext(UpiPayeeContext);
  return injected === undefined ? upiPayee() : injected;
}

/** The current payment mode, for copy that must not promise a route that is off. */
export function usePaymentMode(): PaymentMode {
  return paymentMode(useDonateClient().acceptsDonations, useUpiPayee());
}
