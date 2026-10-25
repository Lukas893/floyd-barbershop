// ============================================================
// MÓDULO DE PAUSAS (FÉRIAS) E AUTO-REFRESH EM TEMPO REAL
// ============================================================

const URL_API_PAUSAS = window.location.origin;

function escaparTextoPausa(valor) {
  return String(valor ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function obterTokenPausas() {
  return sessionStorage.getItem("floyd_token") || sessionStorage.getItem("floyd_admin_token") || "";
}

// 1. CONTROLE DO MODAL DE PAUSA / FÉRIAS
const btnPausarAgenda = document.getElementById("btnPausarAgenda");
const modalPausa = document.getElementById("modalPausaAgenda");

if (btnPausarAgenda && modalPausa) {
  btnPausarAgenda.addEventListener("click", () => {
    modalPausa.style.display = "flex";
    carregarPausasAtivas();
  });
}

function fecharModalPausa() {
  if (modalPausa) modalPausa.style.display = "none";
}

// 2. BUSCAR PAUSAS ATIVAS NO BANCO
async function carregarPausasAtivas() {
  const container = document.getElementById("listaPausasAtivas");
  if (!container) return;
  try {
    const res = await fetch(`${URL_API_PAUSAS}/bloqueios`);
    const bloqueios = await res.json();
    if (!Array.isArray(bloqueios) || bloqueios.length === 0) {
      container.innerHTML = "<p style='color: #888;'>Nenhuma pausa programada.</p>";
      return;
    }
    let html = "<strong>Pausas cadastradas:</strong><ul style='padding-left: 20px; margin-top: 8px;'>";
    bloqueios.forEach(b => {
      const inicioBR = String(b.dataInicio || "").includes("-") ? b.dataInicio.split("-").reverse().join("/") : b.dataInicio;
      const fimBR = String(b.dataFim || "").includes("-") ? b.dataFim.split("-").reverse().join("/") : b.dataFim;
      html += `
        <li style='margin-bottom: 6px; color: #ccc;'>
          ${escaparTextoPausa(inicioBR)} até ${escaparTextoPausa(fimBR)} — Retorno: ${escaparTextoPausa(b.dataRetorno)}
          <button type="button" onclick="removerPausa('${escaparTextoPausa(b._id)}')" style='background: none; border: none; color: #ff4d4d; cursor: pointer; margin-left: 8px;'>❌ Excluir</button>
        </li>
      `;
    });
    html += "</ul>";
    container.innerHTML = html;
  } catch (e) {
    container.innerHTML = "<p style='color: #ff4d4d;'>Erro ao carregar pausas.</p>";
  }
}

// 3. SALVAR NOVA PAUSA (PROTEGIDO COM TOKEN ADMIN)
async function salvarPausaAgenda() {
  const dataInicio = document.getElementById("pausaDataInicio").value;
  const dataFim = document.getElementById("pausaDataFim").value;
  const dataRetorno = document.getElementById("pausaDataRetorno").value.trim();
  const motivo = document.getElementById("pausaMotivo").value.trim() || "Motivo pessoal";

  if (!dataInicio || !dataFim || !dataRetorno) {
    alert("Preencha as datas de início, fim e retorno.");
    return;
  }

  if (dataFim < dataInicio) {
    alert("A data de término não pode ser anterior à data de início.");
    return;
  }

  try {
    const res = await fetch(`${URL_API_PAUSAS}/bloqueios`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-admin-token": obterTokenPausas()
      },
      body: JSON.stringify({ dataInicio, dataFim, dataRetorno, motivo })
    });

    if (res.status === 401) {
      if (typeof forcarLogoutAdmin === "function") {
        forcarLogoutAdmin("Sessão expirada. Faça login novamente.");
      }
      return;
    }

    const dados = await res.json();
    if (!res.ok) {
      alert(dados.erro || "Erro ao salvar pausa.");
      return;
    }

    const qtd = dados.canceladosCount || 0;
    alert(`Pausa programada com sucesso! ${qtd} cliente(s) agendados foram cancelados e avisados no WhatsApp.`);

    document.getElementById("pausaDataInicio").value = "";
    document.getElementById("pausaDataFim").value = "";
    document.getElementById("pausaDataRetorno").value = "";
    document.getElementById("pausaMotivo").value = "";

    await carregarPausasAtivas();
    if (typeof carregarPainelSilencioso === "function") {
      await carregarPainelSilencioso();
    }
    fecharModalPausa();
  } catch (e) {
    alert("Erro de conexão ao salvar pausa.");
  }
}

// 4. EXCLUIR PAUSA (PROTEGIDO COM TOKEN ADMIN)
async function removerPausa(id) {
  if (!confirm("Deseja cancelar esta pausa e liberar os agendamentos?")) return;
  try {
    const res = await fetch(`${URL_API_PAUSAS}/bloqueios/${id}`, {
      method: "DELETE",
      headers: {
        "x-admin-token": obterTokenPausas()
      }
    });

    if (res.status === 401) {
      if (typeof forcarLogoutAdmin === "function") {
        forcarLogoutAdmin("Sessão expirada. Faça login novamente.");
      }
      return;
    }

    carregarPausasAtivas();
  } catch (e) {
    alert("Erro ao remover pausa.");
  }
}

// ============================================================
// ATUALIZAÇÃO AUTOMÁTICA EM TEMPO REAL (A CADA 15 SEGUNDOS)
// ============================================================
function gerarAssinaturaLista(lista) {
  if (!Array.isArray(lista)) return "";
  return lista.map(a => `${a._id}:${a.status}:${a.data}:${a.horario}`).join("|");
}

setInterval(async () => {
  const token = obterTokenPausas();
  if (!token || sessionStorage.getItem("floyd_admin_auth") !== "true") return;

  try {
    const resposta = await fetch(`${URL_API_PAUSAS}/agendamentos`, {
      headers: {
        "x-admin-token": token
      }
    });

    if (resposta.status === 401) {
      if (typeof forcarLogoutAdmin === "function") {
        forcarLogoutAdmin("Sessão expirada. Faça login novamente.");
      }
      return;
    }

    if (!resposta.ok) return;

    const dadosNovos = await resposta.json();

    if (Array.isArray(dadosNovos) && typeof todosAgendamentos !== "undefined") {
      // Verifica se entrou algum ID inédito para tocar o som
      const idsAtuais = new Set(todosAgendamentos.map(a => a._id));
      const temNovoId = todosAgendamentos.length > 0 && dadosNovos.some(a => !idsAtuais.has(a._id));

      if (temNovoId) {
        console.log("🔔 [Admin] Novo agendamento recebido! Tocando som...");
        if (typeof tocarSomNotificacao === "function") {
          tocarSomNotificacao();
        }
      }

      // Atualiza se houve qualquer mudança (novo agendamento, cancelamento por link, alteração de status)
      const assinaturaAntiga = gerarAssinaturaLista(todosAgendamentos);
      const assinaturaNova = gerarAssinaturaLista(dadosNovos);

      if (assinaturaAntiga !== assinaturaNova) {
        todosAgendamentos = dadosNovos;
        if (typeof idsAgendamentosConhecidos !== "undefined") {
          idsAgendamentosConhecidos = new Set(dadosNovos.map(a => a._id));
        }
        if (typeof atualizarDashboard === "function") {
          atualizarDashboard();
        }
      }
    }
  } catch (err) {
    // Falha silenciosa de conexão
  }
}, 15000);
