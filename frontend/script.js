// Endereço da sua API Backend
const API_URL = window.location.port === "5500" ? "http://localhost:3000" : window.location.origin;
const WHATSAPP_BARBEARIA = "5562993698573";

// Variáveis para guardar as seleções do cliente
let servicosSelecionados = []; // Array para guardar os IDs dos múltiplos serviços
let horarioSelecionado = null;  // Horário único escolhido (ex: "14:30")
let todosOsServicos = [];

// Horários de funcionamento da Floyd Barbershop
const HORARIOS_BARBEARIA = [
  "08:00", "08:30", "09:00", "09:30", 
  "10:00", "10:30", "11:00", "11:30", 
  "12:00", "12:30", "13:00", "13:30", 
  "14:00", "14:30", "15:00", "15:30",
  "16:00", "16:30", "17:00", "17:30",
  "18:00", "18:30", "19:00", "19:30"
];

// Elementos da tela
const listaServicosContainer = document.getElementById("lista-servicos");
const dataInput = document.getElementById("data-agendamento");
const gridHorariosContainer = document.getElementById("grid-horarios");
const formAgendamento = document.getElementById("form-agendamento");
const mensagemStatus = document.getElementById("mensagem-status");
const telefoneInput = document.getElementById("telefone");
aplicarMascaraTelefone(telefoneInput);

// --------------------------------------------------
// CONFIGURAÇÃO DO CALENDÁRIO FLATPICKR COM ÍCONE NATIVO
// --------------------------------------------------
flatpickr(dataInput, {
  locale: "pt",
  dateFormat: "Y-m-d",
  altInput: true,
  altFormat: "d/m/Y",
  minDate: "today",
  disableMobile: true,
  placeholder: "dd/mm/aaaa",

  onReady: function(selectedDates, dateStr, instance) {
    if (instance.altInput) {
      instance.altInput.placeholder = "dd/mm/aaaa";
      
      // Aplica o ícone de calendário cinza direto no elemento via JS (fura qualquer cache de CSS)
      instance.altInput.style.setProperty("background-image", "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='%23888888' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='3' y='4' width='18' height='18' rx='2' ry='2'%3E%3C/rect%3E%3Cline x1='16' y1='2' x2='16' y2='6'%3E%3C/line%3E%3Cline x1='8' y1='2' x2='8' y2='6'%3E%3C/line%3E%3Cline x1='3' y1='10' x2='21' y2='10'%3E%3C/line%3E%3C/svg%3E\")", "important");
      instance.altInput.style.setProperty("background-repeat", "no-repeat", "important");
      instance.altInput.style.setProperty("background-position", "calc(100% - 15px) center", "important");
      instance.altInput.style.setProperty("background-size", "18px 18px", "important");
      instance.altInput.style.setProperty("padding-right", "45px", "important");
    }
  },

  onChange: function(selectedDates, dateStr) {
    dataInput.value = dateStr;
    dataInput.dispatchEvent(new Event("change"));
  }
});
// -------------------------------------------------------------
// 1. CARREGAR OS SERVIÇOS DA API AO ABRIR O SITE
// -------------------------------------------------------------
async function carregarServicos() {
  try {
    const resposta = await fetch(`${API_URL}/servicos`);
    const servicos = await resposta.json();
  
    todosOsServicos = servicos;

    listaServicosContainer.innerHTML = ""; // Limpa o "Carregando..."

    servicos.forEach(servico => {
      const card = document.createElement("div");
      card.classList.add("card-servico");
      card.dataset.id = servico._id;
      card.innerHTML = `
        <div>
          <h3>${servico.nome}</h3>
          <p>${servico.descricao || "Atendimento especializado com acabamento fino."}</p>
        </div>
        <div class="preco">R$ ${servico.preco.toFixed(2)}</div>
      `;

      // Evento de clique: adiciona ou remove o serviço do array
      card.addEventListener("click", () => {
        const id = servico._id;
        alternarServicoPessoaAtiva(id);
        atualizarSelecaoVisualServicos();       
      });

      listaServicosContainer.appendChild(card);
    });
  } catch (erro) {
    listaServicosContainer.innerHTML = `<p class="aviso">Erro ao carregar serviços. Verifique se o backend está rodando.</p>`;
  }
}

