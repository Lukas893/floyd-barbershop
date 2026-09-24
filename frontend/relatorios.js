// Função para gerar e baixar a planilha Excel (.CSV)
function exportarParaCSV(listaAgendamentos) {
  if (!listaAgendamentos || listaAgendamentos.length === 0) {
    alert("Nenhum agendamento encontrado para exportar.");
    return;
  }

  // Cabeçalho da planilha formatado para Excel
  let csv = "\uFEFFData;Horario;Cliente;Telefone;Servicos;Status;Valor Total\n";

  listaAgendamentos.forEach(item => {
    const servicosNomes = Array.isArray(item.servicos) 
      ? item.servicos.map(s => s.nome || "Serviço").join(" + ") 
      : "Serviço";

    let valorTotal = 0;
    if (Array.isArray(item.servicos)) {
      item.servicos.forEach(s => { 
        valorTotal += Number(s.preco || s.valor || 0); 
      });
    }

    csv += `"${item.data || ""}";"${item.horario || ""}";"${item.clienteNome || ""}";"${item.clienteTelefone || ""}";"${servicosNomes}";"${item.status || ""}";"R$ ${valorTotal.toFixed(2).replace(".", ",")}"\n`;
  });

  // Cria o arquivo virtual e dispara o download no navegador
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", `agendamentos_floyd_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}