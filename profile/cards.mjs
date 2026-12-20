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
  const columns=Math.min(stack.length,8);
  const step=Math.min(203,Math.floor(1218/columns)), tile=step-14;
  const body = title(c,'stack','Tech stack')+trail(1063,40,p)+stack.map((name,i)=>{
    const row=Math.floor(i/columns), count=Math.min(columns,stack.length-row*columns);
    const x=(1280-count*step+14)/2+(i%columns)*step, y=94+row*step;
    const iconSize=Math.round(tile*.39);
    return motion(rect(x,y,tile,tile,p.cells[0],16) +
      logo(name,x+(tile-iconSize)/2,y+Math.round(tile*.17),iconSize,p.ink) +
      text(x+tile/2,y+Math.round(tile*.813),name,fit(name,tile-12,Math.round(tile*.14)),p.ink,'middle'),.08+i*.098,'flip');
  }).join('');
  return card(1280,118+Math.ceil(stack.length/columns)*step,'Tools — '+stack.join(', '),body);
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

export function languages(c,data,sample,focus) {
  const {p,text} = c;
  const shares = languageShares(focus ?? data.languages);
  const colors = [p.cells[3],p.cells[4],p.cells[2],p.cells[1],p.muted,p.ink];
  const grid = shares.flatMap(({percent},i)=>Array(percent).fill(colors[i]));
  let body = title(c,'grid','Languages')+(focus
    ? text(594,59,'Focus estimate',20,p.muted,'end') : sampleLabel(c,sample));
  body += repeat(100,i=>motion(square(38+i%10*26,110+Math.floor(i/10)*26,22,grid[i]??p.cells[0],4),.05+i*.015));
  if (!shares.length) body+=text(334,241,'No language data',23,p.muted);
  shares.forEach(({name,percent},i)=>{
    const y = 245 + (i-(shares.length-1)/2)*45;
    body+=motion(square(328,y-16,17,colors[i],3)+text(359,y,name,fit(name,169,22))+
      text(594,y,percent+'%',22,p.ink,'end'),.2+i*.16,'rise');
  });
  const label=focus?'Estimated personal language focus':'Languages by repository bytes';
  return card(630,405,label+' — '+(shares.map(s=>s.name+' '+s.percent+'%').join(', ')||'No language data'),body);
}

const short = date => new Date(date).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
function range(start,end) {
  if (!start || !end) return 'No active days';
  if (start===end) return short(start)+', '+start.slice(0,4);
  const year = start.slice(0,4)===end.slice(0,4)?'':', '+start.slice(0,4);
  return short(start)+year+' – '+short(end)+', '+end.slice(0,4);
}

export function streak(c,data,sample) {
  const {p,text} = c, days = data.days.toSorted((a,b)=>a.date.localeCompare(b.date));
  const {total:sum,current,longest} = streaks(days);
  const total=data.totalContributions ?? sum;
  const first = days[0].date, last = days.at(-1).date;
  const offset = new Date(first).getUTCDay();
  const position=date=>offset+(Date.parse(date)-Date.parse(first))/86400000;
  const weeks = Math.floor(position(last)/7)+1, step = Math.min(15.5,815/weeks);
  let body = title(c,'flame','Contribution streak') + (sample ? sampleLabel(c,true,1280)
    : text(1240,59,'GitHub · Last year',21,p.muted,'end'));
  // Keep GitHub's original shade for every day, including the longest run.
  body+=`<style>@media (prefers-reduced-motion:no-preference){
    .day-flash{animation:day-highlight 12s ease-out calc(var(--d) - var(--phase)) infinite both}
    }@keyframes day-highlight{0%,7%,100%{opacity:0}1.5%,3%{opacity:1}}</style>`;
  // Like the profile calendar, label a week by the month of its Sunday.
  const months=[];
  days.forEach(({date,count,level},i)=>{
    const slot=position(date), col = Math.floor(slot/7), row=slot%7;
    const x = 87+Math.round(step*col), y = 160+row*16;
    if (!i || row===0) {
      const month=date.slice(0,7);
      if (months.at(-1)?.month!==month) months.push({month,col,x});
    }
    const block = rect(x,y,13,13,p.cells[level],2.5,` data-date="${date}" data-level="${level}"`);
    body += motion(block,.01*col+.022*row);
    if (count && date>=longest.start && date<=longest.end) {
      const n=(Date.parse(date)-Date.parse(longest.start))/86400000;
      const delay=(.92+1.45*n/longest.count).toFixed(3);
      body+=rect(x,y,13,13,p.cells[4],2.5,` class="day-flash" opacity="0" style="--d:${delay}s" stroke="${p.ink}" stroke-width="1.25"`);
    }
  });
  months.forEach(({month,x,col},i)=>{
    if ((months[i+1]?.col ?? weeks)-col<2) return;
    const label=new Date(month+'-01').toLocaleString('en-US',{month:'short',timeZone:'UTC'});
    body+=text(x,142,label,16,p.muted);
  });
  for (const [i,day] of [[1,'Mon'],[3,'Wed'],[5,'Fri']]) body+=text(37,172+i*16,day,18,p.muted);
  body+=text(38,319,'Contributions in the last year',18,p.muted)+
    text(669,319,'Less',18,p.muted)+repeat(5,i=>square(727+i*21,305,16,p.cells[i]))+
    text(843,319,'More',18,p.muted);
  body+=rect(926,93,2,255,p.border);
  const details = [['Contributions',num(total),range(first,last)],['Current streak',current.count+'d',current.count?range(current.start,current.end):'No current streak'],
    ['Longest streak',longest.count+'d',range(longest.start,longest.end)]];
  details.forEach(([label,value,dates],i)=>{
    const y = 121+i*94;
    body += motion(text(958,y,label,22)+text(1240,y,value,fit(value,104,28),p.cells[4],'end')+
      text(958,y+32,dates,fit(dates,287,18),p.muted),.4+.36*i,'rise');
  });
  return card(1280,387,details.map(([label,v,dates])=>label+' '+v+' ('+dates+')').join('. '),body);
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
