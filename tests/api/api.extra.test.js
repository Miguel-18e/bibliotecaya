// Módulo: API HTTP (rutas, validación, seguridad y manejo de errores).
const request = require('supertest');
const { createApp } = require('../../src/app');
const { BookRepository, MemberRepository } = require('../../src/repositories');

const KEY = { 'x-api-key': 'k' };
const crearApp = (extra = {}) => createApp({
  apiKey: 'k',
  books: new BookRepository([
    { id: 1, titulo: 'Ingeniería de Software', copiasDisponibles: 5 },
    { id: 2, titulo: 'Pruebas de Software', copiasDisponibles: 5 },
    { id: 3, titulo: 'Bases de Datos', copiasDisponibles: 5 },
    { id: 4, titulo: 'Redes', copiasDisponibles: 5 },
    { id: 5, titulo: 'Sistemas Operativos', copiasDisponibles: 1 },
    { id: 6, titulo: 'Agotado', copiasDisponibles: 0 },
  ]),
  members: new MemberRepository([
    { id: 1, nombre: 'Ana', email: 'ana@u.edu', multaPendiente: 0 },
    { id: 2, nombre: 'Luis', email: 'luis@u.edu', multaPendiente: 5 },
  ]),
  notifier: { enviar: jest.fn() },
  ...extra,
});

describe('GET /api/libros', () => {
  test('sin parámetro devuelve todo el catálogo', async () => {
    const r = await request(crearApp()).get('/api/libros').set(KEY);
    expect(r.status).toBe(200);
    expect(r.body).toHaveLength(6);
  });
  test.each([['software', 2], ['SOFTWARE', 2], ['redes', 1], ['xyz', 0], ['datos', 1]])(
    'q=%s devuelve %i resultado(s)', async (q, n) => {
      const r = await request(crearApp()).get('/api/libros').query({ q }).set(KEY);
      expect(r.body).toHaveLength(n);
    });
  test('q de exactamente 100 caracteres se acepta', async () => {
    expect((await request(crearApp()).get('/api/libros').query({ q: 'a'.repeat(100) }).set(KEY)).status).toBe(200);
  });
  test('q de 101 caracteres se rechaza con BUSQUEDA_MUY_LARGA', async () => {
    const r = await request(crearApp()).get('/api/libros').query({ q: 'a'.repeat(101) }).set(KEY);
    expect(r.status).toBe(400);
    expect(r.body.error).toBe('BUSQUEDA_MUY_LARGA');
  });
  test('la respuesta es JSON', async () => {
    const r = await request(crearApp()).get('/api/libros').set(KEY);
    expect(r.headers['content-type']).toMatch(/json/);
  });
});

describe('autenticación por clave', () => {
  test.each([
    ['get', '/api/libros'], ['post', '/api/prestamos'], ['post', '/api/prestamos/1/devolucion'],
  ])('%s %s sin clave => 401', async (metodo, ruta) => {
    const r = await request(crearApp())[metodo](ruta);
    expect(r.status).toBe(401);
    expect(r.body.error).toBe('NO_AUTORIZADO');
  });
  test('clave vacía => 401', async () => {
    expect((await request(crearApp()).get('/api/libros').set('x-api-key', '')).status).toBe(401);
  });
  test('clave con mayúsculas distintas => 401 (distingue mayúsculas)', async () => {
    expect((await request(crearApp()).get('/api/libros').set('x-api-key', 'K')).status).toBe(401);
  });
  test('el nombre del header no distingue mayúsculas', async () => {
    expect((await request(crearApp()).get('/api/libros').set('X-API-KEY', 'k')).status).toBe(200);
  });
  test('una ruta inexistente sin clave también da 401 (no revela rutas)', async () => {
    expect((await request(crearApp()).get('/api/secreto')).status).toBe(401);
  });
  test('una ruta inexistente con clave da 404', async () => {
    expect((await request(crearApp()).get('/api/secreto').set(KEY)).status).toBe(404);
  });
});

describe('POST /api/prestamos: validación', () => {
  test.each([
    ['sin cuerpo', undefined], ['objeto vacío', {}], ['sin libroId', { socioId: 1 }], ['sin socioId', { libroId: 1 }],
    ['ids en texto', { socioId: '1', libroId: '1' }], ['ids null', { socioId: null, libroId: null }],
    ['id cero', { socioId: 0, libroId: 1 }], ['id negativo', { socioId: 1, libroId: -5 }],
    ['id decimal', { socioId: 1.5, libroId: 1 }], ['id arreglo', { socioId: [1], libroId: 1 }],
    ['id booleano', { socioId: true, libroId: 1 }], ['inyección SQL', { socioId: "1 OR 1=1", libroId: 1 }],
    ['XSS', { socioId: 1, libroId: '<img src=x onerror=alert(1)>' }],
  ])('%s => 400 DATOS_INVALIDOS', async (_n, cuerpo) => {
    const r = await request(crearApp()).post('/api/prestamos').set(KEY).send(cuerpo);
    expect(r.status).toBe(400);
    expect(r.body.error).toBe('DATOS_INVALIDOS');
  });
  test('cuerpo mayor a 10 KB => 400', async () => {
    const r = await request(crearApp()).post('/api/prestamos').set(KEY).send({ socioId: 1, libroId: 1, relleno: 'x'.repeat(20000) });
    expect(r.status).toBe(400);
  });
});

