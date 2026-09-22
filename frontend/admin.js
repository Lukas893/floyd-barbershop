const API_URL = window.location.origin;

let todosAgendamentos = [];
let statusFiltroAtual = "todos";

// ========================================================
// CONTROLE DE ACESSO COM SENHA (ADMIN)
// ========================================================

const modalLogin = document.getElementById("modalLoginAdmin");
const formLogin = document.getElementById("formLoginAdmin");
const inputSenha = document.getElementById("senhaAdmin");
const erroLogin = document.getElementById("erroLogin");
const btnSair = document.getElementById("btnSairAdmin");

// 1. Verifica se o Floyd já se autenticou nesta sessão do navegador
function verificarAutenticacao() {
  const autorizado = sessionStorage.getItem("floyd_admin_auth");
  const painelHeader = document.getElementById("painelHeader");
  const painelConteudo = document.getElementById("painelConteudo");

  if (autorizado === "true") {
    // Se já está logado, esconde o modal de senha e carrega os dados
    if (modalLogin) modalLogin.style.display = "none";
    if (painelHeader) painelHeader.style.display = "block";
    if (painelConteudo) painelConteudo.style.display = "block";
    carregarPainel();  
  } else {
    // Se não está logado, mostra APENAS a tela de senha e ESCONDE o painel
    if (modalLogin) modalLogin.style.display = "flex";
    if (painelHeader) painelHeader.style.display = "none";
    if (painelConteudo) painelConteudo.style.display = "none";
    if (inputSenha) inputSenha.focus();
  }
}

