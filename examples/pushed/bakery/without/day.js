// Today's sheet. This is the only file that changes from day to day.
window.DAY = {
  day: 'Thursday',
  opens: '7:00',
  ovens: { 1: 240, 2: 180 },
  // unit: only when it is not counted in pieces. many: used with the count. short: used in sentences ("the loaves come out").
  bakes: [
    { id: 'loaf',      at: '4:30', count: 40, one: 'country loaf', many: 'country loaves', short: 'loaves',     oven: 1, mins: 45 },
    { id: 'baguette',  at: '5:00', count: 60, one: 'baguette',     many: 'baguettes',      short: 'baguettes',  oven: 1, mins: 22 },
    { id: 'croissant', at: '5:10', count: 80, one: 'croissant',    many: 'croissants',     short: 'croissants', oven: 2, mins: 18 },
    { id: 'focaccia',  at: '5:35', count: 6,  one: 'tray of focaccia', many: 'trays of focaccia', short: 'focaccia', unit: 'trays', oven: 1, mins: 20 },
    { id: 'brioche',   at: '5:45', count: 48, one: 'brioche',      many: 'brioche',        short: 'brioche',    oven: 2, mins: 16 },
    { id: 'tart',      at: '6:15', count: 5,  one: 'apple tart',   many: 'apple tarts',    short: 'tarts',      oven: 2, mins: 40 }
  ],
  orders: [
    { who: 'Bar Centrale',   by: '6:30', lines: [['croissant', 30], ['brioche', 10]] },
    { who: 'School canteen', by: '7:00', lines: [['loaf', 12]] },
    { who: 'Signora Riva',   by: '9:00', lines: [['tart', 1]] }
  ],
  not: { what: 'rye', why: 'The flour did not arrive.' }
};
