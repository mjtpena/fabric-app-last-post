import type { DemoScript } from '@x10/shared/demo';

export const script: DemoScript = {
  title: 'Last Post — Christmas Cut-off Dates',
  scenes: [
    {
      name: 'The dispatch rack',
      say: 'Every December, one blanket cut-off date breaks down across carriers, islands, and warehouse backlogs.',
      run: async ({ page }) => {
        await page.goto('/');
        await page.getByRole('img', { name: /Pillar-box postal dispatch board/ }).waitFor();
      },
    },
    {
      name: 'Warehouse capacity lens',
      say: 'Switch to Warehouse capacity to see which pick-pack days are saturated and rolling orders forward.',
      run: async ({ page }) => {
        await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: 'Warehouse capacity' }).click();
      },
    },
    {
      name: 'Marketing view',
      say: 'Toggle to Marketing view to inspect the public safe-by dates, held one business day ahead of the internal cut-off.',
      run: async ({ page }) => {
        await page.getByRole('radio', { name: 'Marketing' }).click();
      },
    },
    {
      name: 'Stamp governance',
      say: 'Published promises can move earlier at any time, while moving a promise later requires a 30-character reason.',
      run: async ({ page }) => {
        await page.getByRole('link', { name: 'Stamp' }).click();
        await page.getByRole('heading', { name: /Stamp/ }).waitFor();
      },
    },
    {
      name: 'Late bag',
      say: 'Customer care watches the Late bag to spot every open order whose backlog and transit slack push it past Christmas.',
      run: async ({ page }) => {
        await page.getByRole('link', { name: 'Late bag' }).click();
        await page.getByRole('heading', { name: /Late bag/ }).waitFor();
      },
    },
  ],
};
