import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import compression from "compression";
import { obterQrCodeAtual } from "./services/whatsappClient.js";
import agendamentoRoutes from "./routes/agendamentoRoutes.js";
import servicoRoutes from "./routes/servicoRoutes.js";
import rateLimit from "express-rate-limit";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// 1. OBRIGATÓRIO NO RENDER: identifica os IPs reais atrás do proxy
app.set("trust proxy", 1);

// 2. Limitador geral de requisições por IP
const limitador = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { erro: "Muitas requisições vindas deste dispositivo. Tente novamente em alguns minutos." }
});

app.use(limitador);
app.use(compression());
app.use(cors());
app.use(express.json());

// 3. FIM DO CACHE: Garante que celular e clientes sempre recebam a versão mais recente na hora
app.use(express.static(path.resolve(__dirname, "../../frontend"), {
  setHeaders: (res, filePath) => {
    if (filePath.endsWith(".html")) {
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
    } else {
      res.setHeader("Cache-Control", "public, max-age=86400");
    }
  }
}));
// Rota camuflada do status do WhatsApp (sem expor /admin/)
app.get("/floyd-api/whatsapp-status", (req, res) => {
  const qr = obterQrCodeAtual();

  if (!qr) {
    return res.json({ conectado: true, qr: null });
  }

  res.json({ conectado: false, qr: qr });
});

// Rota privada do Floyd:
app.get("/floyd-gestao", (req, res) => {
  res.sendFile(path.resolve(__dirname, "../../frontend/floyd-gestao.html"));
});

app.use(agendamentoRoutes);
app.use(servicoRoutes);

export default app;