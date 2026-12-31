// Copyright 2026 EmOsborn7 and contributors
// SPDX-License-Identifier: Apache-2.0
'use strict';
// Intentionally network-only. Never cache inventory, authenticated pages, API
// responses, or sign-in redirects on shared laboratory computers.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  if (event.request.mode !== 'navigate') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || url.pathname !== new URL('./', self.location.href).pathname) return;
  event.respondWith(fetch(event.request).catch(() => new Response(`<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Cell Stock Studio · Offline</title><style>body{font:18px system-ui;background:#f7f9f8;color:#263b40;max-width:34rem;margin:15vh auto;padding:24px;line-height:1.6}a{color:#197e77}</style>
<h1>You're offline</h1><p>Connect to the internet to open Cell Stock Studio and load the latest version.</p>
<p><a href="./">Try again</a></p></html>`, {
    status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }
  })));
});