describe('POST /api/prestamos: reglas de negocio', () => {
  const prestar = (app, socioId, libroId) => request(app).post('/api/prestamos').set(KEY).send({ socioId, libroId });

  test('préstamo correcto devuelve los datos del préstamo', async () => {
    const r = await prestar(crearApp(), 1, 1);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ id: 1, memberId: 1, bookId: 1, multa: 0 });
    expect(r.body.venceEn).toBeDefined();
  });
  test('el préstamo descuenta la copia en el catálogo', async () => {
    const app = crearApp();
    await prestar(app, 1, 5);
    const r = await request(app).get('/api/libros').query({ q: 'sistemas' }).set(KEY);
    expect(r.body[0].copiasDisponibles).toBe(0);
  });
  test('socio inexistente => 404', async () => {
    const r = await prestar(crearApp(), 99, 1);
    expect(r.status).toBe(404);
    expect(r.body.error).toBe('SOCIO_NO_EXISTE');
  });
  test('libro inexistente => 404', async () => {
    const r = await prestar(crearApp(), 1, 99);
    expect(r.status).toBe(404);
    expect(r.body.error).toBe('LIBRO_NO_EXISTE');
  });
  test('socio con multa => 409', async () => {
    const r = await prestar(crearApp(), 2, 1);
    expect(r.status).toBe(409);
    expect(r.body.error).toBe('SOCIO_CON_MULTA');
  });
  test('libro sin copias => 409', async () => {
    const r = await prestar(crearApp(), 1, 6);
    expect(r.status).toBe(409);
    expect(r.body.error).toBe('SIN_COPIAS');
  });
  test('cuarto préstamo simultáneo => 409 LIMITE_PRESTAMOS', async () => {
    const app = crearApp();
    for (const libro of [1, 2, 3]) expect((await prestar(app, 1, libro)).status).toBe(200);
    const r = await prestar(app, 1, 4);
    expect(r.status).toBe(409);
    expect(r.body.error).toBe('LIMITE_PRESTAMOS');
  });
});

describe('POST /api/prestamos/:id/devolucion', () => {
  const devolver = (app, id) => request(app).post(`/api/prestamos/${id}/devolucion`).set(KEY);

  test.each([['abc'], ['-1'], ['1.5'], ['1e3'], ['%20']])('id "%s" => 400', async id => {
    expect((await devolver(crearApp(), id)).status).toBe(400);
  });
  test('préstamo inexistente => 404', async () => {
    const r = await devolver(crearApp(), 999);
    expect(r.status).toBe(404);
    expect(r.body.error).toBe('PRESTAMO_NO_EXISTE');
  });
  test('id 0 => 404 (formato válido, no existe)', async () => {
    expect((await devolver(crearApp(), 0)).status).toBe(404);
  });
  test('devolución correcta registra la fecha', async () => {
    const app = crearApp();
    const p = await request(app).post('/api/prestamos').set(KEY).send({ socioId: 1, libroId: 1 });
    const r = await devolver(app, p.body.id);
    expect(r.status).toBe(200);
    expect(r.body.devueltoEn).not.toBeNull();
  });
  test('devolver dos veces => 409 YA_DEVUELTO', async () => {
    const app = crearApp();
    const p = await request(app).post('/api/prestamos').set(KEY).send({ socioId: 1, libroId: 1 });
    await devolver(app, p.body.id);
    const r = await devolver(app, p.body.id);
    expect(r.status).toBe(409);
    expect(r.body.error).toBe('YA_DEVUELTO');
  });
  test('la devolución repone la copia en el catálogo', async () => {
    const app = crearApp();
    const p = await request(app).post('/api/prestamos').set(KEY).send({ socioId: 1, libroId: 5 });
    await devolver(app, p.body.id);
    const r = await request(app).get('/api/libros').query({ q: 'sistemas' }).set(KEY);
    expect(r.body[0].copiasDisponibles).toBe(1);
  });
});

describe('errores inesperados', () => {
  test('un fallo interno responde 500 ERROR_INTERNO sin filtrar detalles', async () => {
    const app = crearApp({ members: { findById() { throw new Error('boom: detalle interno'); } } });
    const r = await request(app).post('/api/prestamos').set(KEY).send({ socioId: 1, libroId: 1 });
    expect(r.status).toBe(500);
    expect(r.body).toEqual({ error: 'ERROR_INTERNO' });
    expect(JSON.stringify(r.body)).not.toMatch(/boom/);
  });
  test('JSON mal formado => 400 JSON_INVALIDO', async () => {
    const r = await request(crearApp()).post('/api/prestamos').set(KEY).set('Content-Type', 'application/json').send('{"socioId":');
    expect(r.status).toBe(400);
    expect(r.body.error).toBe('JSON_INVALIDO');
  });
});
