// Copyright 2026 EmOsborn7 and contributors
// SPDX-License-Identifier: Apache-2.0
import {cp, mkdir, readFile, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';

// Build an independent, static demo: no server, credentials, or database.
const root=fileURLToPath(new URL('../',import.meta.url));
const destination=process.argv[2]?resolve(process.argv[2]):resolve(root,'dist/demo');
const source=resolve(root,'public/studio');
await mkdir(destination,{recursive:true});
for(const file of ['app.js','style.css','visual.css','install.js','manifest.webmanifest','sw.js','assets','icons']){
  await cp(resolve(source,file),resolve(destination,file),{recursive:true});
}
const platformUrl=process.env.CELL_STOCK_PLATFORM_URL||'https://cell-stock-studio-platform.emily-osborn71240.chatgpt.site/';
const config=JSON.stringify({mode:'demo',publicDemo:true,platformUrl}).replace(/</g,'\\u003c');
let html=await readFile(resolve(source,'index.html'),'utf8');
html=html.replace('<title>Cell Stock Studio</title>','<title>Cell Stock Studio · Try the Demo</title>')
  .replace('Explore your cell stocks, one batch at a time.','Explore a fictional LN₂ cell-stock inventory. No account required; edits stay in your browser.')
  .replace('<script src="shared.js?v=2"></script>',`<script>window.CELL_STOCK_CONFIG=${config};</script>`);
await writeFile(resolve(destination,'index.html'),html);
await writeFile(resolve(destination,'demo.css'),'.public-demo-link{display:block;color:#197e77;text-decoration:none;font-weight:600;padding:14px 18px;font-size:14px}.public-demo-link:hover{text-decoration:underline}\n');
html=html.replace('</head>','<link rel="stylesheet" href="demo.css"></head>');
await writeFile(resolve(destination,'index.html'),html);
console.log(`Built fictional, browser-local demo at ${destination}`);
