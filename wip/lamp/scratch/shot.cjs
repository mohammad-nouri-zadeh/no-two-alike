// node shot.cjs url out.png width height [waitTitle]
const { chromium } = require('playwright');
(async()=>{
  const [url,out,w,h,full]=process.argv.slice(2);
  const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const c=await b.newContext({viewport:{width:+w,height:+h},ignoreHTTPSErrors:true});
  const p=await c.newPage();
  p.on('console',m=>console.log('console:',m.text())); p.on('pageerror',e=>console.log('pageerror:',e.message));
  await p.goto(url,{waitUntil:'networkidle'});
  await p.waitForTimeout(1200);
  await p.screenshot({path:out,fullPage:full==='full'});
  await b.close();
})();
