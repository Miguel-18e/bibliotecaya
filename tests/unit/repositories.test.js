// Módulo: repositorios (persistencia en memoria)
const { BookRepository, MemberRepository, LoanRepository } = require('../../src/repositories');

describe('BookRepository', () => {
  const crear = () => new BookRepository([
    { id: 1, titulo: 'Ingeniería de Software', copiasDisponibles: 2 },
    { id: 2, titulo: 'Pruebas de Software', copiasDisponibles: 1 },
    { id: 3, titulo: 'Bases de Datos', copiasDisponibles: 0 },
  ]);

  test('findById devuelve el libro existente', () => {
    expect(crear().findById(2)).toEqual({ id: 2, titulo: 'Pruebas de Software', copiasDisponibles: 1 });
  });
  test.each([[99], [0], [-1], [undefined], ['1']])('findById(%p) => null', id => {
    expect(crear().findById(id)).toBeNull();
  });
  test('el constructor copia los datos (no comparte referencias)', () => {
    const original = [{ id: 1, titulo: 'A', copiasDisponibles: 1 }];
    const repo = new BookRepository(original);
    original[0].titulo = 'Modificado';
    expect(repo.findById(1).titulo).toBe('A');
  });
  test('un repositorio vacío no falla', () => {
    const repo = new BookRepository();
    expect(repo.findById(1)).toBeNull();
    expect(repo.search('x')).toEqual([]);
  });
  test('save agrega un libro nuevo', () => {
    const repo = crear();
    repo.save({ id: 4, titulo: 'Redes', copiasDisponibles: 3 });
    expect(repo.findById(4).titulo).toBe('Redes');
  });
  test('save reemplaza un libro existente', () => {
    const repo = crear();
    repo.save({ id: 1, titulo: 'Ingeniería de Software', copiasDisponibles: 0 });
    expect(repo.findById(1).copiasDisponibles).toBe(0);
    expect(repo.search('')).toHaveLength(3);
  });
  test.each([
    ['software', 2], ['SOFTWARE', 2], ['Pruebas', 1], ['datos', 1], ['INGENIERÍA', 1],
    ['de', 3], ['', 3], [' ', 3], ['zzz', 0], ['123', 0], [123, 0],
  ])('search(%p) devuelve %i libro(s)', (texto, cantidad) => {
    expect(crear().search(texto)).toHaveLength(cantidad);
  });
});

describe('MemberRepository', () => {
  const crear = () => new MemberRepository([{ id: 1, nombre: 'Ana', email: 'ana@u.edu', multaPendiente: 0 }]);

  test('findById devuelve el socio', () => expect(crear().findById(1).nombre).toBe('Ana'));
  test('findById de un socio inexistente => null', () => expect(crear().findById(2)).toBeNull());
  test('save agrega un socio', () => {
    const repo = crear();
    repo.save({ id: 2, nombre: 'Luis', email: 'l@u.edu', multaPendiente: 0 });
    expect(repo.findById(2).nombre).toBe('Luis');
  });
  test('save actualiza la multa de un socio', () => {
    const repo = crear();
    repo.save({ ...repo.findById(1), multaPendiente: 3.5 });
    expect(repo.findById(1).multaPendiente).toBe(3.5);
  });
  test('el constructor copia los datos', () => {
    const datos = [{ id: 1, nombre: 'Ana', multaPendiente: 0 }];
    const repo = new MemberRepository(datos);
    datos[0].multaPendiente = 99;
    expect(repo.findById(1).multaPendiente).toBe(0);
  });
});

describe('LoanRepository', () => {
  test('create asigna ids consecutivos desde 1', () => {
    const repo = new LoanRepository();
    expect(repo.create({ memberId: 1, bookId: 1 }).id).toBe(1);
    expect(repo.create({ memberId: 1, bookId: 2 }).id).toBe(2);
  });
  test('create conserva los datos recibidos', () => {
    expect(new LoanRepository().create({ memberId: 5, bookId: 9 })).toMatchObject({ memberId: 5, bookId: 9 });
  });
  test('findById encuentra un préstamo creado', () => {
    const repo = new LoanRepository();
    const l = repo.create({ memberId: 1, bookId: 1 });
    expect(repo.findById(l.id)).toEqual(l);
  });
  test('findById de un préstamo inexistente => null', () => {
    expect(new LoanRepository().findById(1)).toBeNull();
  });
  test('save actualiza un préstamo', () => {
    const repo = new LoanRepository();
    const l = repo.create({ memberId: 1, bookId: 1, devueltoEn: null });
    repo.save({ ...l, devueltoEn: new Date() });
    expect(repo.findById(l.id).devueltoEn).toBeInstanceOf(Date);
  });
  test('activeByMember es [] si no hay préstamos', () => {
    expect(new LoanRepository().activeByMember(1)).toEqual([]);
  });
  test('activeByMember filtra por socio', () => {
    const repo = new LoanRepository();
    repo.create({ memberId: 1, bookId: 1, devueltoEn: null });
    repo.create({ memberId: 2, bookId: 2, devueltoEn: null });
    repo.create({ memberId: 1, bookId: 3, devueltoEn: null });
    expect(repo.activeByMember(1)).toHaveLength(2);
    expect(repo.activeByMember(2)).toHaveLength(1);
  });
  test('activeByMember excluye los préstamos ya devueltos', () => {
    const repo = new LoanRepository();
    repo.create({ memberId: 1, bookId: 1, devueltoEn: new Date() });
    repo.create({ memberId: 1, bookId: 2, devueltoEn: null });
    expect(repo.activeByMember(1)).toHaveLength(1);
  });
});
