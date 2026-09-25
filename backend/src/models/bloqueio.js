import mongoose from "mongoose";

const bloqueioSchema = new mongoose.Schema({
  dataInicio: { type: String, required: true }, // YYYY-MM-DD
  dataFim: { type: String, required: true },    // YYYY-MM-DD
  motivo: { type: String, default: "Motivo pessoal" },
  dataRetorno: { type: String, required: true }  // DD/MM/AAAA
}, { timestamps: true });

export default mongoose.model("bloqueios", bloqueioSchema);