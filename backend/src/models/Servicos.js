import mongoose from "mongoose";

const servicoSchema = new mongoose.Schema({
  nome: { type: String, required: true },
  categoria: { type: String, required: true },
  preco: { type: Number, required: true },
  duracaoServico: { type: Number, default: 30 },
  descricao: { type: String }
}, { versionKey: false });

const servico = mongoose.model("Servicos", servicoSchema);

export default servico;