import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';import{PNG}from'pngjs';import{scalePngBox,processAssetKey}from'../../../scripts/assets.mjs';
const[id,path]=process.argv.slice(2),k=`bg_${id}`,p=PNG.sync.read(readFileSync(path));copyFileSync(path,`art/source/_a144/${id}-original.png`);
const o=new PNG({width:720,height:1560});
function piece(sx,sy,sw,sh,dx,dy,dw,dh){const a=new PNG({width:sw,height:sh});PNG.bitblt(p,a,sx,sy,sw,sh,0,0);const b=scalePngBox(a,dw,dh,{forceOpaque:true});PNG.bitblt(b,o,0,0,dw,dh,dx,dy);}
if(id==='bridge'){const xs=[0,270,746,p.width],xd=[0,168,552,720],ys=[0,192,924,p.height],yd=[0,208,836,1560];for(let y=0;y<3;y++)for(let x=0;x<3;x++)piece(xs[x],ys[y],xs[x+1]-xs[x],ys[y+1]-ys[y],xd[x],yd[y],xd[x+1]-xd[x],yd[y+1]-yd[y]);}
else {piece(0,0,p.width,p.height,0,0,720,1560);if(id==='fence'){// 생성된 양끝 흙 무늬만 섞어 세로 반복 경계를 맞춘다.
for(let y=0;y<32;y++)for(let x=0;x<720;x++)for(let c=0;c<3;c++){const top=(y*720+x)*4+c,bottom=((1528+y)*720+x)*4+c,t=y/31;o.data[bottom]=Math.round(o.data[bottom]*(1-t)+o.data[x*4+c]*t);}for(let x=0;x<720*4;x++)o.data[(1559*720*4)+x]=o.data[x];}}
// 기존 픽셀 맵처럼 2×2 픽셀로 정리해 512KB 이내로 저장한다.
const small=scalePngBox(o,360,780,{forceOpaque:true});
for(let i=0;i<small.data.length;i+=4)for(let c=0;c<3;c++)small.data[i+c]=Math.round(small.data[i+c]/8)*8;
const pixel=scalePngBox(small,720,1560,{forceOpaque:true});
if(id==='fence') for(let x=0;x<720*4;x++)pixel.data[1559*720*4+x]=pixel.data[x];
const d=`art/source/${k}`;mkdirSync(d,{recursive:true});writeFileSync(`${d}/01.png`,PNG.sync.write(pixel));writeFileSync(`${d}/meta.json`,JSON.stringify({tool:'codex-imagegen',prompt:'docs/tickets/A-144-elite-art.md',checked:'2026-12-25',source:`art/source/_a144/${id}-original.png`},null,2)+'\n');console.log(processAssetKey(k).summary);
