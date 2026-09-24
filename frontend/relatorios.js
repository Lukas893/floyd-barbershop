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

// Gera a planilha com linhas e colunas reais no estilo da Floyd Barbershop
function exportarParaCSV(listaAgendamentos) {
  if (!listaAgendamentos || listaAgendamentos.length === 0) {
    alert("Nenhum agendamento encontrado para exportar.");
    return;
  }

  // Ordena cronologicamente por dia e horário
  const ordenados = [...listaAgendamentos].sort((a, b) => {
    return converterParaTimestamp(a.data, a.horario) - converterParaTimestamp(b.data, b.horario);
  });

  let faturamentoTotal = 0;
  let totalCortesValidos = 0;

  // Monta tabela formatada com visual para o Excel
  let html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
    <head>
      <meta charset="utf-8">
      <style>
        table { border-collapse: collapse; width: 100%; font-family: Segoe UI, Arial, sans-serif; font-size: 11pt; }
        th { background-color: #121212; color: #e50914; font-weight: bold; border: 1px solid #333333; padding: 12px 10px; text-align: center; }
        td { border: 1px solid #cccccc; padding: 10px; vertical-align: middle; }
        .zebrado { background-color: #f7f7f7; }
        .centro { text-align: center; }
        .direita { text-align: right; font-weight: bold; }
        .status-confirmado { color: #2e7d32; font-weight: bold; }
        .status-cancelado { color: #c62828; font-weight: bold; }
        .status-concluido { color: #1565c0; font-weight: bold; }
        .total-linha { background-color: #121212; color: #ffffff; font-weight: bold; font-size: 12pt; border: 2px solid #000000; }
        .total-valor { color: #00e676; font-size: 13pt; text-align: right; font-weight: bold; }
      </style>
    </head>
    <body>
      <h2 style="color: #121212; margin-bottom: 15px;">FLOYD BARBERSHOP - RELATÓRIO DE AGENDAMENTOS E FATURAMENTO</h2>
      <table>
        <thead>
          <tr>
            <th>DATA</th>
            <th>HORÁRIO</th>
            <th>NOME DO CLIENTE</th>
            <th>TELEFONE / WHATSAPP</th>
            <th>SERVIÇOS REALIZADOS</th>
            <th>STATUS</th>
            <th>VALOR</th>
          </tr>
        </thead>
        <tbody>
  `;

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

    const classeLinha = index % 2 === 0 ? "zebrado" : "";
    const classeStatus = item.status ? `status-${item.status.toLowerCase()}` : "";

    html += `
      <tr class="${classeLinha}">
        <td class="centro">${item.data || "-"}</td>
        <td class="centro">${item.horario || "-"}</td>
        <td><strong>${item.clienteNome || "-"}</strong></td>
        <td class="centro">${item.clienteTelefone || "-"}</td>
        <td>${servicosNomes}</td>
        <td class="centro ${classeStatus}">${item.status ? item.status.toUpperCase() : "-"}</td>
        <td class="direita">R$ ${valorItem.toFixed(2).replace(".", ",")}</td>
      </tr>
    `;
  });

  html += `
        </tbody>
        <tfoot>
          <tr class="total-linha">
            <td colspan="5" style="text-align: right; padding: 12px;">TOTAL FATURADO (${totalCortesValidos} CORTES):</td>
            <td class="centro" style="color: #00e676;">${totalCortesValidos} ATENDIMENTOS</td>
            <td class="total-valor">R$ ${faturamentoTotal.toFixed(2).replace(".", ",")}</td>
          </tr>
        </tfoot>
      </table>
    </body>
    </html>
  `;

  // Baixa como arquivo Excel nativo (.xls) com tabela real
  const blob = new Blob([html], { type: "application/vnd.ms-excel;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", `relatorio_floyd_${new Date().toISOString().slice(0, 10)}.xls`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}