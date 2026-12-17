// Repositorios en memoria. En las pruebas unitarias se reemplazan por mocks.
class BookRepository {
  constructor(books = []) { this.books = new Map(books.map(b => [b.id, { ...b }])); }
  findById(id) { return this.books.get(id) || null; }
  save(book) { this.books.set(book.id, book); return book; }
  search(texto) {
    const t = String(texto).toLowerCase();
    return [...this.books.values()].filter(b => b.titulo.toLowerCase().includes(t));
  }
}

class MemberRepository {
  constructor(members = []) { this.members = new Map(members.map(m => [m.id, { ...m }])); }
  findById(id) { return this.members.get(id) || null; }
  save(m) { this.members.set(m.id, m); return m; }
}

class LoanRepository {
  constructor() { this.loans = new Map(); this.seq = 1; }
  create(loan) { const l = { ...loan, id: this.seq++ }; this.loans.set(l.id, l); return l; }
  findById(id) { return this.loans.get(id) || null; }
  save(l) { this.loans.set(l.id, l); return l; }
  activeByMember(memberId) {
    return [...this.loans.values()].filter(l => l.memberId === memberId && !l.devueltoEn);
  }
}

module.exports = { BookRepository, MemberRepository, LoanRepository };
