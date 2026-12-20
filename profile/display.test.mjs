import test from 'node:test';
import assert from 'node:assert/strict';
import { DOMParser } from '@xmldom/xmldom';
import { canvas } from './svg.mjs';
import { languages, streak, stack } from './cards.mjs';

test('calendar starts weeks on Sundays and keeps the original GitHub levels during a streak', () => {
  const c=canvas('dark');
  const days=Array.from({length:35},(_,i)=>({
    date:new Date(Date.UTC(2025,11,21+i)).toISOString().slice(0,10),
    count:i%5,level:i%5,
  }));
  const {body,alt}=streak(c,{days:days.toReversed(),totalContributions:70},false);
  assert.match(alt,/Contributions 70/);
  assert.match(alt,/Longest streak 4d/);
  assert.match(body,/>Dec<\/text>/);
  assert.match(body,/>Jan<\/text>/);
  const doc=new DOMParser().parseFromString(`<svg>${body}</svg>`,'image/svg+xml');
  const blocks=Array.from(doc.getElementsByTagName('rect')).filter(r=>r.hasAttribute('data-date'));
  assert.equal(blocks.length,days.length);
  blocks.forEach((block,i)=>{
    assert.equal(block.getAttribute('data-date'),days[i].date);
    assert.equal(block.getAttribute('fill'),c.p.cells[days[i].level]);
    assert.equal(+block.getAttribute('y'),160+16*(i%7));
  });
});

test('the language focus is explicitly distinguished from repository metrics', () => {
  const data={languages:{PHP:15}};
  const custom=languages(canvas('light'),data,false,{Java:52,'C#':48});
  assert.match(custom.body,/>Focus estimate</);
  assert.match(custom.alt,/Java 52%, C# 48%/);
  assert.match(languages(canvas('light'),data,false).alt,/repository bytes — PHP 100%/);
});

test('the six primary tools fill a centered single row', () => {
  const tools=['Next.js','Node.js','Java','PHP','CSS','Python'];
  const {body}=stack(canvas('light'),{stack:tools});
  assert.equal(body.match(/class="flip"/g).length,6);
  const tiles=[...body.matchAll(/<rect x="([\d.]+)" y="94" width="(\d+)"/g)];
  assert.equal(tiles.length,6);
  assert.equal(+tiles[0][1],1280-Number(tiles.at(-1)[1])-Number(tiles.at(-1)[2]));
});
