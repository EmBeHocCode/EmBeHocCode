import { drawAvatar } from './avatar.mjs';
import { fit, logo, motion, rect, repeat, square } from './svg.mjs';
import { nameGrid, sprite, trail } from './pixels.mjs';
import { languageShares, streaks } from './metrics.mjs';

const num = n => n.toLocaleString('en-US');
const title = ({text,p},icon,label) =>
  motion(sprite(icon,38,36,4,p)+text(86,61,label,31),0,'rise');
const sampleLabel = ({p,text},sample,width=630) => sample
  ? text(width-36,59,'Sample data',20,p.muted,'end') : '';
const card = (w,h,alt,body) => ({w,h,alt,body});

export function header(c,config,avatar) {
  const {text,p} = c, {name,username,location,role,portfolio} = config;
  const site = new URL(portfolio).hostname;
  const body = drawAvatar(avatar,p) +
    motion(text(423,58,'>_',28,p.cells[3])+text(476,58,'@'+username,25,p.muted),.12,'rise')+
    trail(1053,39,p)+nameGrid(name,p)+
    motion(text(423,331,role,fit(role,810,29)),.72,'rise')+
    motion(sprite('pin',424,356,3.6,p)+text(464,378,location,fit(location,390,24),p.muted),.88,'rise')+
    motion(text(1191,378,site,fit(site,320,21),p.cells[4],'end')+
      `<path d="M1206 377l19-19m-15 0h15v15" fill="none" stroke="${p.cells[4]}" stroke-width="3"/>`,.94,'rise');
  return card(1280,420,`${name} (@${username}) — ${role} · ${location} · Visit my portfolio`,body);
}

const shorten = (value,max) => [...value].length>max ? [...value].slice(0,max-3).join('')+'...' : value;

export function about(c,{username,timeZone},recent) {
  const {text,p} = c;
  const format = new Intl.DateTimeFormat('en-GB',{timeZone,year:'numeric',month:'short',day:'2-digit',
    hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZoneName:'shortOffset'});
  let body = title(c,'branch','Recent commits') + text(1240,59,'$ git log --all --graph',22,p.muted,'end');
  if (!recent.length) return card(1280,163,'No public commits yet',body+text(38,125,'No public commits yet.',23,p.muted));
  let lines = '', nodes = '';
  const alt = [];
  recent.forEach(({sha,repo,branch,message,date},i)=>{
    const y=115+i*82, d=.12+i*.23;
    const stamp = format.format(new Date(date)).replace(',','');
    const project = repo.toLowerCase().startsWith(username.toLowerCase()+'/') ? repo.split('/')[1] : repo;
    const label = shorten(project+(branch?' / '+branch:''),51);
    if (i) lines += motion(rect(50,y-82,4,82,p.cells[2]),d-.19,'draw');
    const node = i ? square(43,y-9,18,p.cells[2],3) : square(40,y-12,24,p.cells[3],4)+square(47,y-5,10,p.bg,1);
    nodes += motion(node,d) + motion(text(86,y+8,sha.slice(0,7),24,p.cells[4])+
      text(218,y+8,label,fit(label,692,23))+
      text(1240,y+8,stamp,20,p.muted,'end')+
      text(218,y+40,shorten(message,76),22,p.muted),d,'rise');
    alt.push(`${sha.slice(0,7)} ${label} — ${message} (${stamp})`);
  });
  return card(1280,112+recent.length*82,'Recent public commits — '+alt.join('. '),body+lines+nodes);
}

export function stack(c,{stack}) {
  if (!stack.length || stack.length>16) throw new Error('Choose between 1 and 16 stack tools.');
  const {text,p} = c;
  const body = title(c,'stack','Tech stack')+trail(1063,40,p)+stack.map((name,i)=>{
    const x=37+i%8*152, y=94+Math.floor(i/8)*152;
    return motion(rect(x,y,140,140,p.cells[0],14) +
      logo(name,x+43,y+23,54,p.ink) +
      text(x+70,y+114,name,fit(name,130,20),p.ink,'middle'),.08+i*.098,'flip');
  }).join('');
  return card(1280,118+Math.ceil(stack.length/8)*152,'Tools — '+stack.join(', '),body);
}

