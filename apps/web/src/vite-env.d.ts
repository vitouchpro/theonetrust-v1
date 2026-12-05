/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  /** 'true' only in review/preview builds: shows unconfirmed content marked "Draft" (#12). */
  readonly VITE_SHOW_DRAFT_CONTENT?: string;
  /** 'api' on the live site: landing content comes from the public API (#21). Default 'bundled'. */
  readonly VITE_CONTENT_SOURCE?: string;
  /** Get Help adapter: 'api' (live, #22), 'mock' (dev/e2e only) or 'unavailable'. */
  /** Get Help adapter: 'mock' (dev/e2e only) or 'unavailable' (live default until the API, #22). */
  readonly VITE_HELP_ADAPTER?: string;
  /** Donate panel adapter: 'api' (live, #24/#26), 'mock' (dev/e2e only) or 'unavailable'. */
  readonly VITE_DONATE_ADAPTER?: string;
  /** The trust's UPI ID, shown as a QR while online payments are off (#160). Public; owner-set. */
  readonly VITE_UPI_VPA?: string;
  /** Account name the UPI app shows for VITE_UPI_VPA (must be the trust's name, never a person's). */
  readonly VITE_UPI_PAYEE_NAME?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
