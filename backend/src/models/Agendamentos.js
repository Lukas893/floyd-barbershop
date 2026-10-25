import mongoose from "mongoose";

const agendamentoSchema = new mongoose.Schema(
  {
    id: { type: mongoose.Schema.Types.ObjectId },
    clienteNome: {
      type: String,
      required: [true, "O nome do cliente é obrigatório."]
    },
    clienteTelefone: {
      type: String,
      required: [true, "O telefone do cliente é obrigatório."]
    },
    clienteEmail: {
      type: String,
      default: ""
    },
    detalhesPessoas: {
      type: Array,
      default: []
    },
    servicos: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Servicos",
        required: true
      }
    ],
    data: {
      type: String,
      required: [true, "A data é obrigatório."]
    },
    horario: {
      type: String,
      required: [true, "O horário é obrigatório."]
    },
    status: {
      type: String,
      enum: ["pendente", "confirmado", "cancelado", "concluido"],
      default: "pendente"
    },
    observacoes: {
      type: String
    },
    // Campo de controle para o envio do WhatsApp 2h antes
    lembreteEnviado: {
      type: Boolean,
      default: false
    },
    avaliacaoEnviada: {
      type: Boolean,
      default: false
    },
    mensagemRetornoEnviada: {
      type: Boolean,
      default: false
    }
  },
  { versionKey: false }
);

const agendamento = mongoose.model("Agendamentos", agendamentoSchema);

export default agendamento;
