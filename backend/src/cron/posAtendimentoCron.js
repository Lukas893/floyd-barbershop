import cron from "node-cron";
import agendamento from "../models/Agendamentos.js";
import { enviarMensagemWhatsApp } from "../services/whatsappClient.js";

export function iniciarCronPosAtendimento() {
  // Executa a cada 30 minutos
  cron.schedule("*/30 * * * *", async () => {
    try {
      // Pega data e hora no fuso de Brasília
      const agora = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
      const ano = agora.getFullYear();
      const mes = String(agora.getMonth() + 1).padStart(2, "0");
      const dia = String(agora.getDate()).padStart(2, "0");

      const hojeISO = `${ano}-${mes}-${dia}`;
      const hojeBR = `${dia}/${mes}/${ano}`;

      const minutosAtuais = agora.getHours() * 60 + agora.getMinutes();

      // Busca agendamentos de hoje que ainda não receberam a mensagem pós-corte
      const agendamentosHoje = await agendamento.find({
        data: { $in: [hojeISO, hojeBR] },
        avaliacaoEnviada: { $ne: true },
        status: { $nin: ["cancelado"] }
      });

      for (const item of agendamentosHoje) {
        if (!item.horario) continue;

        const [h, m] = item.horario.split(":").map(Number);
        const minutosAgendamento = h * 60 + m;

        // Tempo decorrido desde o horário marcado (positivo significa que o horário já passou)
        const tempoDecorrido = minutosAtuais - minutosAgendamento;

        // Dispara entre 60 e 150 minutos (1h a 2h30) após o início do corte
        if (tempoDecorrido >= 60 && tempoDecorrido <= 150) {
          const primeiroNome = item.clienteNome ? item.clienteNome.split(" ")[0] : "Cliente";

          // Coloque aqui o link de avaliação do Google Maps da sua barbearia
          const LINK_GOOGLE_AVALIACAO = "https://share.google/eu13UD22tafv5a0Qc";

          const mensagem = `Fala, ${primeiroNome}! ✂️\n\nPassando para agradecer pela visita à Floyd Barbershop hoje! Esperamos que tenha curtido o corte e o atendimento.\n\nSe você gostou da experiência, poderia deixar uma avaliação de 5 estrelas pra gente no Google? Isso fortalece demais o nosso trabalho:\n${LINK_GOOGLE_AVALIACAO}\n\nTmj e até a próxima! 💈`;

          console.log(`⭐ Disparando agradecimento pós-corte para ${primeiroNome} (${item.clienteTelefone})...`);

          const enviado = await enviarMensagemWhatsApp(item.clienteTelefone, mensagem);

          if (enviado) {
            item.avaliacaoEnviada = true;
            await item.save();
            console.log(`✅ Agradecimento registrado para ${primeiroNome}`);
          }
        }
      }
    } catch (erro) {
      console.error("❌ Erro ao rodar cron de pós-atendimento:", erro);
    }
  });
}