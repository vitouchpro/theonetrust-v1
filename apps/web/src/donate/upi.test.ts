import { describe, expect, it } from 'vitest';
import type { Paise } from '@theonetrust/contracts';
import {
  UPI_MAX_PAISE,
  paymentMode,
  readUpiPayee,
  upiAckText,
  upiAmount,
  upiPayUri,
  type UpiPayee,
} from './upi.ts';

const payee: UpiPayee = { vpa: 'theonetrust@okaxis', payeeName: 'THEONETRUST' };
const params = (uri: string) => new URL(uri.replace('upi://pay', 'https://x/pay')).searchParams;

describe('readUpiPayee (#160)', () => {
  it('reads a valid UPI ID and name, trimming spaces', () => {
    expect(
      readUpiPayee({
        VITE_UPI_VPA: '  trust.one-1@okhdfcbank ',
        VITE_UPI_PAYEE_NAME: ' THE  ONE ',
      }),
    ).toEqual({ vpa: 'trust.one-1@okhdfcbank', payeeName: 'THE ONE' });
  });

  it.each([
    ['missing', undefined],
    ['empty', ''],
    ['no handle', 'trustokaxis'],
    ['spaces inside', 'the trust@okaxis'],
    ['a URL', 'https://pay.example/x'],
    ['two @', 'a@b@c'],
    ['bank starts with a digit', 'trust@1bank'],
  ])('ignores an invalid UPI ID (%s), so no QR is shown', (_case, vpa) => {
    const name = { VITE_UPI_PAYEE_NAME: 'THEONETRUST' };
    expect(readUpiPayee(vpa === undefined ? name : { ...name, VITE_UPI_VPA: vpa })).toBeNull();
  });

  it('needs the payee name too: without it, or with an over-long one, no QR', () => {
    expect(readUpiPayee({ VITE_UPI_VPA: 'a1@upi' })).toBeNull();
    expect(readUpiPayee({ VITE_UPI_VPA: 'a1@upi', VITE_UPI_PAYEE_NAME: '   ' })).toBeNull();
    expect(
      readUpiPayee({ VITE_UPI_VPA: 'a1@upi', VITE_UPI_PAYEE_NAME: 'x'.repeat(61) }),
    ).toBeNull();
  });

  it.each(['a@b&am=99999', 'a@b?x=1', 'a@b%26', 'ab@ok\naxis', 'ab@okaxis#x', 'ab@ok axis'])(
    'rejects a UPI ID that could add link parameters (%j)',
    (vpa) => {
      expect(readUpiPayee({ VITE_UPI_VPA: vpa, VITE_UPI_PAYEE_NAME: 'T' })).toBeNull();
    },
  );
});

describe('upiPayUri', () => {
  it('fills payee, name, currency, note and the amount in rupees', () => {
    const uri = upiPayUri(payee, 12_345 as Paise, 'Theonetrust.in donation');
    expect(uri.startsWith('upi://pay?pa=theonetrust@okaxis&')).toBe(true);
    const p = params(uri);
    expect(p.get('pa')).toBe('theonetrust@okaxis');
    expect(p.get('pn')).toBe('THEONETRUST');
    expect(p.get('am')).toBe('123.45');
    expect(p.get('cu')).toBe('INR');
    expect(p.get('tn')).toBe('Theonetrust.in donation');
    expect(uri).not.toContain('+'); // spaces as %20 for UPI apps
  });

  it('leaves the amount out when none is chosen, it is zero, or it is over the UPI limit', () => {
    expect(params(upiPayUri(payee, null, 'n')).has('am')).toBe(false);
    expect(params(upiPayUri(payee, 0 as Paise, 'n')).has('am')).toBe(false);
    expect(params(upiPayUri(payee, (UPI_MAX_PAISE + 100) as Paise, 'n')).has('am')).toBe(false);
    expect(params(upiPayUri(payee, UPI_MAX_PAISE, 'n')).get('am')).toBe('100000.00');
  });

  it('escapes special characters in the name and note', () => {
    const p = params(upiPayUri({ vpa: 'a1@upi', payeeName: 'A&B $1' }, null, 'a&b=c'));
    expect(p.get('pn')).toBe('A&B $1');
    expect(p.get('tn')).toBe('a&b=c');
    expect([...p.keys()]).toEqual(['pa', 'pn', 'cu', 'tn']);
  });

  it('upiAmount writes two decimals', () => {
    expect(upiAmount(100 as Paise)).toBe('1.00');
    expect(upiAmount(5 as Paise)).toBe('0.05');
  });
});

describe('paymentMode', () => {
  it.each([
    [true, payee, 'online'],
    [true, null, 'online'],
    [false, payee, 'upi'],
    [false, null, 'closed'],
  ] as const)('accepts=%s, upi=%o → %s', (accepts, upi, mode) => {
    expect(paymentMode(accepts, upi)).toBe(mode);
  });
});

describe('upiAckText', () => {
  it('fills only the chosen amount, in the page language', () => {
    expect(upiAckText('Amount: {amount}.', 50_000 as Paise, 'en')).toBe('Amount: ₹500.');
    expect(upiAckText('தொகை: {amount}.', 50_000 as Paise, 'ta')).toMatch(/^தொகை: ₹500/);
    expect(upiAckText('Amount: {amount}.', null, 'en')).toBe('Amount: .');
  });
});