// 2. Quando o Floyd digita a senha e clica em Desbloquear:
if (formLogin) {
  formLogin.addEventListener("submit", async (e) => {
    e.preventDefault();
    erroLogin.textContent = "";

    const senha = inputSenha.value.trim();

    try {
      const resposta = await fetch(`${API_URL}/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senha })
      });

      const dados = await resposta.json();

      if (resposta.ok) {
        // Salva a permissão temporária no sessionStorage
        sessionStorage.setItem("floyd_admin_auth", "true");
        modalLogin.style.display = "none";
        // Libera o cabeçalho e o painel:
        const painelHeader = document.getElementById("painelHeader");
        const painelConteudo = document.getElementById("painelConteudo");
        if (painelHeader) painelHeader.style.display = "block";
        if (painelConteudo) painelConteudo.style.display = "block";
        inputSenha.value = "";
        carregarPainel(); // Libera o painel com as métricas e clientes!
      } else {
        erroLogin.textContent = "❌ " + (dados.mensagem || "Senha incorreta.");
        inputSenha.value = "";
        inputSenha.focus();
      }
    } catch (err) {
      erroLogin.textContent = "❌ Erro ao conectar com o servidor.";
    }
  });
}

// 3. Botão de Bloquear / Sair
if (btnSair) {
  btnSair.addEventListener("click", () => {
    sessionStorage.removeItem("floyd_admin_auth");
    window.location.reload(); // Recarrega a página e volta a travar com a senha
  });
}

// Elementos da tela
const listaContainer = document.getElementById("lista-agendamentos");
const filtroData = document.getElementById("filtroData");
const btnVerTodos = document.getElementById("btnVerTodos");
const btnRecarregar = document.getElementById("btnRecarregar");

// Inicialização: define a data de hoje no filtro
const hoje = new Date().toISOString().split("T")[0];
filtroData.value = hoje;

// 1. CARREGA TODOS OS AGENDAMENTOS DO BACKEND
async function carregarPainel() {
  listaContainer.innerHTML = `<p class="loading">Carregando agendamentos...</p>`;

  try {
    const resposta = await fetch(`${API_URL}/agendamentos`);
    todosAgendamentos = await resposta.json();

    atualizarDashboard();
  } catch (erro) {
    console.error("Erro ao carregar agendamentos:", erro);
    listaContainer.innerHTML = `<p class="aviso">Erro ao conectar com o backend. Verifique se o servidor está rodando.</p>`;
  }
}

// 2. FILTRA OS DADOS E RENDERIZA NA TELA
function atualizarDashboard() {
  const dataSelecionada = filtroData.value;

  // Filtra por data (se houver data selecionada)
  let filtrados = todosAgendamentos;
  if (dataSelecionada) {
    filtrados = filtrados.filter(ag => {
      // Converte data para bater no formato YYYY-MM-DD
      const dataFormatada = ag.data.includes("/") ? ag.data.split("/").reverse().join("-") : ag.data;
      return dataFormatada === dataSelecionada;
    });
  }

  // Calcula as métricas (KPIs)
  calcularMetricas(filtrados);

  // Filtra por Status (Todos, Pendente, Confirmado, etc.)
  if (statusFiltroAtual !== "todos") {
    filtrados = filtrados.filter(ag => (ag.status || "pendente") === statusFiltroAtual);
  }

  // Renderiza os cards na tela
  renderizarCards(filtrados);
}

// 3. CALCULA MÉTRICAS E CONTADORES DE STATUS
function calcularMetricas(lista) {
  let faturamento = 0;
  let concluidos = 0;
  let cancelados = 0;
  let pendentes = 0;
  let confirmados = 0;

  lista.forEach(ag => {
    const status = ag.status || "pendente";
    
    // Soma o valor total dos serviços
    const valorTotal = ag.servicos?.reduce((soma, s) => soma + (s.preco || 0), 0) || 0;

    if (status !== "cancelado") {
      faturamento += valorTotal;
    }

    if (status === "concluido") concluidos++;
    if (status === "cancelado") cancelados++;
    if (status === "pendente") pendentes++;
    if (status === "confirmado") confirmados++;
  });

  // Atualiza os números no topo
  document.getElementById("kpiTotal").textContent = lista.length;
  document.getElementById("kpiFaturamento").textContent = `R$ ${faturamento.toFixed(2)}`;
  document.getElementById("kpiConcluidos").textContent = concluidos;
  document.getElementById("kpiCancelados").textContent = cancelados;

  // Atualiza os contadores das abas
  document.getElementById("cont-todos").textContent = lista.length;
  document.getElementById("cont-pendente").textContent = pendentes;
  document.getElementById("cont-confirmado").textContent = confirmados;
  document.getElementById("cont-concluido").textContent = concluidos;
  document.getElementById("cont-cancelado").textContent = cancelados;
}

// 4. DESENHA OS CARDS NA TELA COM HISTÓRICO DO CLIENTE
function renderizarCards(agendamentos) {
  if (agendamentos.length === 0) {
    listaContainer.innerHTML = `<p class="aviso">Nenhum agendamento encontrado para este filtro.</p>`;
    return;
  }

  listaContainer.innerHTML = "";

  agendamentos.forEach(ag => {
    const status = ag.status || "pendente";
    const valorTotal = ag.servicos?.reduce((soma, s) => soma + (s.preco || 0), 0) || 0;
    const nomesServicos = ag.servicos?.map(s => s.nome).join(" + ") || "Serviços da Barbearia";

    // ANALISA O HISTÓRICO DO CLIENTE (CRM)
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
        </span>

        <div class="admin-acoes-botoes">
          <a href="https://wa.me/${ag.clienteTelefone.replace(/\D/g, '')}" target="_blank" class="btn-acao whatsapp" title="Conversar no WhatsApp">
            💬 WhatsApp
          </a>

          ${status === "pendente" ? `
            <button onclick="alterarStatus('${ag._id}', 'confirmado')" class="btn-acao confirmar">✅ Confirmar</button>
          ` : ""}

          ${status !== "concluido" && status !== "cancelado" ? `
            <button onclick="alterarStatus('${ag._id}', 'concluido')" class="btn-acao concluir">✂️ Concluir</button>
            <button onclick="alterarStatus('${ag._id}', 'cancelado')" class="btn-acao cancelar">❌ Cancelar</button>
          ` : ""}
        </div>
      </div>
    `;

    listaContainer.appendChild(card);
  });
}

// 5. ATUALIZA O STATUS DO AGENDAMENTO (PUT /agendamentos/:id)
async function alterarStatus(id, novoStatus) {
  if (!confirm(`Deseja realmente marcar este agendamento como "${novoStatus.toUpperCase()}"?`)) {
    return;
  }

  try {
    const resposta = await fetch(`${API_URL}/agendamentos/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: novoStatus })
    });

    if (resposta.ok) {
      // Atualiza na memória e redesenha a tela instantaneamente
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

filtroData.addEventListener("change", atualizarDashboard);

btnVerTodos.addEventListener("click", () => {
  filtroData.value = "";
  atualizarDashboard();
});

btnRecarregar.addEventListener("click", carregarPainel);

// Em vez de chamar carregarPainel() solto na última linha, chamamos:
verificarAutenticacao();