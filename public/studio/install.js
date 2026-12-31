// Copyright 2026 EmOsborn7 and contributors
// SPDX-License-Identifier: Apache-2.0
(() => {
  'use strict';
  let installPrompt = null;
  const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const update = () => {
    const button = document.getElementById('installapp');
    if (button) button.hidden = standalone();
  };
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;
    update();
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    document.getElementById('install-dialog')?.close();
    update();
  });
  window.matchMedia('(display-mode: standalone)').addEventListener('change', update);
  document.addEventListener('click', async event => {
    if (!event.target.closest('#installapp')) return;
    if (installPrompt) {
      const prompt = installPrompt;
      installPrompt = null;
      try {
        await prompt.prompt();
        await prompt.userChoice;
        return;
      } catch { /* Provide manual installation instructions below. */ }
    }
    let dialog = document.getElementById('install-dialog');
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.id = 'install-dialog';
      dialog.setAttribute('aria-labelledby', 'install-title');
      dialog.innerHTML = `<img src="icons/icon-192.png" alt="" width="64" height="64" style="border-radius:16px;margin-bottom:16px">
        <h2 id="install-title">Cell stocks, one click away.</h2>
        <p>Give Cell Stock Studio its own icon and window on this computer.</p>
        <ul class="install-steps">
          <li><strong>Chrome or Edge:</strong> open this site directly in the browser, then choose the install icon in the address bar or the browser menu's install option.</li>
          <li><strong>Safari on Mac:</strong> choose File → Add to Dock.</li>
          <li><strong>iPhone or iPad:</strong> open in Safari, tap Share, then Add to Home Screen.</li>
        </ul>
        <p class="formhint">Installation keeps the same interface. ${window.CELL_STOCK_CONFIG?.mode==='lab'?'Sign in with your invited ChatGPT account to access the same lab inventory from every computer. An internet connection is required.':'This demo saves edits in browser storage; installing it does not create a shared lab inventory. A newly installed copy may use separate storage—export important demo edits first.'}</p>
        <div class="modalactions"><button class="btn primary" id="close-install">Got it</button></div>`;
      document.body.append(dialog);
      dialog.querySelector('#close-install').addEventListener('click', () => dialog.close());
    }
    dialog.showModal();
  });
  new MutationObserver(update).observe(document.getElementById('app'), { childList: true });
  update();
  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register(window.CELL_STOCK_CONFIG?'/sw.js':'./sw.js', { updateViaCache: 'none' }).catch(error => {
      console.warn('App installation support could not be registered.', error.name);
    });
  }
})();
