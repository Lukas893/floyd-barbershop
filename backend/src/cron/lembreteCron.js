import cron from "node-cron";
import agendamento from "../models/agendamento.js";
import { enviarMensagemWhatsApp } from "../services/whatsappClient.js"; // Importa sua função real!

export function iniciarCronLembretes() {
  // Executa a cada 30 minutos
  cron.schedule("*/30 * * * *", async () => {
    console.log("⏰ [CRON] Verificando agendamentos para envio de lembretes...");

    try {
      const agora = new Date();

      // Formata data de hoje em YYYY-MM-DD
      const ano = agora.getFullYear();
      const mes = String(agora.getMonth() + 1).padStart(2, "0");
      const dia = String(agora.getDate()).padStart(2, "0");
      const hojePadrao = `${ano}-${mes}-${dia}`;

      const minutosAtuais = agora.getHours() * 60 + agora.getMinutes();

      // Busca agendamentos de hoje não cancelados que ainda não receberam lembrete
      const agendamentosHoje = await agendamento.find({
        data: hojePadrao,
        lembreteEnviado: false,
        status: { $ne: "cancelado" }
      });

      for (const item of agendamentosHoje) {
        if (!item.horario) continue;

        const [h, m] = item.horario.split(":").map(Number);
        const minutosAgendamento = h * 60 + m;
        const diferencaMinutos = minutosAgendamento - minutosAtuais;

        // Janela de 1h30 a 2h05 antes do corte (90 a 125 min)
        if (diferencaMinutos >= 90 && diferencaMinutos <= 125) {
          const primeiroNome = item.clienteNome ? item.clienteNome.split(" ")[0] : "Cliente";
          const mensagem = `Fala, ${primeiroNome}! ✂️ Passando para lembrar do seu horário hoje às ${item.horario} na Floyd Barbershop. Te esperamos daqui a pouco!`;

          console.log(`📲 Enviando lembrete para ${primeiroNome} (${item.clienteTelefone})`);

          // Dispara a mensagem pelo Baileys
          const enviado = await enviarMensagemWhatsApp(item.clienteTelefone, mensagem);

          // Marca no banco como enviado apenas se a mensagem foi disparada com sucesso
          if (enviado) {
            item.lembreteEnviado = true;
            await item.save();
          }
        }
      }
    } catch (erro) {
      console.error("Erro ao executar cron de lembretes:", erro);
    }
  });
}