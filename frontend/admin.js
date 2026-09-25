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
    checarStatusWhatsApp();
    carregarTabelaServicos();
  } catch (erro) {
    console.error("Erro ao carregar agendamentos:", erro);
    listaContainer.innerHTML = `<p class="aviso">Erro ao conectar com o backend. Verifique se o servidor está rodando.</p>`;
  }
}

// 2. FILTRA OS DADOS E RENDERIZA NA TELA
function atualizarDashboard() {
  const dataSelecionada = filtroData.value; // formato YYYY-MM-DD
  const rotuloFaturamento = document.querySelector(".kpi-card.faturamento .kpi-rotulo");

  let filtrados = todosAgendamentos;

  if (dataSelecionada) {
    // Converte a data do filtro para YYYY-MM-DD e DD/MM/YYYY
    const [ano, mes, dia] = dataSelecionada.split("-");
    const dataBR = `${dia}/${mes}/${ano}`;

    // Filtra comparando com os dois formatos:
    filtrados = todosAgendamentos.filter(ag => {
      const dataAg = ag.data?.trim();
      return dataAg === dataSelecionada || dataAg === dataBR;
    });

    if (rotuloFaturamento) {
      rotuloFaturamento.textContent = `Previsão (${dia}/${mes})`;
    }
  } else {
    // Se estiver vendo todas as datas:
    if (rotuloFaturamento) {
      rotuloFaturamento.textContent = "Faturamento Total (Geral)";
    }
  }

  // Calcula as métricas apenas dos agendamentos filtrados:
  calcularMetricas(filtrados);

  // Filtra por status das abas (Todos, Pendente, Confirmado, etc.)
  let paraExibir = filtrados;
  if (statusFiltroAtual !== "todos") {
    paraExibir = filtrados.filter(ag => (ag.status || "pendente") === statusFiltroAtual);
  }

  renderizarCards(paraExibir);
  renderizarGrafico();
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
          <button onclick="alterarStatus('${ag._id}', 'cancelado')" class="btn-acao cancelar">❌ Recusar</button>
        ` : ""}

        ${status === "confirmado" ? `
          <button onclick="alterarStatus('${ag._id}', 'concluido')" class="btn-acao concluir">✂️ Concluir</button>
          <button onclick="alterarStatus('${ag._id}', 'cancelado')" class="btn-acao cancelar">❌ Cancelar</button>
        ` : ""}

        ${status === "concluido" ? `
          <button onclick="alterarStatus('${ag._id}', 'confirmado')" class="btn-acao reabrir" style="background: #252525; border: 1px solid #555; color: #fff; padding: 6px 10px; border-radius: 6px; cursor: pointer; font-size: 0.8rem;">
            ↩️ Desfazer (Voltar p/ Confirmado)
          </button>
        ` : ""}

        ${status === "cancelado" ? `
          <button onclick="alterarStatus('${ag._id}', 'confirmado')" class="btn-acao reabrir" style="background: #252525; border: 1px solid #555; color: #fff; padding: 6px 10px; border-radius: 6px; cursor: pointer; font-size: 0.8rem;">
            ↩️ Reativar Horário
          </button>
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

// ========================================================
// CONTROLE DO WHATSAPP DENTRO DO PAINEL ADMIN
// ========================================================

const btnStatusWhats = document.getElementById("btnStatusWhatsApp");
const modalQr = document.getElementById("modalQrWhatsApp");
const conteudoQr = document.getElementById("conteudoQrModal");
const btnFecharQr = document.getElementById("btnFecharModalQr");

let intervaloChecagemWhats = null;

// 1. Checa se o WhatsApp já está conectado ou precisa do QR
async function checarStatusWhatsApp() {
  try {
    const resposta = await fetch(`${API_URL}/admin/whatsapp-status`);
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

// 2. Ao clicar no botão "Conectar WhatsApp" no topo:
if (btnStatusWhats) {
  btnStatusWhats.addEventListener("click", () => {
    if (modalQr) modalQr.style.display = "flex";
    checarStatusWhatsApp();

    // Fica atualizando a cada 5 segundos enquanto a janela estiver aberta
    if (!intervaloChecagemWhats) {
      intervaloChecagemWhats = setInterval(checarStatusWhatsApp, 5000);
    }
  });
}

// 3. Ao fechar a janela:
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
let modoGraficoAtual = "faturamento"; // "faturamento" ou "clientes"

const btnGrafFaturamento = document.getElementById("btnGraficoFaturamento");
const btnGrafClientes = document.getElementById("btnGraficoClientes");

// 1. Processa todos os agendamentos e agrupa por dia
function prepararDadosDoGrafico() {
  const dadosPorData = {};

  todosAgendamentos.forEach(ag => {
    // Não contabiliza agendamentos cancelados no faturamento
    if (ag.status === "cancelado") return;

    const data = ag.data; // Formato DD/MM/AAAA ou YYYY-MM-DD
    const valor = ag.servicos?.reduce((soma, s) => soma + (s.preco || 0), 0) || 0;

    if (!dadosPorData[data]) {
      dadosPorData[data] = { faturamento: 0, clientes: 0 };
    }

    dadosPorData[data].faturamento += valor;
    dadosPorData[data].clientes += (ag.detalhePessoas?.length || ag.detalhesPessoas?.length || 1);
  });

  // Ordena as datas cronologicamente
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

// 2. Renderiza o gráfico com efeito de gradiente neon
function renderizarGrafico() {
  const canvas = document.getElementById("graficoAdmin");
  if (!canvas || typeof Chart === "undefined") return;

  const { labels, valoresFaturamento, valoresClientes } = prepararDadosDoGrafico();
  const ctx = canvas.getContext("2d");

  // Cria o gradiente vermelho estilo crypto (vermelho escuro sumindo para o preto)
  const gradiente = ctx.createLinearGradient(0, 0, 0, 260);
  gradiente.addColorStop(0, "rgba(229, 36, 45, 0.45)");
  gradiente.addColorStop(1, "rgba(229, 36, 45, 0.0)");

  const isFaturamento = modoGraficoAtual === "faturamento";
  const dadosExibidos = isFaturamento ? valoresFaturamento : valoresClientes;
  const tituloLegenda = isFaturamento ? "Faturamento (R$)" : "Clientes Atendidos";

  // Se já existia um gráfico desenhado antes, destrói para atualizar com os dados novos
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
        borderColor: "#e5242d",                     // Linha vermelha Floyd
        borderWidth: 3,
        backgroundColor: gradiente,                // Área preenchida com gradiente
        fill: true,                                // Efeito de sombra
        tension: 0.4,                              // Curva suave da linha estilo crypto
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

// 3. Botões para alternar entre Faturamento e Clientes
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

// 1. Busca todos os serviços cadastrados no Atlas e desenha na tela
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

        <!-- Campos de Edição Rápida de Preço e Duração -->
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

        <!-- Botões de Salvar e Excluir -->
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

// 2. Salva as alterações de preço e duração com 1 clique (PUT /servicos/:id)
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
      body: JSON.stringify({
        preco: novoPreco,
        duracao: novaDuracao
      })
    });

    if (resposta.ok) {
      alert("✅ Serviço atualizado com sucesso!");
      carregarTabelaServicos(); // Atualiza a tabela
    } else {
      alert("Erro ao salvar alterações do serviço.");
    }
  } catch (err) {
    console.error("Erro na atualização:", err);
    alert("Erro de conexão ao salvar.");
  }
}

// 3. Cadastra um novo serviço (POST /servicos)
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
        carregarTabelaServicos(); // Atualiza na hora!
      } else {
        alert("Erro ao cadastrar novo serviço.");
      }
    } catch (err) {
      alert("Erro de conexão ao cadastrar serviço.");
    }
  });
}

// 4. Exclui um serviço (DELETE /servicos/:id)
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

// 5. Controle do Modal de Novo Serviço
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

// 6. Controle de Abrir e Fechar o Modal de Serviços e Preços
const btnAbrirGestao = document.getElementById("btnAbrirGestaoServicos");
const modalGestao = document.getElementById("modalGestaoServicos");
const btnFecharGestao = document.getElementById("btnFecharGestaoServicos");

if (btnAbrirGestao) {
  btnAbrirGestao.addEventListener("click", () => {
    if (modalGestao) modalGestao.style.display = "flex";
    carregarTabelaServicos(); // Atualiza a tabela sempre que abrir
  });
}

if (btnFecharGestao) {
  btnFecharGestao.addEventListener("click", () => {
    if (modalGestao) modalGestao.style.display = "none";
  });
}
// ----------------------------------------------------
// EXPORTAÇÃO DOS AGENDAMENTOS PARA EXCEL (.CSV)
// ----------------------------------------------------
const btnExportar = document.getElementById("btnExportarCSV");
if (btnExportar) {
  btnExportar.addEventListener("click", () => {
    exportarParaCSV(todosAgendamentos);
  });
}

// Em vez de chamar carregarPainel() solto na última linha, chamamos:
verificarAutenticacao();