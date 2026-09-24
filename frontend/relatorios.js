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

// Gera o Relatório Oficial em PDF com TEMA DARK da Floyd Barbershop
function exportarParaCSV(listaAgendamentos) {
  if (!listaAgendamentos || listaAgendamentos.length === 0) {
    alert("Nenhum agendamento encontrado para gerar o PDF.");
    return;
  }

  // Ordena cronologicamente (do mais antigo para o mais novo)
  const ordenados = [...listaAgendamentos].sort((a, b) => {
    return converterParaTimestamp(a.data, a.horario) - converterParaTimestamp(b.data, b.horario);
  });

  let faturamentoTotal = 0;
  let totalCortesValidos = 0;

  // Cria o container com FUNDO PRETO e fonte branca
  const containerPDF = document.createElement("div");
  containerPDF.style.backgroundColor = "#121212";
  containerPDF.style.padding = "25px";
  containerPDF.style.fontFamily = "Segoe UI, Arial, sans-serif";
  containerPDF.style.color = "#ffffff";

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

    // Linhas zebradas escuras (fundo preto e cinza bem escuro)
    const fundoLinha = index % 2 === 0 ? "#181818" : "#202020";
    
    // Cores vibrantes para o status no fundo preto
    const corStatus = item.status === "cancelado" 
      ? "#ff4d4d" 
      : (item.status === "concluido" ? "#3d94ff" : "#00e676");

    tabelaLinhas += `
      <tr style="background-color: ${fundoLinha}; border-bottom: 1px solid #2d2d2d;">
        <td style="padding: 10px 8px; text-align: center; font-size: 11px; color: #ddd;">${item.data || "-"}</td>
        <td style="padding: 10px 8px; text-align: center; font-size: 11px; font-weight: bold; color: #fff;">${item.horario || "-"}</td>
        <td style="padding: 10px 8px; font-size: 12px; color: #ffffff;"><strong>${item.clienteNome || "-"}</strong></td>
        <td style="padding: 10px 8px; text-align: center; font-size: 11px; color: #aaa;">${item.clienteTelefone || "-"}</td>
        <td style="padding: 10px 8px; font-size: 11px; color: #ccc;">${servicosNomes}</td>
        <td style="padding: 10px 8px; text-align: center; font-weight: bold; color: ${corStatus}; font-size: 11px;">${item.status ? item.status.toUpperCase() : "-"}</td>
        <td style="padding: 10px 8px; text-align: right; font-weight: bold; font-size: 12px; color: #ffffff;">R$ ${valorItem.toFixed(2).replace(".", ",")}</td>
      </tr>
    `;
  });

  // Cabeçalho da Floyd + Tabela + Card de Totalizador Dark
  containerPDF.innerHTML = `
    <div style="border-bottom: 2px solid #e50914; padding-bottom: 12px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-end;">
      <div>
        <h1 style="color: #e50914; margin: 0; font-size: 24px; letter-spacing: 1px; font-weight: 800;">FLOYD BARBERSHOP</h1>
        <p style="color: #888888; margin: 5px 0 0 0; font-size: 12px; text-transform: uppercase;">Relatório Oficial de Agendamentos e Faturamento</p>
      </div>
      <div style="text-align: right; font-size: 11px; color: #777777;">
        Gerado em: <strong style="color: #ccc;">${new Date().toLocaleDateString("pt-BR")} às ${new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</strong>
      </div>
    </div>

    <table style="width: 100%; border-collapse: collapse; margin-bottom: 25px; border-radius: 6px; overflow: hidden;">
      <thead>
        <tr style="background-color: #080808; border-bottom: 2px solid #e50914;">
          <th style="padding: 12px 8px; font-size: 11px; text-align: center; color: #e50914;">DATA</th>
          <th style="padding: 12px 8px; font-size: 11px; text-align: center; color: #e50914;">HORÁRIO</th>
          <th style="padding: 12px 8px; font-size: 11px; text-align: left; color: #e50914;">CLIENTE</th>
          <th style="padding: 12px 8px; font-size: 11px; text-align: center; color: #e50914;">TELEFONE</th>
          <th style="padding: 12px 8px; font-size: 11px; text-align: left; color: #e50914;">SERVIÇOS</th>
          <th style="padding: 12px 8px; font-size: 11px; text-align: center; color: #e50914;">STATUS</th>
          <th style="padding: 12px 8px; font-size: 11px; text-align: right; color: #e50914;">VALOR</th>
        </tr>
      </thead>
      <tbody>
        ${tabelaLinhas}
      </tbody>
    </table>

    <div style="background: linear-gradient(135deg, #1c1c1c, #0a0a0a); border: 1px solid #333; padding: 18px 24px; border-radius: 8px; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 4px 15px rgba(0,0,0,0.6);">
      <div>
        <span style="font-size: 12px; color: #888; text-transform: uppercase;">Atendimentos Válidos:</span>
        <strong style="font-size: 15px; margin-left: 8px; color: #fff;">${totalCortesValidos} cortes realizados</strong>
      </div>
      <div>
        <span style="font-size: 12px; color: #888; text-transform: uppercase;">Faturamento Total:</span>
        <strong style="color: #00e676; font-size: 20px; margin-left: 10px; font-weight: bold;">R$ ${faturamentoTotal.toFixed(2).replace(".", ",")}</strong>
      </div>
    </div>
  `;

  // Configuração do html2pdf com fundo preto renderizado
  const opt = {
    margin: 8,
    filename: `relatorio_floyd_${new Date().toISOString().slice(0, 10)}.pdf`,
    image: { type: "jpeg", quality: 0.98 },
    html2canvas: { scale: 2, useCORS: true, backgroundColor: "#121212" },
    jsPDF: { unit: "mm", format: "a4", orientation: "landscape" }
  };

  // Dispara a geração do PDF Dark
  html2pdf().set(opt).from(containerPDF).save();
}