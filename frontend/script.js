// Endereço da sua API Backend
const API_URL = window.location.port === "5500" ? "http://localhost:3000" : window.location.origin;
const WHATSAPP_BARBEARIA = "5562993698573";

// Estado do Agendamento e Wizard (4 Telas Estilo Belasis)
let servicosSelecionados = [];
let horarioSelecionado = null;
let profissionalSelecionado = "Floyd";
let todosOsServicos = [];
let etapaAtual = 1;
let fpCalendario = null;

// Horários de funcionamento da Floyd Barbershop (sincronizados com o painel admin)
let HORARIOS_BARBEARIA = [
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
const btnVoltarEtapa = document.getElementById("btnVoltarEtapa");
const btnAvancarWizard = document.getElementById("btnAvancarWizard");
const textoBtnAvancar = document.getElementById("textoBtnAvancar");

aplicarMascaraTelefone(telefoneInput);

// Utilitário: Data de hoje em YYYY-MM-DD
function obterHojeISO() {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, "0");
  const dia = String(agora.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

// =============================================================
// NAVEGAÇÃO ENTRE AS 4 TELAS (FLUXO BELASIS)
// 1. Serviços -> 2. Profissional -> 3. Data/Hora -> 4. Resumo
// =============================================================
function validarEtapa1() {
  const pessoas = typeof obterDadosPessoas === "function" ? obterDadosPessoas() : [];
  for (let i = 0; i < pessoas.length; i++) {
    const p = pessoas[i];
    if (!p.servicos || p.servicos.length === 0) {
      alert(`Selecione ao menos um serviço para: ${p.nome}.`);
      if (typeof trocarPessoaAtiva === "function") trocarPessoaAtiva(i);
      return false;
    }
    if (i > 0 && typeof validarNome === "function") {
      const check = validarNome(p.nome);
      if (!check.valido) {
        alert(`Informe o nome completo de ${p.nome}: ${check.motivo}`);
        if (typeof trocarPessoaAtiva === "function") trocarPessoaAtiva(i);
        const inputAcomp = document.getElementById("nome-pessoa-atual");
        if (inputAcomp) inputAcomp.focus();
        return false;
      }
    }
  }
  return true;
}

function irParaEtapa(novaEtapa) {
  // Validações ao avançar
  if (novaEtapa > 1 && !validarEtapa1()) return;

  if (novaEtapa >= 4 && (!dataInput.value || !horarioSelecionado)) {
    alert("Escolha uma data e um horário disponível para continuar.");
    return;
  }

  etapaAtual = novaEtapa;

  // Alterna visibilidade das telas
  document.querySelectorAll(".wizard-screen").forEach((tela, idx) => {
    if (idx + 1 === etapaAtual) {
      tela.classList.add("ativa");
    } else {
      tela.classList.remove("ativa");
    }
  });

  // Atualiza os indicadores do topo (Stepper)
  document.querySelectorAll(".wizard-stepper .step-pill").forEach((pill) => {
    const stepNum = Number(pill.dataset.step);
    pill.classList.remove("ativo", "concluido");

    if (stepNum === etapaAtual) {
      pill.classList.add("ativo");
      pill.disabled = false;
    } else if (stepNum < etapaAtual) {
      pill.classList.add("concluido");
      pill.disabled = false;
    } else {
      pill.disabled = true;
    }
  });

  // Botão Voltar no topo
  if (btnVoltarEtapa) {
    btnVoltarEtapa.style.visibility = etapaAtual > 1 ? "visible" : "hidden";
  }

  // Ações específicas ao entrar em cada tela
  if (etapaAtual === 3) {
    if (!dataInput.value) {
      const hoje = obterHojeISO();
      dataInput.value = hoje;
      if (fpCalendario) fpCalendario.setDate(hoje, false);
    }
    renderizarCarrosselDatas(dataInput.value);
    dataInput.dispatchEvent(new Event("change"));
  }

  if (etapaAtual === 4) {
    preencherResumoCheckout();
  }

  atualizarBarraResumoSelecao();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

if (btnVoltarEtapa) {
  btnVoltarEtapa.addEventListener("click", () => {
    if (etapaAtual > 1) {
      irParaEtapa(etapaAtual - 1);
    }
  });
}

document.querySelectorAll(".wizard-stepper .step-pill").forEach((pill) => {
  pill.addEventListener("click", () => {
    const destino = Number(pill.dataset.step);
    if (destino < etapaAtual) {
      irParaEtapa(destino);
    }
  });
});

if (btnAvancarWizard) {
  btnAvancarWizard.addEventListener("click", () => {
    if (etapaAtual === 1) {
      irParaEtapa(2);
    } else if (etapaAtual === 2) {
      irParaEtapa(3);
    } else if (etapaAtual === 3) {
      irParaEtapa(4);
    }
  });
}

// Clique no card do profissional (Tela 2 -> Avança para Tela 3)
const cardFloyd = document.getElementById("cardProfissionalFloyd");
if (cardFloyd) {
  cardFloyd.addEventListener("click", () => {
    profissionalSelecionado = "Floyd";
    cardFloyd.classList.add("selecionado");
    setTimeout(() => irParaEtapa(3), 150);
  });
}

// Botão "Editar" no resumo do Checkout (Tela 4 -> Volta para Tela 1)
const btnAlterarCheckout = document.getElementById("btnAlterarServicosCheckout");
if (btnAlterarCheckout) {
  btnAlterarCheckout.addEventListener("click", () => irParaEtapa(1));
}

// =============================================================
// BARRA INFERIOR FIXA E CÁLCULO DE TOTAIS
// =============================================================
function calcularTotaisSelecionados() {
  const pessoas = typeof obterDadosPessoas === "function" ? obterDadosPessoas() : [];
  let totalServicos = 0;
  let tempoTotal = 0;
  let valorSubtotal = 0;

  pessoas.forEach(p => {
    const escolhidos = todosOsServicos.filter(s => p.servicos && p.servicos.includes(s._id));
    totalServicos += escolhidos.length;
    tempoTotal += escolhidos.reduce((acc, s) => acc + (s.duracao || 30), 0);
    valorSubtotal += escolhidos.reduce((acc, s) => acc + (s.preco || 0), 0);
  });

  return { totalServicos, tempoTotal, valorSubtotal };
}

function atualizarBarraResumoSelecao() {
  const barra = document.getElementById("barra-resumo-selecao");
  if (!barra) return;

  const { totalServicos, tempoTotal, valorSubtotal } = calcularTotaisSelecionados();

  // Na etapa 4 o botão de finalizar já está no formulário
  if (totalServicos === 0 || etapaAtual === 4) {
    barra.style.display = "none";
    return;
  }

  barra.style.display = "block";
  const elQtd = document.getElementById("resumo-qtd-servicos");
  const elTempo = document.getElementById("resumo-tempo-estimado");
  const elPreco = document.getElementById("resumo-subtotal-servicos");

  if (elPreco) {
    const calculo = typeof calcularPrecoFinal === "function" && dataInput.value
      ? calcularPrecoFinal(valorSubtotal, dataInput.value)
      : { valorTotal: valorSubtotal };
    elPreco.textContent = `R$ ${calculo.valorTotal.toFixed(2).replace(".", ",")}`;
  }

  if (elTempo) {
    elTempo.textContent = `${tempoTotal} min`;
  }

  if (etapaAtual === 1) {
    if (elQtd) elQtd.textContent = totalServicos === 1 ? "1 serviço selecionado" : `${totalServicos} serviços selecionados`;
    if (textoBtnAvancar) textoBtnAvancar.textContent = "Continuar";
    if (btnAvancarWizard) btnAvancarWizard.disabled = false;
  } else if (etapaAtual === 2) {
    if (elQtd) elQtd.textContent = `Profissional: ${profissionalSelecionado}`;
    if (textoBtnAvancar) textoBtnAvancar.textContent = "Escolher horário";
    if (btnAvancarWizard) btnAvancarWizard.disabled = false;
  } else if (etapaAtual === 3) {
    if (horarioSelecionado && dataInput.value) {
      if (elQtd) elQtd.textContent = `${formatarDataBr(dataInput.value)} às ${horarioSelecionado}`;
      if (textoBtnAvancar) textoBtnAvancar.textContent = "Continuar";
      if (btnAvancarWizard) btnAvancarWizard.disabled = false;
    } else {
      if (elQtd) elQtd.textContent = "Selecione um horário livre";
      if (textoBtnAvancar) textoBtnAvancar.textContent = "Escolha um horário";
      if (btnAvancarWizard) btnAvancarWizard.disabled = true;
    }
  }
}

// Preenche o card de Resumo na Tela 4
function preencherResumoCheckout() {
  const { tempoTotal, valorSubtotal } = calcularTotaisSelecionados();
  const pessoas = typeof obterDadosPessoas === "function" ? obterDadosPessoas() : [];

  const elProf = document.getElementById("checkoutProfissional");
  const elDataHora = document.getElementById("checkoutDataHora");
  const elLista = document.getElementById("checkoutListaServicos");
  const elTempo = document.getElementById("checkoutTempoTotal");
  const elValor = document.getElementById("checkoutValorTotal");
  const elAvisoTaxa = document.getElementById("checkoutAvisoTaxa");

  if (elProf) elProf.textContent = profissionalSelecionado;
  if (elDataHora) elDataHora.textContent = `${formatarDataBr(dataInput.value)} · ${horarioSelecionado || ""}`;
  if (elTempo) elTempo.textContent = `${tempoTotal} min`;

  if (elLista) {
    let html = "";
    pessoas.forEach((p) => {
      const servs = todosOsServicos.filter(s => p.servicos && p.servicos.includes(s._id));
      const nomes = servs.map(s => s.nome).join(" + ");
      const sub = servs.reduce((acc, s) => acc + (s.preco || 0), 0);
      html += `
        <div style="display: flex; justify-content: space-between; font-size: 13px; gap: 10px;">
          <span style="color: var(--text-secondary);"><strong style="color: var(--text-primary); font-weight: 500;">${p.nome}:</strong> ${nomes}</span>
          <span style="font-family: var(--font-mono); color: var(--text-primary); white-space: nowrap;">R$ ${sub.toFixed(2).replace(".", ",")}</span>
        </div>
      `;
    });
    elLista.innerHTML = html;
  }

  const calculo = typeof calcularPrecoFinal === "function"
    ? calcularPrecoFinal(valorSubtotal, dataInput.value)
    : { ehDomingo: false, valorTotal: valorSubtotal };

  if (elValor) {
    elValor.textContent = `R$ ${calculo.valorTotal.toFixed(2).replace(".", ",")}`;
  }
  if (elAvisoTaxa) {
    elAvisoTaxa.style.display = calculo.ehDomingo ? "block" : "none";
  }
}

// =============================================================
// CALENDÁRIO FLATPICKR + CARROSSEL HORIZONTAL DE DIAS (TELA 3)
// =============================================================
fpCalendario = flatpickr(dataInput, {
  locale: "pt",
  dateFormat: "Y-m-d",
  altInput: true,
  altFormat: "d/m/Y",
  minDate: "today",
  disableMobile: true,
  placeholder: "Outra data",

  onReady: function(selectedDates, dateStr, instance) {
    if (instance.altInput) {
      instance.altInput.placeholder = "Outra data";
      instance.altInput.style.setProperty("background-image", "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%23888888' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='3' y='4' width='18' height='18' rx='2' ry='2'%3E%3C/rect%3E%3Cline x1='16' y1='2' x2='16' y2='6'%3E%3C/line%3E%3Cline x1='8' y1='2' x2='8' y2='6'%3E%3C/line%3E%3Cline x1='3' y1='10' x2='21' y2='10'%3E%3C/line%3E%3C/svg%3E\")", "important");
      instance.altInput.style.setProperty("background-repeat", "no-repeat", "important");
      instance.altInput.style.setProperty("background-position", "calc(100% - 10px) center", "important");
      instance.altInput.style.setProperty("background-size", "14px 14px", "important");
    }
  },

  onChange: function(selectedDates, dateStr) {
    dataInput.value = dateStr;
    renderizarCarrosselDatas(dateStr);
    dataInput.dispatchEvent(new Event("change"));
  }
});

function renderizarCarrosselDatas(dataSelecionadaISO) {
  const container = document.getElementById("carrossel-datas");
  const labelMes = document.getElementById("labelMesAnoAgenda");
  if (!container) return;

  const diasSemana = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  const mesesCurtos = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
  const mesesLongos = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

  const hoje = new Date();
  hoje.setHours(12, 0, 0, 0);

  if (labelMes) {
    const dRef = dataSelecionadaISO ? new Date(dataSelecionadaISO + "T12:00:00") : hoje;
    labelMes.textContent = `${mesesLongos[dRef.getMonth()]} ${dRef.getFullYear()}`;
  }

  container.innerHTML = "";

  for (let i = 0; i < 14; i++) {
    const d = new Date(hoje.getTime() + i * 86400000);
    const ano = d.getFullYear();
    const mes = String(d.getMonth() + 1).padStart(2, "0");
    const dia = String(d.getDate()).padStart(2, "0");
    const iso = `${ano}-${mes}-${dia}`;

    const btnDia = document.createElement("button");
    btnDia.type = "button";
    btnDia.className = `card-dia-agenda ${iso === dataSelecionadaISO ? "selecionado" : ""}`;

    const nomeDia = i === 0 ? "Hoje" : diasSemana[d.getDay()];

    btnDia.innerHTML = `
      <span class="dia-semana-curto">${nomeDia}</span>
      <span class="dia-numero">${dia}</span>
      <span class="dia-mes-curto">${mesesCurtos[d.getMonth()]}</span>
    `;

    btnDia.addEventListener("click", () => {
      dataInput.value = iso;
      if (fpCalendario) fpCalendario.setDate(iso, false);
      renderizarCarrosselDatas(iso);
      dataInput.dispatchEvent(new Event("change"));
    });

    container.appendChild(btnDia);
  }
}

// =============================================================
// 1. CARREGAR SERVIÇOS, BUSCA E FILTRO DE CATEGORIA (TELA 1)
// =============================================================
function inicializarFiltrosEBusca() {
  const botoesFiltro = document.querySelectorAll("#filtros-categorias-servicos .btn-filtro-cat");
  const inputBusca = document.getElementById("inputBuscaServico");

  function aplicarFiltrosCombinados() {
    const btnAtivo = document.querySelector("#filtros-categorias-servicos .btn-filtro-cat.ativo");
    const filtroCat = btnAtivo ? btnAtivo.dataset.cat : "todos";
    const termo = (inputBusca ? inputBusca.value : "").trim().toLowerCase();

    document.querySelectorAll(".card-servico").forEach(card => {
      const catCard = card.dataset.categoria || "cabelo";
      const textoCard = (card.dataset.nome || "").toLowerCase();

      let passaCat = false;
      if (filtroCat === "todos") passaCat = true;
      else if (filtroCat === "quimica-estetica") passaCat = (catCard === "quimica" || catCard === "estetica");
      else passaCat = (catCard === filtroCat);

      const passaBusca = !termo || textoCard.includes(termo);

      if (passaCat && passaBusca) {
        card.classList.remove("oculto-filtro");
      } else {
        card.classList.add("oculto-filtro");
      }
    });
  }

  botoesFiltro.forEach(btn => {
    btn.addEventListener("click", () => {
      botoesFiltro.forEach(b => b.classList.remove("ativo"));
      btn.classList.add("ativo");
      aplicarFiltrosCombinados();
    });
  });

  if (inputBusca) {
    inputBusca.addEventListener("input", aplicarFiltrosCombinados);
  }
}

async function carregarServicos() {
  try {
    const resposta = await fetch(`${API_URL}/servicos`, { cache: "no-store" });
    const servicos = await resposta.json();
  
    todosOsServicos = servicos;
    listaServicosContainer.innerHTML = "";

    servicos.forEach(servico => {
      const card = document.createElement("div");
      card.classList.add("card-servico");
      card.dataset.id = servico._id;
      card.dataset.categoria = (servico.categoria || "cabelo").toLowerCase();
      card.dataset.nome = `${servico.nome} ${servico.descricao || ""}`;

      const duracaoMin = servico.duracao || servico.duracaoServico || 30;
      const precoFormatado = Number(servico.preco || 0).toFixed(2).replace(".", ",");

      card.innerHTML = `
        <div class="card-servico-esq">
          <h3>${servico.nome}</h3>
          <p>${servico.descricao || "Atendimento especializado com acabamento fino."}</p>
          <div class="card-servico-meta">
            <span class="preco">R$ ${precoFormatado}</span>
            <span class="duracao-servico">${duracaoMin} min</span>
          </div>
        </div>
        <div class="btn-selecionar-servico">
          <span class="txt-sel-servico">Selecionar</span>
        </div>
      `;

      card.addEventListener("click", () => {
        const id = servico._id;
        alternarServicoPessoaAtiva(id);
        atualizarSelecaoVisualServicos();
        atualizarTextosBotoesServico();
        atualizarBarraResumoSelecao();
      });

      listaServicosContainer.appendChild(card);
    });

    if (typeof atualizarSelecaoVisualServicos === "function") {
      atualizarSelecaoVisualServicos();
    }
    atualizarTextosBotoesServico();
    atualizarBarraResumoSelecao();
    inicializarFiltrosEBusca();
  } catch (erro) {
    listaServicosContainer.innerHTML = `<p class="aviso">Não foi possível carregar os serviços.</p>`;
  }
}

function atualizarTextosBotoesServico() {
  document.querySelectorAll(".card-servico").forEach(card => {
    const spanTxt = card.querySelector(".txt-sel-servico");
    if (!spanTxt) return;
    if (card.classList.contains("selecionado")) {
      spanTxt.textContent = "Selecionado ✓";
    } else {
      spanTxt.textContent = "Selecionar";
    }
  });
}

// ========================================================
// 2. SELEÇÃO DE DATA E HORÁRIOS (TELA 3)
// ========================================================
dataInput.addEventListener("change", async () => {
  const dataEscolhida = dataInput.value;
  if (!dataEscolhida) return;

  if (typeof atualizarAvisoDomingo === "function") {
    atualizarAvisoDomingo(dataInput);
  }

  horarioSelecionado = null;
  atualizarBarraResumoSelecao();

  const dataISO = dataEscolhida.includes("/") ? dataEscolhida.split("/").reverse().join("-") : dataEscolhida;
  const pausaAtiva = await verificarPausaData(dataISO);
  if (pausaAtiva) {
    gridHorariosContainer.innerHTML = `<p class="aviso" style="color: #fbbf24;">${pausaAtiva.mensagem}</p>`;
    return;
  }

  try {
    const resposta = await fetch(`${API_URL}/agendamentos/ocupado/${dataEscolhida}`, { cache: "no-store" });
    const dados = await resposta.json();
    const ocupados = dados.horariosOcupados || [];
    if (Array.isArray(dados.horariosAtivos) && dados.horariosAtivos.length > 0) {
      HORARIOS_BARBEARIA = dados.horariosAtivos;
    }

    gridHorariosContainer.innerHTML = "";

    const agora = new Date();
    const hojePadrao = obterHojeISO();

    const dataEscolhidaPadrao = dataEscolhida.includes("/")
      ? dataEscolhida.split("/").reverse().join("-")
      : dataEscolhida;

    const ehHoje = (dataEscolhidaPadrao === hojePadrao);
    const horaAtual = agora.getHours();
    const minutoAtual = agora.getMinutes();

    const pessoas = typeof obterDadosPessoas === "function" ? obterDadosPessoas() : [];
    let duracaoTotalGrupo = 0;

    pessoas.forEach(p => {
      const servicosDestaPessoa = todosOsServicos.filter(s => p.servicos && p.servicos.includes(s._id));
      const tempoPessoa = servicosDestaPessoa.reduce((acc, s) => acc + (s.duracao || 30), 0);
      duracaoTotalGrupo += (tempoPessoa || 30);
    });

    if (duracaoTotalGrupo === 0) duracaoTotalGrupo = 30;
    const blocosNecessarios = Math.ceil(duracaoTotalGrupo / 30);

    const badgeDur = document.getElementById("badgeDuracaoNecessaria");
    if (badgeDur) badgeDur.textContent = `Duração: ${duracaoTotalGrupo} min`;

    function calcularProximoHorario(horarioStr, minutosParaAdicionar) {
      let [h, m] = horarioStr.split(":").map(Number);
      m += minutosParaAdicionar;
      while (m >= 60) {
        h += 1;
        m -= 60;
      }
      return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    }

    let periodoAtual = "";

    HORARIOS_BARBEARIA.forEach(hora => {
      const [h, m] = hora.split(":").map(Number);

      // Agrupamento visual por período (Manhã, Tarde, Noite) estilo Belasis
      const novoPeriodo = h < 12 ? "Manhã" : (h < 18 ? "Tarde" : "Noite");
      if (novoPeriodo !== periodoAtual) {
        periodoAtual = novoPeriodo;
        const tituloPeriodo = document.createElement("div");
        tituloPeriodo.className = "periodo-titulo";
        tituloPeriodo.textContent = periodoAtual;
        gridHorariosContainer.appendChild(tituloPeriodo);
      }

      const botao = document.createElement("button");
      botao.type = "button";
      botao.classList.add("btn-horario");
      botao.innerText = hora;

      const horarioJaPassou = ehHoje && (h < horaAtual || (h === horaAtual && m <= minutoAtual));

      let temConflitoNaSequencia = false;
      let motivoConflito = "";

      for (let b = 0; b < blocosNecessarios; b++) {
        const horarioDoBloco = calcularProximoHorario(hora, b * 30);

        if (!HORARIOS_BARBEARIA.includes(horarioDoBloco)) {
          temConflitoNaSequencia = true;
          motivoConflito = `O atendimento de ${duracaoTotalGrupo} min ultrapassa o fechamento.`;
          break;
        }

        if (ocupados.includes(horarioDoBloco)) {
          temConflitoNaSequencia = true;
          motivoConflito = `Horário das ${horarioDoBloco} já reservado.`;
          break;
        }
      }

      if (horarioJaPassou) {
        botao.disabled = true;
        botao.classList.add("passado");
        botao.title = "Este horário já passou hoje.";
      } else if (temConflitoNaSequencia) {
        botao.disabled = true;
        botao.title = motivoConflito;
      } else {
        botao.addEventListener("click", () => {
          document.querySelectorAll(".btn-horario").forEach(b => b.classList.remove("selecionado"));
          botao.classList.add("selecionado");
          horarioSelecionado = hora;
          atualizarBarraResumoSelecao();
        });
      }

      gridHorariosContainer.appendChild(botao);
    });

  } catch (erro) {
    gridHorariosContainer.innerHTML = "<p class='aviso'>Erro ao verificar horários.</p>";
  }
});

// =============================================================
// 3. FINALIZAÇÃO DO AGENDAMENTO (TELA 4)
// =============================================================
const modalConfirmacao = document.getElementById("modalConfirmacao");
const btnEditar = document.getElementById("btnEditarAgendamento");
const btnConfirmarFinal = document.getElementById("btnConfirmarFinal");

let payloadPendente = null;

formAgendamento.addEventListener("submit", (evento) => {
  evento.preventDefault();

  const pessoas = obterDadosPessoas();

  if (!validarEtapa1()) return;

  if (!horarioSelecionado) {
    mostrarMensagem("Escolha um horário disponível.", "erro");
    irParaEtapa(3);
    return;
  }

  const nome = document.getElementById("nome").value.trim();
  const telefone = document.getElementById("telefone").value.trim();
  const email = document.getElementById("email").value.trim();
  const observacoes = document.getElementById("observacoes").value.trim();

  const checagemNome = validarNome(nome);
  if (!checagemNome.valido) {
    mostrarMensagem(checagemNome.motivo, "erro");
    document.getElementById("nome").focus();
    return;
  }

  if (pessoas[0]) {
    pessoas[0].nome = nome;
  }

  const checagemTelefone = validarTelefone(telefone);
  if (!checagemTelefone.valido) {
    mostrarMensagem(checagemTelefone.motivo, "erro");
    document.getElementById("telefone").focus();
    return;
  }

  const checagemEmail = validarEmail(email);
  if (!checagemEmail.valido) {
    mostrarMensagem(checagemEmail.motivo, "erro");
    document.getElementById("email").focus();
    return;
  }

  let valorTotalGeral = 0;
  let todosIdsServicos = [];
  let htmlResumoPessoa = "";

  pessoas.forEach((p) => {
    const servicosDestaPessoa = todosOsServicos.filter(s => p.servicos.includes(s._id));
    const nomes = servicosDestaPessoa.map(s => s.nome).join(" + ");
    const subtotal = servicosDestaPessoa.reduce((soma, s) => soma + (s.preco || 0), 0);

    valorTotalGeral += subtotal;
    todosIdsServicos.push(...p.servicos);

    htmlResumoPessoa += `
    <div style="margin-bottom: 4px; display: flex; justify-content: space-between; gap: 10px; font-size: 12px;">
      <span style="color: #888;"><strong style="color: #ededed; font-weight: 500;">${p.nome}:</strong> ${nomes}</span>
      <span style="color: #ededed; font-family: var(--font-mono); white-space: nowrap;">R$ ${subtotal.toFixed(2).replace(".", ",")}</span>
    </div>  
    `;
  });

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

  document.getElementById("resumoNome").textContent = nome;
  document.getElementById("resumoTelefone").textContent = telefone;
  document.getElementById("resumoEmail").textContent = email || "Não informado";
  document.getElementById("resumoData").textContent = formatarDataBr(dataInput.value);
  document.getElementById("resumoHorario").textContent = horarioSelecionado;
  document.getElementById("resumoServicos").innerHTML = htmlResumoPessoa;

  const calculo = calcularPrecoFinal(valorTotalGeral, dataInput.value);

  if (calculo.ehDomingo) {
    document.getElementById("resumoValor").innerHTML = `
      R$ ${calculo.valorTotal.toFixed(2).replace(".", ",")} 
      <small style="font-size: 11px; color: #f59e0b; display: block; font-family: var(--font-sans); font-weight: 400;">(+20% domingo/feriado)</small>
    `;
  } else {
    document.getElementById("resumoValor").textContent = `R$ ${calculo.valorTotal.toFixed(2).replace(".", ",")}`;
  }

  modalConfirmacao.style.display = "flex";
});

btnEditar.addEventListener("click", () => {
  modalConfirmacao.style.display = "none";
});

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
      salvarDadosCliente({
        nome: payloadPendente.clienteNome,
        telefone: payloadPendente.clienteTelefone,
        email: payloadPendente.clienteEmail
      });

      mensagemStatus.innerHTML = `
      <p style="margin-bottom: 4px; font-weight: 600; color: #ededed;">
        Agendamento confirmado para ${payloadPendente.clienteNome} em ${payloadPendente.data} às ${payloadPendente.horario}.
      </p>
      <p style="font-size: 12px; color: #888;">
        Enviamos o comprovante de agendamento para o seu WhatsApp e e-mail.
      </p>
      `;
      mensagemStatus.className = "mensagem sucesso";
      mensagemStatus.classList.remove("hidden");
      mensagemStatus.scrollIntoView({ behavior: "smooth", block: "center" });
    } else {
      mostrarMensagem(resultado.mensagem || "Erro ao agendar horário.", "erro");
    }  
  } catch (erro) {
    mostrarMensagem("Erro de conexão com o servidor.", "erro");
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

  statusEl.innerHTML = `<p>${texto}</p>`;
  statusEl.className = `mensagem ${tipo}`;
  statusEl.classList.remove("hidden");
  statusEl.scrollIntoView({ behavior: "smooth", block: "center" });
}

async function verificarPausaData(dataISO) {
  try {
    const res = await fetch(`${API_URL}/bloqueios`, { cache: "no-store" });
    const bloqueios = await res.json();
    const avisoBox = document.getElementById("avisoPausaFloyd");
    const textoBox = document.getElementById("textoPausaFloyd");

    for (const b of bloqueios) {
      if (dataISO >= b.dataInicio && dataISO <= b.dataFim) {
        const msg = `Agenda pausada neste período (${b.motivo || "motivos pessoais"}). Retorno em <strong>${b.dataRetorno}</strong>.`;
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

async function carregarHorariosFuncionamento() {
  try {
    const res = await fetch(`${API_URL}/configuracoes/horarios`, { cache: "no-store" });
    const dados = await res.json();
    if (Array.isArray(dados.horariosAtivos) && dados.horariosAtivos.length > 0) {
      HORARIOS_BARBEARIA = dados.horariosAtivos;
    }
  } catch (_) {}
}

// Atualiza automaticamente catálogo e grade quando o cliente volta para a aba do site
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    carregarServicos();
    carregarHorariosFuncionamento();
    if (etapaAtual === 3 && dataInput && dataInput.value) {
      dataInput.dispatchEvent(new Event("change"));
    }
  }
});

carregarHorariosFuncionamento();
carregarServicos();
carregarDadosCliente();
