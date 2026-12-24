(() => {
  const boxes = [...document.querySelectorAll('input[name="r"]')];
  const $ = (id) => document.getElementById(id);

  function update() {
    const on = boxes.filter((b) => b.checked);
    const has = (v) => on.some((b) => b.value === v);
    document.querySelectorAll('[data-m]').forEach((m) => m.classList.toggle('on', has(m.dataset.m)));
    $('bike').classList.toggle('all', has('service'));
    const names = on.map((b) => b.dataset.name.toLowerCase());
    $('noteNeeds').textContent = names.join(', ') || '\u00a0';
    if (!on.length) {
      $('sum').textContent = 'Tick a repair to see the total';
      $('when').textContent = 'Small repairs: leave by 10:00';
      return;
    }
    const total = on.reduce((t, b) => t + Number(b.dataset.price), 0);
    $('sum').textContent = `€${total} plus any parts`;
    let when = 'Left before 10:00, ready the same evening';
    if (has('service')) when = on.length > 1 ? 'Two days. Ask what the service already covers' : 'Ready in two days';
    else if (has('truing')) when = 'Ask us when the wheel will be ready';
    $('when').textContent = when;
  }
  boxes.forEach((b) => b.addEventListener('change', update));

  // The wire that ties the tag to the handlebar.
  const wire = $('wire'), path = wire.firstElementChild;
  function tie() {
    const base = wire.parentElement.getBoundingClientRect();
    const a = $('anchor').getBoundingClientRect(), h = $('hole').getBoundingClientRect();
    const x1 = a.x - base.x, y1 = a.y - base.y;
    const x2 = h.x + h.width / 2 - base.x, y2 = h.y + h.height / 2 - base.y;
    // Side by side the wire sags across the gap; stacked, it hangs down.
    path.setAttribute('d', matchMedia('(min-width: 900px)').matches
      ? `M${x1} ${y1}C${x1 + 50} ${y1 + 80} ${x2 - 110} ${y2 + 60} ${x2} ${y2}`
      : `M${x1} ${y1}C${x1 + 34} ${y1 + 40} ${x2} ${y2 - 90} ${x2} ${y2}`);
  }
  addEventListener('resize', tie);
  new ResizeObserver(tie).observe(document.body);
  document.fonts.ready.then(tie);
  update();
})();
