const express = require('express');
const { LoanService } = require('./loanService');
const { BookRepository, MemberRepository, LoanRepository } = require('./repositories');
const { Notifier } = require('./notifier');

const ERRORES = {
  SOCIO_NO_EXISTE: 404, LIBRO_NO_EXISTE: 404, PRESTAMO_NO_EXISTE: 404,
  SOCIO_CON_MULTA: 409, SIN_COPIAS: 409, LIMITE_PRESTAMOS: 409, YA_DEVUELTO: 409,
};

function createApp({ apiKey = process.env.API_KEY || 'clave-demo', books, members, notifier } = {}) {
  const app = express();
  app.use(express.json({ limit: '10kb' }));

  const bookRepo = books || new BookRepository([
    { id: 1, titulo: 'Ingeniería de Software', copiasDisponibles: 2 },
    { id: 2, titulo: 'Pruebas de Software', copiasDisponibles: 1 },
  ]);
  const memberRepo = members || new MemberRepository([
    { id: 1, nombre: 'Ana', email: 'ana@uni.edu', multaPendiente: 0 },
    { id: 2, nombre: 'Luis', email: 'luis@uni.edu', multaPendiente: 5 },
  ]);
  const service = new LoanService({
    books: bookRepo, members: memberRepo, loans: new LoanRepository(),
    notifier: notifier || new Notifier(),
  });

  // Seguridad: toda ruta /api exige la clave.
  app.use('/api', (req, res, next) => {
    if (req.get('x-api-key') !== apiKey) return res.status(401).json({ error: 'NO_AUTORIZADO' });
    next();
  });

  const esIdValido = v => Number.isInteger(v) && v > 0;
  const manejar = fn => async (req, res) => {
    try { res.json(await fn(req)); }
    catch (e) {
      const status = ERRORES[e.message];
      if (status) return res.status(status).json({ error: e.message });
      res.status(500).json({ error: 'ERROR_INTERNO' });
    }
  };

  app.get('/api/libros', (req, res) => {
    const q = String(req.query.q || '');
    if (q.length > 100) return res.status(400).json({ error: 'BUSQUEDA_MUY_LARGA' });
    res.json(bookRepo.search(q));
  });

  app.post('/api/prestamos', (req, res, next) => {
    const { socioId, libroId } = req.body || {};
    if (!esIdValido(socioId) || !esIdValido(libroId)) return res.status(400).json({ error: 'DATOS_INVALIDOS' });
    next();
  }, manejar(req => service.prestar(req.body.socioId, req.body.libroId)));

  app.post('/api/prestamos/:id/devolucion', (req, res, next) => {
    if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ error: 'DATOS_INVALIDOS' });
    next();
  }, manejar(req => service.devolver(Number(req.params.id))));

  // Mensajes de error claros ante JSON mal formado (usabilidad).
  app.use((err, req, res, next) => res.status(400).json({ error: 'JSON_INVALIDO' }));
  return app;
}

module.exports = { createApp };
