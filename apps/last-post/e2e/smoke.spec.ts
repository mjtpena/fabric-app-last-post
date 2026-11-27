import { expect, test } from '@playwright/test';
import { openApp } from '@x10/shared/e2e';

const ADMIN = 'Clara Vance';

test.describe('Last Post E2E & Acceptance Criteria', () => {
  test('smoke + AC5: dispatch board renders, lenses switch, and every chute pin matches the list view date', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await openApp(page, '/?nowebgl', ADMIN);
    await expect(page.getByRole('img', { name: /Pillar-box postal dispatch board/ })).toBeVisible();

    // Collect every chute's cut-off date from the SVG board
    const chutes = page.locator('[data-testid^="chute-"]');
    const count = await chutes.count();
    expect(count).toBe(8);
    const boardDates = new Map<string, string>();
    for (let i = 0; i < count; i++) {
      const el = chutes.nth(i);
      const tid = (await el.getAttribute('data-testid'))!;
      const svcId = tid.replace('chute-', '');
      const ymd = (await el.getAttribute('data-cutoff-ymd'))!;
      boardDates.set(svcId, ymd);
    }

    // Switch lens
    await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: 'Warehouse capacity' }).click();
    await expect(page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: 'Warehouse capacity' })).toBeChecked();

    // Switch to List view and verify every service's date matches its SVG chute pin (AC5)
    await page.getByRole('radio', { name: 'List' }).click();
    for (const [svcId, expectedYmd] of boardDates.entries()) {
      await expect(page.getByTestId(`list-cutoff-${svcId}`)).toHaveText(expectedYmd);
    }

    expect(errors).toEqual([]);
  });

  test('AC3: Late bag shows seeded backlog-delayed at-risk open orders', async ({ page }) => {
    await openApp(page, '/late-bag', ADMIN);
    await expect(page.getByRole('heading', { name: /Late bag/ })).toBeVisible();
    await expect(page.getByText('At risk').first()).toBeVisible();
    await expect(page.getByText('(backlog)').first()).toBeVisible();
  });

  test('AC4: Stamp blocks moving a published promise later without a 30-char reason and allows with >=30 chars', async ({
    page,
  }) => {
    await openApp(page, '/stamp', ADMIN);
    const dateInput = page.getByLabel('Last-order date');
    const year = (await dateInput.inputValue()).slice(0, 4);
    await dateInput.fill(`${year}-12-23`);
    await page.getByLabel(/Change reason/).fill('Too short');
    await page.getByRole('button', { name: 'Stamp published promise' }).click();
    await expect(page.getByText(/at least 30 characters/)).toBeVisible();

    await page
      .getByLabel(/Change reason/)
      .fill('Carrier confirmed extra late-night trunk vehicle for Metro parcels through Dec 23.');
    await page.getByRole('button', { name: 'Stamp published promise' }).click();
    await expect(page.getByText('Promise stamped')).toBeVisible();
  });
});
