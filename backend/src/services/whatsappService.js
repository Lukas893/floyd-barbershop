import { enviarMensagemWhatsApp } from "./whatsappClient.js";

const NUMERO_BARBEIRO = process.env.WHATSAPP_BARBEIRO || "5562993698573";

// Função que formata a lista de pessoas e corte com emojis
function formatarTextoPessoas(detalhesPessoas, servicosCadastrados) {
  if (!detalhesPessoas || detalhesPessoas.length === 0) return "Serviços da Barbearia";

  return detalhesPessoas.map((p, idx) => {
    // Pega o nome e serviços desta pessoa
    const nomes = p.servicos.map(id => {
      const s = servicosCadastrados?.find(item => item._id.toString() === id.toString());
      return s ? s.nome : "Serviço";
    }).join(" + ");

    // Calcula o subtotal individual desta pessoa
    const subtotal = p.servicos.reduce((soma, id) => {
      const idLimpo = (id?._id || id).toString();
      const s = servicosCadastrados?.find(item => item._id.toString() === idLimpo);
      return soma + (s ? s.preco : 0);
    }, 0); 

    const nomePessoa = p.nome || `Pessoa ${idx + 1}`;
    return `• *${nomePessoa}:* ${nomes || "Nenhum serviço"} (R$ ${subtotal.toFixed(2)})`;
  }).join("\n");
}

//  Mensagem automática para o CLIENTE
export async function notificarClienteWhatsApp({ idAgendamento, clienteNome, clienteTelefone, data, horario, valorTotal, detalhesPessoas, servicos, servicosCadastrados, linkGoogleCalendar}) {
  const listaServicos = servicosCadastrados || servicos || [];
  const totalFormatado = Number(valorTotal || 0).toFixed(2);
  const qtdPessoas = detalhesPessoas?.length || 1;
  const BASE_URL = process.env.BASE_URL || "http://localhost:3000";
  const linkCancelar = `${BASE_URL}/cancelar.html?id=${idAgendamento}`;
  const listaAtendimentos = formatarTextoPessoas(detalhesPessoas, listaServicos );
  
  const mensagem = 
  `Fala, *${clienteNome}*! ✂️

  Recebemos sua solicitação de agendamento para *${qtdPessoas} pessoa(s)* na *Floyd Barbershop*!

  📅 *Data:* ${data}
  ⏰ *Horário Solicitado:* ${horario}

  ✂️ *Atendimentos:*
    ${listaAtendimentos}

  💰 *Valor Previsto:* R$ ${totalFormatado}

  ⏳ *Status:* AGUARDANDO APROVAÇÃO DO BARBEIRO
  O Floyd já foi notificado. Assim que ele confirmar seu horário na agenda, você receberá a aprovação aqui!

  🗓️ *Adicionar ao Google Agenda:*
    ${linkGoogleCalendar}

  ⚠️ *Precisa cancelar o pedido?*
  Acesse: ${linkCancelar}`;;
    
    if (clienteTelefone) {
      await enviarMensagemWhatsApp(clienteTelefone, mensagem);
    }
  }
  
  // 2. Alerta automático para o BARBEIRO (Floyd)
export async function notificarBarbeiroWhatsApp({ clienteNome, clienteTelefone, data, horario, valorTotal, observacoes, servicos, detalhesPessoas, servicosCadastrados }) {
  const listaServicos = servicosCadastrados || servicos || [];
  const totalFormatado = Number(valorTotal || 0).toFixed(2);
  const qtdPessoas = detalhesPessoas?.length || 1;
  const listaAtendimentos = formatarTextoPessoas(detalhesPessoas, listaServicos);
  

  let mensagem = 
  `🔔 *NOVO AGENDAMENTO RECEBIDO!* (${qtdPessoas} pessoa${qtdPessoas > 1 ? "s" : ""})

  👤 *Responsável:* ${clienteNome}
  📞 *WhatsApp:* ${clienteTelefone}
  📅 *Data:* ${data}
  ⏰ *Horário de Início:* ${horario}

  ✂️ *Atendimentos na cadeira:*
    ${listaAtendimentos}

💰 *Total Previsto:* R$ ${totalFormatado}`;
  
  if (observacoes) {
  mensagem += `\n📝 *Obs:* ${observacoes}`;
  }

  mensagem += `\n\nAcesse o painel para confirmar o atendimento!`;

  await enviarMensagemWhatsApp(NUMERO_BARBEIRO, mensagem);
}

// Notificação automática de CANCELAMENTO (Avisa o Floyd e o Cliente)
export async function notificarCancelamentoWhatsApp({ clienteNome, clienteTelefone, data, horario }) {
  // 1. Mensagem de alerta para o Floyd (Barbeiro)
  const msgFloyd = 
`🚨 *AVISO DE CANCELAMENTO!*

O cliente *${clienteNome}* cancelou o atendimento.

📅 *Data:* ${data}
⏰ *Horário Liberado:* ${horario}
📱 *Contato do Cliente:* ${clienteTelefone}

✂️ *Vaga Aberta:* Esse horário já está liberado automaticamente na agenda do site para outros clientes!`;

  // 2. Mensagem de confirmação para o Cliente
  const msgCliente = 
`Olá, *${clienteNome}*! ✂️

Confirmamos o cancelamento do seu agendamento do dia *${data}* às *${horario}*.

Quando quiser agendar um novo corte, acesse nosso site. Te esperamos em breve na *Floyd Barbershop*!`;

  // Dispara o alerta para o Floyd
  await enviarMensagemWhatsApp(NUMERO_BARBEIRO, msgFloyd);

  // Dispara a confirmação para o cliente
  if (clienteTelefone) {
    await enviarMensagemWhatsApp(clienteTelefone, msgCliente);
  }
}

// 5. Notificação de APROVAÇÃO (Dispara quando o Floyd clica em Confirmar no painel)
export async function notificarAprovacaoWhatsApp({ clienteNome, clienteTelefone, data, horario, valorTotal }) {
  const totalFormatado = Number(valorTotal || 0).toFixed(2);

  const mensagem = 
  `🎉 *AGENDAMENTO CONFIRMADO!* ✂️

  Fala, *${clienteNome}*! O Floyd acabou de aprovar o seu horário na *Floyd Barbershop*!

  📅 *Data:* ${data}
  ⏰ *Horário Confirmado:* ${horario}
  💰 *Valor:* R$ ${totalFormatado}

  Seu horário está garantido na bancada. Te esperamos lá no horário marcado!`;

  if (clienteTelefone) {
    await enviarMensagemWhatsApp(clienteTelefone, mensagem);
  }
}

export async function notificarAgendamentoWhatsApp(dados) {
  await notificarClienteWhatsApp(dados);
  await notificarBarbeiroWhatsApp(dados);
}