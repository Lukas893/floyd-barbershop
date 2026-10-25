import agendamento from "../models/Agendamentos.js";
import servico from "../models/Servicos.js";
import Bloqueio from "../models/bloqueio.js";
import Configuracao, { HORARIOS_PADRAO_FLOYD } from "../models/Configuracao.js";
import { enviarEmailConfirmacao } from "../services/emailService.js";
import {
  notificarClienteWhatsApp,
  notificarBarbeiroWhatsApp,
  notificarCancelamentoWhatsApp,
  notificarAprovacaoWhatsApp
} from "../services/whatsappService.js";
import { gerarLinkGoogleCalendar } from "../utils/googleCalendarHelper.js";
import { gerarTokenAdmin, validarTokenAdmin } from "../middlewares/authAdmin.js";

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

function avancarMinutos(horarioStr, minutosParaAdicionar) {
  let [h, m] = String(horarioStr || "08:00").split(":").map(Number);
  m += minutosParaAdicionar;
  while (m >= 60) {
    h += 1;
    m -= 60;
  }
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

async function calcularHorariosOcupadosNoDia(data) {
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
    const duracaoTotal = ag.servicos && ag.servicos.length > 0
      ? ag.servicos.reduce((soma, s) => soma + (s.duracao || s.duracaoServico || 30), 0)
      : 30;

    const blocosDe30Min = Math.ceil(duracaoTotal / 30);

    for (let i = 0; i < blocosDe30Min; i++) {
      const horarioFormatado = avancarMinutos(ag.horario, i * 30);
      if (!horariosOcupados.includes(horarioFormatado)) {
        horariosOcupados.push(horarioFormatado);
      }
    }
  });

  return horariosOcupados;
}

class AgendamentoController {
  // Listar todos os agendamentos com dados completos do serviço
  static async listarAgendamentos(req, res) {
    try {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
      const { data, status } = req.query;
      const filtro = {};

      if (data) filtro.data = data;
      if (status) filtro.status = status;

      const listaAgendamentos = await agendamento
        .find(filtro)
        .populate("servicos")
        .sort({ horario: 1 });

      res.status(200).json(listaAgendamentos);
    } catch (erro) {
      res.status(500).json({ mensagem: `${erro.message} - falha na requisição` });
    }
  }