export function stats(c,data,sample) {
  const {p,text} = c;
  const values = [['Commits',data.commits],['PRs',data.prs],['Issues',data.issues],['Stars',data.stars],['Repos',data.repos]];
  const max = Math.log1p(Math.max(...values.map(([,v])=>v))) || 1;
  let body = title(c,'stats','GitHub stats') + sampleLabel(c,sample);
  values.forEach(([label,value],i)=>{
    const x=91+i*112, rows=Math.ceil(Math.log1p(value)/max*10);
    body += repeat(rows,row=>repeat(4,col=>
      motion(square(x-39+20*col,310-row*20,17,p.cells[row>=rows-1?4:row>=rows*.46?3:2],3),
        .08+i*.12+row*.081+col*.026,'drop')));
    body += motion(text(x,315-rows*20,num(value),fit(num(value),108,27),p.ink,'middle'),.1+i*.12+rows*.081,'rise')+
      text(x,365,label,21,p.muted,'middle');
  });
  const alt = values.map(([label,v])=>label+' '+num(v)).join(', ');
  return card(630,405,alt+'. Commits, PRs and issues cover the past year. Stars and repos cover public repositories.',body);
}

export function languages(c,data,sample) {
  const {p,text} = c;
  const shares = languageShares(data.languages);
  const colors = [p.cells[3],p.cells[4],p.cells[2],p.cells[1],p.muted,p.ink];
  const grid = shares.flatMap(({percent},i)=>Array(percent).fill(colors[i]));
  let body = title(c,'grid','Languages')+sampleLabel(c,sample);
  body += repeat(100,i=>motion(square(38+i%10*26,110+Math.floor(i/10)*26,22,grid[i]??p.cells[0],4),.05+i*.015));
  if (!shares.length) body+=text(334,241,'No language data',23,p.muted);
  shares.forEach(({name,percent},i)=>{
    const y = 245 + (i-(shares.length-1)/2)*45;
    body+=motion(square(328,y-16,17,colors[i],3)+text(359,y,name,fit(name,169,22))+
      text(594,y,percent+'%',22,p.ink,'end'),.2+i*.16,'rise');
  });
  return card(630,405,'Languages by bytes — '+(shares.map(s=>s.name+' '+s.percent+'%').join(', ')||'No language data'),body);
}

const short = date => new Date(date).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
function range(start,end) {
  if (!start || !end) return 'No active days';
  if (start===end) return short(start)+', '+start.slice(0,4);
  const year = start.slice(0,4)===end.slice(0,4)?'':', '+start.slice(0,4);
  return short(start)+year+' – '+short(end)+', '+end.slice(0,4);
}

