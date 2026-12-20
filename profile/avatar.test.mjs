import assert from 'node:assert/strict';
import { test } from 'node:test';
import sharp from 'sharp';
import { avatarPixels, drawAvatar, fetchAvatar } from './avatar.mjs';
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

test('both themes draw permanent 40 by 40 square portraits with all seven tones', async () => {
  const ramp=Buffer.from(Array.from({length:1600},(_,i)=>Math.round((i%40)*255/39)));
  const image=await sharp(ramp,{raw:{width:40,height:40,channels:1}}).png().toBuffer();
  const tones=await avatarPixels(image);
  assert.equal(tones.length,1600);
  assert.deepEqual([...new Set(tones)],[0,1,2,3,4,5,6]);
  for (const p of Object.values(themes)) {
    const body=drawAvatar(tones,p);
    assert.match(body,/^<g id="avatar-grid">/);
    assert.equal(body.match(/<rect /g).length,1600);
    assert.equal(body.match(/class="rise"/g).length,79);
    assert.equal(new Set(body.match(/fill="#[0-9A-F]{6}"/g)).size,7);
    assert.doesNotMatch(body,/<image|<circle|clip-path|base64|https?:/);
    // Endpoints of the complete source frame must survive in all four corners.
    const source=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="420" height="420">${body}</svg>`);
    for(const y of [44,375]) {
      const [left,right]=await Promise.all([pixel(source,46,y),pixel(source,377,y)]);
      assert.equal(left[3],255);
      assert.equal(right[3],255);
      assert.ok(left[0]<right[0]);
    }
  }
});

test('flat backgrounds and transparency are empty, enclosed highlights remain', async () => {
  const input=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40">'+
    '<rect width="40" height="40" fill="white"/><rect x="5" y="5" width="30" height="30" fill="black"/>'+
    '<rect x="16" y="16" width="8" height="8" fill="white"/></svg>');
  const tones=await avatarPixels(input);
  assert.equal(tones[0],-1);
  assert.equal(tones[10*40+10],0);
  assert.equal(tones[20*40+20],6);
  const blank=await sharp({create:{width:40,height:40,channels:4,background:'#0000'}}).png().toBuffer();
  assert.ok((await avatarPixels(blank)).every(t=>t===-1));
});

test('invalid names, failed requests and non-image responses are rejected', async () => {
  await assert.rejects(fetchAvatar('a/b',()=>assert.fail('unexpected network call')), /Invalid GitHub/);
  await assert.rejects(fetchAvatar('test',async ()=>new Response(null,{status:404})),/HTTP 404/);
  await assert.rejects(fetchAvatar('test',async ()=>new Response('<html>')),/raster image/);
  await assert.rejects(fetchAvatar('test',async ()=>pngResponse('not a PNG')),/unsupported image format/i);
});
