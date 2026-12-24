// The whole day is here. Times are written as on the plan.
export const DAY = {
  weekday: 'Thursday',
  opens: '7:00',
  ovens: { 1: 240, 2: 180 },
  bakes: [
    { id: 'loaf', at: '4:30', n: 40, name: 'country loaves', one: 'country loaf', short: 'loaves', oven: 1, min: 45 },
    { id: 'baguette', at: '5:00', n: 60, name: 'baguettes', one: 'baguette', short: 'baguettes', oven: 1, min: 22 },
    { id: 'croissant', at: '5:10', n: 80, name: 'croissants', one: 'croissant', short: 'croissants', oven: 2, min: 18 },
    { id: 'focaccia', at: '5:35', n: 6, unit: 'trays', name: 'focaccia', one: 'focaccia', short: 'focaccia', single: true, oven: 1, min: 20 },
    { id: 'brioche', at: '5:45', n: 48, name: 'brioche', one: 'brioche', short: 'brioche', single: true, oven: 2, min: 16 },
    { id: 'tart', at: '6:15', n: 5, name: 'apple tarts', one: 'apple tart', short: 'tarts', oven: 2, min: 40 },
  ],
  orders: [
    { who: 'Bar Centrale', by: '6:30', items: [['croissant', 30], ['brioche', 10]] },
    { who: 'School canteen', by: '7:00', items: [['loaf', 12]] },
    { who: 'Signora Riva', by: '9:00', collects: true, items: [['tart', 1]] },
  ],
  note: 'No rye today. The flour did not arrive.',
};
