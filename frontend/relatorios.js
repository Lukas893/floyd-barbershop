function escaparHtmlRelatorio(valor) {
  return String(valor ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Converte data e hora para ordenação cronológica
function converterParaTimestamp(dataStr, horarioStr = "00:00") {
  if (!dataStr) return 0;
  let ano, mes, dia;
  if (dataStr.includes("/")) {
    [dia, mes, ano] = dataStr.split("/");
  } else {
    [ano, mes, dia] = dataStr.split("-");
  }
  const [h, m] = (horarioStr || "00:00").split(":").map(Number);
  return new Date(Number(ano), Number(mes) - 1, Number(dia), h || 0, m || 0).getTime();
}

// Gera o Relatório Oficial em PDF com Fundo Preto Total (Sangria Completa)
let listaAgendamentosTemp = [];

function exportarParaCSV(listaAgendamentos) {
  if (!listaAgendamentos || listaAgendamentos.length === 0) {
    alert("Nenhum agendamento encontrado para gerar o PDF.");
    return;
  }
  listaAgendamentosTemp = listaAgendamentos;
  const modal = document.getElementById("modalPeriodoRelatorio");
  if (modal) {
    modal.style.display = "flex";
  } else {
    gerarPDFPorDias(listaAgendamentosTemp, 0);
  }
}

function fecharModalPeriodo() {
  const modal = document.getElementById("modalPeriodoRelatorio");
  if (modal) modal.style.display = "none";
}

function confirmarExportacaoPeriodo(diasLimite) {
  fecharModalPeriodo();
  gerarPDFPorDias(listaAgendamentosTemp, diasLimite);
}

// Gera o Relatório Oficial em PDF
function gerarPDFPorDias(listaAgendamentos, diasLimite) {
  const agora = Date.now();

  const ordenados = [...listaAgendamentos]
    .filter(item => {
      if (diasLimite === 0) return true; // Opção 0: Todos
      const tempoItem = converterParaTimestamp(item.data, item.horario);
      const diferencaDias = (agora - tempoItem) / (1000 * 60 * 60 * 24);
      // Inclui agendamentos dos últimos X dias e também os de hoje/futuros próximos
      return diferencaDias <= diasLimite && diferencaDias >= -30;
    })
    .sort((a, b) => {
      return converterParaTimestamp(a.data, a.horario) - converterParaTimestamp(b.data, b.horario);
    });

  if (ordenados.length === 0) {
    alert("Nenhum agendamento encontrado para o período selecionado.");
    return;
  }

  let faturamentoTotal = 0;
  let totalCortesValidos = 0;

  // Container dimensionado exatamente no tamanho A4 Paisagem (297mm x 210mm)
  const containerPDF = document.createElement("div");
  containerPDF.style.backgroundColor = "#121212";
  containerPDF.style.color = "#ffffff";
  containerPDF.style.width = "297mm";
  containerPDF.style.minHeight = "209mm";
  containerPDF.style.boxSizing = "border-box";
  containerPDF.style.padding = "20px 25px";
  containerPDF.style.fontFamily = "Segoe UI, Arial, sans-serif";

  let tabelaLinhas = "";

  ordenados.forEach((item, index) => {
    const servicosNomes = Array.isArray(item.servicos)
      ? item.servicos.map(s => escaparHtmlRelatorio(s.nome || "Serviço")).join(" + ")
      : "Serviço";

    let valorItem = 0;

    if (Array.isArray(item.servicos)) {
      item.servicos.forEach(s => {
        valorItem += Number(s.preco || s.valor || 0);
      });
    }

    // Aplica os 20% no relatório se for domingo ou feriado oficial de Anápolis
    let d = item.data || "";
    let ano, mes, dia;
    if (d.includes("/")) [dia, mes, ano] = d.split("/").map(Number);
    else [ano, mes, dia] = d.split("-").map(Number);
    const dObj = new Date(ano, mes - 1, dia, 12, 0, 0);
    const ehDom = dObj.getDay() === 0;
    const feriadosAnap = ["01/01", "21/04", "01/05", "26/07", "31/07", "07/09", "12/10", "02/11", "15/11", "20/11", "25/12"];
    const diaMes = `${String(dia).padStart(2, "0")}/${String(mes).padStart(2, "0")}`;
    if (ehDom || feriadosAnap.includes(diaMes)) {
      valorItem = Number((valorItem * 1.20).toFixed(2));
    }

    if (item.status !== "cancelado") {
      faturamentoTotal += valorItem;
      totalCortesValidos++;
    }

    const fundoLinha = index % 2 === 0 ? "#181818" : "#202020";
    const corStatus = item.status === "cancelado"
      ? "#ff4d4d"
      : (item.status === "concluido" ? "#3d94ff" : "#00e676");

    const dataExibicao = d.includes("-") ? d.split("-").reverse().join("/") : (d || "-");

    tabelaLinhas += `
      <tr style="background-color: ${fundoLinha}; border-bottom: 1px solid #282828;">
        <td style="padding: 6px 8px; text-align: center; font-size: 11px; color: #ccc;">${escaparHtmlRelatorio(dataExibicao)}</td>
        <td style="padding: 6px 8px; text-align: center; font-size: 11px; font-weight: bold; color: #fff;">${escaparHtmlRelatorio(item.horario || "-")}</td>
        <td style="padding: 6px 8px; font-size: 11.5px; color: #ffffff;"><strong>${escaparHtmlRelatorio(item.clienteNome || "-")}</strong></td>
        <td style="padding: 6px 8px; text-align: center; font-size: 11px; color: #aaa;">${escaparHtmlRelatorio(item.clienteTelefone || "-")}</td>
        <td style="padding: 6px 8px; font-size: 11px; color: #ccc;">${servicosNomes}</td>
        <td style="padding: 6px 8px; text-align: center; font-weight: bold; color: ${corStatus}; font-size: 10.5px;">${escaparHtmlRelatorio(item.status ? item.status.toUpperCase() : "-")}</td>
        <td style="padding: 6px 8px; text-align: right; font-weight: bold; font-size: 11.5px; color: #ffffff;">R$ ${valorItem.toFixed(2).replace(".", ",")}</td>
      </tr>
    `;
  });

  // Cabeçalho da Floyd + Tabela + Card de Totalizador
  containerPDF.innerHTML = `
    <div style="border-bottom: 2px solid #e50914; padding-bottom: 10px; margin-bottom: 15px; display: flex; justify-content: space-between; align-items: flex-end;">
      <div>
        <h1 style="color: #e50914; margin: 0; font-size: 22px; letter-spacing: 1px; font-weight: 800;">FLOYD BARBERSHOP</h1>
        <p style="color: #888888; margin: 3px 0 0 0; font-size: 11px; text-transform: uppercase;">Relatório Oficial de Agendamentos e Faturamento</p>
      </div>
      <div style="text-align: right; font-size: 10.5px; color: #777777;">
        Gerado em: <strong style="color: #ccc;">${new Date().toLocaleDateString("pt-BR")} às ${new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</strong>
      </div>
    </div>

    <table style="width: 100%; border-collapse: collapse; margin-bottom: 15px; border-radius: 6px; overflow: hidden;">
      <thead>
        <tr style="background-color: #080808; border-bottom: 2px solid #e50914;">
          <th style="padding: 9px 8px; font-size: 11px; text-align: center; color: #e50914;">DATA</th>
          <th style="padding: 9px 8px; font-size: 11px; text-align: center; color: #e50914;">HORÁRIO</th>
          <th style="padding: 9px 8px; font-size: 11px; text-align: left; color: #e50914;">CLIENTE</th>
          <th style="padding: 9px 8px; font-size: 11px; text-align: center; color: #e50914;">TELEFONE</th>
          <th style="padding: 9px 8px; font-size: 11px; text-align: left; color: #e50914;">SERVIÇOS</th>
          <th style="padding: 9px 8px; font-size: 11px; text-align: center; color: #e50914;">STATUS</th>
          <th style="padding: 9px 8px; font-size: 11px; text-align: right; color: #e50914;">VALOR</th>
        </tr>
      </thead>
      <tbody>
        ${tabelaLinhas}
      </tbody>
    </table>

    <div style="background: linear-gradient(135deg, #1c1c1c, #0a0a0a); border: 1px solid #333; padding: 14px 20px; border-radius: 8px; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 4px 15px rgba(0,0,0,0.6);">
      <div>
        <span style="font-size: 11.5px; color: #888; text-transform: uppercase;">Atendimentos Válidos:</span>
        <strong style="font-size: 14px; margin-left: 8px; color: #fff;">${totalCortesValidos} cortes realizados</strong>
      </div>
      <div>
        <span style="font-size: 11.5px; color: #888; text-transform: uppercase;">Faturamento Total:</span>
        <strong style="color: #00e676; font-size: 18px; margin-left: 10px; font-weight: bold;">R$ ${faturamentoTotal.toFixed(2).replace(".", ",")}</strong>
      </div>
    </div>
  `;

  // Configura com MARGEM ZERO para o fundo preto preencher toda a folha A4
  const opt = {
    margin: 0,
    filename: `relatorio_floyd_${new Date().toISOString().slice(0, 10)}.pdf`,
    image: { type: "jpeg", quality: 0.98 },
    html2canvas: { scale: 2, useCORS: true, backgroundColor: "#121212" },
    jsPDF: { unit: "mm", format: "a4", orientation: "landscape" },
    pagebreak: { mode: "avoid-all" }
  };

  html2pdf().set(opt).from(containerPDF).save();
}
