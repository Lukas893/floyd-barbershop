import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import compression from "compression";
import { obterStatusWhatsApp } from "./services/whatsappClient.js";
import { protegerAdmin } from "./middlewares/authAdmin.js";
import agendamentoRoutes from "./routes/agendamentoRoutes.js";
import servicoRoutes from "./routes/servicoRoutes.js";
import rateLimit from "express-rate-limit";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// 1. OBRIGATÓRIO NO RENDER: identifica os IPs reais atrás do proxy
app.set("trust proxy", 1);

app.use(compression());
app.use(cors());
app.use(express.json());

// 2. FIM DO CACHE EM HTML/JS/CSS: Garante que celular e clientes sempre recebam a versão mais recente na hora
app.use(express.static(path.resolve(__dirname, "../../frontend"), {
  setHeaders: (res, filePath) => {
    if (filePath.endsWith(".html") || filePath.endsWith(".js") || filePath.endsWith(".css")) {
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
    } else {
      res.setHeader("Cache-Control", "public, max-age=86400");
    }
  }
}));

// 3. Limitador geral de requisições de API por IP
const limitador = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  message: { erro: "Muitas requisições vindas deste dispositivo. Tente novamente em alguns minutos." }
});

app.use(limitador);

// Rota protegida do status do WhatsApp (somente admin autenticado pode ver o QR Code)
app.get("/floyd-api/whatsapp-status", protegerAdmin, (req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  const status = obterStatusWhatsApp();
  res.json(status);
});

// Rota privada do Floyd:
app.get("/floyd-gestao", (req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  res.sendFile(path.resolve(__dirname, "../../frontend/floyd-gestao.html"));
});

app.use(agendamentoRoutes);
app.use(servicoRoutes);

export default app;
