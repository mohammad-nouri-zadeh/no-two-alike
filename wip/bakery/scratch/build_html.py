"""Writes index.html: the words stand in the page itself, so it is a readable plan even without the script."""
B = [
 ('loaf', 40, 'country loaves', '4:30', 1, 240, 45, ''),
 ('baguette', 60, 'baguettes', '5:00', 1, 240, 22, 'after the loaves'),
 ('croissant', 80, 'croissants', '5:10', 2, 180, 18, ''),
 ('focaccia', 6, 'trays of focaccia', '5:35', 1, 240, 20, ''),
 ('brioche', 48, 'brioche', '5:45', 2, 180, 16, ''),
 ('tart', 5, 'apple tarts', '6:15', 2, 180, 40, ''),
]
MANY = {  # what lies on the bench when this one is next
 'loaf': ['loaf-raw'],
 'baguette': ['baguette-raw-0', 'baguette-raw-1', 'baguette-raw-2', 'baguette-raw-0', 'baguette-raw-1'],
 'croissant': ['croissant-raw-0', 'croissant-raw-1', 'croissant-raw-2', 'croissant-raw-1', 'croissant-raw-0', 'croissant-raw-2'],
 'focaccia': ['focaccia-raw', 'focaccia-raw'],
 'brioche': ['brioche-raw-0', 'brioche-raw-1', 'brioche-raw-1', 'brioche-raw-0', 'brioche-raw-0', 'brioche-raw-1'],
 'tart': ['tart-raw'],
}
ONE = {'loaf': 'loaf-raw', 'baguette': 'baguettes-raw', 'croissant': 'croissant-raw-0', 'focaccia': 'focaccia-raw', 'brioche': 'brioche-raw-0', 'tart': 'tart-raw'}
KIND = {'loaf': 'loaf', 'baguette': 'baguettes', 'croissant': 'croissant', 'focaccia': 'focaccia', 'brioche': 'brioche', 'tart': 'tart'}
nb = '\u00a0'
li = ''
for id, n, what, at, oven, heat, mins, why in B:
    k = KIND[id]
    many = ''.join(f'<span class="pic {f}"><img src="img/{f}.webp" alt=""></span>' for f in MANY[id])
    li += f'''
    <li class="bake" id="{id}" data-state="later">
      <div class="art" aria-hidden="true">
        <div class="many">{many}</div>
        <span class="pic one {k}"><img class="raw" src="img/{ONE[id]}.webp" alt=""><img class="gap" src="img/{k}-gap.webp" alt=""><img class="grow" src="img/{k}-baked-in.webp" alt=""><img class="baked" src="img/{k}-baked.webp" alt=""></span>
      </div>
      <div class="say">
        <p class="time" hidden><b class="left"></b> <span class="unit"></span></p>
        <h2><span class="n">{n}</span> <span class="what">{what}</span></h2>
        <p class="when"><b>{at}</b> in oven{nb}{oven}</p>
        <p class="why">{why}</p>
        <p class="how">{mins}{nb}min at{nb}{heat}°</p>
      </div>
      <span class="tick" aria-hidden="true"></span>
      <div class="do"><button class="press" type="button" hidden></button><button class="undo" type="button" hidden>Undo</button></div>
    </li>'''
html = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Thursday's bench: what goes in the oven next</title>
<meta name="description" content="The bakery's screen for Thursday morning: what goes in the oven next, how many, what is in now, what is out, and what to set aside.">
<meta name="theme-color" content="#e3e3dd">
<link rel="icon" href="icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="icon-180.png">
<link rel="manifest" href="manifest.webmanifest">
<meta name="mobile-web-app-capable" content="yes">
<link rel="preload" as="font" type="font/woff2" crossorigin href="fonts/proza-libre-latin-800.woff2">
<link rel="stylesheet" href="fonts/fonts.css">
<link rel="stylesheet" href="bench.css">
<script defer src="bench.js"></script>
</head>
<body>
<main class="bench">
  <h1 class="aloud">What goes in the oven next, Thursday</h1>
  <div class="floured">
  <header class="hour">
    <p class="now">4:00</p>
    <p class="day"><b>Thursday</b> <span class="until">The shop opens at 7:00.</span></p>
  </header>
  <div class="over" hidden><h2>Everything is out.</h2></div>
  <ol class="bakes" data-slots="0" data-rest="6">{li}
  </ol>
  </div>
  <p class="rye"><b>No rye today.</b> The flour did not arrive.</p>
  <section class="aside" aria-label="Orders to set aside">
    <div class="order"><h3>Bar Centrale <span>by{nb}6:30</span></h3>
      <button class="line" type="button" id="bar-croissant" data-from="croissant" data-by="06:30" aria-pressed="false"><i></i><b>30</b> croissants</button>
      <button class="line" type="button" id="bar-brioche" data-from="brioche" data-by="06:30" aria-pressed="false"><i></i><b>10</b> brioche</button></div>
    <div class="order"><h3>School canteen <span>by{nb}7:00</span></h3>
      <button class="line" type="button" id="canteen-loaf" data-from="loaf" data-by="07:00" aria-pressed="false"><i></i><b>12</b> country loaves</button></div>
    <div class="order"><h3>Signora Riva <span>collects at{nb}9:00</span></h3>
      <button class="line" type="button" id="riva-tart" data-from="tart" data-by="09:00" aria-pressed="false"><i></i><b>1</b> apple tart</button></div>
  </section>
  <p class="say-aloud aloud" role="status"></p>
</main>
</body>
</html>
'''
open('/srv/run3/pushed/bakery/page/index.html', 'w').write(html)
print(len(html))
