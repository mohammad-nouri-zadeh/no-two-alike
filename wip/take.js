// node take.js <page folder> <out folder> [--query '?x=1'] [--clock 05:24]   neutral pictures of one page, for judges
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const T={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.avif':'image/avif','.woff2':'font/woff2','.glb':'model/gltf-binary','.wasm':'application/wasm','.json':'application/json','.mp4':'video/mp4'};
const [,,dir,out,...r]=process.argv;const opt=(n,d)=>{const i=r.indexOf('--'+n);return i<0?d:r[i+1]};
const query=opt('query',''),clock=opt('clock');
(async()=>{fs.mkdirSync(out,{recursive:true});
const s=http.createServer((q,o)=>{const p=path.join(dir,decodeURIComponent(q.url.split('?')[0]));fs.readFile(p.endsWith('/')?p+'index.html':p,(e,b)=>{if(e){o.writeHead(404);o.end()}else{const t=T[path.extname(p)]||'text/html';const g=/bytes=(\d+)-(\d*)/.exec(q.headers.range||'');if(g){const a=+g[1],z=g[2]?+g[2]:b.length-1;o.writeHead(206,{'content-type':t,'content-range':`bytes ${a}-${z}/${b.length}`,'accept-ranges':'bytes'});o.end(b.subarray(a,z+1))}else{o.writeHead(200,{'content-type':t,'accept-ranges':'bytes'});o.end(b)}}})}).listen(0);
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const sheet=async(imgs,cols,cw,file)=>{const g=await b.newPage({viewport:{width:cols*(cw+8)+8,height:600}});
 await g.setContent(`<body style="margin:0;background:#777;font:14px sans-serif;color:#fff"><div id=g style="padding:8px;display:grid;grid-template-columns:repeat(${cols},${cw}px);gap:8px">${imgs.map(x=>`<div><img style="width:100%;display:block" src="data:image/jpeg;base64,${x.d}">${x.l}</div>`).join('')}</div>`);
 await g.waitForTimeout(300);await g.locator('#g').screenshot({path:file,type:'jpeg',quality:85});await g.close()};
for(const [name,w,h,n,cols,cw] of [['desktop',1440,900,16,4,470],['phone',390,844,14,7,270]]){
 const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,isMobile:w<500,hasTouch:w<500,ignoreHTTPSErrors:true});const p=await c.newPage();
 p.on('pageerror',e=>console.log(name,'ERR',e.message));
 if(clock)await p.clock.install({time:new Date(2026,11,24,...clock.split(':').map(Number))});
 await p.goto(`http://127.0.0.1:${s.address().port}/index.html${query}`);await p.waitForTimeout(4000);if(clock)await p.clock.runFor(3000);
 const still=async()=>{let a='';for(let i=0;i<12;i++){if(clock)await p.clock.runFor(300);const d=(await p.screenshot({type:'jpeg',quality:82})).toString('base64');if(d===a)return d;a=d;await p.waitForTimeout(250)}return a};
 const H=await p.evaluate(()=>document.documentElement.scrollHeight-innerHeight);const imgs=[];
 for(let i=0;i<n;i++){const y=Math.round(H*i/(n-1));await p.evaluate(y=>scrollTo({top:y,behavior:'instant'}),y);await p.waitForTimeout(400);
  const d=await still();imgs.push({d,l:Math.round(100*i/(n-1))+'% of the way down'});
  if(name==='desktop'&&(i===0||i===5||i===10))fs.writeFileSync(path.join(out,`desktop-at-${Math.round(100*i/(n-1))}.jpg`),Buffer.from(d,'base64'));
  if(H<10){imgs[0].l='the whole page fits one screen';break}}
 await sheet(imgs,Math.min(cols,imgs.length),imgs.length===1?w:cw,path.join(out,`${name}-all-the-way-down.jpg`));
 console.log(name,'scroll length',H,'px');await c.close()}
await b.close();s.close()})().catch(e=>{console.error(e);process.exit(1)})
