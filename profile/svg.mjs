import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import subsetFont from 'subset-font';
import * as icons from 'simple-icons';

export const themes = {
  light: {
    bg:'#FAFAFA', border:'#EED8E1', ink:'#251622', muted:'#745665',
    cells:['#F5EAF0','#FBC9D8','#F886A7','#EA346A','#AA174D'],
    shine:'#FFBCD2',
  },
  dark: {
    bg:'#17131B', border:'#3F2636', ink:'#FAFAFA', muted:'#C2A7B5',
    cells:['#2A1C28','#592039','#A62550','#EA346A','#FF82A8'],
    shine:'#FFD4E4',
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
  async function svg({w,h,alt,body,frame}) {
    const used = [...chars].sort();
    let face = await fontFace(used.filter(ch=>ch.codePointAt(0)<=255 || /[\u2000-\u206f\u2190-\u2193]/u.test(ch)).join(''),'latin');
    const extra = used.filter(ch=>ch.codePointAt(0)>255 && !/[\u2000-\u206f\u2190-\u2193]/u.test(ch)).join('');
    if (extra) {
      for (const [pattern,range] of [[/[\u0100-\u1eff]/u,'latin-ext'],[/[ĂăĐđĨĩŨũƠơƯư\u1ea0-\u1ef9]/u,'vietnamese'],[/[\u0400-\u04ff]/u,'cyrillic'],[/[\u0370-\u03ff]/u,'greek']]) {
        const subset = [...extra].filter(ch=>pattern.test(ch)).join('');
        if (subset) face += await fontFace(subset,range);
      }
    }
    frame ??= rect(1,1,w-2,h-2,p.bg,22,` stroke="${p.border}" stroke-width="2"`);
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
  if (name==='Java') {
    // Simple Icons no longer distributes the Java cup.
    return `<g transform="translate(${x} ${y}) scale(${size/32})" fill="none" stroke="${color}" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7">
      <path d="M18 1c1 4-10 5-5 10l3 3M22 5c-8 3-6 6-4 8"/>
      <path d="M11 14c-9 1-7 4 1 4 4 0 8-.6 10-1M8 18l2 6c1 3 11 3 12 0l1-6M23 17c6-3 8 4 1 5"/>
      <path d="M6 25c-7 3 3 4 11 4 4 0 8-.5 10-2M14 31c6 0 12-.6 15-2"/>
    </g>`;
  }
  const path = logoMap.get(name.toLowerCase());
  const fallback = name.toLowerCase()==='email'
    ? 'M2 4h20v16H2z M2 5l10 8 10-8'
    : 'M8 6l-6 6 6 6 M16 6l6 6-6 6 M14 3l-4 18';
  return `<g transform="translate(${x} ${y}) scale(${size/24})">` +
    (path ? `<path fill="${color}" d="${path}"/>` :
      `<path fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" d="${fallback}"/>`) + '</g>';
}
