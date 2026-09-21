import servico from "../models/Servicos.js";

class servicoController{

    static async listarServicos(req, res){

        try {
            const listaServicos = await servico.find({});
            res.status(200).json(listaServicos);
        } catch (erro) {
            res.status(500).json({ mensagem: `${erro.message} - falha na requisição` });
        }
    }

    static async listaServicosPorId (req, res) {
        try {
            const id = req.params.id;
            const servicoEncontrado = await servico.findById(id);

            if (!servicoEncontrado) {
                return res.status(404).json({ mensagem: "Serviço não encontrado." });
            }

            res.status(200).json(servicoEncontrado);
        } catch (erro) {
            res.status(500).json({ mensagem: `${erro.message} - falha na busca do serviço` })
        }
    }

    static async cadastrarServico(req, res){
        try {
            const novoServico = await servico.create(req.body);
            res.status(201).json({ mensagem: "Serviço criado com sucesso", servico: novoServico });
        } catch (erro) {
            res.status(500).json({ mensagem: `${erro.message} - falha ao casdastrar serviço`});
        }
    }

    static async atualizarServico(req, res){
        try {
            const id = req.params.id;
            await servico.findByIdAndUpdate(id, req.body);
            res.status(200).json({ mensagem: "Serviço atualizado com sucesso" });
        }catch (erro) {
            res.status(500).json({ mensagem: `${erro.message} - falha na atualização do serviço` });
        }
    }

    static async excluirServico(req, res){
        try {
            const id = req.params.id;
            await servico.findByIdAndDelete(id);
            res.status(200).json({ mensagem: "Serviço deletado com sucesso" });
        } catch (erro) {
            res.status(500).json({ mensagem: `${erro.message} - falha na exclusão do serviço` });
        }
    }

    static async listarServicoPorCategoria(req, res){
        const categoria = req.params.nomeCategoria;
        try {
            const servicosPorCategoria = await servico.find({
                categoria: { $regex: categoria, $options: "i" },
            });
            res.status(200).json(servicosPorCategoria);
        } catch (erro) {
            res.status(500).json({ mensagem: `${erro.message} - falha na busca por categoria` });
        }
    }


}

export default servicoController;