import agendamento from "../models/Agendamentos.js";
import servico from "../models/Servicos.js";
import { enviarEmailConfirmacao } from "../services/emailService.js";
import { notificarClienteWhatsApp, notificarBarbeiroWhatsApp, notificarCancelamentoWhatsApp, notificarAprovacaoWhatsApp } from "../services/whatsappService.js";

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

      // CÁLCULO BLINDADO (Soma cada serviço da lista, mesmo que repetido): 
      const valorTotalReal = servicosIds.reduce((soma, id) => {
        const s = servicosCadastrados.find(item => item._id.toString() === id.toString());
        return soma + (s ? s.preco : 0);
      }, 0);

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

      notificarClienteWhatsApp({
        idAgendamento: novoAgendamento._id,
        clienteNome,
        clienteTelefone,
        data,
        horario,
        servicos: servicosCadastrados,
        valorTotal: valorTotalReal,
        detalhesPessoas: listaPessoas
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
        { new: true }
      ).populate("servicos");

      if (!agendamentoAtualizado) {
        return res.status(404).json({ mensagem: "Agendamento não encontrado." });
      }
      // SE O FLOYD CONFIRMAR O AGENDAMENTO:
      if (status === "confirmado") {
        const valorCalculado = agendamentoAtualizado.servicos?.reduce((acc, s) => acc + (s.preco || 0), 0) || 0;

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
}

export default AgendamentoController;