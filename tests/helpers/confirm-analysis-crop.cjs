'use strict';

async function confirmAnalysisCrop(page, { timeout = 30000 } = {}) {
  const state = await page.waitForFunction(() => {
    if (document.querySelector('#ai-photo-reference[data-mode="ai-review"][open]')) return 'review';
    if (document.querySelector('#ai-result:not([hidden])')) return 'ready';
    if (document.querySelector('#ai-status.is-error')) return 'error';
    return null;
  }, null, { timeout });
  if (await state.jsonValue() === 'review') {
    await page.locator('#ai-reference-face-confirm').check();
    await page.locator('#ai-reference-apply').click();
  }
}

module.exports = { confirmAnalysisCrop };
