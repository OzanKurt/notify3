/**
 * The README's images, captured from examples/showcase.html.
 *
 * Run with `npm run build`, then `npm run screenshots`. Loads the page from the
 * Laragon vhost (override with SCREENSHOT_BASE; no dev server is started),
 * opens one state per shot with Playwright and writes PNGs into docs/images/,
 * clipped to the toasts or the dialog. Fixed viewport, deviceScaleFactor 2,
 * reduced motion, and every wait is a condition.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';

const outDir = resolve(import.meta.dirname, '../docs/images');
const base = (process.env.SCREENSHOT_BASE ?? 'http://notify3.localhost').replace(/\/$/, '');
const VIEWPORT = { width: 1100, height: 720 };

// Progress bars run for real; the capture freezes them at different points so the stack reads as live.
const FREEZE = `
    .notify3__progress span { animation: none !important; }
    .notify3:nth-child(1) .notify3__progress span { transform: scaleX(.86); }
    .notify3:nth-child(2) .notify3__progress span { transform: scaleX(.64); }
    .notify3:nth-child(3) .notify3__progress span { transform: scaleX(.48); }
    .notify3:nth-child(4) .notify3__progress span { transform: scaleX(.3); }
    .notify3:nth-child(5) .notify3__progress span { transform: scaleX(.16); }
`;

const SHOTS = [
    { file: 'toasts.png', state: 'toasts', scheme: 'light', clip: 'region' },
    { file: 'confirm.png', state: 'confirm', scheme: 'light', clip: 'panel' },
    { file: 'prompt.png', state: 'prompt', scheme: 'light', clip: 'panel' },
    { file: 'dark.png', state: 'dark', scheme: 'dark', clip: 'viewport' },
];

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 2, reducedMotion: 'reduce' });
const page = await context.newPage();

mkdirSync(outDir, { recursive: true });

try {
    for (const shot of SHOTS) {
        await page.emulateMedia({ colorScheme: shot.scheme, reducedMotion: 'reduce' });
        await page.goto(`${base}/examples/showcase.html?scheme=${shot.scheme}`, { waitUntil: 'load' });
        await page.locator('body[data-ready="true"]').waitFor();
        await page.addStyleTag({ content: FREEZE });
        // Dialogs return a pending promise; do not wait for it.
        await page.evaluate((state) => void window.showcase[state](), shot.state);
        if (shot.clip !== 'region') await page.locator('.notify3__panel').waitFor();
        if (shot.state === 'prompt') await page.locator('.notify3__error:not([hidden])').waitFor();
        if (shot.state === 'toasts') await page.waitForFunction(() => document.querySelectorAll('.notify3').length === 5);

        // Dialogs focus a button or the input; drop the ring and keep the pointer away.
        await page.evaluate(() => document.activeElement?.blur());
        await page.mouse.move(0, 0);

        let clip;
        if (shot.clip === 'viewport') clip = { x: 0, y: 0, ...VIEWPORT };
        else {
            const box = await page.locator(shot.clip === 'region' ? '.notify3__region' : '.notify3__panel').boundingBox();
            const pad = shot.clip === 'region' ? 16 : 44;
            clip = { x: box.x - pad, y: box.y - pad, width: box.width + pad * 2, height: box.height + pad * 2 };
            // The region sits 16px from the top edge; keep the padding even on all sides.
            if (clip.y < 0) clip = { ...clip, height: clip.height + clip.y * 2, y: 0 };
            if (clip.x + clip.width > VIEWPORT.width) clip = { ...clip, width: VIEWPORT.width - clip.x };
        }

        const png = await page.screenshot({ clip, animations: 'disabled', caret: 'hide' });
        writeFileSync(resolve(outDir, shot.file), png);
        console.log(`${shot.file.padEnd(14)} ${(png.length / 1024).toFixed(1)} KB`);
    }
} finally {
    await browser.close();
}
