import html from "../public/studio/index.html?raw";
export function studioShell(config:object) {
  const boot=JSON.stringify(config).replace(/</g,"\\u003c");
  return html.replace('<head>','<head><base href="/studio/">')
    .replace('href="manifest.webmanifest"','href="/manifest.webmanifest"')
    .replace('<script src="shared.js',`<script>window.CELL_STOCK_CONFIG=${boot};</script><script src="shared.js`);
}
