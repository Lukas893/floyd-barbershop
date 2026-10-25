const API_URL = window.location.origin;

let todosAgendamentos = [];
let statusFiltroAtual = "todos";
let idsAgendamentosConhecidos = null;
let audioCtx = null;

function escaparHtml(valor) {
  return String(valor ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function obterTokenAdmin() {
  return sessionStorage.getItem("floyd_token") || "";
}

function obterHojeLocalISO() {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, "0");
  const dia = String(agora.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

function normalizarDataISO(dataStr) {
  if (!dataStr) return "";
  const limpa = String(dataStr).trim();
  if (limpa.includes("/")) {
    const [d, m, a] = limpa.split("/");
    return `${a}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }
  return limpa;
}

function formatarDataExibicao(dataStr) {
  if (!dataStr) return "-";
  const limpa = String(dataStr).trim();
  if (limpa.includes("-")) {
    const [a, m, d] = limpa.split("-");
    return `${d}/${m}/${a}`;
  }
  return limpa;
}

function converterParaTimestampAdmin(dataStr, horarioStr = "00:00") {
  const iso = normalizarDataISO(dataStr);
  if (!iso) return 0;
  const [ano, mes, dia] = iso.split("-").map(Number);
  const [h, m] = String(horarioStr || "00:00").split(":").map(Number);
  return new Date(ano, (mes || 1) - 1, dia || 1, h || 0, m || 0).getTime();
}

function formatarLinkWhatsApp(telefone) {
  let digitos = String(telefone || "").replace(/\D/g, "");
  if (digitos && !digitos.startsWith("55")) {
    digitos = "55" + digitos;
  }
  return `https://wa.me/${digitos}`;
}

// ========================================================
// SOM DE NOTIFICAÇÃO (Web Audio API nativa - Sem arquivos externos)
// ========================================================
function desbloquearAudioAdmin() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume();
  }
}

window.addEventListener("click", desbloquearAudioAdmin, { once: true });

function tocarSomNotificacao() {
  try {
    desbloquearAudioAdmin();
    if (!audioCtx) return;

    const agora = audioCtx.currentTime;

    // Primeiro bip (880 Hz)
    const osc1 = audioCtx.createOscillator();
    const gain1 = audioCtx.createGain();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(880, agora);
    gain1.gain.setValueAtTime(0.2, agora);
    gain1.gain.exponentialRampToValueAtTime(0.001, agora + 0.25);
    osc1.connect(gain1);
    gain1.connect(audioCtx.destination);
    osc1.start(agora);
    osc1.stop(agora + 0.25);

    // Segundo bip agudo harmônico (1320 Hz)
    const osc2 = audioCtx.createOscillator();
    const gain2 = audioCtx.createGain();
    osc2.type = "sine";
    osc2.frequency.setValueAtTime(1320, agora + 0.15);
    gain2.gain.setValueAtTime(0.2, agora + 0.15);
    gain2.gain.exponentialRampToValueAtTime(0.001, agora + 0.45);
    osc2.connect(gain2);
    gain2.connect(audioCtx.destination);
    osc2.start(agora + 0.15);
    osc2.stop(agora + 0.45);
  } catch (e) {
    console.log("Aviso de áudio:", e);
  }
}

// Verifica domingo ou feriado de Anápolis no Admin
function verificarTaxaDataAdmin(dataStr) {
  if (!dataStr) return false;
  let ano, mes, dia;
  if (dataStr.includes("/")) {
    [dia, mes, ano] = dataStr.split("/").map(Number);
  } else {
    [ano, mes, dia] = dataStr.split("-").map(Number);
  }
  const d = new Date(ano, mes - 1, dia, 12, 0, 0);
  if (d.getDay() === 0) return true;

  const FERIADOS = ["01/01", "21/04", "01/05", "26/07", "31/07", "07/09", "12/10", "02/11", "15/11", "20/11", "25/12"];
  const diaMes = `${String(dia).padStart(2, "0")}/${String(mes).padStart(2, "0")}`;
  return FERIADOS.includes(diaMes);
}

// ========================================================
// CONTROLE DE ACESSO COM SENHA E SESSÃO ASSINADA (ADMIN)
// ========================================================
const modalLogin = document.getElementById("modalLoginAdmin");
const formLogin = document.getElementById("formLoginAdmin");
const inputSenha = document.getElementById("senhaAdmin");
const erroLogin = document.getElementById("erroLogin");
const btnSair = document.getElementById("btnSairAdmin");

function forcarLogoutAdmin(mensagem = "") {
  sessionStorage.removeItem("floyd_admin_auth");
  sessionStorage.removeItem("floyd_token");
  const painelHeader = document.getElementById("painelHeader");
  const painelConteudo = document.getElementById("painelConteudo");
  if (modalLogin) modalLogin.style.display = "flex";
  if (painelHeader) painelHeader.style.display = "none";
  if (painelConteudo) painelConteudo.style.display = "none";
  if (erroLogin && mensagem) erroLogin.textContent = "❌ " + mensagem;
  if (inputSenha) inputSenha.focus();
}

function verificarAutenticacao() {
  const autorizado = sessionStorage.getItem("floyd_admin_auth") === "true" && Boolean(obterTokenAdmin());
  const painelHeader = document.getElementById("painelHeader");
  const painelConteudo = document.getElementById("painelConteudo");

  if (autorizado) {
    if (modalLogin) modalLogin.style.display = "none";
    if (painelHeader) painelHeader.style.display = "block";
    if (painelConteudo) painelConteudo.style.display = "block";
    carregarPainel();
  } else {
    forcarLogoutAdmin();
  }
}

if (formLogin) {
  formLogin.addEventListener("submit", async (e) => {
    e.preventDefault();
    erroLogin.textContent = "";

    const senha = inputSenha.value.trim();

    try {
      const resposta = await fetch(`${API_URL}/floyd-api/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senha })
      });

      const dados = await resposta.json();

      if (resposta.ok) {
        sessionStorage.setItem("floyd_admin_auth", "true");
        sessionStorage.setItem("floyd_token", dados.token || senha);
        modalLogin.style.display = "none";
        const painelHeader = document.getElementById("painelHeader");
        const painelConteudo = document.getElementById("painelConteudo");
        if (painelHeader) painelHeader.style.display = "block";
        if (painelConteudo) painelConteudo.style.display = "block";
        inputSenha.value = "";
        carregarPainel();
      } else {
        erroLogin.textContent = "❌ " + (dados.mensagem || dados.erro || "Senha incorreta.");
        inputSenha.value = "";
        inputSenha.focus();
      }
    } catch (err) {
      erroLogin.textContent = "❌ Erro ao conectar com o servidor.";
    }
  });
}

if (btnSair) {
  btnSair.addEventListener("click", () => {
    forcarLogoutAdmin();
    window.location.reload();
  });
}

const listaContainer = document.getElementById("lista-agendamentos");
const filtroData = document.getElementById("filtroData");
const btnVerTodos = document.getElementById("btnVerTodos");
const btnRecarregar = document.getElementById("btnRecarregar");

const hoje = obterHojeLocalISO();
if (filtroData) filtroData.value = hoje;

// 1. CARREGA TODOS OS AGENDAMENTOS DO BACKEND
async function carregarPainel() {
  if (listaContainer) listaContainer.innerHTML = `<p class="loading">Carregando agendamentos...</p>`;
  await carregarPainelSilencioso();
}

async function carregarPainelSilencioso() {
  try {
    const token = obterTokenAdmin();
    if (!token) {
      forcarLogoutAdmin();
      return;
    }

    const resposta = await fetch(`${API_URL}/agendamentos`, {
      headers: {
        "Content-Type": "application/json",
        "x-admin-token": token
      }
    });

    if (resposta.status === 401) {
      forcarLogoutAdmin("Sessão expirada. Digite a senha novamente.");
      return;
    }

    if (!resposta.ok) {
      throw new Error("Falha ao buscar agendamentos");
    }

    const novosDados = await resposta.json();
    if (!Array.isArray(novosDados)) return;

    // Detecta se entrou algum agendamento com ID novo para tocar o som
    const novosIds = new Set(novosDados.map(item => item._id));
    if (idsAgendamentosConhecidos !== null) {
      let entrouNovo = false;
      novosIds.forEach(id => {
        if (!idsAgendamentosConhecidos.has(id)) entrouNovo = true;
      });
      if (entrouNovo) {
        tocarSomNotificacao();
      }
    }
    idsAgendamentosConhecidos = novosIds;
    todosAgendamentos = novosDados;

    atualizarDashboard();
    checarStatusWhatsApp();
    carregarTabelaServicos();
  } catch (erro) {
    console.error("Erro ao carregar agendamentos:", erro);
    if (listaContainer && todosAgendamentos.length === 0) {
      listaContainer.innerHTML = `<p class="aviso">Erro ao conectar com o backend.</p>`;
    }
  }
}

// 2. FILTRA OS DADOS E RENDERIZA NA TELA
function atualizarDashboard() {
  const dataSelecionada = filtroData ? filtroData.value : "";
  const rotuloFaturamento = document.querySelector(".kpi-card.faturamento .kpi-rotulo");

  let filtrados = [...todosAgendamentos];

  if (dataSelecionada) {
    const [ano, mes, dia] = dataSelecionada.split("-");
    const dataBR = `${dia}/${mes}/${ano}`;

    filtrados = filtrados.filter(ag => {
      const dataAg = ag.data?.trim();
      return dataAg === dataSelecionada || dataAg === dataBR;
    });

    if (rotuloFaturamento) {
      rotuloFaturamento.textContent = `Previsão (${dia}/${mes})`;
    }
  } else {
    if (rotuloFaturamento) {
      rotuloFaturamento.textContent = "Faturamento Total (Geral)";
    }
  }

  // Ordena cronologicamente por data e horário
  filtrados.sort((a, b) => {
    return converterParaTimestampAdmin(a.data, a.horario) - converterParaTimestampAdmin(b.data, b.horario);
  });

  calcularMetricas(filtrados);

  let paraExibir = filtrados;
  if (statusFiltroAtual !== "todos") {
    paraExibir = filtrados.filter(ag => (ag.status || "pendente") === statusFiltroAtual);
  }

  renderizarCards(paraExibir);
  renderizarGrafico();
}

// 3. CALCULA MÉTRICAS E CONTADORES
function calcularMetricas(lista) {
  let faturamento = 0;
  let concluidos = 0;
  let cancelados = 0;
  let pendentes = 0;
  let confirmados = 0;

  lista.forEach(ag => {
    const status = ag.status || "pendente";
    let valorTotal = ag.servicos?.reduce((soma, s) => soma + (s.preco || 0), 0) || 0;
    if (verificarTaxaDataAdmin(ag.data)) {
      valorTotal = valorTotal * 1.20;
    }
    if (status !== "cancelado") {
      faturamento += valorTotal;
    }

    if (status === "concluido") concluidos++;
    if (status === "cancelado") cancelados++;
    if (status === "pendente") pendentes++;
    if (status === "confirmado") confirmados++;
  });

  const elTotal = document.getElementById("kpiTotal");
  const elFat = document.getElementById("kpiFaturamento");
  const elConc = document.getElementById("kpiConcluidos");
  const elCanc = document.getElementById("kpiCancelados");

  if (elTotal) elTotal.textContent = lista.length;
  if (elFat) elFat.textContent = `R$ ${faturamento.toFixed(2).replace(".", ",")}`;
  if (elConc) elConc.textContent = concluidos;
  if (elCanc) elCanc.textContent = cancelados;

  const cTodos = document.getElementById("cont-todos");
  const cPend = document.getElementById("cont-pendente");
  const cConf = document.getElementById("cont-confirmado");
  const cConc = document.getElementById("cont-concluido");
  const cCanc = document.getElementById("cont-cancelado");

  if (cTodos) cTodos.textContent = lista.length;
  if (cPend) cPend.textContent = pendentes;
  if (cConf) cConf.textContent = confirmados;
  if (cConc) cConc.textContent = concluidos;
  if (cCanc) cCanc.textContent = cancelados;
}

// 4. DESENHA OS CARDS NA TELA
function renderizarCards(agendamentos) {
  if (!listaContainer) return;

  if (agendamentos.length === 0) {
    listaContainer.innerHTML = `<p class="aviso">Nenhum agendamento encontrado para este filtro.</p>`;
    return;
  }

  listaContainer.innerHTML = "";

  agendamentos.forEach(ag => {
    const status = ag.status || "pendente";
    const somaBase = ag.servicos?.reduce((soma, s) => soma + (s.preco || 0), 0) || 0;
    const temTaxa = verificarTaxaDataAdmin(ag.data);
    const valorTotal = temTaxa ? (somaBase * 1.20) : somaBase;
    const nomesServicos = ag.servicos?.map(s => escaparHtml(s.nome)).join(" + ") || "Serviços da Barbearia";

    const telLimpo = String(ag.clienteTelefone || "").replace(/\D/g, "");
    const historicoCliente = todosAgendamentos.filter(item => {
      const itemTel = String(item.clienteTelefone || "").replace(/\D/g, "");
      return telLimpo && itemTel === telLimpo;
    });
    const totalVezes = historicoCliente.length || 1;
    const totalCancelados = historicoCliente.filter(item => item.status === "cancelado").length;

    let tagCrm = "";
    if (totalCancelados >= 2) {
      tagCrm = `<span class="admin-crm-tag atencao">⚠️ Já cancelou ${totalCancelados}x</span>`;
    } else if (totalVezes >= 3) {
      tagCrm = `<span class="admin-crm-tag fiel">⭐ Cliente Fiel (${totalVezes} agendamentos)</span>`;
    } else {
      tagCrm = `<span class="admin-crm-tag novo">👤 Novo Cliente (${totalVezes}º agendamento)</span>`;
    }

    // Detalhamento por pessoa caso tenha múltiplos clientes no mesmo agendamento
    const listaPessoas = ag.detalhesPessoas || ag.detalhePessoas || [];
    let htmlServicos = `<strong>✂️ Serviços:</strong> ${nomesServicos}`;
    if (Array.isArray(listaPessoas) && listaPessoas.length > 1) {
      const itensPessoas = listaPessoas.map((p, idx) => {
        const nomeP = escaparHtml(p.nome || `Cliente ${idx + 1}`);
        const servsPessoa = (p.servicos || []).map(idServ => {
          const idStr = String(idServ?._id || idServ);
          const encontrado = (ag.servicos || []).find(s => String(s._id) === idStr);
          return encontrado ? escaparHtml(encontrado.nome) : null;
        }).filter(Boolean).join(" + ");
        return `<div style="margin-top: 4px; color: var(--text-primary);"><span style="color: var(--crimson); font-weight: 600;">• ${nomeP}:</span> ${servsPessoa || nomesServicos}</div>`;
      }).join("");
      htmlServicos = `<strong>✂️ Atendimento para ${listaPessoas.length} pessoas:</strong>${itensPessoas}`;
    }

    const card = document.createElement("div");
    card.className = `admin-card status-${escaparHtml(status)}`;
    card.innerHTML = `
      <div class="admin-card-header">
        <div>
          <span class="admin-horario-badge">⏰ ${escaparHtml(ag.horario)}</span>
          <span style="color: #888; font-size: 0.9rem; margin-left: 10px;">📅 ${escaparHtml(formatarDataExibicao(ag.data))}</span>
        </div>
        <span class="badge-status ${escaparHtml(status)}">${escaparHtml(status)}</span>
      </div>

      <div class="admin-cliente-info">
        <h3>${escaparHtml(ag.clienteNome)}</h3>
        <p style="color: #aaa; font-size: 0.85rem; margin: 2px 0;">📱 ${escaparHtml(ag.clienteTelefone)} | ✉️ ${escaparHtml(ag.clienteEmail || "Sem e-mail")}</p>
        ${tagCrm}
        ${ag.observacoes ? `<p style="color: #e5242d; font-size: 0.85rem; margin-top: 6px;">📝 Obs: ${escaparHtml(ag.observacoes)}</p>` : ""}
      </div>

      <div class="admin-servicos-lista">
        ${htmlServicos}
      </div>

      <div class="admin-card-rodape">
        <span style="font-size: 1.1rem; font-weight: 700; color: #fff;">
          Total: <span style="color: #e5242d;">R$ ${valorTotal.toFixed(2).replace(".", ",")}</span>
          ${temTaxa ? '<small style="color: #f1c40f; font-size: 0.75rem; display: block; margin-top: 2px;">(+20% Domingo/Feriado)</small>' : ''}
        </span>

        <div class="admin-acoes-botoes">
          <a href="${formatarLinkWhatsApp(ag.clienteTelefone)}" target="_blank" rel="noopener noreferrer" class="btn-acao whatsapp" title="Conversar no WhatsApp">
            💬 WhatsApp
          </a>

        ${status === "pendente" ? `
          <button type="button" onclick="alterarStatus('${escaparHtml(ag._id)}', 'confirmado')" class="btn-acao confirmar">✅ Confirmar</button>
          <button type="button" onclick="alterarStatus('${escaparHtml(ag._id)}', 'cancelado')" class="btn-acao cancelar">❌ Recusar</button>
        ` : ""}

        ${status === "confirmado" ? `
          <button type="button" onclick="alterarStatus('${escaparHtml(ag._id)}', 'concluido')" class="btn-acao concluir">✂️ Concluir</button>
          <button type="button" onclick="alterarStatus('${escaparHtml(ag._id)}', 'cancelado')" class="btn-acao cancelar">❌ Cancelar</button>
        ` : ""}

        ${status === "concluido" ? `
          <button type="button" onclick="alterarStatus('${escaparHtml(ag._id)}', 'confirmado')" class="btn-acao reabrir" style="background: #252525; border: 1px solid #555; color: #fff; padding: 6px 10px; border-radius: 6px; cursor: pointer; font-size: 0.8rem;">
            ↩️ Desfazer
          </button>
        ` : ""}

        ${status === "cancelado" ? `
          <button type="button" onclick="alterarStatus('${escaparHtml(ag._id)}', 'confirmado')" class="btn-acao reabrir" style="background: #252525; border: 1px solid #555; color: #fff; padding: 6px 10px; border-radius: 6px; cursor: pointer; font-size: 0.8rem;">
            ↩️ Reativar
          </button>
        ` : ""}
        </div>
      </div>
    `;

    listaContainer.appendChild(card);
  });
}

// 5. ATUALIZA O STATUS DO AGENDAMENTO
async function alterarStatus(id, novoStatus) {
  if (!confirm(`Deseja realmente marcar este agendamento como "${novoStatus.toUpperCase()}"?`)) {
    return;
  }

  try {
    const token = obterTokenAdmin();
    const resposta = await fetch(`${API_URL}/agendamentos/${id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "x-admin-token": token
      },
      body: JSON.stringify({ status: novoStatus })
    });

    if (resposta.status === 401) {
      forcarLogoutAdmin("Sessão expirada. Faça login novamente.");
      return;
    }

    if (resposta.ok) {
      const item = todosAgendamentos.find(a => a._id === id);
      if (item) item.status = novoStatus;
      atualizarDashboard();
    } else {
      alert("Erro ao atualizar status.");
    }
  } catch (err) {
    console.error("Erro na requisição:", err);
    alert("Falha de conexão com o servidor.");
  }
}

// 6. EVENTOS DE FILTROS E ABAS
document.querySelectorAll(".aba-status").forEach(aba => {
  aba.addEventListener("click", () => {
    document.querySelectorAll(".aba-status").forEach(b => b.classList.remove("ativa"));
    aba.classList.add("ativa");
    statusFiltroAtual = aba.dataset.status;
    atualizarDashboard();
  });
});

if (filtroData) filtroData.addEventListener("change", atualizarDashboard);

if (btnVerTodos) {
  btnVerTodos.addEventListener("click", () => {
    if (filtroData) filtroData.value = "";
    atualizarDashboard();
  });
}

if (btnRecarregar) btnRecarregar.addEventListener("click", carregarPainel);

// ========================================================
// CONTROLE DO WHATSAPP DENTRO DO PAINEL ADMIN
// ========================================================
const btnStatusWhats = document.getElementById("btnStatusWhatsApp");
const modalQr = document.getElementById("modalQrWhatsApp");
const conteudoQr = document.getElementById("conteudoQrModal");
const btnFecharQr = document.getElementById("btnFecharModalQr");
let intervaloChecagemWhats = null;

async function checarStatusWhatsApp() {
  try {
    const token = obterTokenAdmin();
    if (!token) return;

    const resposta = await fetch(`${API_URL}/floyd-api/whatsapp-status`, {
      headers: {
        "x-admin-token": token
      }
    });

    if (!resposta.ok) return;
    const dados = await resposta.json();

    if (dados.conectado) {
      if (btnStatusWhats) {
        btnStatusWhats.innerHTML = "🟢 WhatsApp Conectado";
        btnStatusWhats.style.borderColor = "#2ecc71";
        btnStatusWhats.style.color = "#2ecc71";
      }

      if (conteudoQr) {
        conteudoQr.innerHTML = `
          <div style="padding: 20px;">
            <p style="color: #2ecc71; font-size: 1.2rem; font-weight: bold; margin-bottom: 8px;">✅ Conectado com sucesso!</p>
            <p style="color: #ccc; font-size: 0.9rem;">O sistema já está pronto para disparar confirmações e cancelamentos.</p>
          </div>
        `;
      }
    } else if (dados.qr) {
      if (btnStatusWhats) {
        btnStatusWhats.innerHTML = "🔴 Conectar WhatsApp";
        btnStatusWhats.style.borderColor = "#e5242d";
        btnStatusWhats.style.color = "#e5242d";
      }

      const urlImagem = `https://api.qrserver.com/v1/create-qr-code/?size=280x280&data=${encodeURIComponent(dados.qr)}`;

      if (conteudoQr) {
        conteudoQr.innerHTML = `
          <div style="background: #fff; display: inline-block; padding: 12px; border-radius: 8px; margin: 10px 0;">
            <img src="${urlImagem}" alt="QR Code" style="display: block; width: 280px; height: 280px;" />
          </div>
          <p style="color: #aaa; font-size: 0.8rem;">Aponte a câmera do WhatsApp para a imagem acima.</p>
        `;
      }
    } else {
      if (btnStatusWhats) {
        btnStatusWhats.innerHTML = "🟡 WhatsApp Iniciando...";
        btnStatusWhats.style.borderColor = "#f59e0b";
        btnStatusWhats.style.color = "#f59e0b";
      }

      if (conteudoQr) {
        conteudoQr.innerHTML = `
          <div style="padding: 20px;">
            <p style="color: #f59e0b; font-size: 1rem; font-weight: 600; margin-bottom: 8px;">⏳ Inicializando sessão do WhatsApp...</p>
            <p style="color: #aaa; font-size: 0.85rem;">Aguarde alguns instantes enquanto o sistema reconecta ou gera um novo QR Code.</p>
          </div>
        `;
      }
    }
  } catch (err) {
    console.error("Erro ao checar status do WhatsApp:", err);
  }
}

if (btnStatusWhats) {
  btnStatusWhats.addEventListener("click", () => {
    if (modalQr) modalQr.style.display = "flex";
    checarStatusWhatsApp();

    if (!intervaloChecagemWhats) {
      intervaloChecagemWhats = setInterval(checarStatusWhatsApp, 5000);
    }
  });
}

if (btnFecharQr) {
  btnFecharQr.addEventListener("click", () => {
    if (modalQr) modalQr.style.display = "none";
    if (intervaloChecagemWhats) {
      clearInterval(intervaloChecagemWhats);
      intervaloChecagemWhats = null;
    }
  });
}

// ========================================================
// GRÁFICO DE FATURAMENTO E CLIENTES (Chart.js)
// ========================================================
let instanciaGrafico = null;
let modoGraficoAtual = "faturamento";

const btnGrafFaturamento = document.getElementById("btnGraficoFaturamento");
const btnGrafClientes = document.getElementById("btnGraficoClientes");

function prepararDadosDoGrafico() {
  const dadosPorDataISO = {};

  todosAgendamentos.forEach(ag => {
    if (ag.status === "cancelado") return;

    const dataISO = normalizarDataISO(ag.data);
    if (!dataISO) return;

    let valor = ag.servicos?.reduce((soma, s) => soma + (s.preco || 0), 0) || 0;
    if (verificarTaxaDataAdmin(ag.data)) {
      valor = valor * 1.20;
    }

    if (!dadosPorDataISO[dataISO]) {
      dadosPorDataISO[dataISO] = { faturamento: 0, clientes: 0 };
    }

    dadosPorDataISO[dataISO].faturamento += valor;
    dadosPorDataISO[dataISO].clientes += (ag.detalhesPessoas?.length || ag.detalhePessoas?.length || 1);
  });

  const datasOrdenadasISO = Object.keys(dadosPorDataISO).sort((a, b) => a.localeCompare(b));

  const labels = datasOrdenadasISO.map(d => formatarDataExibicao(d));
  const valoresFaturamento = datasOrdenadasISO.map(d => Number(dadosPorDataISO[d].faturamento.toFixed(2)));
  const valoresClientes = datasOrdenadasISO.map(d => dadosPorDataISO[d].clientes);

  return { labels, valoresFaturamento, valoresClientes };
}

function renderizarGrafico() {
  const canvas = document.getElementById("graficoAdmin");
  if (!canvas || typeof Chart === "undefined") return;

  const { labels, valoresFaturamento, valoresClientes } = prepararDadosDoGrafico();
  const ctx = canvas.getContext("2d");

  const gradiente = ctx.createLinearGradient(0, 0, 0, 260);
  gradiente.addColorStop(0, "rgba(229, 36, 45, 0.45)");
  gradiente.addColorStop(1, "rgba(229, 36, 45, 0.0)");

  const isFaturamento = modoGraficoAtual === "faturamento";
  const dadosExibidos = isFaturamento ? valoresFaturamento : valoresClientes;
  const tituloLegenda = isFaturamento ? "Faturamento (R$)" : "Clientes Atendidos";

  if (instanciaGrafico) {
    instanciaGrafico.destroy();
  }

  instanciaGrafico = new Chart(ctx, {
    type: "line",
    data: {
      labels: labels.length > 0 ? labels : ["Sem dados"],
      datasets: [{
        label: tituloLegenda,
        data: dadosExibidos.length > 0 ? dadosExibidos : [0],
        borderColor: "#e5242d",
        borderWidth: 3,
        backgroundColor: gradiente,
        fill: true,
        tension: 0.4,
        pointBackgroundColor: "#fff",
        pointBorderColor: "#e5242d",
        pointBorderWidth: 2,
        pointRadius: 4,
        pointHoverRadius: 7
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: "#181818",
          titleColor: "#aaa",
          bodyColor: "#fff",
          borderColor: "#e5242d",
          borderWidth: 1,
          padding: 12,
          callbacks: {
            label: function(context) {
              const valor = context.parsed.y;
              return isFaturamento ? ` Faturamento: R$ ${valor.toFixed(2).replace(".", ",")}` : ` Clientes: ${valor}`;
            }
          }
        }
      },
      scales: {
        x: {
          grid: { color: "rgba(255, 255, 255, 0.05)" },
          ticks: { color: "#777", font: { size: 11 } }
        },
        y: {
          grid: { color: "rgba(255, 255, 255, 0.05)" },
          ticks: {
            color: "#777",
            font: { size: 11 },
            callback: function(valor) {
              return isFaturamento ? "R$ " + valor : valor;
            }
          }
        }
      }
    }
  });
}

if (btnGrafFaturamento && btnGrafClientes) {
  btnGrafFaturamento.addEventListener("click", () => {
    btnGrafFaturamento.classList.add("ativo");
    btnGrafClientes.classList.remove("ativo");
    modoGraficoAtual = "faturamento";
    renderizarGrafico();
  });

  btnGrafClientes.addEventListener("click", () => {
    btnGrafClientes.classList.add("ativo");
    btnGrafFaturamento.classList.remove("ativo");
    modoGraficoAtual = "clientes";
    renderizarGrafico();
  });
}

// ========================================================
// GESTÃO DE SERVIÇOS E PREÇOS (CRUD PROTEGIDO)
// ========================================================
const listaGestaoServicos = document.getElementById("lista-gestao-servicos");
const modalNovoServico = document.getElementById("modalNovoServico");
const btnAbrirModalServico = document.getElementById("btnAbrirModalNovoServico");
const btnCancelarServico = document.getElementById("btnCancelarNovoServico");
const formNovoServico = document.getElementById("formNovoServico");

async function carregarTabelaServicos() {
  if (!listaGestaoServicos) return;

  try {
    const resposta = await fetch(`${API_URL}/servicos`, { cache: "no-store" });
    const servicos = await resposta.json();

    if (!servicos || servicos.length === 0) {
      listaGestaoServicos.innerHTML = `<p class="aviso">Nenhum serviço cadastrado no momento.</p>`;
      return;
    }

    listaGestaoServicos.innerHTML = "";

    servicos.forEach(s => {
      const card = document.createElement("div");
      card.className = "card-gestao-servico";
      card.innerHTML = `
        <div>
          <h4>${escaparHtml(s.nome)}</h4>
          <p>${escaparHtml(s.descricao || "Sem descrição informada.")}</p>
          <span style="font-size: 0.75rem; color: #e5242d; text-transform: uppercase; font-weight: bold; margin-top: 4px; display: inline-block;">
            Categoria: ${escaparHtml(s.categoria || "Geral")}
          </span>
        </div>

        <div class="inputs-edicao-rapida">
          <div style="flex: 1;">
            <label>Preço (R$):</label>
            <input type="number" id="preco-${escaparHtml(s._id)}" value="${Number(s.preco || 0)}" step="0.50">
          </div>
          <div style="flex: 1;">
            <label>Duração (min):</label>
            <input type="number" id="duracao-${escaparHtml(s._id)}" value="${Number(s.duracao || 30)}" step="5">
          </div>
        </div>

        <div class="acoes-servico">
          <button type="button" class="btn-salvar-servico" data-id="${escaparHtml(s._id)}">
            💾 Salvar
          </button>
          <button type="button" class="btn-excluir-servico" data-id="${escaparHtml(s._id)}" data-nome="${escaparHtml(s.nome)}">
            🗑️
          </button>
        </div>
      `;

      const btnSalvar = card.querySelector(".btn-salvar-servico");
      const btnExcluir = card.querySelector(".btn-excluir-servico");

      if (btnSalvar) {
        btnSalvar.addEventListener("click", () => salvarAlteracaoServico(s._id));
      }
      if (btnExcluir) {
        btnExcluir.addEventListener("click", () => excluirServico(s._id, s.nome));
      }

      listaGestaoServicos.appendChild(card);
    });

  } catch (err) {
    console.error("Erro ao carregar serviços no admin:", err);
    listaGestaoServicos.innerHTML = `<p class="aviso">Erro ao carregar a tabela de serviços.</p>`;
  }
}

async function salvarAlteracaoServico(id) {
  const inputPreco = document.getElementById(`preco-${id}`);
  const inputDuracao = document.getElementById(`duracao-${id}`);

  const novoPreco = parseFloat(inputPreco.value);
  const novaDuracao = parseInt(inputDuracao.value, 10);

  if (isNaN(novoPreco) || novoPreco <= 0) {
    alert("Por favor, informe um preço válido.");
    return;
  }

  try {
    const resposta = await fetch(`${API_URL}/servicos/${id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "x-admin-token": obterTokenAdmin()
      },
      body: JSON.stringify({ preco: novoPreco, duracao: novaDuracao })
    });

    if (resposta.status === 401) {
      forcarLogoutAdmin("Sessão expirada. Faça login novamente.");
      return;
    }

    if (resposta.ok) {
      alert("✅ Serviço atualizado com sucesso!");
      carregarTabelaServicos();
    } else {
      alert("Erro ao salvar alterações do serviço.");
    }
  } catch (err) {
    console.error("Erro na atualização:", err);
    alert("Erro de conexão ao salvar.");
  }
}

if (formNovoServico) {
  formNovoServico.addEventListener("submit", async (e) => {
    e.preventDefault();

    const novoServico = {
      nome: document.getElementById("novoNomeServico").value.trim(),
      preco: parseFloat(document.getElementById("novoPrecoServico").value),
      duracao: parseInt(document.getElementById("novaDuracaoServico").value, 10),
      categoria: document.getElementById("novaCategoriaServico").value,
      descricao: document.getElementById("novaDescricaoServico").value.trim()
    };

    try {
      const resposta = await fetch(`${API_URL}/servicos`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-token": obterTokenAdmin()
        },
        body: JSON.stringify(novoServico)
      });

      if (resposta.status === 401) {
        forcarLogoutAdmin("Sessão expirada. Faça login novamente.");
        return;
      }

      if (resposta.ok) {
        alert("✂️ Novo serviço cadastrado com sucesso!");
        modalNovoServico.style.display = "none";
        formNovoServico.reset();
        carregarTabelaServicos();
      } else {
        alert("Erro ao cadastrar novo serviço.");
      }
    } catch (err) {
      alert("Erro de conexão ao cadastrar serviço.");
    }
  });
}

async function excluirServico(id, nome) {
  if (!confirm(`Tem certeza que deseja excluir o serviço "${nome}"?`)) {
    return;
  }

  try {
    const resposta = await fetch(`${API_URL}/servicos/${id}`, {
      method: "DELETE",
      headers: {
        "x-admin-token": obterTokenAdmin()
      }
    });

    if (resposta.status === 401) {
      forcarLogoutAdmin("Sessão expirada. Faça login novamente.");
      return;
    }

    if (resposta.ok) {
      alert(`Serviço "${nome}" excluído.`);
      carregarTabelaServicos();
    } else {
      alert("Não foi possível excluir o serviço.");
    }
  } catch (err) {
    alert("Erro de conexão ao excluir.");
  }
}

if (btnAbrirModalServico) {
  btnAbrirModalServico.addEventListener("click", () => {
    modalNovoServico.style.display = "flex";
  });
}

if (btnCancelarServico) {
  btnCancelarServico.addEventListener("click", () => {
    modalNovoServico.style.display = "none";
  });
}

const btnAbrirGestao = document.getElementById("btnAbrirGestaoServicos");
const modalGestao = document.getElementById("modalGestaoServicos");
const btnFecharGestao = document.getElementById("btnFecharGestaoServicos");

if (btnAbrirGestao) {
  btnAbrirGestao.addEventListener("click", () => {
    if (modalGestao) modalGestao.style.display = "flex";
    carregarTabelaServicos();
  });
}

if (btnFecharGestao) {
  btnFecharGestao.addEventListener("click", () => {
    if (modalGestao) modalGestao.style.display = "none";
  });
}

const btnExportar = document.getElementById("btnExportarCSV");
if (btnExportar) {
  btnExportar.addEventListener("click", () => {
    exportarParaCSV(todosAgendamentos);
  });
}

// ========================================================
// GESTÃO DOS HORÁRIOS DE FUNCIONAMENTO DA AGENDA (PERSISTENTE)
// ========================================================
const GRADE_COMPLETA_HORARIOS = [
  "07:00", "07:30", "08:00", "08:30", "09:00", "09:30",
  "10:00", "10:30", "11:00", "11:30", "12:00", "12:30",
  "13:00", "13:30", "14:00", "14:30", "15:00", "15:30",
  "16:00", "16:30", "17:00", "17:30", "18:00", "18:30",
  "19:00", "19:30", "20:00", "20:30", "21:00"
];

let horariosSelecionadosAdmin = new Set();

const btnAbrirHorarios = document.getElementById("btnAbrirHorariosAgenda");
const modalHorarios = document.getElementById("modalHorariosAgenda");
const btnFecharHorarios = document.getElementById("btnFecharHorariosAgenda");
const btnSalvarHorarios = document.getElementById("btnSalvarHorariosAgenda");
const gridConfigHorarios = document.getElementById("gridConfigHorariosAdmin");

async function carregarHorariosConfigAdmin() {
  if (!gridConfigHorarios) return;
  gridConfigHorarios.innerHTML = `<p class="loading" style="grid-column: 1 / -1;">Carregando horários...</p>`;

  try {
    const res = await fetch(`${API_URL}/configuracoes/horarios`, { cache: "no-store" });
    const dados = await res.json();
    const ativos = Array.isArray(dados.horariosAtivos) ? dados.horariosAtivos : [];
    horariosSelecionadosAdmin = new Set(ativos);
    renderizarBotoesHorariosAdmin();
  } catch (e) {
    gridConfigHorarios.innerHTML = `<p class="aviso" style="grid-column: 1 / -1;">Erro ao carregar horários.</p>`;
  }
}

function renderizarBotoesHorariosAdmin() {
  if (!gridConfigHorarios) return;
  gridConfigHorarios.innerHTML = "";

  GRADE_COMPLETA_HORARIOS.forEach(hora => {
    const ativo = horariosSelecionadosAdmin.has(hora);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = hora;
    btn.style.cssText = `
      height: 36px;
      border-radius: 6px;
      font-family: var(--font-mono);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s ease;
      border: 1px solid ${ativo ? "var(--crimson)" : "var(--border-default)"};
      background: ${ativo ? "rgba(229, 36, 45, 0.16)" : "var(--bg-elevated)"};
      color: ${ativo ? "#ffffff" : "var(--text-muted)"};
    `;

    btn.addEventListener("click", () => {
      if (horariosSelecionadosAdmin.has(hora)) {
        horariosSelecionadosAdmin.delete(hora);
      } else {
        horariosSelecionadosAdmin.add(hora);
      }
      renderizarBotoesHorariosAdmin();
    });

    gridConfigHorarios.appendChild(btn);
  });
}

if (btnAbrirHorarios) {
  btnAbrirHorarios.addEventListener("click", () => {
    if (modalHorarios) modalHorarios.style.display = "flex";
    carregarHorariosConfigAdmin();
  });
}

if (btnFecharHorarios) {
  btnFecharHorarios.addEventListener("click", () => {
    if (modalHorarios) modalHorarios.style.display = "none";
  });
}

if (btnSalvarHorarios) {
  btnSalvarHorarios.addEventListener("click", async () => {
    const listaFinal = Array.from(horariosSelecionadosAdmin).sort();
    if (listaFinal.length === 0) {
      alert("Selecione ao menos um horário ativo.");
      return;
    }

    try {
      const res = await fetch(`${API_URL}/configuracoes/horarios`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "x-admin-token": obterTokenAdmin()
        },
        body: JSON.stringify({ horariosAtivos: listaFinal })
      });

      if (res.status === 401) {
        forcarLogoutAdmin("Sessão expirada. Faça login novamente.");
        return;
      }

      if (res.ok) {
        alert("✅ Grade de horários salva! O site já está atualizado.");
        if (modalHorarios) modalHorarios.style.display = "none";
      } else {
        alert("Erro ao salvar horários.");
      }
    } catch (e) {
      alert("Erro de conexão ao salvar horários.");
    }
  });
}

verificarAutenticacao();
