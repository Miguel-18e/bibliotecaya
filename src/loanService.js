const { calcularMulta } = require('./fines');

const MAX_PRESTAMOS = 3;
const DIAS_PRESTAMO = 7;
const DIA_MS = 24 * 60 * 60 * 1000;

class LoanService {
  constructor({ books, members, loans, notifier, clock = () => new Date() }) {
    this.books = books; this.members = members; this.loans = loans;
    this.notifier = notifier; this.clock = clock;
  }

  async prestar(memberId, bookId) {
    const member = this.members.findById(memberId);
    if (!member) throw new Error('SOCIO_NO_EXISTE');
    const book = this.books.findById(bookId);
    if (!book) throw new Error('LIBRO_NO_EXISTE');
    if (member.multaPendiente > 0) throw new Error('SOCIO_CON_MULTA');
    if (book.copiasDisponibles < 1) throw new Error('SIN_COPIAS');
    if (this.loans.activeByMember(memberId).length >= MAX_PRESTAMOS) throw new Error('LIMITE_PRESTAMOS');

    const ahora = this.clock();
    const loan = this.loans.create({
      memberId, bookId,
      prestadoEn: ahora,
      venceEn: new Date(ahora.getTime() + DIAS_PRESTAMO * DIA_MS),
      devueltoEn: null, multa: 0,
    });
    this.books.save({ ...book, copiasDisponibles: book.copiasDisponibles - 1 });
    return loan;
  }

  async devolver(loanId) {
    const loan = this.loans.findById(loanId);
    if (!loan) throw new Error('PRESTAMO_NO_EXISTE');
    if (loan.devueltoEn) throw new Error('YA_DEVUELTO');

    const ahora = this.clock();
    const diasRetraso = Math.max(0, Math.ceil((ahora - loan.venceEn) / DIA_MS));
    const multa = calcularMulta(diasRetraso);
    const cerrado = this.loans.save({ ...loan, devueltoEn: ahora, multa });

    const book = this.books.findById(loan.bookId);
    this.books.save({ ...book, copiasDisponibles: book.copiasDisponibles + 1 });

    if (multa > 0) {
      const member = this.members.findById(loan.memberId);
      this.members.save({ ...member, multaPendiente: member.multaPendiente + multa });
      await this.notifier.enviar(member.email, `Tienes una multa de S/ ${multa.toFixed(2)}`);
    }
    return cerrado;
  }
}

module.exports = { LoanService, MAX_PRESTAMOS, DIAS_PRESTAMO };
