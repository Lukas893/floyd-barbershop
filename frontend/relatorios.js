// Função auxiliar para converter qualquer data (DD/MM/AAAA ou AAAA-MM-DD) para ordenação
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

// Exportação organizada e ordenada para Excel (.CSV)
function exportarParaCSV(listaAgendamentos) {
  if (!listaAgendamentos || listaAgendamentos.length === 0) {
    alert("Nenhum agendamento encontrado para exportar.");
    return;
  }

  // 1. ORDENAÇÃO CRONOLÓGICA (Organiza por Data do mais antigo para o mais novo)
  const ordenados = [...listaAgendamentos].sort((a, b) => {
    return converterParaTimestamp(a.data, a.horario) - converterParaTimestamp(b.data, b.horario);
  });

  // 2. Cabeçalho formatado para o Excel em Português
  let csv = "\uFEFFData;Horário;Cliente;Telefone;Serviços;Status;Valor (R$)\n";

  let faturamentoTotal = 0;
  let totalCortesValidos = 0;

  ordenados.forEach(item => {
    const servicosNomes = Array.isArray(item.servicos) 
      ? item.servicos.map(s => s.nome || "Serviço").join(" + ") 
      : "Serviço";

    let valorItem = 0;
    if (Array.isArray(item.servicos)) {
      item.servicos.forEach(s => { 
        valorItem += Number(s.preco || s.valor || 0); 
      });
    }

    // Soma ao faturamento se não foi cancelado
    if (item.status !== "cancelado") {
      faturamentoTotal += valorItem;
      totalCortesValidos++;
    }

    const valorFormatado = `R$ ${valorItem.toFixed(2).replace(".", ",")}`;

    // Linha de cada agendamento limpa
    csv += `${item.data || ""};${item.horario || ""};${item.clienteNome || ""};${item.clienteTelefone || ""};${servicosNomes};${item.status ? item.status.toUpperCase() : ""};${valorFormatado}\n`;
  });

  // 3. Linha de TOTALIZADOR no final da planilha
  csv += `\n;;;;TOTAL GERAL:;${totalCortesValidos} cortes;R$ ${faturamentoTotal.toFixed(2).replace(".", ",")}\n`;

  // 4. Dispara o download automático do arquivo formatado
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", `relatorio_floyd_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}