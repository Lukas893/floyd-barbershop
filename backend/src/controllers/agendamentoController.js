import agendamento from "../models/Agendamentos.js";
import servico from "../models/Servicos.js";
import { enviarEmailConfirmacao } from "../services/emailService.js";
import { notificarClienteWhatsApp, notificarBarbeiroWhatsApp, notificarCancelamentoWhatsApp, notificarAprovacaoWhatsApp } from "../services/whatsappService.js";
import { gerarLinkGoogleCalendar } from "../utils/googleCalendarHelper.js";

function ehDomingoOuFeriadoBackend(dataStr) {
  if (!dataStr) return false;
  let ano, mes, dia;
  if (dataStr.includes("/")) {
    [dia, mes, ano] = dataStr.split("/").map(Number);
  } else {
    [ano, mes, dia] = dataStr.split("-").map(Number);
  }
  const dataObj = new Date(ano, mes - 1, dia, 12, 0, 0);
  if (dataObj.getDay() === 0) return true; // Domingo

  const FERIADOS = [
    "01/01", "21/04", "01/05", "26/07", "31/07",
    "07/09", "12/10", "02/11", "15/11", "20/11", "25/12"
  ];
  const diaMes = `${String(dia).padStart(2, "0")}/${String(mes).padStart(2, "0")}`;
  return FERIADOS.includes(diaMes);
}

class AgendamentoController{
    // Listar todos os agendamentos com dados completos do serviço
    static async listarAgendamentos(req, res) {
    try {
      const { data, status } = req.query;
      const filtro = {};

      if (data) filtro.data = data;
      if (status) filtro.status = status;

      const listaAgendamentos = await agendamento
        .find(filtro)
        .populate("servicos") // Popula o array com todos os serviços escolhidos
        .sort({ horario: 1 });

      res.status(200).json(listaAgendamentos);
    } catch (erro) {
      res.status(500).json({ mensagem: `${erro.message} - falha na requisição` });
    }
  }
    // Criar novo agendamento com validação de horário
    static async cadastrarAgendamento(req, res) {
    try {
      const { clienteNome,
              clienteTelefone, 
              clienteEmail, 
              servicos: servicosIds,
              data, 
              horario, 
              observacoes,
              detalhePessoas,
              detalhesPessoas          
            } = req.body;

      // --- VALIDAÇÃO DO NÚMERO ---
      let numLimpo = String(clienteTelefone || "").replace(/\D/g, "");
      if (!numLimpo.startsWith("55")) numLimpo = "55" + numLimpo;

      if (numLimpo.length < 12) {
        return res.status(400).json({ erro: "Número de telefone inválido. Informe DDD + Número completo." });
      }

        const listaPessoas = detalhePessoas || detalhesPessoas || [];

      // Validação: precisa escolher ao menos 1 serviço
      if (!servicosIds || servicosIds.length === 0) {
        return res.status(400).json({ mensagem: "Selecione ao menos um serviço." });
      }

      // Variação de horario ocupado:
      const dataBR = data.includes("-") ? data.split("-").reverse().join("/") : data;
      const dataISO = data.includes("/") ? data.split("/").reverse().join("-") : data;

      // Validação de horário ocupado
      const horarioOcupado = await agendamento.findOne({
        data: { $in: [data, dataBR, dataISO]} ,
        horario,
        status: { $ne: "cancelado" }
      });

      if (horarioOcupado) {
        return res.status(409).json({ mensagem: "Esse horário já está reservado. Escolha outro horário." });
      }

      const novoAgendamento = await agendamento.create({
        clienteNome,
        clienteTelefone,
        clienteEmail,
        servicos: servicosIds,
        data,
        horario,
        observacoes
      });

      // Buscar serviços cadastrado no banco
      const servicosCadastrados = await servico.find({ _id: { $in : servicosIds } });

      // CÁLCULO COM A TAXA DE DOMINGO / FERIADO (+20%):
      const somaBase = servicosIds.reduce((soma, id) => {
        const s = servicosCadastrados.find(item => item._id.toString() === id.toString());
        return soma + (s ? s.preco : 0);
      }, 0);

      const multiplicador = ehDomingoOuFeriadoBackend(data) ? 1.20 : 1.0;
      const valorTotalReal = Number((somaBase * multiplicador).toFixed(2));

      enviarEmailConfirmacao({
        idAgendamento: novoAgendamento._id,
        clienteNome,
        clienteEmail,
        data,
        horario,
        servicos: servicosCadastrados,
        valorTotal: valorTotalReal,
        detalhesPessoas: listaPessoas
      }).catch(err => console.error("Erro no envio do e-mail: ", err.message));

      const linkGoogle = gerarLinkGoogleCalendar(data, horario, clienteNome);

      notificarClienteWhatsApp({
        idAgendamento: novoAgendamento._id,
        clienteNome,
        clienteTelefone,
        data,
        horario,
        servicos: servicosCadastrados,
        valorTotal: valorTotalReal,
        detalhesPessoas: listaPessoas,
        linkGoogleCalendar: linkGoogle
      }).catch(err => console.error("Erro no whatsApp do cliente: ", err.message));

      notificarBarbeiroWhatsApp({
        clienteNome,
        clienteTelefone,
        data,
        horario,
        servicos: servicosCadastrados,
        valorTotal: valorTotalReal,
        detalhesPessoas: listaPessoas,
        observacoes
      }).catch(err => console.error("Erro no whatsApp do Floyd: ", err.message));

      res.status(201).json({ mensagem: "Agendamento realizado com sucesso!", agendamento: novoAgendamento });
    } catch (erro) {
      res.status(500).json({ mensagem: `${erro.message} - falha ao cadastrar agendamento` });
    }
  }