// ========================================================
// 2. SELEÇÃO DE DATA E HORÁRIOS (COM TRAVA DO PASSADO)
// ========================================================
dataInput.addEventListener("change", async () => {
  const dataEscolhida = dataInput.value;
  if (!dataEscolhida) return;

  // 1. Atualiza aviso de domingo e feriado de Anápolis (+20%)
  if (typeof atualizarAvisoDomingo === "function") {
    atualizarAvisoDomingo(dataInput);
  }

  // 2. Verifica se o Floyd pausou a agenda nesta data
  const dataISO = dataEscolhida.includes("/") ? dataEscolhida.split("/").reverse().join("-") : dataEscolhida;
  const pausaAtiva = await verificarPausaData(dataISO);
  if (pausaAtiva) {
    gridHorariosContainer.innerHTML = `<p class="aviso" style="color: #ffd166;">${pausaAtiva.mensagem}</p>`;
    return; // Não deixa marcar horário se o barbeiro estiver de pausa
  }
  horarioSelecionado = null;

  try {
    const resposta = await fetch(`${API_URL}/agendamentos/ocupado/${dataEscolhida}`);
    const dados = await resposta.json();
    const ocupados = dados.horariosOcupados || [];

    gridHorariosContainer.innerHTML = "";

    // 1. Pega o dia de HOJE de forma padronizada (YYYY-MM-DD)
    const agora = new Date();
    const ano = agora.getFullYear();
    const mes = String(agora.getMonth() + 1).padStart(2, "0");
    const dia = String(agora.getDate()).padStart(2, "0");
    const hojePadrao = `${ano}-${mes}-${dia}`;

    // Normaliza a data escolhida para o mesmo padrão YYYY-MM-DD
    const dataEscolhidaPadrao = dataEscolhida.includes("/")
      ? dataEscolhida.split("/").reverse().join("-")
      : dataEscolhida;

    const ehHoje = (dataEscolhidaPadrao === hojePadrao);
    const horaAtual = agora.getHours();
    const minutoAtual = agora.getMinutes();

    // ============================================================
    // 2. CALCULA QUANTOS BLOCOS DE 30 MINUTOS O GRUPO PRECISA
    // ============================================================
    const pessoas = typeof obterDadosPessoas === "function" ? obterDadosPessoas() : [];
    let duracaoTotalGrupo = 0;

    pessoas.forEach(p => {
      const servicosDestaPessoa = todosOsServicos.filter(s => p.servicos && p.servicos.includes(s._id));
      const tempoPessoa = servicosDestaPessoa.reduce((acc, s) => acc + (s.duracao || 30), 0);
      duracaoTotalGrupo += (tempoPessoa || 30);
    });

    // Se ninguém marcou nada ainda, assume o padrão de 30 min (1 bloco)
    if (duracaoTotalGrupo === 0) duracaoTotalGrupo = 30;
    const blocosNecessarios = Math.ceil(duracaoTotalGrupo / 30);

    // ============================================================
    // 3. FUNÇÃO AUXILIAR: SOMA MINUTOS EM UM HORÁRIO
    // ============================================================
    function calcularProximoHorario(horarioStr, minutosParaAdicionar) {
      let [h, m] = horarioStr.split(":").map(Number);
      m += minutosParaAdicionar;
      while (m >= 60) {
        h += 1;
        m -= 60;
      }
      return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    }

    // ============================================================
    // 4. DESENHA OS BOTÕES COM A TRAVA CONSECUTIVA ATIVA
    // ============================================================
    HORARIOS_BARBEARIA.forEach(hora => {
      const botao = document.createElement("button");
      botao.type = "button";
      botao.classList.add("btn-horario");
      botao.innerText = hora;

      // Checa se o horário de início já passou hoje
      const [h, m] = hora.split(":").map(Number);
      const horarioJaPassou = ehHoje && (h < horaAtual || (h === horaAtual && m <= minutoAtual));

      // TRAVA CONSECUTIVA: Checa se TODOS os blocos seguintes estão livres
      let temConflitoNaSequencia = false;
      let motivoConflito = "";

      for (let b = 0; b < blocosNecessarios; b++) {
        const horarioDoBloco = calcularProximoHorario(hora, b * 30);

        // Ultrapassa o encerramento do expediente
        if (!HORARIOS_BARBEARIA.includes(horarioDoBloco)) {
          temConflitoNaSequencia = true;
          motivoConflito = `O atendimento de ${duracaoTotalGrupo} min ultrapassa o horário de fechamento.`;
          break;
        }

        // Bloco já reservado por outro cliente
        if (ocupados.includes(horarioDoBloco)) {
          temConflitoNaSequencia = true;
          motivoConflito = `Tempo insuficiente: o horário das ${horarioDoBloco} já está reservado.`;
          break;
        }
      }

      // Aplica bloqueio ou libera para clique
      if (horarioJaPassou) {
        botao.disabled = true;
        botao.title = "Este horário já passou hoje.";
        botao.style.textDecoration = "line-through";
        botao.style.opacity = "0.35";
        botao.style.cursor = "not-allowed";
      } else if (temConflitoNaSequencia) {
        botao.disabled = true;
        botao.title = motivoConflito;
        botao.style.textDecoration = "line-through";
        botao.style.opacity = "0.35";
        botao.style.cursor = "not-allowed";
      } else {
        botao.addEventListener("click", () => {
          document.querySelectorAll(".btn-horario").forEach(b => b.classList.remove("selecionado"));
          botao.classList.add("selecionado");
          horarioSelecionado = hora;
        });
      }

      gridHorariosContainer.appendChild(botao);
    });

  } catch (erro) {
    gridHorariosContainer.innerHTML = "<p class='aviso'>Erro ao verificar horários.</p>";
  }
});

