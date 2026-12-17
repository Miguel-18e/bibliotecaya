// Módulo: notificaciones
const { Notifier } = require('../../src/notifier');

describe('Notifier', () => {
  let spy;
  beforeEach(() => { spy = jest.spyOn(console, 'log').mockImplementation(() => {}); });
  afterEach(() => spy.mockRestore());

  test('enviar devuelve true', async () => {
    await expect(new Notifier().enviar('a@u.edu', 'hola')).resolves.toBe(true);
  });
  test('el mensaje incluye el destinatario y el texto', async () => {
    await new Notifier().enviar('ana@u.edu', 'Tienes una multa');
    expect(spy).toHaveBeenCalledWith(expect.stringContaining('ana@u.edu'));
    expect(spy).toHaveBeenCalledWith(expect.stringContaining('Tienes una multa'));
  });
  test('envía un solo aviso por llamada', async () => {
    await new Notifier().enviar('a@u.edu', 'x');
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
