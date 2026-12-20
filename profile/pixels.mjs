import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import { motion, rect, square, repeat } from './svg.mjs';

// Five bits per row, seven rows per glyph.
const font = {
  A:[14,17,17,31,17,17,17], B:[30,17,17,30,17,17,30], C:[15,16,16,16,16,16,15],
  D:[30,17,17,17,17,17,30], E:[31,16,16,30,16,16,31], F:[31,16,16,30,16,16,16],
  G:[15,16,16,23,17,17,15], H:[17,17,17,31,17,17,17], I:[31,4,4,4,4,4,31],
  J:[7,2,2,2,2,18,12], K:[17,18,20,24,20,18,17], L:[16,16,16,16,16,16,31],
  M:[17,27,21,21,17,17,17], N:[17,25,25,21,19,19,17], O:[14,17,17,17,17,17,14],
  P:[30,17,17,30,16,16,16], Q:[14,17,17,17,21,18,13], R:[30,17,17,30,20,18,17],
  S:[15,16,16,14,1,1,30], T:[31,4,4,4,4,4,4], U:[17,17,17,17,17,17,14],
  V:[17,17,17,17,17,10,4], W:[17,17,17,21,21,27,17], X:[17,17,10,4,10,17,17],
  Y:[17,17,10,4,4,4,4], Z:[31,1,2,4,8,16,31],
  0:[14,17,19,21,25,17,14],1:[4,12,4,4,4,4,14],2:[14,17,1,2,4,8,31],
  3:[30,1,1,14,1,1,30],4:[2,6,10,18,31,2,2],5:[31,16,16,30,1,1,30],
  6:[14,16,16,30,17,17,14],7:[31,1,2,4,8,8,8],8:[14,17,17,14,17,17,14],
  9:[14,17,17,15,1,1,14],' ':[0,0,0,0,0,0,0],
};

export function nameGrid(name,p) {
  const letters = name.toUpperCase().normalize('NFD').replace(/\p{Mark}/gu,'').replaceAll('Đ','D');
  if (!/^[A-Z0-9 ]{1,8}$/.test(letters)) throw new Error('Use 1 to 8 letters or digits for the pixel name.');
  const cols = Math.max(27,letters.length*6+1), step = Math.floor(816/cols);
  const left = 826 - cols*step/2, top = 185 - 7*step/2;
  const start = (cols-(letters.length*6-1))/2;
  let seed = 246;
  const random = () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
  let graph = '', lit = '';
  for (let x=0; x<cols; x++) {
    let column = '', lights = '';
    const index = x-start, letter = letters[Math.floor(index/6)];
    for (let y=0; y<7; y++) {
      const a = left+x*step, b = top+y*step, size = step - (step>22 ? 4 : 3);
      const active = letter && index%6<5 && (font[letter][y] & (16>>(index%6)));
      const roll = random();
      column += square(a,b,size,p.cells[roll<.68?0:roll<.93?1:2],step*.13);
      if (active) lights += square(a,b,size,'inherit',step*.13);
    }
    graph += motion(column,.012*x,'rise');
    if (lights) lit += motion(lights,.34+x/cols*1.14,'light');
  }
  return graph + `<g fill="${p.cells[3]}">${lit}</g>`;
}

export async function portraitPixels(photo) {
  const source = sharp(fileURLToPath(new URL('../'+photo.path,import.meta.url)));
  if (photo.crop) {
    const {left,top,size} = photo.crop;
    source.extract({left,top,width:size,height:size});
  }
  const {data,info} = await source.resize(40,40,{fit:'cover',position:'attention'})
    .sharpen({sigma:1.1,m1:1,m2:2}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const values = Array.from({length:1600},(_,i)=>{
    const [r,g,b,a] = data.subarray(i*info.channels,i*info.channels+4);
    return a<100 ? null : Math.log(10+.299*r+.587*g+.114*b);
  });
  // Only remove flat backgrounds connected to a corner. Keep highlights inside the face.
  const bg = new Set();
  for (const corner of [0,39,1560,1599]) {
    const queue = [corner], region = new Set();
    while (queue.length) {
      const i = queue.pop();
      if (region.has(i) || values[i]==null || Math.abs(values[i]-values[corner])>.085) continue;
      region.add(i);
      if (i%40) queue.push(i-1);
      if (i%40<39) queue.push(i+1);
      queue.push(i-40,i+40);
    }
    if (region.size>=18) for (const i of region) bg.add(i);
  }
  const sorted = values.filter(v=>v!=null).sort((a,b)=>a-b);
  const at = q => sorted[Math.floor((sorted.length-1)*q)];
  const low = at(.06), high = at(.96);
  return values.map((v,i)=>v==null || bg.has(i) ? -1 :
    Math.max(0,Math.min(6,Math.round(6*(v-low)/(high-low || 1)))));
}

export function portrait(pixels,p) {
  const diagonals = Array(79).fill('');
  pixels.forEach((tone,i)=>{
    const x=i%40, y=Math.floor(i/40);
    // The light theme counts from paper to ink. Dark counts from shadow to highlight.
    const index = p.light ? 6-tone : tone;
    diagonals[x+y] += square(42+x*8.5,41+y*8.5,7.5,tone<0?p.cells[0]:p.portrait[index],1.5);
  });
  return diagonals.map((row,i)=>motion(row,i*.015,'rise')).join('');
}

const sprites = {
  person:['..333..','.33333.','.33333.','..333..','.......','.33333.','3333333'],
  stack:['...3...','.33333.','3333333','..333..','33...33','..333..','33...33','..333..'],
  stats:['.....33','.....33','..33.33','..33.33','3.33.33','3.33.33','3.33.33'],
  grid:['33.33.33','33.33.33','........','33.33.33','33.33.33','........','33.33.33','33.33.33'],
  flame:['...3...','..33...','..333.3','.333333','3333333','333.333','.3...3.','..333..'],
  folder:['333.....','33333333','3......3','33333333','33333333','33333333','33333333'],
  pin:['..333..','.3...3.','3..3..3','3..3..3','.3...3.','..3.3..','...3...'],
  book:['.............','.44444.44444.','4322234322234','4322234322234','4333234333234','4322234322234','4333234333234','4322234322234','4444433344444','.....444.....'],
  star:['......4......','......4...3..','..3..434.....','....43334....','...4332334...','4443321233444','...4332334...','....43334....','.....434..3..','..3...4......','......4......'],
  cloud:['.....4444....','....422234...','...42222334..','.4442222334..','4222222223344','4222244422334','4222444442334','4333344433334','.44444444444.','.....444.....','.....444.....'],
  game:['..4.......4..','...4.....4...','..444444444..','.43333333334.','4433443443344','4333443443334','4333333333334','4.444444444.4','4.4.......4.4','...44...44...'],
};
export function sprite(name,x,y,unit,p) {
  const rows = sprites[name] ?? sprites.folder;
  return rows.map((line,j)=>repeat(line.length,i=>line[i]==='.'?'':
    rect(x+i*unit,y+j*unit,unit,unit,p.cells[Number(line[i])],.45))).join('');
}

export function trail(x,y,p,count=9) {
  return repeat(count,i=>motion(square(x+i*20,y,14,p.cells[Math.floor(4*i/(count-1))],2),i*.08));
}