  // Criar novo agendamento com validação completa de pausa, duração e horários ocupados
  static async cadastrarAgendamento(req, res) {
    try {
      const {
        clienteNome,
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

      const dataISO = data.includes("/") ? data.split("/").reverse().join("-") : data;

      // 1. Verifica se a data está dentro de uma pausa/férias ativa configurada no painel
      const pausaAtiva = await Bloqueio.findOne({
        dataInicio: { $lte: dataISO },
        dataFim: { $gte: dataISO }
      });

      if (pausaAtiva) {
        return res.status(409).json({
          mensagem: `A agenda está pausada neste período (${pausaAtiva.motivo || "motivos pessoais"}). Retorno em ${pausaAtiva.dataRetorno}.`
        });
      }

      // 2. Busca serviços cadastrados no banco para calcular duração e preço reais
      const servicosCadastrados = await servico.find({ _id: { $in: servicosIds } });

      const duracaoNovoAgendamento = servicosIds.reduce((soma, id) => {
        const s = servicosCadastrados.find(item => item._id.toString() === id.toString());
        return soma + (s ? (s.duracao || s.duracaoServico || 30) : 30);
      }, 0) || 30;

      const blocosNecessarios = Math.ceil(duracaoNovoAgendamento / 30);

      // 3. Verifica se todos os blocos necessários estão disponíveis no dia
      const horariosOcupados = await calcularHorariosOcupadosNoDia(data);

      for (let b = 0; b < blocosNecessarios; b++) {
        const blocoHorario = avancarMinutos(horario, b * 30);
        if (horariosOcupados.includes(blocoHorario)) {
          return res.status(409).json({
            mensagem: "Esse horário (ou parte do tempo necessário para os serviços) já está reservado. Escolha outro horário."
          });
        }
      }

      const novoAgendamento = await agendamento.create({
        clienteNome,
        clienteTelefone,
        clienteEmail: clienteEmail || "",
        detalhesPessoas: listaPessoas,
        servicos: servicosIds,
        data,
        horario,
        observacoes
      });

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

  // Atualizar apenas os status (Rota exclusiva do Admin)
  static async atualizarStatus(req, res) {
    try {
      const id = req.params.id;
      const { status } = req.body;

      const statusPermitidos = ["pendente", "confirmado", "cancelado", "concluido"];
      if (!statusPermitidos.includes(status)) {
        return res.status(400).json({ mensagem: "Status inválido." });
      }

      const agendamentoAtualizado = await agendamento.findByIdAndUpdate(
        id,
        { status },
        { returnDocument: "after" }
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
      res.status(500).json({ mensagem: `${erro.message} - falha ao atualizar status` });
    }
  }

  static async agendamentosDoDia(req, res) {
    try {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
      const { data } = req.params;
      const horariosOcupados = await calcularHorariosOcupadosNoDia(data);

      let config = await Configuracao.findOne({ chave: "agenda_floyd" }).lean();
      const horariosAtivos = (config && Array.isArray(config.horariosAtivos) && config.horariosAtivos.length > 0)
        ? config.horariosAtivos
        : HORARIOS_PADRAO_FLOYD;

      res.status(200).json({ data, horariosOcupados, horariosAtivos });
    } catch (erro) {
      res.status(500).json({ mensagem: `${erro.message} - falha ao encontrar horário` });
    }
  }

  static async listarAgendamentoPorId(req, res) {
    try {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
      const { id } = req.params;
      const item = await agendamento.findById(id).populate("servicos");

      if (!item) {
        return res.status(404).json({ mensagem: "Agendamento não encontrado." });
      }

      res.status(200).json(item);
    } catch (erro) {
      res.status(500).json({ mensagem: `${erro.message} - falha ao buscar agendamento` });
    }
  }

  // Autenticação do Barbeiro com geração de token assinado
  static async loginAdmin(req, res) {
    try {
      const { senha } = req.body;

      if (validarTokenAdmin(senha)) {
        const token = gerarTokenAdmin();
        return res.status(200).json({
          sucesso: true,
          mensagem: "Acesso autorizado!",
          token
        });
      }

      return res.status(401).json({ mensagem: "Senha incorreta. Acesso negado." });
    } catch (erro) {
      res.status(500).json({ mensagem: "Erro ao processar login." });
    }
  }

  // Rota segura para o cliente cancelar seu próprio agendamento via cancelar.html
  static async cancelarPeloCliente(req, res) {
    try {
      const { id } = req.params;
      const item = await agendamento.findById(id);

      if (!item) {
        return res.status(404).json({ mensagem: "Agendamento não encontrado." });
      }

      if (item.status === "cancelado") {
        return res.status(200).json({ mensagem: "Este agendamento já havia sido cancelado." });
      }

      if (item.status === "concluido") {
        return res.status(400).json({ mensagem: "Não é possível cancelar um atendimento já concluído." });
      }

      item.status = "cancelado";
      await item.save();

      notificarCancelamentoWhatsApp({
        clienteNome: item.clienteNome,
        clienteTelefone: item.clienteTelefone,
        data: item.data,
        horario: item.horario
      }).catch(err => console.error("Erro ao notificar cancelamento:", err.message));

      return res.status(200).json({
        mensagem: "Agendamento cancelado com sucesso!",
        agendamento: item
      });
    } catch (erro) {
      res.status(500).json({ mensagem: "Erro ao processar cancelamento." });
    }
  }

  // Redireciona links diretos do WhatsApp (/agendamentos/cancelar/:id) para a tela de confirmação (/cancelar.html?id=:id)
  static cancelarPorLink = async (req, res) => {
    const { id } = req.params;
    return res.redirect(`/cancelar.html?id=${encodeURIComponent(id)}`);
  };
}

export default AgendamentoController;
