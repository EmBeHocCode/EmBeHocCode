import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { DOMParser } from '@xmldom/xmldom';
import sharp from 'sharp';

const read = path => readFile(new URL(path,import.meta.url),'utf8');
const files = (await readdir(new URL('cards/',import.meta.url))).filter(f=>f.endsWith('.svg'));
const readme = await read('../README.md');
const config = JSON.parse(await read('config.json'));
const expectedLinks = [config.portfolio,...[...config.projects,...config.links].map(item=>item.url)];
assert.deepEqual([...readme.matchAll(/<a href="([^"]+)"><picture>/g)].map(m=>m[1].replaceAll('&amp;','&')),expectedLinks);
const pictures = [...readme.matchAll(/<picture><source media="\(prefers-color-scheme: dark\)" srcset="profile\/cards\/([\w-]+)-dark.svg"><img width="(\d+)%" src="profile\/cards\/\1-light.svg" alt="([^"]+)"><\/picture>/g)];
assert.equal(pictures.length,16,'All 16 pictures should have a pair of images and alt text');
assert.deepEqual(files.sort(),pictures.flatMap(([,id])=>[id+'-dark.svg',id+'-light.svg']).sort());

const samples = [];
for (const [,id,width] of pictures) {
  const size = id.startsWith('link-') ? 300 : /^(stats|languages|project-\d)$/.test(id) ? 630 : 1280;
  assert.equal(+width,({300:23,630:49,1280:100})[size]);
  for (const theme of ['light','dark']) {
    const file = id+'-'+theme+'.svg';
    const svg = await read('cards/'+file);
    const doc = new DOMParser({onError(level,message){throw new Error(file+' '+level+' '+message)}})
      .parseFromString(svg,'image/svg+xml');
    const root = doc.documentElement;
    assert.equal(root.namespaceURI,'http://www.w3.org/2000/svg',file);
    assert.equal(root.localName,'svg',file);
    assert.equal(+root.getAttribute('width'),size,file);
    if (id==='header') assert.equal(root.getAttribute('height'),'420');
    assert.match(svg,/data:font\/woff2;base64,d09GMg/,file);
    assert.match(svg,/@keyframes .*?{/s,file);
    assert.match(svg,/prefers-reduced-motion:reduce.*animation:none/,file);
    assert.ok(svg.includes('#EA346A') && svg.includes('#FAFAFA'),file);
    let sanitized = svg;
    const images = Array.from(doc.getElementsByTagName('image'));
    assert.equal(images.length,id==='header'?1:0,file);
    if (id==='header') {
      const src = images[0].getAttribute('href');
      assert.match(src,/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/,file);
      const meta = await sharp(Buffer.from(src.split(',')[1],'base64')).metadata();
      assert.deepEqual([meta.format,meta.width,meta.height],['png',512,512]);
      sanitized = svg.replace(`href="${src}"`,'').replace('url(#avatar-circle)','');
    }
    assert.doesNotMatch(sanitized,/<(?:script|a|foreignObject|animate|set)\b|(?:\s|:)(?:href|on\w+)\s*=|:hover|@import|url\((?!data:font)/i,file);
    const labels = Array.from(doc.getElementsByTagName('text'),el=>el.textContent);
    if (labels.includes('Sample data')) samples.push(file);
    // Exercise a second SVG parser and rasterizer, beyond well-formed XML.
    const raster = await sharp(Buffer.from(svg)).resize({width:250}).png().toBuffer();
    assert.ok(raster.length>200,file);
  }
}
const sampleNames = ['languages','stats','streak'].flatMap(id=>['dark','light'].map(t=>id+'-'+t+'.svg'));
if (samples.length || readme.includes('Sample data')) assert.deepEqual(samples.sort(),sampleNames.sort());
console.log(`Verified ${files.length} standalone SVGs, 16 theme pairs and ${expectedLinks.length} linked cards. ${samples.length} SVGs show Sample data.`);
