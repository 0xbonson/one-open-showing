'use strict';
const base = [
  [0, 1050, 1, true, true],
  [0, 1140, 2, true, false],
  [1, 840, 1, false, false],
  [2, 570, 1, false, false],
  [3, 1140, 2, false, false],
];
// SIFF Uptown starts captured Dec 30, 2026. Only the minutes and runtime come from the listing.
const seattleStarts = [
  [765, 995, 1185],
  [870, 1095],
  [765, 990, 1185],
  [765, 990, 1185],
  [765, 990, 1185],
  [975, 1185],
  [975, 1185],
];
function sample(i) {
  if (i === 3)
    return {
      title: 'Seattle rehearsal',
      release: '2026-12-30',
      week: 1,
      length: 120,
      shows: seattleStarts.flatMap((slots, day) =>
        slots.map((time) => ({
          day,
          time,
          room: 1,
          oc: (day === 0 && time === 1185) || (day === 1 && time === 1095),
          fixed: day === 0 && time === 1185,
        })),
      ),
    };
  const rows = structuredClone(base);
  if (i === 1) rows[1][4] = true;
  if (i === 2)
    rows.splice(
      0,
      5,
      [0, 1005, 1, false, true],
      [1, 560, 2, false, false],
      [3, 1050, 1, true, false],
      [4, 1140, 2, false, false],
      [5, 830, 1, false, false],
    );
  return {
    title: ['Tide 17', 'Dear Orbit', 'Pines on Air'][i],
    release: '2026-05-08',
    week: i === 2 ? 3 : 1,
    length: 120,
    shows: rows.map(([day, time, room, oc, fixed]) => ({ day, time, room, oc, fixed })),
  };
}
if (typeof module !== 'undefined') module.exports = sample;
