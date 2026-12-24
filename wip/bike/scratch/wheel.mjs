// A bicycle wheel seen along its axle, black on white, as a mask for the light. 36 spokes, crossed three times.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = require('playwright');
const S = Number(process.argv[2] || 2048);
const html = `<canvas id=c width=${S} height=${S}></canvas>`;
const b = await chromium.launch(); const p = await b.newPage(); await p.setContent(html);
const data = await p.evaluate((S) => {
  const c = document.getElementById('c'), g = c.getContext('2d');
  // 1 unit = outer radius of the tyre (350 mm). The picture is 2.08 units wide.
  const k = S / 2.08; g.setTransform(k, 0, 0, k, S / 2, S / 2);
  g.fillStyle = '#000'; g.fillRect(-2, -2, 4, 4);
  g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = 'butt';
  const ring = (a, b) => { g.beginPath(); g.arc(0, 0, a, 0, 2 * Math.PI); g.closePath(); g.moveTo(b, 0); g.arc(0, 0, b, 0, 2 * Math.PI, true); g.closePath(); g.fill('evenodd'); };
  const P = (r, a) => [r * Math.cos(a), r * Math.sin(a)], T = Math.PI / 180;
  const RIM = .873, FL = .083, W = .0072;          // rim inner edge, spoke circle on the hub, spoke width
  // tyre with a tread that is not perfectly smooth at the edge
  g.beginPath();
  for (let i = 0; i <= 1440; i++) { const a = i / 1440 * 2 * Math.PI, r = 1 + (i % 6 < 3 ? .0022 : -.0022); g.lineTo(...P(r, a)); }
  g.closePath(); g.moveTo(.908, 0); g.arc(0, 0, .908, 0, 2 * Math.PI, true); g.closePath(); g.fill('evenodd');
  ring(.915, RIM);
  // spokes: two flanges, every second one leads, every other one trails
  for (let side = 0; side < 2; side++) for (let i = 0; i < 18; i++) {
    const hub = (i * 20 + side * 10) * T, rim = hub + (i % 2 ? -60 : 60) * T;
    const [x0, y0] = P(FL, hub), [x1, y1] = P(RIM + .004, rim);
    g.lineWidth = W; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    const l = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / l, uy = (y1 - y0) / l;   // brass nipple
    g.lineWidth = .0135; g.beginPath(); g.moveTo(x1 - ux * .036, y1 - uy * .036); g.lineTo(x1, y1); g.stroke();
  }
  // high flange hub with round windows, axle, wing nut
  ring(.112, .062);
  g.globalCompositeOperation = 'destination-out';
  g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000';
  for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(...P(.087, (i * 40 + 5) * T), .0135, 0, 7); g.fill(); }
  g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, .064, 0, 7); g.fill();
  // valve
  g.save(); g.rotate(-52 * T); g.fillRect(RIM - .118, -.0075, .125, .015); g.fillRect(RIM - .128, -.0115, .03, .023); g.restore();
  return c.toDataURL('image/png');
}, S);
writeFileSync(new URL('./wheel.png', import.meta.url), Buffer.from(data.split(',')[1], 'base64'));
await b.close();
