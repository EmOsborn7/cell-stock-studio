# Cell Stock Studio

An Apache-2.0-licensed, interactive liquid-nitrogen cell-stock inventory prototype with a visual tank, racks, cryoboxes, and batch-based vial records.

## Current prototype

- Four racks with ten box positions each.
- A placeholder 9 × 9 grid inside each box.
- Rendered tank artwork, clickable rack controls, and angled/top-down box views.
- Cell-line cluster outlines, batch-colored caps, and visible quality symbols.
- Search with preferred batches first and links to their box positions.
- Bulk stock entry, moves, use, removal of mistaken entries, and undo.
- Batch preparation details: passage, date, preparer, cells per vial, overgrowth history, source/parent batch, and freezing medium.
- Batch notes and cell-line notes with author/date attribution.
- Separate before-freezing and after-recovery mycoplasma records.
- Depleted-batch records, activity history, and JSON export.

All included inventory data is fictional: `DEMO-A` through `DEMO-D` are invented cell-line labels, `DA` and `DB` are demo preparers, and the dates, quantities, locations, and observations are examples. No real laboratory stock records are included. Browser-local inventory changes are not committed to this repository.

## Run locally

No build step or npm dependencies are required. Serve the `dist` directory over HTTP:

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Open `http://127.0.0.1:8080` in your browser. Select a name or initials when prompted.

## Run checks

Node.js 20 or later is sufficient:

```sh
npm test
```

This checks JavaScript syntax and runs the inventory audit and selection regression suites. Tests use isolated in-memory data, not your browser inventory.

## Files

- `dist/index.html`: app entry point.
- `dist/app.js`: inventory behavior and demo data.
- `dist/style.css`: base interface styles.
- `dist/visual.css`: concept-inspired materials and layouts.
- `dist/assets/`: generated tank artwork.
- `tests/`: dependency-free regression checks.

## Storage and access

This is a prototype, not yet a shared lab inventory service:

- Inventory is stored in browser local storage; different devices do not share records.
- Tabs on the same origin receive updates and reject stale saves, but this is not a substitute for server-side concurrency control.
- The initials picker attributes edits but does not authenticate a person.
- JSON export is available; an import/restore workflow is not yet implemented.
- The physical box grid still needs confirmation.

A shared database, authenticated access as needed, backup/restore, and production concurrency controls are planned before real shared-lab use.

## Hosting and lab privacy

The frontend can be served by a static host. Code visibility and access to a lab's inventory are separate concerns: a public repository does not require a public stock database.

For a production service, public demo and private lab deployments should use separate data stores and server-enforced access controls. Shared storage, authentication, and deployment automation are not implemented in this prototype. No private deployment URL or provider-specific deployment identity is included here.

## Artwork

The tank artwork was generated for this project from the approved visual concept and is included in `dist/assets`. The interactive racks, boxes, vial positions, labels, and controls are implemented in HTML, CSS, and JavaScript.

## License

Licensed under the [Apache License, Version 2.0](LICENSE). See [NOTICE](NOTICE) for project attribution and the artwork disclosure.

## Contributing

Bug reports and improvements are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). Please use fictional data in examples and issue reports.
