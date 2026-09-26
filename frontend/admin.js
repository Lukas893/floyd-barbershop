const API_URL = window.location.origin;

let todosAgendamentos = [];
let statusFiltroAtual = "todos";
let totalAgendamentosAnterior = null;
let audioCtx = null;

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

// Desbloqueia o áudio assim que o Floyd clicar em qualquer lugar do painel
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
// CONTROLE DE ACESSO COM SENHA (ADMIN)
// ========================================================

const modalLogin = document.getElementById("modalLoginAdmin");
const formLogin = document.getElementById("formLoginAdmin");
const inputSenha = document.getElementById("senhaAdmin");
const erroLogin = document.getElementById("erroLogin");
const btnSair = document.getElementById("btnSairAdmin");

function verificarAutenticacao() {
  const autorizado = sessionStorage.getItem("floyd_admin_auth");
  const painelHeader = document.getElementById("painelHeader");
  const painelConteudo = document.getElementById("painelConteudo");

  if (autorizado === "true") {
    if (modalLogin) modalLogin.style.display = "none";
    if (painelHeader) painelHeader.style.display = "block";
    if (painelConteudo) painelConteudo.style.display = "block";
    carregarPainel();
    // Auto-atualização periódica a cada 30 segundos com alerta sonoro
    setInterval(carregarPainelSilencioso, 30000);
  } else {
    if (modalLogin) modalLogin.style.display = "flex";
    if (painelHeader) painelHeader.style.display = "none";
    if (painelConteudo) painelConteudo.style.display = "none";
    if (inputSenha) inputSenha.focus();
  }
}

