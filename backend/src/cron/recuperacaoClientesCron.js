import cron from "node-cron";
import agendamento from "../models/Agendamentos.js";
import { enviarMensagemWhatsApp } from "../services/whatsappClient.js";

export function iniciarCronRecuperacaoClientes() {
  // Executa todos os dias às 10:00 da manhã: "0 10 * * *"
  cron.schedule("0 10 * * *", async () => {
    console.log("\n💈 [CRON RETORNO] Verificando clientes para recuperação (+25 dias)...");

    try {
      const agora = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
      const ano = agora.getFullYear();
      const mes = String(agora.getMonth() + 1).padStart(2, "0");
      const dia = String(agora.getDate()).padStart(2, "0");
      const hojeISO = `${ano}-${mes}-${dia}`;

      const URL_BASE = process.env.APP_URL || "https://floyd-barbershop.onrender.com";

      // Busca agendamentos concluídos/passados que ainda não receberam mensagem de retorno
      const agendamentosPassados = await agendamento.find({
        status: { $ne: "cancelado" },
        mensagemRetornoEnviada: { $ne: true }
      });

      for (const item of agendamentosPassados) {
        if (!item.data || !item.clienteTelefone) continue;

        // Converte a data do agendamento para objeto Date
        let dataAgendamento;
        if (item.data.includes("/")) {
          const [d, m, a] = item.data.split("/");
          dataAgendamento = new Date(`${a}-${m}-${d}T12:00:00`);
        } else {
          dataAgendamento = new Date(`${item.data}T12:00:00`);
        }

        // Calcula a diferença em dias
        const diferencaDias = Math.floor((agora - dataAgendamento) / (1000 * 60 * 60 * 24));

        // Se estiver entre 25 e 35 dias desde o último corte
        if (diferencaDias >= 25 && diferencaDias <= 35) {

          // ⚠️ REGRA DE OURO: Verifica se o cliente já tem algum agendamento futuro marcado
          const agendamentoFuturo = await agendamento.findOne({
            clienteTelefone: item.clienteTelefone,
            data: { $gte: hojeISO },
            status: { $ne: "cancelado" }
          });

          // Se já tem agendamento para hoje ou nos próximos dias, não incomoda
          if (agendamentoFuturo) {
            item.mensagemRetornoEnviada = true;
            await item.save();
            continue;
          }

          const primeiroNome = item.clienteNome ? item.clienteNome.split(" ")[0] : "Cliente";

          const mensagem = `Fala, ${primeiroNome}! ✂️\n\nJá faz quase um mês desde a sua última visita à *Floyd Barbershop*!\n\nQue tal dar aquele trato no visual para o fim de semana? Garanta seu horário com antecedência na nossa grade:\n${URL_BASE}\n\nTe esperamos por aqui! 💈`;

          console.log(`📲 Enviando convite de retorno para ${primeiroNome} (${item.clienteTelefone}) - ${diferencaDias} dias`);

          const enviado = await enviarMensagemWhatsApp(item.clienteTelefone, mensagem);

          if (enviado) {
            item.mensagemRetornoEnviada = true;
            await item.save();
          }
        }
      }
    } catch (erro) {
      console.error("❌ Erro ao rodar cron de recuperação de clientes:", erro);
    }
  });
}