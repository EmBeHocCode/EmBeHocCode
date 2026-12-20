import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import subsetFont from 'subset-font';
import * as icons from 'simple-icons';

export const themes = {
  light: {
    bg:'#FBF3EC', border:'#EAD3CC', ink:'#1E0B0C', muted:'#7A5E5A',
    cells:['#F1E2DD','#F7C6BF','#F08A80','#E1141A','#9A0B10'],
    light:true, portrait:['#F7C6BF','#FF9D94','#F56660','#E1141A','#AA0D14','#790A0F','#470509'],
    shine:'#F7C6BF',
  },
  dark: {
    bg:'#140A0B', border:'#2E1A1C', ink:'#FBF3EC', muted:'#A98F8B',
    cells:['#24100F','#5A0D12','#9A1218','#E1141A','#FF5A5E'],
    light:false, portrait:['#390B0F','#6A0D13','#A41218','#E1141A','#FF5A5E','#FF8E8E','#FFC0BF'],
    shine:'#FFCECA',
  },
};

export const xml = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&apos;');
export const rect = (x,y,w,h,fill,r=0,extra='') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"${extra}/>`;
export const square = (x,y,s,fill,r=2) => rect(x,y,s,s,fill,r);
export const motion = (body, delay=0, kind='pop') =>
  `<g class="${kind}" style="--d:${delay.toFixed(3)}s">${body}</g>`;
export const repeat = (count, fn) => Array.from({length:count}, (_,i)=>fn(i)).join('');
export const fit = (value, width, max) => Math.min(max, Math.floor(width / (0.61 * [...value].length)));

const fonts = new Map();
const require = createRequire(import.meta.url);
async function fontFace(chars, range) {
  const key = range + chars;
  if (!fonts.has(key)) {
    const file = require.resolve(`@fontsource/jetbrains-mono/files/jetbrains-mono-${range}-600-normal.woff2`);
    const font = await subsetFont(await readFile(file), chars, {
      targetFormat:'woff2', keepFeatures:[], noHinting:true, preserveNameIds:[0,13,14],
    });
    fonts.set(key, `@font-face{font-family:'JetBrains Mono';font-weight:600;src:url(data:font/woff2;base64,${font.toString('base64')}) format('woff2')}`);
  }
  return fonts.get(key);
}

// Every animation starts and ends during a short blank interval. With CSS
// disabled (or reduced motion requested) the markup itself is the final frame.
const css = `
text{font:600 1em 'JetBrains Mono',monospace;font-variant-ligatures:none}
@media (prefers-reduced-motion:no-preference){
 .pop,.flip,.drop,.draw,.light,.rise,.spark{transform-box:fill-box;transform-origin:center;animation:pop 12s ease-out calc(var(--d,0s) - var(--phase)) infinite both}
 .flip{animation-name:flip}.drop{animation-name:drop}.rise{animation-name:rise}
 .draw{animation-name:draw;transform-origin:top}.light{animation-name:light}.spark{animation-name:spark}
}
@keyframes pop{0%,84%,100%{opacity:0;transform:scale(.12)}1.5%{opacity:1;transform:scale(1.08)}2.6%,81%{opacity:1;transform:scale(1)}}
@keyframes rise{0%,84%,100%{opacity:0;transform:translateY(7px)}3%,81%{opacity:1;transform:none}}
@keyframes flip{0%,84%,100%{opacity:0;transform:perspective(450px) rotateY(-89deg)}4%,81%{opacity:1;transform:none}}
@keyframes drop{0%,84%,100%{opacity:0;transform:translateY(-24px)}1.8%,81%{opacity:1;transform:none}}
@keyframes draw{0%,84%,100%{transform:scaleY(0)}4%,81%{transform:scaleY(1)}}
@keyframes light{0%,84%,100%{opacity:0;transform:scale(.4)}2%,81%{opacity:1;transform:none}2%,9%,16%,81%{fill:var(--red)}12%{fill:var(--shine)}}
@keyframes spark{0%,84%,100%{opacity:0}2%,81%{opacity:1}0%,6%{fill:var(--shine)}10%,81%{fill:var(--accent)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
`;

export function canvas(theme) {
  const p = themes[theme], chars = new Set();
  const text = (x,y,value,size=24,fill=p.ink,anchor='start') => {
    for (const ch of String(value)) chars.add(ch);
    return `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${fill}" style="font-size:${size}px">${xml(value)}</text>`;
  };
  async function svg({w,h,alt,body}) {
    const used = [...chars].sort();
    let face = await fontFace(used.filter(ch=>ch.codePointAt(0)<=255 || /[\u2000-\u206f\u2190-\u2193]/u.test(ch)).join(''),'latin');
    const extra = used.filter(ch=>ch.codePointAt(0)>255 && !/[\u2000-\u206f\u2190-\u2193]/u.test(ch)).join('');
    if (extra) {
      for (const [pattern,range] of [[/[\u0100-\u1eff]/u,'latin-ext'],[/[ĂăĐđĨĩŨũƠơƯư\u1ea0-\u1ef9]/u,'vietnamese'],[/[\u0400-\u04ff]/u,'cyrillic'],[/[\u0370-\u03ff]/u,'greek']]) {
        const subset = [...extra].filter(ch=>pattern.test(ch)).join('');
        if (subset) face += await fontFace(subset,range);
      }
    }
    const frame = rect(1,1,w-2,h-2,p.bg,22,` stroke="${p.border}" stroke-width="2"`);
    // Offscreen images may be frozen at frame zero. Start lower cards on the hold.
    const phase = w===1280 && h===420 ? '0s' : '2.4s';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" style="--phase:${phase};--red:${p.cells[3]};--accent:${p.cells[4]};--shine:${p.shine}">
<title>${xml(alt)}</title>
<style>${face}${css}</style>
${frame}
${body}
</svg>\n`;
  }
  return {p,text,svg,theme};
}

const logoMap = new Map(Object.values(icons).filter(i=>i?.path)
  .flatMap(i=>[[i.title.toLowerCase(),i.path],[i.slug,i.path]]));
export function logo(name,x,y,size,color) {
  const path = logoMap.get(name.toLowerCase());
  const fallback = name.toLowerCase()==='email'
    ? 'M2 4h20v16H2z M2 5l10 8 10-8'
    : 'M8 6l-6 6 6 6 M16 6l6 6-6 6 M14 3l-4 18';
  return `<g transform="translate(${x} ${y}) scale(${size/24})">` +
    (path ? `<path fill="${color}" d="${path}"/>` :
      `<path fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" d="${fallback}"/>`) + '</g>';
}
