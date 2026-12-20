import assert from 'node:assert/strict';
import { test } from 'node:test';
import sharp from 'sharp';
import { drawAvatar, fetchAvatar } from './avatar.mjs';
import { themes } from './svg.mjs';

const pngResponse = bytes => new Response(bytes, { headers: { 'Content-Type': 'image/png' } });
const pixel = async (input, left, top) =>
  [...await sharp(input).extract({left,top,width:1,height:1}).ensureAlpha().raw().toBuffer()];

test('public avatar request preserves the entire source and pads non-square images', async () => {
  const wide = await sharp({create:{width:800,height:400,channels:3,background:'#ea346a'}})
    .png().toBuffer();
  const avatar = await fetchAvatar('EmBeHocCode', async (url, options) => {
    assert.equal(url,'https://avatars.githubusercontent.com/EmBeHocCode?s=512');
    assert.equal(options.redirect,'error');
    assert.equal(options.headers?.Authorization, undefined);
    return pngResponse(wide);
  });
  const {width,height,format} = await sharp(avatar).metadata();
  assert.deepEqual([width,height,format],[512,512,'png']);
  assert.equal((await pixel(avatar,256,120))[3],0);
  assert.deepEqual(await pixel(avatar,0,256),[234,52,106,255]);
  assert.deepEqual(await pixel(avatar,511,256),[234,52,106,255]);
  assert.equal((await pixel(avatar,256,392))[3],0);
});

test('avatar is embedded once and rendered in full color under the circular mask', async () => {
  const image = await sharp({create:{width:128,height:128,channels:3,background:'#1177cc'}})
    .png().toBuffer();
  for (const palette of Object.values(themes)) {
    const body = drawAvatar(image,palette);
    assert.equal(body.split('data:image/png;base64,').length,2);
    assert.match(body,/prefers-reduced-motion:no-preference/);
    assert.match(body,/class="avatar-tile" opacity="0"/);
    assert.doesNotMatch(body,/https?:/);
    const source = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="420" height="420">${body}</svg>`);
    assert.deepEqual(await pixel(source,212,210),[17,119,204,255]);
    assert.equal((await pixel(source,80,80))[3],0);
  }
});

test('invalid names, failed requests and non-image responses are rejected', async () => {
  await assert.rejects(fetchAvatar('a/b',()=>assert.fail('unexpected network call')), /Invalid GitHub/);
  await assert.rejects(fetchAvatar('test',async ()=>new Response(null,{status:404})),/HTTP 404/);
  await assert.rejects(fetchAvatar('test',async ()=>new Response('<html>')),/raster image/);
  await assert.rejects(fetchAvatar('test',async ()=>pngResponse('not a PNG')),/unsupported image format/i);
});
