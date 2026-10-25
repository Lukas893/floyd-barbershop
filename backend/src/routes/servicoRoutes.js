import express from "express";
import servicoController from "../controllers/servicoController.js";
import { protegerAdmin } from "../middlewares/authAdmin.js";

const routes = express.Router();

routes.get("/servicos", servicoController.listarServicos);
routes.get("/servicos/categoria/:nomeCategoria", servicoController.listarServicoPorCategoria);
routes.get("/servicos/:id", servicoController.listaServicosPorId);

routes.post("/servicos", protegerAdmin, servicoController.cadastrarServico);
routes.put("/servicos/:id", protegerAdmin, servicoController.atualizarServico);
routes.delete("/servicos/:id", protegerAdmin, servicoController.excluirServico);

export default routes;