    // Atualizar apenas os status
    static async atualizarStatus(req, res){
    try {
      const id = req.params.id;
      const { status } = req.body;

      const agendamentoAtualizado = await agendamento.findByIdAndUpdate(
        id,
        { status },
        { returnDocument: 'after' }
      ).populate("servicos");

      if (!agendamentoAtualizado) {
        return res.status(404).json({ mensagem: "Agendamento não encontrado." });
      }
      // SE O FLOYD CONFIRMAR O AGENDAMENTO:
      if (status === "confirmado") {
        const somaBase = agendamentoAtualizado.servicos?.reduce((acc, s) => acc + (s.preco || 0), 0) || 0;
        const multiplicador = ehDomingoOuFeriadoBackend(agendamentoAtualizado.data) ? 1.20 : 1.0;
        const valorCalculado = Number((somaBase * multiplicador).toFixed(2));
        
        notificarAprovacaoWhatsApp({
          clienteNome: agendamentoAtualizado.clienteNome,
          clienteTelefone: agendamentoAtualizado.clienteTelefone,
          data: agendamentoAtualizado.data,
          horario: agendamentoAtualizado.horario,
          valorTotal: valorCalculado
        }).catch(err => console.error("Erro ao notificar aprovação no WhatsApp:", err.message));
      }

      // SE FOR CANCELAMENTO:
      if (status === "cancelado") {
        notificarCancelamentoWhatsApp({        
          clienteNome: agendamentoAtualizado.clienteNome,
          clienteTelefone: agendamentoAtualizado.clienteTelefone,
          data: agendamentoAtualizado.data,
          horario: agendamentoAtualizado.horario
        }).catch(err => console.error("Erro ao notificar cancelamento:", err.message));
      }
      res.status(200).json({
        mensagem: "Status do agendamento atualizado com sucesso!",
        agendamento: agendamentoAtualizado
      });
    } catch (erro) {
      res.status(500).json({mensagem: `${erro.message} - falha ao atualizar status`})
    }
  }