if (formLogin) {
  formLogin.addEventListener("submit", async (e) => {
    e.preventDefault();
    erroLogin.textContent = "";

    const senha = inputSenha.value.trim();

    try {
      // Rota camuflada e protegida com Rate Limit
      const resposta = await fetch(`${API_URL}/floyd-api/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senha })
      });

      const dados = await resposta.json();

      if (resposta.ok) {
        sessionStorage.setItem("floyd_admin_auth", "true");
        sessionStorage.setItem("floyd_token", senha);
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
    sessionStorage.removeItem("floyd_admin_auth");
    window.location.reload();
  });
}

const listaContainer = document.getElementById("lista-agendamentos");
const filtroData = document.getElementById("filtroData");
const btnVerTodos = document.getElementById("btnVerTodos");
const btnRecarregar = document.getElementById("btnRecarregar");

const hoje = new Date().toISOString().split("T")[0];
if (filtroData) filtroData.value = hoje;

// 1. CARREGA TODOS OS AGENDAMENTOS DO BACKEND
async function carregarPainel() {
  if (listaContainer) listaContainer.innerHTML = `<p class="loading">Carregando agendamentos...</p>`;
  await carregarPainelSilencioso();
}

async function carregarPainelSilencioso() {
  try {
    const token = sessionStorage.getItem("floyd_token") || "";
    const resposta = await fetch(`${API_URL}/agendamentos`, {
      headers: { "x-admin-token": token }
    });
    const novosDados = await resposta.json();

    // Se o número de agendamentos aumentou, toca a notificação sonora!
    if (totalAgendamentosAnterior !== null && novosDados.length > totalAgendamentosAnterior) {
      tocarSomNotificacao();
    }
    totalAgendamentosAnterior = novosDados.length;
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

  let filtrados = todosAgendamentos;

  if (dataSelecionada) {
    const [ano, mes, dia] = dataSelecionada.split("-");
    const dataBR = `${dia}/${mes}/${ano}`;

    filtrados = todosAgendamentos.filter(ag => {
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
  if (elFat) elFat.textContent = `R$ ${faturamento.toFixed(2)}`;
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
    const nomesServicos = ag.servicos?.map(s => s.nome).join(" + ") || "Serviços da Barbearia";

    const historicoCliente = todosAgendamentos.filter(item => item.clienteTelefone === ag.clienteTelefone);
    const totalVezes = historicoCliente.length;
    const totalCancelados = historicoCliente.filter(item => item.status === "cancelado").length;

    let tagCrm = "";
    if (totalCancelados >= 2) {
      tagCrm = `<span class="admin-crm-tag atencao">⚠️ Já cancelou ${totalCancelados}x</span>`;
    } else if (totalVezes >= 3) {
      tagCrm = `<span class="admin-crm-tag fiel">⭐ Cliente Fiel (${totalVezes} agendamentos)</span>`;
    } else {
      tagCrm = `<span class="admin-crm-tag novo">👤 Novo Cliente (${totalVezes}º agendamento)</span>`;
    }

    const card = document.createElement("div");
    card.className = `admin-card status-${status}`;
    card.innerHTML = `
      <div class="admin-card-header">
        <div>
          <span class="admin-horario-badge">⏰ ${ag.horario}</span>
          <span style="color: #888; font-size: 0.9rem; margin-left: 10px;">📅 ${ag.data}</span>
        </div>
        <span class="badge-status ${status}">${status}</span>
      </div>

      <div class="admin-cliente-info">
        <h3>${ag.clienteNome}</h3>
        <p style="color: #aaa; font-size: 0.85rem; margin: 2px 0;">📱 ${ag.clienteTelefone} | ✉️ ${ag.clienteEmail || "Sem e-mail"}</p>
        ${tagCrm}
        ${ag.observacoes ? `<p style="color: #e5242d; font-size: 0.85rem; margin-top: 6px;">📝 Obs: ${ag.observacoes}</p>` : ""}
      </div>

      <div class="admin-servicos-lista">
        <strong>✂️ Serviços:</strong> ${nomesServicos}
      </div>

      <div class="admin-card-rodape">
        <span style="font-size: 1.1rem; font-weight: 700; color: #fff;">
          Total: <span style="color: #e5242d;">R$ ${valorTotal.toFixed(2)}</span>
          ${temTaxa ? '<small style="color: #f1c40f; font-size: 0.75rem; display: block; margin-top: 2px;">(+20% Domingo/Feriado)</small>' : ''}
        </span>

        <div class="admin-acoes-botoes">
          <a href="https://wa.me/${ag.clienteTelefone.replace(/\D/g, '')}" target="_blank" class="btn-acao whatsapp" title="Conversar no WhatsApp">
            💬 WhatsApp
          </a>

        ${status === "pendente" ? `
          <button onclick="alterarStatus('${ag._id}', 'confirmado')" class="btn-acao confirmar">✅ Confirmar</button>
          <button onclick="alterarStatus('${ag._id}', 'cancelado')" class="btn-acao cancelar">❌ Recusar</button>
        ` : ""}

        ${status === "confirmado" ? `
          <button onclick="alterarStatus('${ag._id}', 'concluido')" class="btn-acao concluir">✂️ Concluir</button>
          <button onclick="alterarStatus('${ag._id}', 'cancelado')" class="btn-acao cancelar">❌ Cancelar</button>
        ` : ""}

        ${status === "concluido" ? `
          <button onclick="alterarStatus('${ag._id}', 'confirmado')" class="btn-acao reabrir" style="background: #252525; border: 1px solid #555; color: #fff; padding: 6px 10px; border-radius: 6px; cursor: pointer; font-size: 0.8rem;">
            ↩️ Desfazer
          </button>
        ` : ""}

        ${status === "cancelado" ? `
          <button onclick="alterarStatus('${ag._id}', 'confirmado')" class="btn-acao reabrir" style="background: #252525; border: 1px solid #555; color: #fff; padding: 6px 10px; border-radius: 6px; cursor: pointer; font-size: 0.8rem;">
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
    const token = sessionStorage.getItem("floyd_token") || "";
    const resposta = await fetch(`${API_URL}/agendamentos/${id}`, {
      method: "PUT",
      headers: { 
        "Content-Type": "application/json",
        "x-admin-token": token // <--- ADICIONE ESTE HEADER
      },
      body: JSON.stringify({ status: novoStatus })
    });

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
    const resposta = await fetch(`${API_URL}/floyd-api/whatsapp-status`);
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
  const dadosPorData = {};

  todosAgendamentos.forEach(ag => {
    if (ag.status === "cancelado") return;

    const data = ag.data;
    const valor = ag.servicos?.reduce((soma, s) => soma + (s.preco || 0), 0) || 0;

    if (!dadosPorData[data]) {
      dadosPorData[data] = { faturamento: 0, clientes: 0 };
    }

    dadosPorData[data].faturamento += valor;
    dadosPorData[data].clientes += (ag.detalhePessoas?.length || ag.detalhesPessoas?.length || 1);
  });

  const datasOrdenadas = Object.keys(dadosPorData).sort((a, b) => {
    const dA = a.includes("/") ? a.split("/").reverse().join("-") : a;
    const dB = b.includes("/") ? b.split("/").reverse().join("-") : b;
    return dA.localeCompare(dB);
  });

  const labels = datasOrdenadas;
  const valoresFaturamento = datasOrdenadas.map(d => dadosPorData[d].faturamento);
  const valoresClientes = datasOrdenadas.map(d => dadosPorData[d].clientes);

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
              return isFaturamento ? ` Faturamento: R$ ${valor.toFixed(2)}` : ` Clientes: ${valor}`;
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
// GESTÃO DE SERVIÇOS E PREÇOS (CRUD)
// ========================================================

const listaGestaoServicos = document.getElementById("lista-gestao-servicos");
const modalNovoServico = document.getElementById("modalNovoServico");
const btnAbrirModalServico = document.getElementById("btnAbrirModalNovoServico");
const btnCancelarServico = document.getElementById("btnCancelarNovoServico");
const formNovoServico = document.getElementById("formNovoServico");

async function carregarTabelaServicos() {
  if (!listaGestaoServicos) return;

  try {
    const resposta = await fetch(`${API_URL}/servicos`);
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
          <h4>${s.nome}</h4>
          <p>${s.descricao || "Sem descrição informada."}</p>
          <span style="font-size: 0.75rem; color: #e5242d; text-transform: uppercase; font-weight: bold; margin-top: 4px; display: inline-block;">
            Categoria: ${s.categoria || "Geral"}
          </span>
        </div>

        <div class="inputs-edicao-rapida">
          <div style="flex: 1;">
            <label>Preço (R$):</label>
            <input type="number" id="preco-${s._id}" value="${s.preco}" step="0.50">
          </div>
          <div style="flex: 1;">
            <label>Duração (min):</label>
            <input type="number" id="duracao-${s._id}" value="${s.duracao || 30}" step="5">
          </div>
        </div>

        <div class="acoes-servico">
          <button type="button" class="btn-salvar-servico" onclick="salvarAlteracaoServico('${s._id}')">
            💾 Salvar
          </button>
          <button type="button" class="btn-excluir-servico" onclick="excluirServico('${s._id}', '${s.nome}')">
            🗑️
          </button>
        </div>
      `;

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
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ preco: novoPreco, duracao: novaDuracao })
    });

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
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(novoServico)
      });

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
      method: "DELETE"
    });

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
// ATUALIZAÇÃO AUTOMÁTICA EM TEMPO REAL (A CADA 15 SEGUNDOS)
setInterval(async () => {
  try {
    const resposta = await fetch(`${API_URL}/agendamentos`);
    const dadosNovos = await resposta.json();

    // Se entrou agendamento novo, toca o som!
    if (todosAgendamentos.length > 0 && dadosNovos.length > todosAgendamentos.length) {
      console.log("🔔 [Admin] Novo agendamento recebido! Tocando som...");
      tocarSomNotificacao(); 
    }

    // Se a quantidade de agendamentos mudou (entrou agendamento novo ou alguém cancelou)
    if (dadosNovos.length !== todosAgendamentos.length) {
      console.log("🔔 [Admin] Novos dados recebidos! Atualizando painel...");
      todosAgendamentos = dadosNovos;
      atualizarDashboard(); // Redesenha cards, gráficos e tabela automaticamente!
    }
  } catch (err) {
    // Falha silenciosa de conexão momentânea
  }
}, 15000); // 15 segundos

verificarAutenticacao();