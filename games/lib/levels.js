/* Level Alt F4 (lintasan penuh jebakan) dan Pico Park (kerja sama kunci + pintu). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports)
    module.exports = factory(require('./platformer.js'));
  else root.Levels = factory(root.Platformer);
})(typeof self !== 'undefined' ? self : this, function (P) {
  'use strict';

  function altf4() {
    const L = P.makeLevel(130, 12);
    L.ground(0, 129, 10);
    L.spawn = [2, 9];
    L.pit(14, 16);
    L.spikes(24, 9, 2);
    L.pit(34, 39);
    for (let x = 34; x <= 39; x += 1) L.set(x, 10, 'T');
    L.set(44, 9, 'c');
    L.set(52, 9, 'P');
    L.set(58, 9, 'P');
    L.plat(66, 9, 2);
    L.plat(70, 8, 2);
    L.plat(74, 7, 2);
    for (let y = 5; y <= 9; y += 1) L.set(80, y, 'f');
    L.pit(84, 86);
    L.spikes(90, 9, 2);
    L.set(96, 9, 'c');
    L.spikes(100, 9, 2);
    L.spikes(106, 9, 2);
    L.spikes(112, 9, 2);
    L.pit(118, 120);
    L.set(126, 9, 'F');
    return L;
  }

  function picopark() {
    const L = P.makeLevel(100, 12);
    L.ground(0, 99, 10);
    L.spawn = [2, 9];
    L.spikes(20, 9, 2);
    L.pit(28, 30);
    L.set(36, 9, 'c');
    L.plat(44, 8, 5);
    L.set(46, 7, 'K');
    for (let y = 6; y <= 9; y += 1) L.set(70, y, 'D');
    L.spikes(76, 9, 2);
    L.pit(82, 84);
    L.set(94, 9, 'F');
    return L;
  }

  return { altf4, picopark };
});
