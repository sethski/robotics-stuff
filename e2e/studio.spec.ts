import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

function mode(page: Page, name: 'Build' | 'Code' | 'Race') {
  return page.getByRole('navigation', { name: 'App mode' }).getByRole('button', { name, exact: true });
}

function editor(page: Page) {
  return page.getByRole('textbox', { name: 'Arduino sketch' });
}

function assembly(page: Page) {
  return page.getByRole('complementary', { name: 'Robot assembly' });
}

async function download(page: Page, label: RegExp, filename: string) {
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const file = page.waitForEvent('download');
  await page.getByRole('dialog', { name: 'Export files' }).getByRole('button', { name: label }).click();
  const downloaded = await file;
  expect(downloaded.suggestedFilename()).toBe(filename);
  return readFile(await downloaded.path(), 'utf8');
}

test('repairs a sketch, finishes Twin Bend and hits a wall on a custom track', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Robot ready', { exact: true })).toBeVisible();
  await expect(page.getByLabel('3D robot workspace')).toBeVisible();

  await test.step('Remove a wheel, inspect the readiness error, and restore it', async () => {
    await assembly(page)
      .getByRole('button', { name: /^Left Wheel/ })
      .click();
    await assembly(page).getByRole('button', { name: 'Remove part' }).click();
    await page.getByRole('button', { name: 'Run simulation' }).click();
    await expect(page.getByRole('alert')).toContainText('Snap two wheels onto the same axle.');
    await expect(page.getByRole('button', { name: 'Start race' })).toBeDisabled();
    await page.getByRole('button', { name: 'Open Build' }).click();
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(page.getByText('Robot ready', { exact: true })).toBeVisible();
  });

  await test.step('Edit through the Uno inspector and verify the line error', async () => {
    await assembly(page).getByRole('button', { name: 'Assembly', exact: true }).click();
    await assembly(page)
      .getByRole('button', { name: /^Arduino Uno/ })
      .click();
    await assembly(page).getByRole('button', { name: 'Edit sketch' }).click();
    const sketch = editor(page);
    await expect(sketch).toBeVisible();
    await sketch.press('Control+End');
    await page.keyboard.insertText('@');
    await page.getByRole('button', { name: 'Verify', exact: true }).click();
    await expect(page.getByRole('button', { name: /^Line \d+$/ })).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'Unsupported character' })).toContainText(
      '"@"',
    );
    await page.getByRole('button', { name: 'Run sketch' }).click();
    await expect(mode(page, 'Code')).toHaveAttribute('aria-current', 'page');

    await sketch.press('Control+End');
    await sketch.press('Backspace');
    await page.getByRole('button', { name: 'Verify', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Sketch verified' })).toBeVisible();
  });

  await test.step('Finish the starter course with telemetry and no collisions', async () => {
    await page.getByRole('button', { name: 'Run sketch' }).click();
    await expect(mode(page, 'Race')).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('img', { name: 'Twin Bend line following course' })).toBeVisible();
    await page.getByRole('combobox', { name: 'Playback speed' }).selectOption('4');
    await expect(page.getByLabel('Serial output')).toContainText('Steering');
    await expect(page.getByRole('status').filter({ hasText: 'Finished in' })).toBeVisible({
      timeout: 30_000,
    });
    const data = page.getByRole('complementary', { name: 'Race data' });
    await expect(data.getByText(/Course progress/)).toHaveText(/100%/);
    await expect(data.getByText(/Collisions/)).toHaveText('Collisions 0');
  });

  await test.step('Undo and reapply a wall, then verify the collision result', async () => {
    await page.getByRole('button', { name: 'Edit track', exact: true }).click();
    await page.getByRole('button', { name: 'New straight track' }).click();
    await page.getByRole('button', { name: 'Wall', exact: true }).click();
    const grid = page.getByRole('application', { name: /^Track grid/ });
    await grid.press('Enter');
    await expect(page.getByText('9, 6 · Wall', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(page.getByText('9, 6 · Empty', { exact: true })).toBeVisible();
    await grid.press('Enter');
    await page.getByRole('button', { name: 'Save track' }).click();
    await expect(page.getByRole('combobox', { name: 'Track', exact: true })).toHaveValue('Custom track');
    await page.getByRole('combobox', { name: 'Playback speed' }).selectOption('4');
    await page.getByRole('button', { name: 'Start race' }).click();
    await expect(page.getByRole('alert')).toContainText('Wall collision');
    await expect(page.getByText(/Collisions/)).toHaveText('Collisions 1');
  });
});

