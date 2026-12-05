import type { Page } from '@playwright/test';
import { expect, test } from './fixtures/guard.ts';

/**
 * #160: while online payments are off, Donate shows the trust's UPI QR. The e2e build uses a
 * clearly fake UPI ID (playwright.config.ts) and window.__donateMock = 'off'. The auto bug
 * detector (console, network, overflow, axe) runs on every test.
 */
const VPA = 'e2e-test-trust@example';

const T = {
  en: {
    home: '/',
    donate: 'Donate',
    title: 'Give by UPI',
    openApp: 'Open UPI app',
    copy: 'Copy UPI ID',
    whatsapp: 'Send the details on WhatsApp',
    step3: 'Scan the trust’s UPI QR code with any UPI app.',
    amount: 'Amount: ₹100',
  },
  ta: {
    home: '/ta/',
    donate: 'நன்கொடை',
    title: 'UPI மூலம் நன்கொடை கொடுக்கலாம்',
    openApp: 'UPI செயலியைத் திறக்க',
    copy: 'UPI ID-ஐ நகலெடுக்க',
    whatsapp: 'விவரங்களை WhatsApp-இல் அனுப்ப',
    step3: 'அறக்கட்டளையின் UPI QR குறியீட்டை எந்த UPI செயலியிலும் ஸ்கேன் செய்யலாம்.',
    amount: 'தொகை: ₹100',
  },
} as const;

async function paymentsOff(page: Page) {
  await page.addInitScript(() => {
    (window as unknown as { __donateMock: string }).__donateMock = 'off';
  });
}

for (const lang of ['en', 'ta'] as const) {
  const t = T[lang];

  test(`${lang}: Donate shows the trust's UPI QR, UPI ID and WhatsApp step`, async ({ page }) => {
    await paymentsOff(page);
    await page.goto(t.home);
    await page.getByRole('banner').getByRole('link', { name: t.donate, exact: true }).click();
    const panel = page.getByRole('dialog');
    await expect(panel.getByRole('heading', { name: t.title })).toBeVisible();
    const qr = panel.getByRole('img', { name: new RegExp(VPA) });
    await expect(qr).toBeVisible();
    // Big enough to scan from a phone held at arm's length.
    const box = await qr.boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(160);
    await expect(panel.getByText(VPA, { exact: true })).toBeVisible();
    await expect(panel.getByRole('button', { name: t.copy })).toBeVisible();
    // Hidden on computers (they scan the QR), so look it up by its link, not by role.
    const open = panel.locator('a[href^="upi://"]');
    await expect(open).toHaveText(t.openApp);
    await expect(open).toHaveAttribute('href', /^upi:\/\/pay\?pa=e2e-test-trust@example&/);
    const wa = panel.getByRole('link', { name: t.whatsapp });
    await expect(wa).toHaveAttribute('href', /^https:\/\/wa\.me\/\d+\?text=/);
    // The home page talks about the QR, not about card or netbanking through Cashfree.
    await page.keyboard.press('Escape');
    await expect(page.locator('#how-it-works')).toContainText(t.step3);
    await expect(page.locator('main')).not.toContainText('Cashfree');
  });

  test(`${lang}: a chosen amount is filled into the QR`, async ({ page }) => {
    await paymentsOff(page);
    await page.goto(`${t.home}?amount=100#donate`);
    const panel = page.getByRole('dialog');
    await expect(panel.getByText(t.amount, { exact: true })).toBeVisible();
    await expect(panel.locator('a[href^="upi://"]')).toHaveAttribute('href', /[?&]am=100\.00(&|$)/);
  });
}

test('the "Open UPI app" link is for phones; computers scan the QR', async ({ page }, info) => {
  await paymentsOff(page);
  await page.goto('/#donate');
  const open = page.getByRole('dialog').locator('a[href^="upi://"]');
  const touch = info.project.use.hasTouch === true || info.project.use.isMobile === true;
  if (touch) await expect(open).toBeVisible();
  else await expect(open).toBeHidden();
});

test('online payments on (default mock): the normal donate steps, no QR', async ({ page }) => {
  await page.goto('/#donate');
  const panel = page.getByRole('dialog');
  await expect(panel).toBeVisible();
  await expect(panel.getByRole('heading', { name: T.en.title })).toHaveCount(0);
  await expect(panel.getByRole('img', { name: new RegExp(VPA) })).toHaveCount(0);
});
