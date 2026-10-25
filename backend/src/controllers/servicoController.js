import servico from "../models/Servicos.js";

class servicoController {
  static async listarServicos(req, res) {
    try {
      const listaServicos = await servico.find({}).lean();
      const normalizados = listaServicos.map(s => ({
        ...s,
        duracao: s.duracao || s.duracaoServico || 30
      }));
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
      res.status(200).json(normalizados);
    } catch (erro) {
      res.status(500).json({ mensagem: `${erro.message} - falha na requisição` });
    }
  }

  static async listaServicosPorId(req, res) {
    try {
      const id = req.params.id;
      const servicoEncontrado = await servico.findById(id).lean();

      if (!servicoEncontrado) {
        return res.status(404).json({ mensagem: "Serviço não encontrado." });
      }

      servicoEncontrado.duracao = servicoEncontrado.duracao || servicoEncontrado.duracaoServico || 30;
      res.status(200).json(servicoEncontrado);
    } catch (erro) {
      res.status(500).json({ mensagem: `${erro.message} - falha na busca do serviço` });
    }
  }

  static async cadastrarServico(req, res) {
    try {
      const duracaoVal = Number(req.body.duracao || req.body.duracaoServico || 30);
      const dados = {
        ...req.body,
        preco: Number(req.body.preco),
        duracao: duracaoVal,
        duracaoServico: duracaoVal
      };
      const novoServico = await servico.create(dados);
      res.status(201).json({ mensagem: "Serviço criado com sucesso", servico: novoServico });
    } catch (erro) {
      res.status(500).json({ mensagem: `${erro.message} - falha ao cadastrar serviço` });
    }
  }

  static async atualizarServico(req, res) {
    try {
      const id = req.params.id;
      const atualizacao = { ...req.body };

      if (atualizacao.preco !== undefined) {
        atualizacao.preco = Number(atualizacao.preco);
      }
      if (atualizacao.duracao !== undefined) {
        atualizacao.duracao = Number(atualizacao.duracao);
        atualizacao.duracaoServico = Number(atualizacao.duracao);
      }

      const atualizado = await servico.findByIdAndUpdate(id, { $set: atualizacao }, { new: true });
      if (!atualizado) {
        return res.status(404).json({ mensagem: "Serviço não encontrado." });
      }
      res.status(200).json({ mensagem: "Serviço atualizado com sucesso", servico: atualizado });
    } catch (erro) {
      res.status(500).json({ mensagem: `${erro.message} - falha na atualização do serviço` });
    }
  }

  static async excluirServico(req, res) {
    try {
      const id = req.params.id;
      await servico.findByIdAndDelete(id);
      res.status(200).json({ mensagem: "Serviço deletado com sucesso" });
    } catch (erro) {
      res.status(500).json({ mensagem: `${erro.message} - falha na exclusão do serviço` });
    }
  }

  static async listarServicoPorCategoria(req, res) {
    const categoria = req.params.nomeCategoria;
    try {
      const servicosPorCategoria = await servico.find({
        categoria: { $regex: categoria, $options: "i" }
      }).lean();
      const normalizados = servicosPorCategoria.map(s => ({
        ...s,
        duracao: s.duracao || s.duracaoServico || 30
      }));
      res.status(200).json(normalizados);
    } catch (erro) {
      res.status(500).json({ mensagem: `${erro.message} - falha na busca por categoria` });
    }
  }
}

export default servicoController;
