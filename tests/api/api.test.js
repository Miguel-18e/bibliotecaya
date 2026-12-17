// Pruebas de integración de la API + pruebas de SEGURIDAD básicas.
const request = require('supertest');
const { createApp } = require('../../src/app');

const KEY = { 'x-api-key': 'clave-demo' };
let app;
beforeEach(() => { app = createApp({ apiKey: 'clave-demo', notifier: { enviar: jest.fn() } }); });

describe('flujo normal', () => {
  test('buscar, prestar y devolver', async () => {
    const busca = await request(app).get('/api/libros?q=pruebas').set(KEY);
    expect(busca.body).toHaveLength(1);

    const pres = await request(app).post('/api/prestamos').set(KEY).send({ socioId: 1, libroId: 2 });
    expect(pres.status).toBe(200);

    const dev = await request(app).post(`/api/prestamos/${pres.body.id}/devolucion`).set(KEY);
    expect(dev.status).toBe(200);
    expect(dev.body.multa).toBe(0);
  });

  test('errores de negocio con códigos claros', async () => {
    const r = await request(app).post('/api/prestamos').set(KEY).send({ socioId: 2, libroId: 1 });
    expect(r.status).toBe(409);
    expect(r.body.error).toBe('SOCIO_CON_MULTA');
    const r2 = await request(app).post('/api/prestamos').set(KEY).send({ socioId: 9, libroId: 1 });
    expect(r2.status).toBe(404);
  });
});

describe('seguridad', () => {
  test('sin clave => 401', async () => {
    expect((await request(app).get('/api/libros')).status).toBe(401);
  });
  test('clave incorrecta => 401', async () => {
    expect((await request(app).get('/api/libros').set('x-api-key', 'mala')).status).toBe(401);
  });
  test.each([
    [{ socioId: "1; DROP TABLE socios", libroId: 1 }],
    [{ socioId: -1, libroId: 1 }],
    [{ socioId: 1 }],
    [{ socioId: '<script>alert(1)</script>', libroId: 1 }],
  ])('entrada maliciosa o inválida => 400: %j', async body => {
    const r = await request(app).post('/api/prestamos').set(KEY).send(body);
    expect(r.status).toBe(400);
    expect(r.body.error).toBe('DATOS_INVALIDOS');
  });
  test('búsqueda excesivamente larga => 400', async () => {
    const r = await request(app).get('/api/libros?q=' + 'a'.repeat(101)).set(KEY);
    expect(r.status).toBe(400);
  });
  test('id de devolución no numérico => 400', async () => {
    expect((await request(app).post('/api/prestamos/abc/devolucion').set(KEY)).status).toBe(400);
  });
});

describe('usabilidad de errores', () => {
  test('JSON mal formado devuelve mensaje claro', async () => {
    const r = await request(app).post('/api/prestamos').set(KEY).set('Content-Type', 'application/json').send('{malo');
    expect(r.status).toBe(400);
    expect(r.body.error).toBe('JSON_INVALIDO');
  });
});
