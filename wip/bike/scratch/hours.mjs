import { execFileSync } from 'node:child_process';
const hours = process.argv[2].split(','), y = process.argv[3] || '#prices', out = process.argv[4] || 's/h.png', extra = process.argv.slice(5);
for (const [i, h] of hours.entries()) execFileSync('node', ['view.mjs', `s/tmp-${i}.png`, '--y', y, '--do', `window.__hour(${h})`, ...extra], { stdio: 'inherit' });
execFileSync('python3', ['-c', `
from PIL import Image, ImageDraw
ims=[Image.open(f's/tmp-{i}.png').convert('RGB') for i in range(${hours.length})]
w=640; ims=[im.resize((w, round(im.height*w/im.width)),3) for im in ims] if ims[0].width>700 else [im.resize((im.width//(im.width//390 or 1), im.height//(im.width//390 or 1)),3) for im in ims]
cols=3 if ims[0].width>500 else 5; W,H=ims[0].size
s=Image.new('RGB',(W*cols, H*((len(ims)+cols-1)//cols)))
d=ImageDraw.Draw(s)
for i,im in enumerate(ims):
  s.paste(im,((i%cols)*W,(i//cols)*H)); d.text(((i%cols)*W+8,(i//cols)*H+6),'${hours.join(',')}'.split(',')[i],fill='white',font_size=20,stroke_width=2,stroke_fill='black')
s.save('${out}')`]);
