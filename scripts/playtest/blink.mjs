// 깜빡임 검사(광과민 대비): 2배속 전투를 9초 돌리며 프레임마다 화면을 6×10칸으로 나눠 평균 밝기를 재고, 1초 안의 넓은 깜빡임 횟수를 센다
// 사용: node scripts/playtest/blink.mjs [정예:전선:웨이브 ...]  예) heli:buffer:10 none:gate:8
// block: 130×168px(10도 시야의 1/4쯤) 평균 밝기가 0.1 이상 올랐다 내린 최대 횟수, group: 10도 시야 안에서 1/4 이상의 면적이 함께 번쩍인 최대 횟수(area는 그 가운데 가장 넓었던 면적). 둘 다 3 이하여야 한다(WCAG 2.3.1)
// 번쩍인 순간의 화면은 임시 폴더에 남기고 경로를 적는다. cell은 한 칸짜리 작은 빛이라 기준에 넣지 않는다
import { mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path'
import { page, sleep, start, stop } from './cdp.mjs'
const port = 5257, chromePort = 9257, dir = mkdtempSync(join(tmpdir(), 'blink-')), list = process.argv.slice(2)
await start({ dir: process.cwd(), port, chromePort, profile: mkdtempSync(join(tmpdir(), 'bl-')) })
await Promise.all((list.length ? list : ['heli:fence:5', 'none:fence:5', 'none:hill:7']).map((q) => q.split(':')).map(async ([id, front, wave]) => {
  const p = await page({ port, chromePort, path: `/?scene=battle&coach=0&guide=0&unlock=all&supply=60&rank=4&spec=A&deck=rifle:3,mg:2,mortar:1,antitank:1&seed=7&front=${front}&wave=${wave}&elite=${id}&speed=2`, w: 390, h: 844, dpr: 1 })
  await sleep(1000); await p.ev(`[...document.querySelectorAll('button')].find(b=>b.textContent.includes('게임 시작'))?.click();return 1`); await sleep(2500)
  await p.ev(`const s=window.__S;for(const b of s.board.units().filter(u=>u.zone==='bench')){for(const i of [2,1,3,6,8]){if(!s.board.units().some(u=>u.zone==='deploy'&&u.i===i)){s.board.move({zone:'bench',i:b.i},{zone:'deploy',i});break}}}document.querySelector('[class*=order] button')?.click();document.querySelector('.elite-call')?.click();return 1`); await sleep(3200)
  const r = await p.ev(`const s=window.__S;const e=s.board.units().find(u=>u.unit.card==='heli');if(e)s.board.move({zone:e.zone,i:e.i},{zone:'deploy',i:7});
  const src=s.game.canvas,W=6,H=10,mk=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d',{willReadFrequently:true})},c1=mk(360,640),c2=mk(180,320),log=[],pics=[];
  const T=new Float32Array(256);for(let v=0;v<256;v++){const u=v/255;T[v]=u<=0.04045?u/12.92:((u+0.055)/1.055)**2.4}
  s.game.events.on('postrender',()=>{c1.drawImage(src,0,0,360,640);c2.drawImage(c1.canvas,0,0,180,320);const d=c2.getImageData(0,0,180,320).data;const row=new Array(W*H).fill(0),fine=new Float32Array(1440);for(let y=0;y<320;y++)for(let x=0;x<180;x++){const i=(y*180+x)*4;const v=0.2126*T[d[i]]+0.7152*T[d[i+1]]+0.0722*T[d[i+2]];row[((y/32)|0)*W+((x/30)|0)]+=v;fine[((y/8)|0)*36+((x/5)|0)]+=v/40}log.push([performance.now(),row.map(v=>v/960),fine]);const q=mk(180,320);q.drawImage(c2.canvas,0,0);pics.push(q.canvas)});
  [...document.querySelectorAll('button')].find(b=>b.textContent.includes('교전 시작'))?.click();
  await new Promise(o=>setTimeout(o,9000));
  // 넓은 깜빡임: 2×2칸(130×168px, 10도 시야의 1/4쯤)의 평균 밝기. 그리고 가까운 4칸 이상이 100ms 안에 함께 번쩍인 횟수
  const count=(get)=>{let lo=get(log[0][1]),hi=lo,up=false,ev=[];for(const [t,row] of log){const v=get(row);if(!up){lo=Math.min(lo,v);if(v-lo>=0.1){up=true;hi=v}}else{hi=Math.max(hi,v);if(hi-v>=0.1){ev.push(t);up=false;lo=v}}}return ev};
  const most=(ev)=>{let m=0;for(let i=0;i<ev.length;i++){let n=1;while(i+n<ev.length&&ev[i+n]-ev[i]<1000)n++;m=Math.max(m,n)}return m};
  let block=0,where=null;for(let y=0;y<H-1;y++)for(let x=0;x<W-1;x++){const k=y*W+x,n=most(count(r=>(r[k]+r[k+1]+r[k+W]+r[k+W+1])/4));if(n>block){block=n;where=[x,y]}}
  // 10도 시야(341×256px = 31×12칸) 안에서 1/4(93칸) 이상이 100ms 안에 함께 번쩍인 횟수
  const fineLog=log.map(l=>[l[0],l[2]]),all=[];for(let k=0;k<1440;k++){let lo=fineLog[0][1][k],hi=lo,up=false;for(const [t,f] of fineLog){const v=f[k];if(!up){lo=Math.min(lo,v);if(v-lo>=0.1&&lo<0.8){up=true;hi=v}}else{hi=Math.max(hi,v);if(hi-v>=0.1){all.push([t,k]);up=false;lo=v}}}}all.sort((a,b)=>a[0]-b[0]);
  let group=0,area=0;for(let y=0;y<=28;y+=2)for(let x=0;x<=5;x++){const mine=all.filter(([,k])=>{const cx=k%36,cy=(k/36)|0;return cx>=x&&cx<x+31&&cy>=y&&cy<y+12});const ev=[];let last=-1e9;for(let i=0;i<mine.length;i++){const t=mine[i][0];if(t-last<100)continue;const set=new Set();for(let j=i;j<mine.length&&mine[j][0]<t+100;j++)set.add(mine[j][1]);area=Math.max(area,set.size/372);if(set.size>=93){ev.push(t);last=t}}group=Math.max(group,most(ev))}
  const [bx,by]=where??[0,0],bk=by*W+bx,evs=count(r=>(r[bk]+r[bk+1]+r[bk+W]+r[bk+W+1])/4);let bi=0,bn=0;for(let i=0;i<evs.length;i++){let n=1;while(i+n<evs.length&&evs[i+n]-evs[i]<1000)n++;if(n>bn){bn=n;bi=i}}
  const sheet=mk(180*12,320*2);evs.slice(bi,bi+12).forEach((t,j)=>{const k=log.findIndex(l=>l[0]===t);sheet.drawImage(pics[Math.max(0,k-3)],j*180,0);sheet.drawImage(pics[k],j*180,320);sheet.strokeStyle='#0f0';sheet.strokeRect(j*180+bx*30,by*32,60,64)});window.__SHEET=sheet.canvas.toDataURL('image/png').split(',')[1];
  return {frames:log.length,block,where,group,area:Math.round(area*100)+'%',cell:Math.max(...[...Array(W*H).keys()].map(k=>most(count(r=>r[k]))))}`)
  ;(await import('node:fs')).writeFileSync(`${dir}/${id}-${front}-${wave}.png`, Buffer.from(await p.ev(`return window.__SHEET`), 'base64'))
  console.log(id, front, wave, JSON.stringify(r), JSON.stringify(p.errors))
}))
console.log('화면', dir)
stop(); process.exit(0)