// -------------------------------------------------------------
// 3. FLUXO DE AGENDAMENTO COM MODAL DE CONFIRMAÇÃO
// -------------------------------------------------------------

// Elementos do Modal de Confirmação
const modalConfirmacao = document.getElementById("modalConfirmacao");
const btnEditar = document.getElementById("btnEditarAgendamento");
const btnConfirmarFinal = document.getElementById("btnConfirmarFinal");

// Guarda os dados validados temporariamente
let payloadPendente = null;

// Quando o cliente clica em confirmar agendamento no formulário
formAgendamento.addEventListener("submit", (evento) => {
  evento.preventDefault();

  // Pega a lista de pessoas do pessoas.js
  const pessoas = obterDadosPessoas();

  // Validação: cada pessoa precisa ter escolhido ao menos 1 serviço
  for(let i = 0; i < pessoas.length; i++) {
    const p = pessoas[i];
    if (!p.servicos || p.servicos.length === 0) {
      mostrarMensagem(`Por favor, selecione ao menos um serviço para: ${p.nome}.`, "erro");
      trocarPessoaAtiva(i);
      return;
    }

    // valida o nome a partir da 2 pessoa
    if (i > 0) {
      const checkNomePessoa = validarNome(p.nome);
      if (!checkNomePessoa.valido) {
        mostrarMensagem(`O nome de ${p.nome} está incorreto: ${checkNomePessoa.motivo}`, "erro");
        trocarPessoaAtiva(i);
        document.getElementById("nome-pessoa-atual").focus();
        return;
      }
    }
  }

  // Validação de horário de início
  if (!horarioSelecionado) {
    mostrarMensagem("Por favor, escolha um horário disponivel", "erro");
    return;
  }

  // Pega os dados preenchidos nos campos
  const nome = document.getElementById("nome").value.trim();
  const telefone = document.getElementById("telefone").value.trim();
  const email = document.getElementById("email").value.trim();
  const observacoes = document.getElementById("observacoes").value.trim();

  // Testa o Nome (proíbe números, símbolos e exige nome + sobrenome)
  const checagemNome = validarNome(nome);
  if (!checagemNome.valido) {
    mostrarMensagem(checagemNome.motivo, "erro");
    document.getElementById("nome").focus();
    return;
  }

  if (pessoas[0]) {
    pessoas[0].nome = nome;
  }

  // Testa o Telefone (exige DDD válido e 10 ou 11 dígitos)
  const checagemTelefone = validarTelefone(telefone);
  if (!checagemTelefone.valido){
    mostrarMensagem(checagemTelefone.motivo, "erro");
    document.getElementById("telefone").focus();
    return;
  }

  // Testa o E-mail (exige @ e domínio válido)
  const checagemEmail = validarEmail(email);
  if (!checagemEmail.valido) {
    mostrarMensagem(checagemEmail.motivo, "erro");
    document.getElementById("email").focus();
    return;
  }

  // Calcula o resumo e os valores de cada pessoa
  let valorTotalGeral = 0;
  let todosIdsServicos = [];
  let htmlResumoPessoa = "";

  pessoas.forEach((p, idx) => {
    const servicosDestaPessoa = todosOsServicos.filter(s => p.servicos.includes(s._id));
    const nomes = servicosDestaPessoa.map(s => s.nome).join(" + ");
    const subtotal = servicosDestaPessoa.reduce((soma, s) => soma + (s.preco || 0), 0);

    valorTotalGeral += subtotal;
    todosIdsServicos.push(...p.servicos);

    htmlResumoPessoa += `
    <div style="margin-bottom: 8px; padding-bottom: 6px; border-bottom: 1px dashed #333;">
      <strong style="color: #e5242d;">${p.nome}:</strong> ${nomes}
      <span style="color: #fff; float: right;">R$ ${subtotal.toFixed(2)}</span>
    </div>  
    `;
  })

  // Monta o payload que será enviado ao backend
  payloadPendente = {
    clienteNome: nome,
    clienteTelefone: telefone,
    clienteEmail: email,
    servicos: todosIdsServicos,
    data: formatarDataBr(dataInput.value),
    horario: horarioSelecionado,
    observacoes: observacoes,
    detalhePessoas: pessoas
  };

  // Preencha todos os dados no resumo do Modal
  document.getElementById("resumoNome").textContent = nome;
  document.getElementById("resumoTelefone").textContent = telefone;
  document.getElementById("resumoEmail").textContent = email || "Não informado";
  document.getElementById("resumoData").textContent = formatarDataBr(dataInput.value);
  document.getElementById("resumoHorario").textContent = horarioSelecionado;

  // Exibe a lista detalhada de cada pessoa dentro do modal
  document.getElementById("resumoServicos").innerHTML = htmlResumoPessoa;

  const calculo = calcularPrecoFinal(valorTotalGeral, dataInput.value);

  if (calculo.ehDomingo) {
    document.getElementById("resumoValor").innerHTML = `
      R$ ${calculo.valorTotal.toFixed(2)} 
      <small style="font-size: 0.75rem; color: #f1c40f; display: block;">(Inclui +20% taxa de domingo)</small>
    `;
  } else {
    document.getElementById("resumoValor").textContent = `R$ ${calculo.valorTotal.toFixed(2)}`;
  }
  // ================================================================

  // Abre o modal de confirmação
  modalConfirmacao.style.display = "flex";
});

