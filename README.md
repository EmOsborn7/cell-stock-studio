# Cell Stock Studio

An Apache-2.0-licensed visual cell-stock inventory app for liquid-nitrogen storage. Explore a tank, four racks with ten box positions each, and placeholder 9 × 9 cryobox grids.

[**Try the public demo**](https://cell-stock-studio-demo.emily-osborn71240.chatgpt.site/) — no account required; all sample inventory is fictional.

[**Create your private lab workspace**](https://cell-stock-studio-platform.emily-osborn71240.chatgpt.site/) — sign in with ChatGPT, create a lab, and invite your team.

## Private lab workspaces

Each signed-in person sees only the labs they belong to. Lab owners create invitations and remove members. Editors can update stocks; view-only members can browse and export the inventory. Every inventory read and write checks membership on the server, and revision history is scoped to its lab.

From **Your labs**, create a lab or join with a code. In a lab, open **Members & invites**, enter the recipient’s ChatGPT account email, choose their role, and create an invitation. Copy and send the link or code yourself; the app does not send email. Invitations work once, are bound to that email, expire after seven days, and can be revoked. Creating a replacement invalidates the previous pending invitation for that email in that lab.

New labs start empty with the current four-rack, ten-box-per-rack layout and placeholder 9 × 9 boxes. Custom tank layouts, ownership transfer, and lab deletion are not yet implemented. An account can own up to ten labs; a lab can have up to fifty active invitations.

**The demo is separate:** `/demo` and the standalone public demo contain fictional records and browser-local edits. Demo changes never write to a lab database. Existing single-lab installations remain independent; there is no automatic inventory migration into the multi-lab platform.

The bundled cell-line labels `DEMO-A` through `DEMO-D`, preparers, dates, observations, and stock locations are fictional. Do not upload real inventory exports or private lab notes to this repository.

## Multiple tanks

Use the Tank selector above the inventory to switch tanks, or **Add tank** to create an empty named tank. New tanks can use 1–32 racks, 1–32 boxes per rack, and 1–26 rows and columns per box. Defaults remain four racks × ten boxes × 9 × 9 positions. Existing layouts cannot be resized. Stock entry and moves let you choose the destination tank; search covers the whole lab and includes tank names. Batch notes and quality flags remain shared when a preparation spans tanks. Existing stock records stay in the original tank. Tank deletion and renaming are not implemented yet. Tank artwork is illustrative; numbered controls match each layout.

## Activity initials

After signing in, choose **Activity initials** in the header or **Choose initials** on the labs dashboard. Your choice is saved to your account and used for future activity and notes across your labs. Changing initials does not change access or the stable actor ID, and earlier records retain their original attribution.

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

Run `npm run build:demo` to create `dist/demo`, or pass an absolute destination to `node scripts/build-demo.mjs`. The output contains only static assets, uses guest entry, and has no shared API client or database binding. Host it separately from inventory databases. Set `CELL_STOCK_PLATFORM_URL` at build time to change the public demo’s Create your lab link.

## Develop the shared app

Use Node.js 22.13 or later (Node.js 24 recommended).

```sh
npm ci
cp .dev.vars.example .dev.vars
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_last_forgotten_one.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_lean_satana.sql
npm run dev
```

Local preview supplies a simulated ChatGPT account, `seedy@sites.test`. This mock is limited to loopback development and is absent from production. The multi-lab platform needs no email allowlist; the database stores lab memberships.

Run `npm test` for inventory regressions, access checks, atomic-write tests, and installable-app checks. Run `npx tsc --noEmit` and `npm run build` for the typed server and production bundle.

## Platform deployment

Deploy through Sites, preserving its authentication integration. Register your own Site identity in `.openai/hosting.json`; no private lab deployment identity is included in this repository. Declare `"d1": "DB"`; schema migrations in `drizzle/` are applied during publication.

The multi-lab platform uses a public Site audience so people can reach the homepage, sign in, create labs, and redeem invitations. Inventory routes and APIs still require authenticated lab membership. Invitation links keep their code in the URL fragment; only a hash is stored in the database. Notes, invitations, memberships, and inventory are never committed to GitHub.

The optional server-only `LAB_ALLOWED_EMAILS` variable enables the previous single-lab interface and its separate legacy inventory endpoint. Keep the hosting audience invite-only on those legacy installations. Leave this variable unset on a new multi-lab platform. Existing lab data is not moved automatically.

Never expose a Worker directly with client-supplied identity headers: this backend relies on Sites dispatch to authenticate and supply trusted identity. Keep public demo deployments separate from production inventory databases. Both can receive the same source-code updates; GitHub commits do not deploy to Sites automatically.

## Shared editing and history

Each successful change creates an immutable database revision, including an inventory snapshot and the authenticated actor. A conditional database write rejects stale client revisions instead of overwriting another person's change. The UI refreshes available changes approximately every 15 seconds while idle and on window focus. Failed saves offer an export of the attempted change and require loading the latest inventory before editing again.

Activity history, batch/cell-line notes, and dated mycoplasma records remain available after vials are used. Shared stock entry, moves, quality flags, preparation details, and undo retain the existing interface. JSON export is available. Automatic offsite backups and a user-facing restore/import workflow are not yet implemented; retained revisions are not an independent backup.

On shared computers, sign out when finished. Exported lab inventory files contain private data and should be handled accordingly. Access revocation prevents future server reads and writes; it cannot retract a file a member already exported.

## License and artwork

Licensed under [Apache 2.0](LICENSE); see [NOTICE](NOTICE) and [CONTRIBUTING.md](CONTRIBUTING.md). The tank artwork was AI-generated for the project. The app icons are code-generated. Vendored tooling retains its own license notices.
