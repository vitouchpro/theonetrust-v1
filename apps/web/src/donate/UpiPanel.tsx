import { useRef, useState } from 'react';
import { formatInr, type Paise } from '@theonetrust/contracts';
import { AmountPicker } from '../components/ui/AmountPicker.tsx';
import type { UiLang } from '../components/ui/ui-strings.ts';
import { TRUST_FACTS, type TrustFacts } from '../config/trust-facts.ts';
import { isTrustWhatsAppUrl, whatsAppSendUrl } from '../help/help-whatsapp.ts';
import { DONATE_PRESETS_RUPEES, type DonateMessageKey } from './donate-messages.ts';
import { UPI_MAX_PAISE, upiAckText, upiPayUri, type UpiPayee } from './upi.ts';
import { UpiQr } from './UpiQr.tsx';

interface UpiPanelProps {
  payee: UpiPayee;
  amountPaise: Paise | null;
  onAmountChange: (value: Paise | null) => void;
  lang: UiLang;
  t: Record<DonateMessageKey, string>;
  facts?: TrustFacts;
}

/** `{key}` → value, without String.replace's special `$` patterns (owner-set names). */
function fill(text: string, values: Record<string, string>): string {
  return text.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match);
}

type CopyState = 'idle' | 'copied' | 'failed';

/**
 * Donate pop-up body while online payments are off (#160): the trust's UPI QR, its UPI ID and how
 * to get an acknowledgement. Nothing here records a payment — the trust confirms each gift from
 * its bank statement.
 */
export function UpiPanel({
  payee,
  amountPaise,
  onAmountChange,
  lang,
  t,
  facts = TRUST_FACTS,
}: UpiPanelProps) {
  const [copy, setCopy] = useState<CopyState>('idle');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const locale = lang === 'ta' ? 'ta-IN' : 'en-IN';
  const overLimit = amountPaise !== null && amountPaise > UPI_MAX_PAISE;
  const uri = upiPayUri(payee, amountPaise, `${facts.siteName} donation`);
  const whatsapp = isTrustWhatsAppUrl(facts.whatsappUrl)
    ? whatsAppSendUrl(facts.whatsappUrl, upiAckText(t.upiAckMessage, amountPaise, lang))
    : null;

  async function copyVpa() {
    // Clear first, then set on the next tick, so a second press is announced again.
    setCopy('idle');
    clearTimeout(timer.current);
    let next: CopyState;
    try {
      await navigator.clipboard.writeText(payee.vpa);
      next = 'copied';
    } catch {
      next = 'failed'; // common in in-app browsers; the UPI ID stays on screen to select
    }
    timer.current = setTimeout(() => setCopy(next), 0);
  }

  return (
    <div className="donate__upi">
      <p>
        {t.upiLead} <span className="donate__upi-phone">{t.upiPhoneHint}</span>
      </p>
      <AmountPicker
        legend={t.howMuch}
        name="donate-upi-amount"
        variant="chips"
        presetsRupees={DONATE_PRESETS_RUPEES}
        value={amountPaise}
        onChange={onAmountChange}
      />
      <p className="donate__upi-amount">
        {amountPaise !== null && !overLimit
          ? fill(t.upiAmount, { amount: formatInr(amountPaise, locale) })
          : t.upiAnyAmount}
      </p>
      {overLimit && <p className="donate__note">{t.upiOverLimit}</p>}
      {/* Phones: the app button first (a phone cannot scan its own screen); computers: the QR. */}
      <a className="ui-button ui-button--donate ui-button--full donate__upi-open" href={uri}>
        {t.upiOpenApp}
      </a>
      <div className="donate__qr-frame">
        <UpiQr value={uri} label={fill(t.upiQrLabel, { name: payee.payeeName, vpa: payee.vpa })} />
      </div>
      <p className="donate__note">{fill(t.upiPayeeCheck, { name: payee.payeeName })}</p>
      <dl className="donate__upi-id">
        <dt>{t.upiIdLabel}</dt>
        <dd>
          <span className="donate__upi-vpa" translate="no">
            {payee.vpa}
          </span>
          <button type="button" className="ui-button ui-button--secondary" onClick={copyVpa}>
            {t.upiCopy}
          </button>
          <span role="status" className="donate__upi-copied">
            {copy === 'copied' ? t.upiCopied : copy === 'failed' ? t.upiCopyFailed : ''}
          </span>
        </dd>
      </dl>
      <h4 className="donate__subheading">{t.upiAckTitle}</h4>
      <p>{t.upiAckText}</p>
      {whatsapp && (
        <a
          className="ui-button ui-button--secondary ui-button--full"
          href={whatsapp}
          rel="noopener noreferrer"
        >
          {t.upiAckWhatsApp}
        </a>
      )}
    </div>
  );
}

/**
 * Online payments off and no UPI set — or a donor back from an online payment while payments are
 * off: the trust's phone and WhatsApp, so a donor can still give or ask about a payment.
 */
export function ContactToGive({
  t,
  facts = TRUST_FACTS,
}: {
  t: Record<DonateMessageKey, string>;
  facts?: TrustFacts;
}) {
  if (!facts.phone && !isTrustWhatsAppUrl(facts.whatsappUrl)) return null;
  return (
    <div className="donate__contact">
      {facts.phone && (
        <a className="ui-button ui-button--primary ui-button--full" href={`tel:${facts.phone.tel}`}>
          {t.closedCall} {facts.phone.display}
        </a>
      )}
      {isTrustWhatsAppUrl(facts.whatsappUrl) && (
        <a
          className="ui-button ui-button--secondary ui-button--full"
          href={facts.whatsappUrl}
          rel="noopener noreferrer"
        >
          {t.closedWhatsApp}
        </a>
      )}
    </div>
  );
}
