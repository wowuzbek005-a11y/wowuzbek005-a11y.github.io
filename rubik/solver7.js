/* NxN (3x3 … 10x10) yechuvchi fon rejimida (Web Worker): sahifa qotib qolmasligi uchun */
importScripts('nxn.js?v=15', 'vendor/cubejs-cube.js?v=15', 'vendor/cubejs-solve.js?v=15');
var cubes = {}, ready = false;
self.onmessage = function (e) {
  try {
    if (!ready) { self.Cube.initSolver(); ready = true; }
    var n = e.data.n || 7, cube = cubes[n] || (cubes[n] = NxN.Cube.forSize(n));
    var r = cube.solveFast(e.data.state, {
      solve3: function (f) { return self.Cube.fromString(f).solve(); },
      info3: function (f) { var k = self.Cube.fromString(f); return { eo: k.eo, ep: k.ep, cp: k.cp }; }
    });
    self.postMessage({ id: e.data.id, result: {
      solved: r.solved, scheme: r.scheme,
      stages: r.stages.map(function (st) {
        return { id: st.id, blocks: st.blocks.map(function (b) {
          return { setup: b.setup || [], comm: b.comm ? { alg: b.comm.alg, moves: b.comm.moves } : null, moves: b.moves };
        }) };
      })
    } });
  } catch (err) { self.postMessage({ id: e.data.id, error: String(err && err.message || err) }); }
};
