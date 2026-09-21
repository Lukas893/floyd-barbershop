import mongoose from "mongoose";

const clientesSchema = new mongoose.Schema({
    nome: { type: String, required: true },
    contato: { type: String, required: true },
    email: { type: String, required: false},
    aniversario: { type: Date }
}, { versionKey: false });

const clientes = mongoose.model("Clientes", clientesSchema);

export default clientes;