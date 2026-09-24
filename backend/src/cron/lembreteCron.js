import cron from "node-cron";
import { enviarMensagemWhatsApp } from "../services/whatsappClient.js";
import agendamento from "../models/Agendamentos.js";

export function iniciarCronLembretes() {
  // Roda a cada 30 minutos (ou a cada 5 minutos se quiser testar mais rápido: "*/5 * * * *")
  cron.schedule("*/30 * * * *", async () => {
    console.log("\n⏰ [CRON] Verificando agendamentos para envio de lembretes...");

    try {
      // 1. Pega a data e hora atual no Fuso Horário de Brasília (evita erro de fuso no Render/Servidor)
      const agora = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
      
      const ano = agora.getFullYear();
      const mes = String(agora.getMonth() + 1).padStart(2, "0");
      const dia = String(agora.getDate()).padStart(2, "0");

      const hojeISO = `${ano}-${mes}-${dia}`;       // 2026-09-24
      const hojeBR = `${dia}/${mes}/${ano}`;        // 24/09/2026

      const minutosAtuais = agora.getHours() * 60 + agora.getMinutes();
      console.log(`[CRON] Horário atual considerado: ${String(agora.getHours()).padStart(2, "0")}:${String(agora.getMinutes()).padStart(2, "0")}`);

      // 2. Busca agendamentos aceitando tanto YYYY-MM-DD quanto DD/MM/YYYY
      // e usando $ne: true para incluir agendamentos antigos
      const agendamentosHoje = await agendamento.find({
        data: { $in: [hojeISO, hojeBR] },
        lembreteEnviado: { $ne: true },
        status: { $nin: ["cancelado", "concluido"] }
      });

      console.log(`[CRON] Agendamentos encontrados para hoje sem lembrete: ${agendamentosHoje.length}`);

      for (const item of agendamentosHoje) {
        if (!item.horario) continue;

        const [h, m] = item.horario.split(":").map(Number);
        const minutosAgendamento = h * 60 + m;
        const diferencaMinutos = minutosAgendamento - minutosAtuais;

        console.log(`[CRON] Cliente: ${item.clienteNome} | Horário: ${item.horario} | Falta: ${diferencaMinutos} minutos`);

        // Janela de disparo: entre 1h30 e 2h05 antes (90 a 125 minutos)
        if (diferencaMinutos >= 90 && diferencaMinutos <= 125) {
          const primeiroNome = item.clienteNome ? item.clienteNome.split(" ")[0] : "Cliente";
         // URL da Floyd Barbershop no Render
          const URL_BASE = process.env.APP_URL || "https://floyd-barbershop.onrender.com";
          const linkCancelamento = `${URL_BASE}/agendamentos/cancelar/${item._id}`;

          const mensagem = `Fala, ${primeiroNome}! ✂️ Passando para lembrar do seu horário hoje às ${item.horario} na Floyd Barbershop. Te esperamos daqui a pouco!\n\nCaso tenha algum imprevisto e precise cancelar para liberar a vaga, basta clicar no link abaixo:\n${linkCancelamento}`;

          console.log(`📲 Disparando WhatsApp para ${primeiroNome} (${item.clienteTelefone})...`);

          const enviado = await enviarMensagemWhatsApp(item.clienteTelefone, mensagem);

          if (enviado) {
            item.lembreteEnviado = true;
            await item.save();
            console.log(`✅ Lembrete registrado no banco como enviado para ${primeiroNome}`);
          }
        }
      }
    } catch (erro) {
      console.error("❌ Erro ao rodar cron de lembretes:", erro);
    }
  });
}