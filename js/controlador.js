// =====================================================================
// CONTROLLER — faz a ponte entre as telas e o sistema (SistemaController).
// Depois de cada mudança, salva os dados no navegador.
// =====================================================================

class SistemaController {
  constructor(sistema) {
    this.sistema = sistema;
  }

  salvar() { salvarSistema(this.sistema); }

  // login
  loginMedico(nome) { return this.sistema.loginMedico(nome); }
  loginPaciente(nome) { return this.sistema.loginPaciente(nome); }
  logout() { this.sistema.logout(); }

  // cadastros
  cadastrarMedico(nome, especialidade, planos) {
    this.sistema.adicionarMedico(new Medico(nome, especialidade, planos));
    this.salvar();
  }
  cadastrarPaciente(nome, idade, plano) {
    this.sistema.adicionarPaciente(new Paciente(nome, idade, plano));
    this.salvar();
  }

  // paciente
  agendarConsulta(nomeMedico, dataHora) {
    const r = this.sistema.agendarConsulta(nomeMedico, dataHora);
    this.salvar();
    return r;
  }
  cancelarConsulta(dataHora) {
    const r = this.sistema.cancelarConsulta(dataHora);
    this.salvar();
    return r;
  }
  avaliarConsulta(dataHora, nota, comentario) {
    const r = this.sistema.avaliarConsulta(dataHora, nota, comentario);
    this.salvar();
    return r;
  }

  // médico
  realizarConsulta(dataHora, descricao) {
    const r = this.sistema.realizarConsulta(dataHora, descricao);
    this.salvar();
    return r;
  }

  // exportação: baixa um arquivo .csv no navegador
  exportarConsultas() {
    const csv = this.sistema.gerarCsvConsultasRealizadas();
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "consultas_realizadas.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // carrega o cenário de teste (vários médicos, pacientes e consultas)
  carregarDadosDeTeste() {
    this.sistema = sistemaDeTeste();
    this.salvar();
  }

  // apaga tudo: sem médicos, pacientes nem consultas
  limparDados() {
    this.sistema = new SistemaConsultaMedica();
    this.salvar();
  }

  // apaga tudo e volta aos dados de exemplo do Main.java
  restaurarExemplo() {
    this.sistema = sistemaDeExemplo();
    this.salvar();
  }

  // leitura
  listarMedicos() { return this.sistema.medicos; }
  listarPacientes() { return this.sistema.pacientes; }
  todas() { return this.sistema.consultas; }
  getMedicoLogado() { return this.sistema.medicoLogado; }
  getPacienteLogado() { return this.sistema.pacienteLogado; }

  avaliacoesDe(medico) { return this.todas().filter(c => c.medico === medico && c.avaliacao != null); }
  ocupado(medico, dataHora) { return this.todas().some(c => c.medico === medico && c.dataHora === dataHora); }
  consultasNoDia(medico, dataHora) { return this.sistema.contarConsultasDoMedicoNoDia(medico, dataHora); }
  atende(medico, paciente) { return semPlano(paciente) || medico.planosAceitos.includes(paciente.planoSaude); }

  planosConhecidos() {
    const planos = new Set();
    this.listarMedicos().forEach(m => m.planosAceitos.forEach(p => planos.add(p)));
    this.listarPacientes().forEach(p => { if (!semPlano(p)) planos.add(p.planoSaude); });
    return [...planos];
  }
}

function media(avaliadas) {
  if (!avaliadas.length) return 0;
  return avaliadas.reduce((s, c) => s + c.avaliacao, 0) / avaliadas.length;
}

function ordenar(lista, maisRecentePrimeiro) {
  const copia = [...lista].sort((a, b) => a.dataHora.localeCompare(b.dataHora));
  return maisRecentePrimeiro ? copia.reverse() : copia;
}
