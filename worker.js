/* Solver dijalankan di latar belakang supaya layar tidak macet */
importScripts('cube.js', 'algs.js', 'solver.js');
onmessage = e => {
  const { id, state, mode } = e.data;
  try {
    postMessage({ id, steps: self.Solver.solve(state, mode) });
  } catch (err) {
    postMessage({ id, error: err.user ? err.message : 'Solver gagal. Cek lagi isian warnanya.' });
  }
};
