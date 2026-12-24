#!/bin/sh
# take the neutral pictures for every page that has none yet, one at a time and at low priority
cd /srv/eval2/pages
for c in $(node -e "const m=require('/srv/v2/private/map.json');console.log(Object.entries(m).map(([c,x])=>c+':'+x.brief).join(' '))"); do
  code=${c%%:*}; brief=${c##*:}
  [ -f /srv/eval2/pics/$code/phone-all-the-way-down.jpg ] && continue
  extra=""; [ "$brief" = bakery ] && extra="--clock 04:32"
  nice -n 15 node /srv/v2/eval/take.js /srv/eval2/pages/$code /srv/eval2/pics/$code $extra 2>&1 | sed "s/^/$code $brief /"
done
