// ============================================================
// MÓDULO DE PAUSAS (FÉRIAS) E AUTO-REFRESH EM TEMPO REAL
// ============================================================

const URL_API_PAUSAS = window.location.origin;

// 1. ATUALIZAÇÃO AUTOMÁTICA EM TEMPO REAL A CADA 15 SEGUNDOS (SEM F5)
setInterval(async () => {
  try {
    const res = await fetch(`${URL_API_PAUSAS}/agendamentos`);
    const dados = await res.json();
    
    // Se a quantidade mudou (entrou agendamento novo ou alguém cancelou)
    if (typeof todosAgendamentos !== "undefined" && dados.length !== todosAgendamentos.length) {
      console.log("🔔 [Admin] Novos agendamentos detectados! Atualizando painel...");
      todosAgendamentos = dados;
      if (typeof atualizarDashboard === "function") {
        atualizarDashboard();
      }
    }
  } catch (e) {
    // Falha silenciosa de conexão momentânea
  }
}, 15000);

// 2. CONTROLE DO MODAL DE PAUSA / FÉRIAS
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

// 3. BUSCAR PAUSAS ATIVAS NO BANCO
async function carregarPausasAtivas() {
  const container = document.getElementById("listaPausasAtivas");
  if (!container) return;
  try {
    const res = await fetch(`${URL_API_PAUSAS}/bloqueios`);
    const bloqueios = await res.json();
    if (bloqueios.length === 0) {
      container.innerHTML = "<p style='color: #888;'>Nenhuma pausa programada.</p>";
      return;
    }
    let html = "<strong>Pausas cadastradas:</strong><ul style='padding-left: 20px; margin-top: 8px;'>";
    bloqueios.forEach(b => {
      html += `<li style='margin-bottom: 6px; color: #ccc;'>${b.dataInicio} até ${b.dataFim} - Volta: ${b.dataRetorno} <button type="button" onclick="removerPausa('${b._id}')" style='background: none; border: none; color: #ff4d4d; cursor: pointer; margin-left: 8px;'>❌ Excluir</button></li>`;
    });
    html += "</ul>";
    container.innerHTML = html;
  } catch (e) {}
}

// 4. SALVAR NOVA PAUSA
async function salvarPausaAgenda() {
  const dataInicio = document.getElementById("pausaDataInicio").value;
  const dataFim = document.getElementById("pausaDataFim").value;
  const dataRetorno = document.getElementById("pausaDataRetorno").value;
  const motivo = document.getElementById("pausaMotivo").value || "Motivo pessoal";

  if (!dataInicio || !dataFim || !dataRetorno) {
    alert("Preencha as datas de início, fim e retorno.");
    return;
  }

  await fetch(`${URL_API_PAUSAS}/bloqueios`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ dataInicio, dataFim, dataRetorno, motivo })
  });

  alert("Pausa programada com sucesso!");
  fecharModalPausa();
}

// 5. EXCLUIR PAUSA
async function removerPausa(id) {
  if (!confirm("Deseja cancelar esta pausa e liberar os agendamentos?")) return;
  await fetch(`${URL_API_PAUSAS}/bloqueios/${id}`, { method: "DELETE" });
  carregarPausasAtivas();
}