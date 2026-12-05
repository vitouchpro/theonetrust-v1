import { useState } from 'react';
import { formatInr, type Paise } from '@theonetrust/contracts';
import type { UiLang } from '../components/ui/ui-strings.ts';
import { TRUST_FACTS, type TrustFacts } from '../config/trust-facts.ts';
import { isTrustWhatsAppUrl, whatsAppSendUrl } from '../help/help-whatsapp.ts';
import type { DonateMessageKey } from './donate-messages.ts';
import { UPI_MAX_PAISE, upiAckText, upiPayUri, type UpiPayee } from './upi.ts';
import { UpiQr } from './UpiQr.tsx';

interface UpiPanelProps {
  payee: UpiPayee;
  amountPaise: Paise | null;
  lang: UiLang;
  t: Record<DonateMessageKey, string>;
  facts?: TrustFacts;
}

/**
 * Donate pop-up body while online payments are off (#160): the trust's UPI QR, its UPI ID and how
 * to get an acknowledgement. Nothing here records a payment — the trust confirms each gift from
 * its bank statement.
 */
export function UpiPanel({ payee, amountPaise, lang, t, facts = TRUST_FACTS }: UpiPanelProps) {
  const [copied, setCopied] = useState(false);
  const locale = lang === 'ta' ? 'ta-IN' : 'en-IN';
  const name = payee.payeeName ?? facts.siteName;
  const overLimit = amountPaise !== null && amountPaise > UPI_MAX_PAISE;
  const uri = upiPayUri(payee, amountPaise, `${facts.siteName} donation`);
  const whatsapp = isTrustWhatsAppUrl(facts.whatsappUrl)
    ? whatsAppSendUrl(facts.whatsappUrl, upiAckText(t.upiAckMessage, amountPaise, lang))
    : null;

  async function copy() {
    try {
      await navigator.clipboard.writeText(payee.vpa);
      setCopied(true);
    } catch {
      setCopied(false); // the UPI ID is still on screen to select by hand
    }
  }

  return (
    <div className="donate__upi">
      <p>{t.upiLead}</p>
      <p className="donate__upi-amount">
        {amountPaise !== null && !overLimit
          ? t.upiAmount.replace('{amount}', formatInr(amountPaise, locale))
          : t.upiAnyAmount}
      </p>
      {overLimit && <p className="donate__note">{t.upiOverLimit}</p>}
      <div className="donate__qr-frame">
        <UpiQr
          value={uri}
          label={t.upiQrLabel.replace('{name}', name).replace('{vpa}', payee.vpa)}
        />
      </div>
      <a className="ui-button ui-button--donate ui-button--full donate__upi-open" href={uri}>
        {t.upiOpenApp}
      </a>
      <dl className="donate__upi-id">
        <dt>{t.upiIdLabel}</dt>
        <dd>
          <span className="donate__upi-vpa" translate="no">
            {payee.vpa}
          </span>
          <button type="button" className="ui-button ui-button--secondary" onClick={copy}>
            {t.upiCopy}
          </button>
        </dd>
      </dl>
      <p role="status" aria-live="polite" className="donate__upi-copied">
        {copied ? t.upiCopied : ''}
      </p>
      {payee.payeeName && (
        <p className="donate__note">{t.upiPayeeCheck.replace('{name}', payee.payeeName)}</p>
      )}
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

/** Online payments off and no UPI set: the trust's phone and WhatsApp, so a donor can still give. */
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
