import { expect, test } from '@playwright/test';

test('draws a detailed robot, responds to the camera and idles without redraws', async ({ page }) => {
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype;
    const draw = gl.drawElements;
    let draws = 0;
    Object.defineProperty(window, 'drawCount', { get: () => draws });
    gl.drawElements = function (...args) {
      draws++;
      return draw.apply(this, args);
    };
  });
  const count = () => page.evaluate(() => Reflect.get(window, 'drawCount') as number);
  await page.goto('/');
  await expect.poll(count).toBeGreaterThan(20);
  const canvas = page.getByLabel('3D robot workspace');
  const before = await canvas.screenshot();
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect.poll(async () => (await canvas.screenshot()).equals(before)).toBe(false);
  // Sample across displayed frames to exclude hidden tabs and stalled renderers.
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const n = Reflect.get(window, 'drawCount');
        for (let i = 0; i < 12; i++) await new Promise(requestAnimationFrame);
        return Reflect.get(window, 'drawCount') - n;
      }),
    )
    .toBe(0);
});