export function streak(c,data,sample) {
  const {p,text} = c, days = data.days;
  const {total,current,longest} = streaks(days);
  const first = days[0].date, last = days.at(-1).date;
  const offset = new Date(first).getUTCDay();
  const weeks = Math.ceil((days.length+offset)/7), step = Math.min(15.5,815/weeks);
  let body = title(c,'flame','Contribution streak') + sampleLabel(c,sample,1280);
  let lastMonth=-5;
  days.forEach(({date,count,level},i)=>{
    const col = Math.floor((i+offset)/7), row=(i+offset)%7;
    const x = 87+Math.round(step*col), y = 160+row*16;
    if (date.endsWith('-01') && col-lastMonth>=3 && weeks-col>=2) {
      const label=new Date(date).toLocaleString('en-US',{month:'short',timeZone:'UTC'});
      body += text(x,142,label,18,p.muted);
      lastMonth=col;
    }
    const block = square(x,y,13,p.cells[level],2.5);
    body += motion(block,.01*col+.022*row);
    if (count && date>=longest.start && date<=longest.end) {
      const n=(Date.parse(date)-Date.parse(longest.start))/86400000;
      body += motion(rect(x,y,13,13,'inherit',2.5,` stroke="${p.ink}" stroke-width="1.25"`),
        .76+.92*n/longest.count,'spark');
    }
  });
  body=`<g fill="${p.cells[4]}">${body}</g>`;
  for (const [i,day] of [[1,'Mon'],[3,'Wed'],[5,'Fri']]) body+=text(37,172+i*16,day,18,p.muted);
  body+=text(38,319,'Less',18,p.muted)+repeat(5,i=>square(96+i*21,305,16,p.cells[i]))+
    text(213,319,'More',18,p.muted)+rect(667,305,15,15,p.cells[4],2,` stroke="${p.ink}" stroke-width="1.5"`)+
    text(696,319,'Longest streak',19,p.muted);
  body+=rect(926,93,2,255,p.border);
  const details = [['Contributions',num(total),range(first,last)],['Current streak',current.count+'d',range(current.start,current.end)],
    ['Longest streak',longest.count+'d',range(longest.start,longest.end)]];
  details.forEach(([label,value,dates],i)=>{
    const y = 121+i*94;
    body += motion(text(958,y,label,22)+text(1240,y,value,fit(value,104,28),p.cells[4],'end')+
      text(958,y+32,dates,fit(dates,287,18),p.muted),.4+.36*i,'rise');
  });
  return card(1280,387,details.map(([label,v,dates])=>label+' '+v+' ('+dates+')').join('. '),body);
}

export function projectHeading(c) {
  return card(1280,98,'Selected projects',title(c,'folder','Selected projects')+trail(1063,40,c.p));
}

export function project(c,item) {
  const {p,text} = c;
  const {name,description,language,tags,icon} = item;
  const lines=[''];
  for (const word of description.split(' ')) {
    const next=(lines.at(-1)+' '+word).trim();
    if (next.length>39 && lines.at(-1)) lines.push(word);
    else lines[lines.length-1]=next;
  }
  const size = Math.min(23,...lines.map(line=>fit(line,550,23)),Math.floor(86/lines.length));
  let body = motion(sprite(icon,36,29,5,p),.1,'pop')+
    motion(text(124,67,name,fit(name,405,30)),.16,'rise')+
    motion(`<path d="M561 64l26-26m-22 0h22v22" stroke="${p.cells[3]}" stroke-width="5" fill="none"/>`,.45,'rise');
  lines.forEach((line,i)=>{body+=motion(text(36,128+i*(size+8),line,size,p.muted),.26+i*.14,'rise')});
  body+=motion(square(37,214,17,p.cells[3],4)+text(65,230,language,21),.53,'rise');
  let x=594;
  tags.toReversed().forEach((tag,i)=>{
    const width = Math.ceil(tag.length*11.4)+26;
    x-=width;
    body+=motion(rect(x,202,width,39,p.cells[0],8)+text(x+width/2,228,tag,19,p.muted,'middle'),.82-i*.09);
    x-=10;
  });
  return card(630,270,`${name} — ${description} ${language} · ${tags.join(' · ')}`,body);
}

export function link(c,{name}) {
  const {p,text} = c;
  const size = fit(name,196,27), x=(300-name.length*size*.6-56)/2;
  return card(300,100,name,motion(logo(name,x,31,38,p.cells[4]),.08,'flip')+
    motion(text(x+56,60,name,size),.21,'rise'));
}

export function footer(c) {
  const {p,text} = c;
  return card(1280,109,'git push origin main — Everything up-to-date',
    motion(text(39,64,'$',26,p.cells[3])+text(73,64,'git push origin main',24),.08,'rise')+
    repeat(25,i=>motion(square(397+i*19,47,15,p.cells[2+Math.floor(i/10)],3),.28+i*.048))+
    motion(text(1241,64,'Everything up-to-date',25,p.ink,'end'),1.58,'rise'));
}
