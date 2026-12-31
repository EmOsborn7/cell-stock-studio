# Cell Stock Studio

An Apache-2.0-licensed visual cell-stock inventory app for liquid-nitrogen storage. Explore a tank, four racks with ten box positions each, and placeholder 9 × 9 cryobox grids.

[**Try the public demo**](https://cell-stock-studio-demo.emily-osborn71240.chatgpt.site/) — no account required; all sample inventory is fictional.

## Two separate workspaces

- **Lab workspace (`/`):** ChatGPT sign-in, server-enforced email allowlist, and shared D1 inventory. It starts empty. Inventory is never stored in browser local storage or committed to GitHub.
- **Demo (`/demo`, or the standalone static preview):** fictional records, browser-local edits, and an initials picker. Demo edits never write to the lab database. A private Site also restricts its demo route; the public demo above runs on a separate static deployment.

The bundled cell-line labels `DEMO-A` through `DEMO-D`, preparers, dates, observations, and stock locations are fictional. Do not upload real inventory exports or private lab notes to this repository.

## Install the app

Open a deployed HTTPS app in a supported browser and choose **Install app** in its sidebar. Chrome/Edge can offer an install prompt; Safari on Mac supports **File → Add to Dock**. Browser support varies. The installed app uses its own icon and window.

The lab workspace requires an internet connection. Its service worker does not cache private pages, inventory, API responses, or authentication redirects. Deployments are fetched from the network when the app opens; an already-open window should be reloaded after an interface update.

## Try the fictional demo locally

No dependencies are required:

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory public/studio
```

Open `http://127.0.0.1:8080`. This demo is device-local; installation does not turn it into shared storage.

## Build the public demo

Run `npm run build:demo` to create `dist/demo`, or pass an absolute destination to `node scripts/build-demo.mjs`. The output contains only static assets, uses guest entry, and has no shared API client or database binding. Host it separately from a private lab workspace.

## Develop the shared app

Use Node.js 22.13 or later (Node.js 24 recommended).

```sh
npm ci
cp .dev.vars.example .dev.vars
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_last_forgotten_one.sql
npm run dev
```

Local preview supplies a simulated ChatGPT account, `seedy@sites.test`. This mock is limited to loopback development and is absent from production. The local `.dev.vars` allowlist is only for that simulated account.

Run `npm test` for inventory regressions, access checks, atomic-write tests, and installable-app checks. Run `npx tsc --noEmit` and `npm run build` for the typed server and production bundle.

## Private deployment

Deploy through Sites, retaining its authentication integration and an invite-only audience. Register your own Site identity in `.openai/hosting.json`; the public repository contains no lab deployment identity. Declare `"d1": "DB"`; schema migrations are in `drizzle/` and are applied during publication.

Configure the server-only `LAB_ALLOWED_EMAILS` environment variable with a comma-separated list of invited ChatGPT account emails. Missing configuration denies access. Keep the Site's visitor grants and this application allowlist aligned when adding or removing members. Site invitation emails use the hosting platform; the app does not independently send invitations.

Do not put private emails or credentials in tracked configuration. Never expose a Worker directly with client-supplied identity headers: this backend relies on Sites dispatch to authenticate and supply trusted identity.

Keep public demos and private labs on separate deployments/data stores. Both can receive the same source-code updates; GitHub commits do not deploy to Sites automatically. Publish the corresponding build through the Sites workflow.

## Shared editing and history

Each successful change creates an immutable database revision, including an inventory snapshot and the authenticated actor. A conditional database write rejects stale client revisions instead of overwriting another person's change. The UI refreshes available changes approximately every 15 seconds while idle and on window focus. Failed saves offer an export of the attempted change and require loading the latest inventory before editing again.

Activity history, batch/cell-line notes, and dated mycoplasma records remain available after vials are used. Shared stock entry, moves, quality flags, preparation details, and undo retain the existing interface. JSON export is available. Automatic offsite backups and a user-facing restore/import workflow are not yet implemented; retained revisions are not an independent backup.

On shared computers, sign out when finished. Exported lab inventory files contain private data and should be handled accordingly. Access revocation prevents future server reads and writes; it cannot retract a file a member already exported.

## License and artwork

Licensed under [Apache 2.0](LICENSE); see [NOTICE](NOTICE) and [CONTRIBUTING.md](CONTRIBUTING.md). The tank artwork was AI-generated for the project. The app icons are code-generated. Vendored tooling retains its own license notices.
