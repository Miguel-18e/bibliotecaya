// Prueba de RENDIMIENTO: 10 000 libros, 1 000 búsquedas. Falla si el p95 supera el umbral.
const { BookRepository } = require('../../src/repositories');

const N_LIBROS = 10000, N_BUSQUEDAS = 1000, UMBRAL_P95_MS = 20;
const libros = Array.from({ length: N_LIBROS }, (_, i) => ({ id: i + 1, titulo: `Libro ${i} de ingeniería`, copiasDisponibles: 1 }));
const repo = new BookRepository(libros);

const tiempos = [];
for (let i = 0; i < N_BUSQUEDAS; i++) {
  const t0 = process.hrtime.bigint();
  repo.search(`libro ${i % 9999}`);
  tiempos.push(Number(process.hrtime.bigint() - t0) / 1e6);
}
tiempos.sort((a, b) => a - b);
const p = q => tiempos[Math.floor(q * tiempos.length) - 1].toFixed(3);
console.log(`Búsquedas: ${N_BUSQUEDAS} sobre ${N_LIBROS} libros`);
console.log(`Promedio: ${(tiempos.reduce((a, b) => a + b) / tiempos.length).toFixed(3)} ms | p50: ${p(0.5)} ms | p95: ${p(0.95)} ms | máx: ${tiempos[tiempos.length - 1].toFixed(3)} ms`);
if (Number(p(0.95)) > UMBRAL_P95_MS) { console.error(`FALLÓ: p95 > ${UMBRAL_P95_MS} ms`); process.exit(1); }
console.log(`OK: p95 <= ${UMBRAL_P95_MS} ms`);
