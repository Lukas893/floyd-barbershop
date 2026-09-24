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

// Gera o Relatório Oficial em PDF
function exportarParaCSV(listaAgendamentos) {
  if (!listaAgendamentos || listaAgendamentos.length === 0) {
    alert("Nenhum agendamento encontrado para gerar o PDF.");
    return;
  }

  // Ordena cronologicamente
  const ordenados = [...listaAgendamentos].sort((a, b) => {
    return converterParaTimestamp(a.data, a.horario) - converterParaTimestamp(b.data, b.horario);
  });

  let faturamentoTotal = 0;
  let totalCortesValidos = 0;

  // Cria um elemento invisível para renderizar o layout do PDF
  const containerPDF = document.createElement("div");
  containerPDF.style.padding = "20px";
  containerPDF.style.fontFamily = "Arial, sans-serif";
  containerPDF.style.color = "#111";

  let tabelaLinhas = "";

  ordenados.forEach((item, index) => {
    const servicosNomes = Array.isArray(item.servicos) 
      ? item.servicos.map(s => s.nome || "Serviço").join(" + ") 
      : "Serviço";

    let valorItem = 0;
    if (Array.isArray(item.servicos)) {
      item.servicos.forEach(s => { 
        valorItem += Number(s.preco || s.valor || 0); 
      });
    }

    if (item.status !== "cancelado") {
      faturamentoTotal += valorItem;
      totalCortesValidos++;
    }

    const fundoLinha = index % 2 === 0 ? "#f9f9f9" : "#ffffff";
    const corStatus = item.status === "cancelado" ? "#c62828" : (item.status === "concluido" ? "#1565c0" : "#2e7d32");

    tabelaLinhas += `
      <tr style="background-color: ${fundoLinha}; border-bottom: 1px solid #ddd;">
        <td style="padding: 8px; text-align: center; font-size: 11px;">${item.data || "-"}</td>
        <td style="padding: 8px; text-align: center; font-size: 11px; font-weight: bold;">${item.horario || "-"}</td>
        <td style="padding: 8px; font-size: 12px;"><strong>${item.clienteNome || "-"}</strong></td>
        <td style="padding: 8px; text-align: center; font-size: 11px;">${item.clienteTelefone || "-"}</td>
        <td style="padding: 8px; font-size: 11px;">${servicosNomes}</td>
        <td style="padding: 8px; text-align: center; font-weight: bold; color: ${corStatus}; font-size: 11px;">${item.status ? item.status.toUpperCase() : "-"}</td>
        <td style="padding: 8px; text-align: right; font-weight: bold; font-size: 12px;">R$ ${valorItem.toFixed(2).replace(".", ",")}</td>
      </tr>
    `;
  });

  // Monta o cabeçalho e rodapé do documento PDF
  containerPDF.innerHTML = `
    <div style="border-bottom: 2px solid #e50914; padding-bottom: 10px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center;">
      <div>
        <h1 style="color: #121212; margin: 0; font-size: 22px;">FLOYD BARBERSHOP</h1>
        <p style="color: #666; margin: 4px 0 0 0; font-size: 12px;">Relatório Oficial de Agendamentos e Faturamento</p>
      </div>
      <div style="text-align: right; font-size: 11px; color: #777;">
        Gerado em: ${new Date().toLocaleDateString("pt-BR")} às ${new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
      </div>
    </div>

    <table style="width: 100%; border-collapse: collapse; margin-bottom: 25px;">
      <thead>
        <tr style="background-color: #121212; color: #ffffff;">
          <th style="padding: 10px 8px; font-size: 11px; text-align: center; color: #e50914;">DATA</th>
          <th style="padding: 10px 8px; font-size: 11px; text-align: center; color: #e50914;">HORÁRIO</th>
          <th style="padding: 10px 8px; font-size: 11px; text-align: left; color: #e50914;">CLIENTE</th>
          <th style="padding: 10px 8px; font-size: 11px; text-align: center; color: #e50914;">TELEFONE</th>
          <th style="padding: 10px 8px; font-size: 11px; text-align: left; color: #e50914;">SERVIÇOS</th>
          <th style="padding: 10px 8px; font-size: 11px; text-align: center; color: #e50914;">STATUS</th>
          <th style="padding: 10px 8px; font-size: 11px; text-align: right; color: #e50914;">VALOR</th>
        </tr>
      </thead>
      <tbody>
        ${tabelaLinhas}
      </tbody>
    </table>

    <div style="background-color: #121212; color: #ffffff; padding: 15px 20px; border-radius: 6px; display: flex; justify-content: space-between; align-items: center;">
      <div>
        <span style="font-size: 12px; color: #aaa;">ATENDIMENTOS VÁLIDOS:</span>
        <strong style="font-size: 14px; margin-left: 5px;">${totalCortesValidos} cortes</strong>
      </div>
      <div>
        <span style="font-size: 12px; color: #aaa;">FATURAMENTO TOTAL:</span>
        <strong style="color: #00e676; font-size: 18px; margin-left: 8px;">R$ ${faturamentoTotal.toFixed(2).replace(".", ",")}</strong>
      </div>
    </div>
  `;

  // Configuração do gerador de PDF
  const opt = {
    margin: 10,
    filename: `relatorio_floyd_${new Date().toISOString().slice(0, 10)}.pdf`,
    image: { type: "jpeg", quality: 0.98 },
    html2canvas: { scale: 2, useCORS: true },
    jsPDF: { unit: "mm", format: "a4", orientation: "landscape" }
  };

  // Dispara a geração e o download direto do .PDF
  html2pdf().set(opt).from(containerPDF).save();
}