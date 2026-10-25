import express from "express";
import rateLimit from "express-rate-limit";
import agendamentoController from "../controllers/agendamentoController.js";
import Bloqueio from "../models/bloqueio.js";
import Agendamentos from "../models/Agendamentos.js";
import Configuracao, { HORARIOS_PADRAO_FLOYD } from "../models/Configuracao.js";
import { enviarMensagemWhatsApp } from "../services/whatsappClient.js";
import { protegerAdmin } from "../middlewares/authAdmin.js";

const routes = express.Router();

// ============================================================
// CONFIGURAÇÃO DA GRADE DE HORÁRIOS DA BARBEARIA (PERSISTENTE NO MONGODB)
// ============================================================
routes.get("/configuracoes/horarios", async (req, res) => {
  try {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    let config = await Configuracao.findOne({ chave: "agenda_floyd" }).lean();
    if (!config || !Array.isArray(config.horariosAtivos) || config.horariosAtivos.length === 0) {
      return res.json({ horariosAtivos: HORARIOS_PADRAO_FLOYD });
    }
    res.json({ horariosAtivos: config.horariosAtivos });
  } catch (err) {
    res.status(500).json({ erro: err.message, horariosAtivos: HORARIOS_PADRAO_FLOYD });
  }
});

routes.put("/configuracoes/horarios", protegerAdmin, async (req, res) => {
  try {
    const { horariosAtivos } = req.body;
    if (!Array.isArray(horariosAtivos) || horariosAtivos.length === 0) {
      return res.status(400).json({ erro: "Selecione ao menos um horário ativo para a agenda." });
    }

    const horariosOrdenados = [...new Set(horariosAtivos.map(h => String(h).trim()))]
      .filter(h => /^\d{2}:\d{2}$/.test(h))
      .sort((a, b) => a.localeCompare(b));

    const config = await Configuracao.findOneAndUpdate(
      { chave: "agenda_floyd" },
      { $set: { horariosAtivos: horariosOrdenados } },
      { upsert: true, new: true }
    );

    res.json({ sucesso: true, horariosAtivos: config.horariosAtivos });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

// ============================================================
// PAUSAS E BLOQUEIOS DE AGENDA
// ============================================================

// 1. Listar pausas ativas (público para o calendário do cliente verificar feriados/férias)
routes.get("/bloqueios", async (req, res) => {
  try {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    const bloqueios = await Bloqueio.find().sort({ dataInicio: 1 });
    res.json(bloqueios);
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

// 2. Criar pausa com cancelamento e notificação automática no WhatsApp (PROTEGIDO ADMIN)
routes.post("/bloqueios", protegerAdmin, async (req, res) => {
  try {
    const { dataInicio, dataFim, motivo, dataRetorno } = req.body;
    if (!dataInicio || !dataFim || !dataRetorno) {
      return res.status(400).json({ erro: "Informe data de início, fim e retorno." });
    }

    const novo = await Bloqueio.create({ dataInicio, dataFim, motivo, dataRetorno });

    // Gera lista com todas as datas do período em ISO e BR
    const datasAfetadas = [];
    let atual = new Date(`${dataInicio}T12:00:00`);
    const fim = new Date(`${dataFim}T12:00:00`);
    while (atual <= fim) {
      const a = atual.getFullYear();
      const m = String(atual.getMonth() + 1).padStart(2, "0");
      const d = String(atual.getDate()).padStart(2, "0");
      datasAfetadas.push(`${a}-${m}-${d}`);
      datasAfetadas.push(`${d}/${m}/${a}`);
      atual.setDate(atual.getDate() + 1);
    }

    // Busca clientes marcados dentro do período de pausa
    const agendamentosAfetados = await Agendamentos.find({
      data: { $in: datasAfetadas },
      status: { $nin: ["cancelado", "concluido"] }
    });

    let canceladosCount = 0;
    for (const item of agendamentosAfetados) {
      item.status = "cancelado";
      item.observacoes = `Cancelado automaticamente por pausa/férias da barbearia (${motivo || "viagem/pessoal"})`;
      await item.save();

      const primeiroNome = item.clienteNome ? item.clienteNome.split(" ")[0] : "Cliente";
      const motivoTexto = motivo || "motivos pessoais/viagem";
      
      const mensagem = `Fala, ${primeiroNome}! ✂️ Aqui é da *Floyd Barbershop*.\n\nPassando para avisar que o barbeiro precisou pausar a agenda entre *${dataInicio.split("-").reverse().join("/")}* e *${dataFim.split("-").reverse().join("/")}* (${motivoTexto}).\n\nPor isso, o seu agendamento do dia *${item.data}* às *${item.horario}* precisou ser cancelado no sistema.\n\nOs atendimentos voltam ao normal no dia *${dataRetorno}*. Pedimos desculpas pelo imprevisto e te esperamos no retorno! 💈`;

      await enviarMensagemWhatsApp(item.clienteTelefone, mensagem).catch(() => {});
      canceladosCount++;
    }

    res.status(201).json({ novo, canceladosCount });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

// 3. Remover pausa (PROTEGIDO ADMIN)
routes.delete("/bloqueios/:id", protegerAdmin, async (req, res) => {
  try {
    await Bloqueio.findByIdAndDelete(req.params.id);
    res.json({ sucesso: true });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

// Bloqueia tentativas de adivinhação de senha: máx 5 tentativas a cada 15 min
const limitadorLoginAdmin = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { mensagem: "Muitas tentativas com senha incorreta. Tente novamente após 15 minutos." }
});

// Rotas protegidas (só o painel logado acessa):
routes.get("/agendamentos", protegerAdmin, agendamentoController.listarAgendamentos);
routes.put("/agendamentos/:id", protegerAdmin, agendamentoController.atualizarStatus);

// Rotas públicas do cliente (agendar, ver horários ocupados e cancelamento seguro):
routes.post("/agendamentos", agendamentoController.cadastrarAgendamento);
routes.get("/agendamentos/ocupado/:data", agendamentoController.agendamentosDoDia);
routes.get("/agendamentos/cancelar/:id", agendamentoController.cancelarPorLink);
routes.post("/agendamentos/:id/cancelar", agendamentoController.cancelarPeloCliente);
routes.get("/agendamentos/:id", agendamentoController.listarAgendamentoPorId);

// ROTA CAMUFLADA COM RATE LIMITER ATIVADO:
routes.post("/floyd-api/login", limitadorLoginAdmin, agendamentoController.loginAdmin);

export default routes;
