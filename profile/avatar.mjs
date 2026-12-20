import sharp from 'sharp';
import { motion, square } from './svg.mjs';

export async function fetchAvatar(username, request = fetch) {
  if (!/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(username)) {
    throw new Error('Invalid GitHub username for avatar.');
  }
  const response = await request(`https://avatars.githubusercontent.com/${username}?s=512`, {
    redirect: 'error', signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`GitHub avatar returned HTTP ${response.status}.`);
  if (!/^image\/(png|jpeg|webp|gif|avif)\b/i.test(response.headers.get('content-type') ?? '')) {
    throw new Error('Expected a raster image from GitHub for the avatar.');
  }
  // Keep the source framing, including transparent edges. The circular mask
  // belongs to the SVG, so the cached PNG still contains the full photograph.
  return sharp(await response.arrayBuffer(), { limitInputPixels: 16_777_216 })
    .autoOrient()
    .resize(512, 512, { fit: 'contain', background: '#00000000' })
    .png({ compressionLevel: 9 }).toBuffer();
}

// A diagonal wave of squares temporarily covers the photo. Without animation
// every path stays transparent and the original avatar is always visible.
const diagonals = Array(39).fill('');
for (let row = 0; row < 20; row++) {
  for (let col = 0; col < 20; col++) {
    diagonals[row + col] += `M${42 + col * 17} ${40 + row * 17}h17v17h-17z`;
  }
}

export function drawAvatar(buffer, p) {
  const wave = diagonals.map((d, i) =>
    `<path class="avatar-tile" opacity="0" style="--delay:${i * 30}ms" d="${d}"/>`
  ).join('');
  const corners = [[42,40,1,1],[370,40,-1,1],[42,368,1,-1],[370,368,-1,-1]];
  const accents = corners.map(([x,y,dx,dy],i) =>
    motion(square(x,y,12,p.cells[3]) + square(x+dx*17,y,12,p.cells[1]) +
      square(x,y+dy*17,12,p.cells[1]), i*.14)
  ).join('');
  return `<defs><clipPath id="avatar-circle"><circle cx="212" cy="210" r="170"/></clipPath></defs>
<style>
@media (prefers-reduced-motion:no-preference){
 .avatar-tile{animation:avatar-reveal 12s ease-out var(--delay) infinite both}
}
@keyframes avatar-reveal{0%,84%,100%{opacity:1}2.5%,81%{opacity:0}}
</style>
<g clip-path="url(#avatar-circle)" fill="${p.bg}">
<image x="42" y="40" width="340" height="340" href="data:image/png;base64,${buffer.toString('base64')}"/>
${wave}</g>
<circle cx="212" cy="210" r="173" fill="none" stroke="${p.cells[2]}" stroke-width="2"/>
${accents}`;
}