test('preserves pin remapping and sketch edits across reload and export', async ({ page }) => {
  await page.goto('/');
  const leftMotor = assembly(page).getByRole('button', { name: /^Left Motor/ });
  const pwm = assembly(page).getByRole('combobox', { name: 'pwm pin' });
  const sketch = '// Saved draft\nvoid setup() {}\nvoid loop() {}';

  await test.step('Rewire the motor with undo and redo', async () => {
    await leftMotor.click();
    await expect(pwm).toHaveValue('D3');
    await expect(pwm.getByRole('option', { name: 'D5', exact: true })).toHaveCount(0);
    await pwm.selectOption('D9');
    await expect(pwm).toHaveValue('D9');

    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(pwm).toHaveValue('D3');
    await page.getByRole('button', { name: 'Redo', exact: true }).click();
    await expect(pwm).toHaveValue('D9');
    await mode(page, 'Code').click();
    await expect(page.getByText('Left motor PWM', { exact: true }).locator('..')).toContainText('D9');
    await expect(page.getByText('Right motor PWM', { exact: true }).locator('..')).toContainText('D5');
    await expect(editor(page)).toContainText('const int LEFT_MOTOR = 9;');
  });

  await test.step('Save a named project with an edited sketch and reload', async () => {
    await editor(page).fill(sketch);
    await page.getByRole('button', { name: 'Project options, Line Follower' }).click();
    const project = page.getByRole('dialog', { name: 'Project', exact: true });
    await project.getByRole('textbox', { name: 'Project name' }).fill('Track Bot');
    await project.getByRole('button', { name: 'Rename', exact: true }).click();
    await page.reload();

    await expect(page.getByRole('button', { name: 'Project options, Track Bot' })).toBeVisible();
    await expect(assembly(page).getByRole('heading', { name: 'Left Motor', exact: true })).toBeVisible();
    await expect(pwm).toHaveValue('D9');
    await mode(page, 'Code').click();
    await expect(editor(page)).toContainText('Saved draft');
  });

  await test.step('Export matching Arduino, project, wiring, and parts files', async () => {
    expect(await download(page, /^Arduino sketch/, 'Track_Bot.ino')).toBe(sketch);
    const project = JSON.parse(await download(page, /^Robot and sketch/, 'Track_Bot.json'));
    expect(project).toMatchObject({
      format: 'roboarena-1',
      sketch: { name: 'Track Bot', source: sketch },
      design: {
        parts: expect.arrayContaining([
          expect.objectContaining({
            partId: 'dc-motor',
            pinMap: expect.objectContaining({ pwm: 'D9' }),
          }),
        ]),
      },
    });
    const wiring = await download(page, /^Wiring diagram/, 'Track_Bot-wiring.svg');
    expect(wiring).toContain('data-part-pin="pwm" data-board-pin="D9"');
    const parts = await download(page, /^Parts list/, 'Track_Bot-parts.csv');
    expect(parts).toMatch(/^Part ID,Part,Quantity,Installed,/);
    expect(parts).toMatch(/^wheel-65,[^,]+,2,2,0,/m);
  });
});

test.describe('touch viewport', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('reloads offline and opens the editor and race by touch', async ({ page, context }) => {
    await test.step('Activate the production service worker and reload offline', async () => {
      await page.goto('/');
      await expect
        .poll(() =>
          page.evaluate(async () => {
            const registration = await navigator.serviceWorker.getRegistration();
            return registration?.active?.state;
          }),
        )
        .toBe('activated');
      await page.reload();
      await expect
        .poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state))
        .toBe('activated');
      await context.setOffline(true);
      await page.reload();
      await expect.poll(() => page.evaluate(() => navigator.onLine)).toBe(false);
      await expect(page.getByText('Robot ready', { exact: true })).toBeVisible();
    });

    await test.step('Use touch panels and open the lazy-loaded workspaces offline', async () => {
      const parts = page.getByRole('complementary', { name: 'Parts library' });
      await page.getByRole('button', { name: 'Parts', exact: true }).tap();
      await expect(parts.getByRole('button', { name: 'Select 2WD Chassis' })).toBeVisible();
      await parts.getByRole('button', { name: 'Close parts library' }).tap();
      await page.getByRole('button', { name: 'Assembly', exact: true }).tap();
      await assembly(page)
        .getByRole('button', { name: /^Arduino Uno/ })
        .tap();
      await assembly(page).getByRole('button', { name: 'Edit sketch' }).tap();
      await expect(editor(page)).toBeVisible();
      await expect(page.getByRole('button', { name: 'Run sketch' })).toBeInViewport();
      await mode(page, 'Race').tap();
      await expect(page.getByRole('img', { name: 'Twin Bend line following course' })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    });
  });
});

