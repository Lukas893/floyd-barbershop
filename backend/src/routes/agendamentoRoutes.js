import express from "express";
import AgendamentoController from "../controllers/agendamentoController.js";

const routes = express.Router();

routes.get("/agendamentos", AgendamentoController.listarAgendamentos);
routes.post("/agendamentos", AgendamentoController.cadastrarAgendamento);
routes.put("/agendamentos/:id", AgendamentoController.atualizarStatus);
routes.get("/agendamentos/ocupado/:data", AgendamentoController.agendamentosDoDia);
routes.get("/agendamentos/:id", AgendamentoController.listarAgendamentoPorId);
routes.post("/admin/login", AgendamentoController.loginAdmin);

export default routes;