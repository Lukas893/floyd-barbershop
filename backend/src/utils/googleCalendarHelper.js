// Gera o link para adicionar o agendamento no Google Calendar do cliente
export function gerarLinkGoogleCalendar(dataStr, horarioStr, nomeCliente) {
  let ano, mes, dia;
  if (dataStr.includes("/")) {
    [dia, mes, ano] = dataStr.split("/");
  } else {
    [ano, mes, dia] = dataStr.split("-");
  }

  const [hora, min] = horarioStr.split(":").map(Number);
  
  // Cria os horários de início e término (+45 min padrão)
  const inicio = new Date(`${ano}-${mes}-${dia}T${String(hora).padStart(2, "0")}:${String(min).padStart(2, "0")}:00`);
  const fim = new Date(inicio.getTime() + 45 * 60000);

  const formatarUTC = (d) => d.toISOString().replace(/-|:|\.\d+/g, "");

  const titulo = encodeURIComponent("Corte na Floyd Barbershop ✂️");
  const detalhes = encodeURIComponent(`Horário agendado para ${nomeCliente} na Floyd Barbershop.`);
  const local = encodeURIComponent("Floyd Barbershop - Anápolis, GO");

  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${titulo}&dates=${formatarUTC(inicio)}/${formatarUTC(fim)}&details=${detalhes}&location=${local}`;
}