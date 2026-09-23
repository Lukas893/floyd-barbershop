import dotenv from "dotenv";
import { fileURLToPath } from "url";
import path from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

// Envio de E-mail de Alta Confiabilidade via API HTTP Brevo (Sem bloqueio de porta)
export async function enviarEmailConfirmacao({ 
  idAgendamento, 
  clienteNome, 
  clienteEmail, 
  data, 
  horario, 
  servicos, 
  valorTotal, 
  detalhesPessoas 
}) {
  if (!clienteEmail) return;

  const totalFormatado = Number(valorTotal || 0).toFixed(2);
  const qtdPessoas = detalhesPessoas?.length || 1;
  const BASE_URL = process.env.BASE_URL || "http://localhost:3000";
  const linkCancelar = `${BASE_URL}/cancelar.html?id=${idAgendamento}`;

  // Monta a lista detalhada de cada pessoa e seus cortes
  let listaAtendimentosHtml = "";
  if (detalhesPessoas && detalhesPessoas.length > 0) {
    listaAtendimentosHtml = detalhesPessoas.map((p, idx) => {
      const nomes = p.servicos.map(id => {
        const s = servicos?.find(item => item._id.toString() === id.toString());
        return s ? s.nome : "Serviço";
      }).join(" + ");

      const subtotal = p.servicos.reduce((soma, id) => {
        const s = servicos?.find(item => item._id.toString() === id.toString());
        return soma + (s ? s.preco : 0);
      }, 0);

      const nomePessoa = p.nome || `Pessoa ${idx + 1}`;
      return `
        <li style="margin-bottom: 8px; color: #dddddd; font-size: 14px;">
          <strong style="color: #e5242d;">${nomePessoa}:</strong> ${nomes} 
          <span style="color: #2ecc71; font-weight: bold; float: right;">R$ ${subtotal.toFixed(2)}</span>
        </li>
      `;
    }).join("");
  } else {
    const nomes = servicos && servicos.length > 0 ? servicos.map(s => s.nome).join(" + ") : "Serviços da Barbearia";
    listaAtendimentosHtml = `<li style="color: #dddddd; font-size: 14px;">${nomes}</li>`;
  }

  const conteudoHtml = `
    <div style="background-color: #0c0c0c; color: #f5f5f5; font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 35px 25px; border-radius: 12px; border: 1px solid rgba(229, 36, 45, 0.4);">
      
      <!-- Cabeçalho Floyd -->
      <div style="text-align: center; margin-bottom: 25px;">
        <h1 style="color: #ffffff; font-size: 36px; letter-spacing: 8px; margin: 0; font-family: 'Arial Black', Impact, sans-serif; text-transform: uppercase;">FLOYD</h1>
        <p style="color: #e5242d; font-size: 13px; letter-spacing: 6px; font-weight: bold; margin: 4px 0 10px; text-transform: uppercase;">- BARBERSHOP -</p>
        <p style="color: #777777; font-size: 10px; letter-spacing: 2px; text-transform: uppercase; margin: 0;">Tradição, Estilo e Atendimento de Excelência</p>
      </div>

      <!-- Caixa de Detalhes -->
      <div style="background-color: #141414; padding: 22px; border-radius: 8px; border-left: 4px solid #e5242d; box-shadow: 0 4px 15px rgba(0,0,0,0.5);">
        <h2 style="color: #ffffff; font-size: 18px; margin-top: 0; margin-bottom: 8px;">Fala, ${clienteNome}! 👋</h2>
        <p style="color: #cccccc; font-size: 14px; margin-bottom: 15px;">Seu agendamento para <strong>${qtdPessoas} pessoa(s)</strong> na <strong>Floyd Barbershop</strong> foi confirmado com sucesso.</p>

        <hr style="border: 0; border-top: 1px solid rgba(255,255,255,0.08); margin: 15px 0;">

        <p style="margin: 8px 0; color: #bbbbbb; font-size: 14px;">📅 <strong>Data:</strong> ${data}</p>
        <p style="margin: 8px 0; color: #bbbbbb; font-size: 14px;">⏰ <strong>Horário de Início:</strong> ${horario}</p>

        <p style="margin: 14px 0 8px 0; color: #ffffff; font-size: 14px;">✂️ <strong>Atendimentos em sequência:</strong></p>
        <ul style="padding-left: 20px; margin: 0 0 15px 0;">
          ${listaAtendimentosHtml}
        </ul>

        <p style="margin: 12px 0 0 0; color: #2ecc71; font-size: 16px; font-weight: bold;">
          💰 <strong>Valor Total do Grupo:</strong> R$ ${totalFormatado}
        </p>

        <!-- Botão de Cancelamento -->
        <div style="margin-top: 20px; padding: 15px; background: #1c1c1c; border-radius: 6px; text-align: center;">
          <p style="margin: 0 0 10px 0; color: #aaa; font-size: 13px;">Precisa cancelar ou liberar a sua vaga?</p>
          <a href="${linkCancelar}" style="display: inline-block; background: #e5242d; color: #ffffff; text-decoration: none; padding: 10px 20px; border-radius: 6px; font-weight: bold; font-size: 13px;">
            Cancelar Meu Agendamento
          </a>
        </div>
      </div>

      <div style="text-align: center; margin-top: 25px; color: #666666; font-size: 12px; line-height: 1.5;">
        <p style="margin-bottom: 5px;">Te esperamos no horário marcado! Floyd Barbershop.</p>
        <p style="color: #444444; font-size: 11px; margin-top: 10px;">© 2026 Floyd Barbershop. Todos os direitos reservados.</p>
      </div>

    </div>
  `;

  // Disparo via API HTTP Brevo (Porta 443 - Imune a bloqueios de nuvem)
  const apiKey = process.env.BREVO_API_KEY;
  const remetente = process.env.EMAIL_USER || "lukas12062019@gmail.com";

  if (!apiKey) {
    console.error("⚠️ BREVO_API_KEY não encontrada nas variáveis de ambiente.");
    return;
  }

  try {
    const resposta = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "accept": "application/json",
        "api-key": apiKey,
        "content-type": "application/json"
      },
      body: JSON.stringify({
        sender: { name: "Floyd Barbershop", email: remetente },
        to: [{ email: clienteEmail, name: clienteNome }],
        subject: `✂️ Agendamento Confirmado (${qtdPessoas} pessoa(s)) - Floyd Barbershop`,
        htmlContent: conteudoHtml
      })
    });

    if (resposta.ok) {
      console.log(`✉️ E-mail de confirmação entregue via API para ${clienteEmail}`);
    } else {
      const errData = await resposta.json();
      console.error("Erro na API do Brevo:", errData);
    }
  } catch (erro) {
    console.error("Falha ao enviar e-mail via API:", erro.message);
  }
}