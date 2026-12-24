import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {PNG} from 'pngjs';
import {processAssetKey} from '../../../scripts/assets.mjs';
const [id,portrait,sheet]=process.argv.slice(2);
function crop(p,x,y,w,h){const o=new PNG({width:w,height:h});PNG.bitblt(p,o,x,y,w,h,0,0);return o;}
function key(k,frames){const dir=`art/source/${k}`;mkdirSync(dir,{recursive:true});writeFileSync(`${dir}/meta.json`,JSON.stringify({tool:'codex-imagegen',prompt:'docs/tickets/A-144-elite-art.md',despill:true,targetHeight:/^(k9|ugv)$/.test(id)?170:104,checked:'2026-12-25'},null,2)+'\n');frames.forEach((f,i)=>writeFileSync(`${dir}/${String(i+1).padStart(2,'0')}.png`,PNG.sync.write(f)));console.log(processAssetKey(k).summary);}
copyFileSync(portrait,`art/source/_a144/${id}-portrait.png`);copyFileSync(sheet,`art/source/_a144/${id}-sheet.png`);
key(`elite_${id}`,[PNG.sync.read(readFileSync(portrait))]);
const p=PNG.sync.read(readFileSync(sheet));const cells=Array.from({length:8},(_,i)=>{const x=Math.round((i%4)*p.width/4),y=Math.round(Math.floor(i/4)*p.height/2);return crop(p,x,y,Math.round((i%4+1)*p.width/4)-x,Math.round((Math.floor(i/4)+1)*p.height/2)-y)});
for(const [act,ids] of Object.entries({idle:[0,1],attack:[2,3,4],hit:[5],down:[6]}))key(`ally_${id}_${act}`,ids.map(i=>cells[i]));