    static async agendamentosDoDia(req, res){
        try {
            const { data } = req.params;
            // Gera as duas variações da data (com traço e com barra) para não errar nunca:
            const dataBR = data.includes("-") ? data.split("-").reverse().join("/") : data;
            const dataISO = data.includes("/") ? data.split("/").reverse().join("-") : data;

            const agendamentosDoDia = await agendamento
            .find({ 
              data: { $in: [data, dataBR, dataISO] },
              status: { $ne: "cancelado" }
            })
            .populate("servicos");

            const horariosOcupados = [];

            agendamentosDoDia.forEach(ag => {
              // Soma a duração de todo serviço selecionado
              const duracaoTotal = ag.servicos && ag.servicos.length > 0
              ? ag.servicos.reduce((soma, s) => soma + (s.duracao || 30), 0) : 30;

              // Calcular quantos blocos de 30 minutos o serviços precisa
              const blocosDe30Min = Math.ceil(duracaoTotal / 30);

              // Pega hora e minutos de inicio
              let [hora, minuto] = ag.horario.split(":").map(Number);

              for (let i = 0; i < blocosDe30Min; i++) {
                const hStr = String(hora).padStart(2, "0");
                const mStr = String(minuto).padStart(2, "0");
                const horarioFormatado = `${hStr}:${mStr}`;

                if (!horariosOcupados.includes(horarioFormatado)) {
                  horariosOcupados.push(horarioFormatado);
                }

                // Avança 30 minutos para o proximo bloco
                minuto += 30;
                if (minuto >= 60) {
                  hora += 1;
                  minuto = 0;
                }
              }
            });

            res.status(200).json({ data, horariosOcupados });
        } catch (erro) {
            res.status(500).json({mensagem: `${erro.message} - falha ao encontrar horário`})

        }
    }

    static async listarAgendamentoPorId(req,res) {
      try {
        const { id } = req.params;
        const item = await agendamento.findById(id).populate("servicos");

        if (!item) {
          return res.status(404).json({ mensagem: "Agendamento não encontrado. " });
        }

        res.status(200).json(item);
      } catch (erro) {
        res.status(500).json({ mensagem: `${erro.message} - falha ao buscar agendamento` });
      }
    }

    // Autenticação simples do Barbeiro
    static async loginAdmin(req, res) {
      try {
        const { senha } = req.body;
        const senhaCorreta = (process.env.ADMIN_PASSWORD || "lucky2520880").trim();

        if (senha && senha.trim() === senhaCorreta) {
          return res.status(200).json({ sucesso: true, mensagem: "Acesso autorizado!" });
      }

        return res.status(401).json({ mensagem: "Senha incorreta. Acesso negado." });
    }   catch (erro) {
        res.status(500).json({ mensagem: "Erro ao processar login." });
    }
  }
  // Método para cancelamento direto pelo link do WhatsApp
    static cancelarPorLink = async (req, res) => {
      try {
        const { id } = req.params;
        const item = await agendamento.findById(id);

        if (!item) {
          return res.status(404).send(`
            <body style="background:#121212; color:#fff; font-family:sans-serif; text-align:center; padding:50px;">
              <h2 style="color:#e50914;">Agendamento não encontrado</h2>
              <p>Não encontramos nenhum agendamento com esse código.</p>
            </body>
          `);
        }

        if (item.status === "cancelado") {
          return res.send(`
            <body style="background:#121212; color:#fff; font-family:sans-serif; text-align:center; padding:50px;">
              <h2 style="color:#e50914;">Horário já cancelado</h2>
              <p>Este agendamento já havia sido cancelado anteriormente.</p>
            </body>
          `);
        }

        // Altera o status para cancelado (libera a vaga no site)
        item.status = "cancelado";
        await item.save();

        return res.send(`
          <!DOCTYPE html>
          <html lang="pt-BR">
          <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Agendamento Cancelado - Floyd Barbershop</title>
          </head>
          <body style="background:#121212; color:#ffffff; font-family:Arial, sans-serif; text-align:center; padding:40px 20px;">
            <div style="max-width:450px; margin:auto; background:#1c1c1c; padding:30px; border-radius:12px; border:1px solid #333; box-shadow: 0 4px 15px rgba(0,0,0,0.5);">
              <h1 style="color:#e50914; margin-bottom:10px;">Floyd Barbershop</h1>
              <h3 style="color:#4BB543; margin-top:0;">✓ Cancelamento Confirmado</h3>
              <p style="color:#ccc; font-size:1.05rem; line-height:1.5;">
                Olá, <strong>${item.clienteNome}</strong>. Seu agendamento para o dia <strong>${item.data}</strong> às <strong>${item.horario}</strong> foi cancelado e o horário foi liberado.
              </p>
              <p style="color:#888; font-size:0.9rem; margin-top:20px;">
                Agradecemos por avisar com antecedência! Quando quiser remarcar, acesse nosso site.
              </p>
            </div>
          </body>
          </html>
        `);
      } catch (erro) {
        console.error("Erro ao cancelar agendamento por link:", erro);
        res.status(500).send("Erro interno ao processar cancelamento.");
      }
    };
}

export default AgendamentoController;