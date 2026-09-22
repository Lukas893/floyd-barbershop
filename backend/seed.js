import "dotenv/config";
import mongoose from "mongoose";
import dns from "node:dns";
import servico from "./src/models/Servicos.js";

dns.setServers(["8.8.8.8", "8.8.4.4"]);

const listaServicosFloyd = [
  {
    nome: "Corte Tradicional",
    preco: 50.00,
    duracao: 30,
    categoria: "cabelo",
    descricao: "Corte na tesoura ou máquina, acabamento fino e alinhamento do pezinho."
  },
  {
    nome: "Corte + Freestyle",
    preco: 70.00,
    duracao: 45,
    categoria: "cabelo",
    descricao: "Corte personalizado com desenho navalhado (risco ou arte livre)."
  },
  {
    nome: "Corte Infantil",
    preco: 50.00,
    duracao: 30,
    categoria: "cabelo",
    descricao: "Atendimento com paciência e técnica para crianças até 12 anos."
  },
  {
    nome: "Barba Terapia",
    preco: 40.00,
    duracao: 30,
    categoria: "barba",
    descricao: "Barba alinhada com toalha quente, massagem e hidratação com óleos."
  },
  {
    nome: "Sobrancelha (Alinhamento)",
    preco: 20.00,
    duracao: 15,
    categoria: "sobrancelha",
    descricao: "Limpeza do excesso e alinhamento dos fios na lâmina."
  },
  {
    nome: "Sobrancelha na pinça",
    preco: 35.00,
    duracao: 20,
    categoria: "sobrancelha",
    descricao: "Design detalhado e duradouro retirando os fios pela raiz."
  },
  {
    nome: "Pigmentação da Barba",
    preco: 25.00,
    duracao: 20,
    categoria: "barba",
    descricao: "Preenchimento de falhas e realce da cor da barba."
  },
  {
    nome: "Pigmentação (Realce Natural)",
    preco: 30.00,
    duracao: 25,
    categoria: "cabelo",
    descricao: "Disfarce com acabamento escurecido para corte degradê."
  },
  {
    nome: "Limpeza de Pele",
    preco: 30.00,
    duracao: 30,
    categoria: "estetica",
    descricao: "Remoção de cravos superficiais, esfoliação e hidratação facial."
  },
  {
    nome: "Hidratação Capilar",
    preco: 30.00,
    duracao: 30,
    categoria: "cabelo",
    descricao: "Tratamento para fios ressecados, devolvendo brilho e maciez."
  },
  {
    nome: "Progressiva",
    preco: 100.00,
    duracao: 60,
    categoria: "quimica",
    descricao: "Alisamento e alinhamento dos fios com redução total do volume."
  },
  {
    nome: "Luzes",
    preco: 180.00,
    duracao: 90,
    categoria: "quimica",
    descricao: "Mechas claras na touca ou papel, com matização e brilho intenso."
  },
  {
    nome: "Platinado",
    preco: 200.00,
    duracao: 120,
    categoria: "quimica",
    descricao: "Descoloração global até o tom branco/acinzentado, com hidratação."
  }
];

async function popularBanco() {
  try {
    await mongoose.connect(process.env.DB_CONNECTION_STRING);
    console.log("Conectado ao MongoDB Atlas para cadastrar os serviços...");

    await servico.deleteMany({});
    await servico.insertMany(listaServicosFloyd);

    console.log("✅ 13 Serviços cadastrados com sucesso no MongoDB Atlas!");
    process.exit(0);
  } catch (erro) {
    console.error("Erro ao cadastrar serviços:", erro);
    process.exit(1);
  }
}

popularBanco();