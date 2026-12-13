/**
 * The assistant panels' fonts (0.7.4). Each face loads from zodiacs.org, where the site already serves it with a year's
 * cache and Access-Control-Allow-Origin: * (vercel.json), and the panel's resource domain is zodiacs.org. A copy of each
 * face stays inline in the panel as the fallback, added by a few lines of script only when a face fails to load (a host
 * that blocks zodiacs.org, or no network): a face made from those bytes is fetched from nowhere, so a sandbox whose
 * font-src allows no data: URL neither blocks it nor reports it, as it reported each data: source of 0.7.3's faces.
 * Every face is one of the site's own self-hosted files in public/fonts/.
 */
import { readFile } from 'node:fs/promises';

export const FONT_ORIGIN = 'https://zodiacs.org/fonts/';

/** [family, file in public/fonts/, weight, style]: the five faces the card panels set. */
export const PANEL_FONTS = [
  ['Instrument Sans', 'instrument-sans-latin-wght-normal.woff2', '100 900', 'normal'],
  ['EB Garamond', 'eb-garamond-latin-400-normal.woff2', '400', 'normal'],
  ['EB Garamond', 'eb-garamond-latin-500-normal.woff2', '500', 'normal'],
  ['EB Garamond', 'eb-garamond-latin-400-italic.woff2', '400', 'italic'],
  ['JetBrains Mono', 'jetbrains-mono-latin-wght-normal.woff2', '100 800', 'normal'],
];

/** The @font-face rules for `faces`, each naming its file on zodiacs.org. */
export async function panelFontFaces(root, faces = PANEL_FONTS) {
  let css = '';
  for (const [family, file, weight, style] of faces) {
    // Read so a missing file fails the build here, as the inline copy below would.
    await readFile(new URL(`public/fonts/${file}`, root));
    css += `@font-face{font-family:'${family}';src:url(${FONT_ORIGIN}${file}) format('woff2');font-weight:${weight};font-style:${style};font-display:swap;}`;
  }
  return css;
}

/**
 * The fallback, as script to run before the panel's own: when a face of `faces` fails to load, the same face is added
 * from its inline copy, once. Nothing runs while every face loads from zodiacs.org.
 */
export async function panelFontFallback(root, faces = PANEL_FONTS) {
  const rows = [];
  for (const [family, file, weight, style] of faces) rows.push([family, weight, style, (await readFile(new URL(`public/fonts/${file}`, root))).toString('base64')]);
  return `(()=>{const faces=${JSON.stringify(rows)};const fonts=typeof document!=="undefined"&&document.fonts;if(!fonts||typeof FontFace!=="function")return;const added=new Set();`
    + `fonts.addEventListener("loadingerror",(event)=>{for(const failed of event.fontfaces||[]){const family=String(failed.family).replace(/["']/g,"");`
    + `for(const [name,weight,style,data] of faces){const key=name+"|"+weight+"|"+style;if(name!==family||style!==failed.style||weight!==String(failed.weight)||added.has(key))continue;added.add(key);`
    + `try{const bytes=Uint8Array.from(atob(data),(c)=>c.charCodeAt(0));const face=new FontFace(name,bytes,{weight,style,display:"swap"});fonts.add(face);face.load().catch(()=>{});}catch{}}}});})();`;
}
