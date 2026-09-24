import "dotenv/config";
import app from "./src/app.js";
import conectarDataBase from "./src/dbConnect.js";
import { iniciarWhatsApp } from "./src/services/whatsappClient.js";
import { iniciarCronLembretes } from "./src/cron/lembreteCron.js"; 
import { iniciarCronPosAtendimento } from "./src/cron/posAtendimentoCron.js";
import { iniciarCronRecuperacaoClientes } from "./src/cron/recuperacaoClientesCron.js";

const PORT = process.env.PORT || 3000;

try {
  const conexao = await conectarDataBase();

  conexao.on("error", (erro) => {
    console.error("Erro de conexão com o MongoDB:", erro);
  });

  console.log("Conexão com o banco de dados realizada com sucesso!");

  iniciarWhatsApp();
  iniciarCronLembretes(); // 2. Inicia o monitoramento de lembretes a cada 30 min
  iniciarCronPosAtendimento();
  iniciarCronRecuperacaoClientes();

  app.listen(PORT, () => {
    console.log(`Servidor rodando em http://localhost:${PORT}`);
  });
} catch (erro) {
  console.error("Falha ao iniciar o servidor:", erro.message);
}