test('replays a failed sensor experiment after export, reset and import', async ({ page }) => {
  await page.goto('/');
  await mode(page, 'Race').click();
  const fault = page.getByRole('combobox', { name: 'Sensor fault' });
  const run = async () => {
    await expect(fault).toHaveValue('left');
    await page.getByLabel('Playback speed').selectOption('4');
    await page.getByRole('button', { name: 'Start race' }).click();
    await expect(page.getByRole('alert')).toContainText('Race failed');
    await expect(page.getByText('Left IR 0', { exact: true })).toBeVisible();
    const timer = await page.locator('.race-clock').innerText();
    const history = page.getByRole('slider', { name: 'Run history' });
    await history.press('Home');
    await expect(page.locator('.race-clock')).toHaveText('00:00.00');
    await history.press('ArrowRight');
    await expect(page.locator('.race-clock')).toHaveText('00:00.02');
    await page.getByRole('button', { name: 'Latest' }).click();
    await expect(page.locator('.race-clock')).toHaveText(timer);
    const file = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export trace CSV' }).click();
    return readFile(await (await file).path(), 'utf8');
  };
  await page.getByRole('button', { name: 'Edit track' }).click();
  await page.getByRole('button', { name: 'New straight track' }).click();
  await page.getByRole('button', { name: 'Save track' }).click();
  await fault.selectOption('left');
  const first = await run();
  expect(first).toContain('failed');
  const project = await download(page, /^Robot and sketch/, 'Line_Follower.json');
  await page.getByRole('button', { name: /Project options/ }).click();
  await page.getByText('New empty project').click();
  await page.getByRole('button', { name: 'Replace project' }).click();
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: /Project options/ }).click();
  page.once('dialog', (dialog) => dialog.accept());
  await page.locator('input[type=file]').setInputFiles({
    name: 'Experiment.json',
    mimeType: 'application/json',
    buffer: Buffer.from(project),
  });
  await expect(page.getByText('Robot ready', { exact: true })).toBeVisible();
  await mode(page, 'Race').click();
  await expect(page.getByRole('combobox', { name: 'Track', exact: true })).toHaveValue('Custom track');
  expect(await run()).toBe(first);
});

test('keeps the unsaved alert after transient errors until a successful autosave', async ({ page }) => {
  await page.addInitScript(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'roboarena.project.v1' && !sessionStorage.getItem('retry')) {
        throw new DOMException('Simulated full storage', 'QuotaExceededError');
      }
      return write.call(this, key, value);
    };
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Add 65 mm Wheel' }).click();
  const alert = page.getByRole('alert');
  await expect(alert).toContainText('Could not save');
  await alert.getByRole('button', { name: 'Dismiss' }).click();
  await expect(alert).toContainText('Unsaved changes');
  await page.evaluate(() => sessionStorage.setItem('retry', 'true'));
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(alert).toHaveCount(0);
});

test('keeps the entire last saved project if a replacement runs out of space', async ({ page }) => {
  await page.addInitScript(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (sessionStorage.getItem('full') && (key === 'roboarena.project.v1' || key === 'roboarena.sketch.v1')) {
        throw new DOMException('Simulated full storage', 'QuotaExceededError');
      }
      return write.call(this, key, value);
    };
  });
  await page.goto('/');
  await mode(page, 'Code').click();
  await editor(page).fill('void setup() {} void loop() { delay(1000); }');
  await page.getByRole('button', { name: /Project options/ }).click();
  await page.getByRole('textbox', { name: 'Project name' }).fill('Before reset');
  await page.getByRole('button', { name: 'Rename' }).click();
  await page.evaluate(() => sessionStorage.setItem('full', 'true'));
  await page.getByRole('button', { name: /Project options/ }).click();
  await page.getByText('New empty project').click();
  await page.getByRole('button', { name: 'Replace project' }).click();
  await expect(page.getByRole('alert')).toContainText('Could not save');
  await expect(page.getByText('Start with a chassis')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Robot ready', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Project options, Before reset' })).toBeVisible();
  await mode(page, 'Code').click();
  await expect(editor(page)).toContainText('delay(1000)');
});
