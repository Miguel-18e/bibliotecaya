// Envía avisos por correo. Aquí es un stub: en las pruebas se usa un mock.
class Notifier {
  async enviar(email, mensaje) {
    console.log(`[correo a ${email}] ${mensaje}`);
    return true;
  }
}
module.exports = { Notifier };
