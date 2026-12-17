// Pruebas unitarias con MOCKS: aislamos el servicio de repositorios y correo.
const { LoanService } = require('../../src/loanService');

const DIA = 24 * 60 * 60 * 1000;
const hoy = new Date('2026-06-01T10:00:00Z');

function crear({ socio, libro, activos = [], prestamo } = {}) {
  const books = { findById: jest.fn(() => libro === undefined ? { id: 1, titulo: 'X', copiasDisponibles: 1 } : libro), save: jest.fn() };
  const members = { findById: jest.fn(() => socio === undefined ? { id: 1, email: 'a@u.edu', multaPendiente: 0 } : socio), save: jest.fn() };
  const loans = {
    activeByMember: jest.fn(() => activos),
    create: jest.fn(l => ({ ...l, id: 7 })),
    findById: jest.fn(() => prestamo === undefined ? null : prestamo),
    save: jest.fn(l => l),
  };
  const notifier = { enviar: jest.fn().mockResolvedValue(true) };
  const service = new LoanService({ books, members, loans, notifier, clock: () => hoy });
  return { service, books, members, loans, notifier };
}

describe('prestar', () => {
  test('presta y descuenta una copia', async () => {
    const { service, books, loans } = crear();
    const l = await service.prestar(1, 1);
    expect(l.venceEn).toEqual(new Date(hoy.getTime() + 7 * DIA));
    expect(books.save).toHaveBeenCalledWith(expect.objectContaining({ copiasDisponibles: 0 }));
    expect(loans.create).toHaveBeenCalledTimes(1);
  });

  test.each([
    ['socio inexistente', { socio: null }, 'SOCIO_NO_EXISTE'],
    ['libro inexistente', { libro: null }, 'LIBRO_NO_EXISTE'],
    ['socio con multa', { socio: { id: 1, multaPendiente: 2 } }, 'SOCIO_CON_MULTA'],
    ['sin copias', { libro: { id: 1, copiasDisponibles: 0 } }, 'SIN_COPIAS'],
    ['ya tiene 3 préstamos', { activos: [{}, {}, {}] }, 'LIMITE_PRESTAMOS'],
  ])('rechaza: %s', async (_n, escenario, codigo) => {
    const { service, loans } = crear(escenario);
    await expect(service.prestar(1, 1)).rejects.toThrow(codigo);
    expect(loans.create).not.toHaveBeenCalled();
  });

  test('con 2 préstamos activos todavía puede pedir el tercero (límite)', async () => {
    const { service } = crear({ activos: [{}, {}] });
    await expect(service.prestar(1, 1)).resolves.toBeDefined();
  });
});

describe('devolver', () => {
  const base = { id: 7, memberId: 1, bookId: 1, venceEn: new Date(hoy.getTime() - 2 * DIA), devueltoEn: null };

  test('a tiempo: sin multa y sin correo', async () => {
    const { service, notifier } = crear({ prestamo: { ...base, venceEn: new Date(hoy.getTime() + DIA) } });
    const r = await service.devolver(7);
    expect(r.multa).toBe(0);
    expect(notifier.enviar).not.toHaveBeenCalled();
  });

  test('con retraso: calcula multa, la acumula y avisa por correo', async () => {
    const { service, members, notifier } = crear({ prestamo: base });
    const r = await service.devolver(7);
    expect(r.multa).toBe(1);
    expect(members.save).toHaveBeenCalledWith(expect.objectContaining({ multaPendiente: 1 }));
    expect(notifier.enviar).toHaveBeenCalledWith('a@u.edu', expect.stringContaining('1.00'));
  });

  test('préstamo inexistente o ya devuelto', async () => {
    await expect(crear().service.devolver(7)).rejects.toThrow('PRESTAMO_NO_EXISTE');
    await expect(crear({ prestamo: { ...base, devueltoEn: hoy } }).service.devolver(7)).rejects.toThrow('YA_DEVUELTO');
  });
});
