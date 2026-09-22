import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import routes from "./routes/agendamentoRoutes.js";
import { obterQrCodeAtual } from "./services/whatsappClient.js";
import agendamentoRoutes from "./routes/agendamentoRoutes.js";
import servicoRoutes from "./routes/servicoRoutes.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

app.use(cors());
app.use(express.json());

app.use(express.static(path.resolve(__dirname, "../../frontend")));

// Rota para exibir o QR Code em imagem nítida na web
app.get("/qr", (req, res) => {
  const qr = obterQrCodeAtual();

  if (!qr) {
    return res.send(`
      <div style="background: #121212; color: #fff; font-family: sans-serif; text-align: center; padding: 50px; min-height: 100vh;">
        <h2 style="color: #2ecc71;">✅ WhatsApp Conectado!</h2>
        <p style="color: #aaa;">O WhatsApp da barbearia já está autenticado e pronto para disparar.</p>
        <a href="/" style="color: #e5242d; text-decoration: none; font-weight: bold;">Ir para o site</a>
      </div>
    `);
  }

  const urlImagem = `https://api.qrserver.com/v1/create-qr-code/?size=320x320&data=${encodeURIComponent(qr)}`;

  res.send(`
    <div style="background: #121212; color: #fff; font-family: sans-serif; text-align: center; padding: 40px; min-height: 100vh;">
      <h2 style="color: #e5242d; margin-top: 0;">Floyd Barbershop - Conectar WhatsApp</h2>
      <p style="color: #ccc; margin-bottom: 25px;">Abra o WhatsApp no celular > <strong>Aparelhos conectados</strong> > <strong>Conectar um aparelho</strong> e aponte para a imagem abaixo:</p>
      
      <div style="background: #fff; display: inline-block; padding: 15px; border-radius: 12px; box-shadow: 0 0 25px rgba(229, 36, 45, 0.4);">
        <img src="${urlImagem}" alt="QR Code WhatsApp" style="display: block; width: 320px; height: 320px;" />
      </div>

      <p style="color: #777; font-size: 13px; margin-top: 20px;">Atualize a página (F5) caso o QR Code expire.</p>
    </div>
  `);
});

app.use(routes);

export default app;