// Se o cliente clicar em "Editar / Corrigir"
btnEditar.addEventListener("click", () => {
  modalConfirmacao.style.display = "none";
});

// Se o cliente clicar em "Sim, Tudo Certo!" dentro do Modal
btnConfirmarFinal.addEventListener("click", async () => {
  modalConfirmacao.style.display = "none";
  btnConfirmarFinal.disabled = true;

  try {
    const resposta = await fetch(`${API_URL}/agendamentos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payloadPendente)
    });

    const resultado = await resposta.json();

    if (resposta.status === 201) {
      // Salvar no celular do cliente
      salvarDadosCliente({
        nome: payloadPendente.clienteNome,
        telefone: payloadPendente.clienteTelefone,
        email: payloadPendente.clienteEmail
      })

      // Exibe mensagem de sucesso limpa na tela
      mensagemStatus.innerHTML = `
      <p style="margin-bottom: 8px; font-size: 1.1rem;">
        ✅ <strong>Agendamento de ${payloadPendente.detalhePessoas.length} pessoa(s) confirmado com sucesso para ${payloadPendente.clienteNome} às ${payloadPendente.horario}!</strong>
      </p>
      <p style="font-size: 0.95rem; color: #ccc;">
        Enviamos os comprovantes de confirmação para o seu WhatsApp e E-mail.
      </p>
      `;
      mensagemStatus.className = "mensagem sucesso";
      mensagemStatus.classList.remove("hidden");

      // Limpa os campos para o proximo agendamento
      formAgendamento.reset();
      dataInput.dispatchEvent(new Event("change"));
    } else {
      mostrarMensagem(resultado.mensagem || "Erro ao agendar horário", "erro");
    }  
  } catch (erro) {
    mostrarMensagem("Erro de conexão com o servidor backend.", "erro");
  } finally {
    btnConfirmarFinal.disabled = false;
  }
});

function mostrarMensagem(texto, tipo) {
  const statusEl = document.getElementById("mensagem-status");

  if (!statusEl) {
    alert(texto);
    return;
  }

  // Defina o icone e o texto

  const icone = tipo === "erro" ? "❌" : "✅";
  statusEl.innerHTML = `<p>${icone} <strong>${texto}</strong></p>`;

  // Aplica as class CSS de estilo (vermelhor para erro, verde para sucesso)
  statusEl.className = `mensagem ${tipo}`;
  statusEl.classList.remove("hidden");

  // Rola a tela suavemente para o cliente ver o aviso na hora:
  statusEl.scrollIntoView({ behavior: "smooth", block: "center" });
}

// Verifica se a data selecionada está dentro de algum período de pausa do Floyd
async function verificarPausaData(dataISO) {
  try {
    const res = await fetch(`${API_URL}/bloqueios`);
    const bloqueios = await res.json();
    const avisoBox = document.getElementById("avisoPausaFloyd");
    const textoBox = document.getElementById("textoPausaFloyd");

    for (const b of bloqueios) {
      if (dataISO >= b.dataInicio && dataISO <= b.dataFim) {
        const msg = `Nesse período o Floyd não irá atender (${b.motivo || "motivos pessoais"}). Ele voltará a cortar cabelo no dia <strong>${b.dataRetorno}</strong>.`;
        if (avisoBox && textoBox) {
          textoBox.innerHTML = msg;
          avisoBox.style.display = "flex";
        }
        return { bloqueado: true, mensagem: msg };
      }
    }

    if (avisoBox) avisoBox.style.display = "none";
    return null;
  } catch (e) {
    return null;
  }
}

carregarServicos();
carregarDadosCliente();