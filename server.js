
const express = require("express");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

const ADMIN_USER = process.env.ADMIN_USER || "nicadmin";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "troque-esta-senha";
const SESSION_SECRET =
    process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY;

const EM_PRODUCAO = process.env.NODE_ENV === "production";

if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
    console.error("ERRO: configure SUPABASE_URL e SUPABASE_SECRET_KEY no Render.");
    process.exit(1);
}

app.set("trust proxy", 1);

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

app.use(session({
    secret: SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: EM_PRODUCAO,
        maxAge: 1000 * 60 * 60 * 8
    }
}));

app.use(express.static(__dirname));

// FUNÇÕES AUXILIARES

function texto(valor, limite = 1000) {
    return typeof valor === "string"
        ? valor.trim().slice(0, limite)
        : "";
}

function urlValida(valor) {
    if (!valor) return true;

    try {
        const url = new URL(valor);
        return url.protocol === "http:" || url.protocol === "https:";
    } catch {
        return false;
    }
}

function exigirAdmin(req, res, next) {
    if (req.session && req.session.admin === true) {
        return next();
    }

    return res.status(401).json({ erro: "Acesso não autorizado." });
}

function tratarErro(res, erro) {
    console.error("Erro no servidor:", erro.message || erro);

    res.status(500).json({
        erro: "Não foi possível concluir a operação. Tente novamente."
    });
}

// CONEXÃO COM SUPABASE

async function supabase(tabela, opcoes = {}) {
    const url = new URL(`/rest/v1/${tabela}`, SUPABASE_URL);

    if (opcoes.query) {
        for (const [chave, valor] of Object.entries(opcoes.query)) {
            url.searchParams.set(chave, valor);
        }
    }

    const resposta = await fetch(url, {
        method: opcoes.method || "GET",
        headers: {
            apikey: SUPABASE_SECRET_KEY,
            Authorization: `Bearer ${SUPABASE_SECRET_KEY}`,
            "Content-Type": "application/json",
            Prefer: "return=representation"
        },
        body: opcoes.body
            ? JSON.stringify(opcoes.body)
            : undefined
    });

    const conteudo = await resposta.text();

    let dados = [];
    try {
        dados = conteudo ? JSON.parse(conteudo) : [];
    } catch {
        dados = [];
    }

    if (!resposta.ok) {
        console.error("Erro Supabase:", resposta.status, dados);
        throw new Error("Falha ao acessar o banco Supabase.");
    }

    return dados;
}

// FORMATAR DADOS DO BANCO PARA O SITE

function formatarProjeto(p) {
    return {
        id: p.id,
        nome: p.nome,
        descricao: p.descricao || "",
        divisao: p.divisao || "",
        imagem: p.imagem || "",
        link: p.link || "",
        status: p.status || "",
        criadoEm: p.criado_em
    };
}

function formatarProduto(p) {
    return {
        id: p.id,
        nome: p.nome,
        descricao: p.descricao || "",
        preco: p.preco === null || p.preco === undefined
            ? ""
            : String(p.preco),
        imagem: p.imagem || "",
        link: p.link || "",
        criadoEm: p.criado_em
    };
}

function formatarAnuncio(a) {
    return {
        id: a.id,
        titulo: a.titulo,
        descricao: a.descricao || "",
        publicado: a.ativo !== false,
        imagem: a.imagem || "",
        link: a.link || "",
        criadoEm: a.criado_em
    };
}

// PÁGINAS

app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "index.html"));
});

app.get("/admin", (req, res) => {
    res.sendFile(path.join(__dirname, "admin.html"));
});

// LOGIN

app.post("/api/login", async (req, res) => {
    const usuario = texto(req.body.usuario, 100);
    const senha = typeof req.body.senha === "string"
        ? req.body.senha
        : "";

    const usuarioCorreto = usuario === ADMIN_USER;
    let senhaCorreta = false;

    try {
        if (ADMIN_PASSWORD.startsWith("$2")) {
            senhaCorreta = await bcrypt.compare(senha, ADMIN_PASSWORD);
        } else {
            senhaCorreta = senha === ADMIN_PASSWORD;
        }
    } catch {
        senhaCorreta = false;
    }

    if (!usuarioCorreto || !senhaCorreta) {
        return res.status(401).json({
            erro: "Usuário ou senha incorretos."
        });
    }

    req.session.regenerate((erro) => {
        if (erro) {
            return res.status(500).json({
                erro: "Não foi possível iniciar a sessão."
            });
        }

        req.session.admin = true;

        req.session.save((erroSalvar) => {
            if (erroSalvar) {
                return res.status(500).json({
                    erro: "Não foi possível salvar a sessão."
                });
            }

            res.json({ sucesso: true });
        });
    });
});

app.post("/api/logout", (req, res) => {
    req.session.destroy(() => {
        res.clearCookie("connect.sid");
        res.json({ sucesso: true });
    });
});

app.get("/api/admin/verificar", exigirAdmin, (req, res) => {
    res.json({ autenticado: true });
});

// PRODUTOS

app.get("/api/produtos", async (req, res) => {
    try {
        const dados = await supabase("produtos", {
            query: {
                select: "*",
                order: "criado_em.asc"
            }
        });

        res.json(dados.map(formatarProduto));
    } catch (erro) {
        tratarErro(res, erro);
    }
});

app.get("/api/admin/produtos", exigirAdmin, async (req, res) => {
    try {
        const dados = await supabase("produtos", {
            query: {
                select: "*",
                order: "criado_em.asc"
            }
        });

        res.json(dados.map(formatarProduto));
    } catch (erro) {
        tratarErro(res, erro);
    }
});

app.post("/api/admin/produtos", exigirAdmin, async (req, res) => {
    const preco = req.body.preco === "" ||
        req.body.preco === undefined
        ? null
        : Number(req.body.preco);

    const produto = {
        nome: texto(req.body.nome, 100),
        descricao: texto(req.body.descricao, 1000),
        preco,
        imagem: texto(req.body.imagem, 1000),
        link: texto(req.body.link, 1000)
    };

    if (!produto.nome ||
        (preco !== null && (!Number.isFinite(preco) || preco < 0))) {
        return res.status(400).json({
            erro: "Confira o nome e o preço do produto."
        });
    }

    if (!urlValida(produto.imagem) || !urlValida(produto.link)) {
        return res.status(400).json({ erro: "Link inválido." });
    }

    try {
        const dados = await supabase("produtos", {
            method: "POST",
            body: produto
        });

        res.json({
            sucesso: true,
            produto: formatarProduto(dados[0])
        });
    } catch (erro) {
        tratarErro(res, erro);
    }
});

app.put("/api/admin/produtos/:id", exigirAdmin, async (req, res) => {
    const preco = req.body.preco === "" ||
        req.body.preco === undefined
        ? null
        : Number(req.body.preco);

    const produto = {
        nome: texto(req.body.nome, 100),
        descricao: texto(req.body.descricao, 1000),
        preco,
        imagem: texto(req.body.imagem, 1000),
        link: texto(req.body.link, 1000)
    };

    if (!produto.nome ||
        (preco !== null && (!Number.isFinite(preco) || preco < 0)) ||
        !urlValida(produto.imagem) ||
        !urlValida(produto.link)) {
        return res.status(400).json({
            erro: "Confira os dados do produto."
        });
    }

    try {
        const dados = await supabase("produtos", {
            method: "PATCH",
            query: {
                id: `eq.${req.params.id}`,
                select: "*"
            },
            body: produto
        });

        if (!dados.length) {
            return res.status(404).json({
                erro: "Produto não encontrado."
            });
        }

        res.json({
            sucesso: true,
            produto: formatarProduto(dados[0])
        });
    } catch (erro) {
        tratarErro(res, erro);
    }
});

app.delete("/api/admin/produtos/:id", exigirAdmin, async (req, res) => {
    try {
        const dados = await supabase("produtos", {
            method: "DELETE",
            query: {
                id: `eq.${req.params.id}`,
                select: "*"
            }
        });

        if (!dados.length) {
            return res.status(404).json({
                erro: "Produto não encontrado."
            });
        }

        res.json({ sucesso: true });
    } catch (erro) {
        tratarErro(res, erro);
    }
});

// ANÚNCIOS

app.get("/api/anuncios", async (req, res) => {
    try {
        const dados = await supabase("anuncios", {
            query: {
                select: "*",
                ativo: "eq.true",
                order: "criado_em.asc"
            }
        });

        res.json(dados.map(formatarAnuncio));
    } catch (erro) {
        tratarErro(res, erro);
    }
});

app.get("/api/admin/anuncios", exigirAdmin, async (req, res) => {
    try {
        const dados = await supabase("anuncios", {
            query: {
                select: "*",
                order: "criado_em.asc"
            }
        });

        res.json(dados.map(formatarAnuncio));
    } catch (erro) {
        tratarErro(res, erro);
    }
});

app.post("/api/admin/anuncios", exigirAdmin, async (req, res) => {
    const anuncio = {
        titulo: texto(req.body.titulo, 120),
        descricao: texto(req.body.descricao, 1000),
        imagem: texto(req.body.imagem, 1000),
        link: texto(req.body.link, 1000),
        ativo: req.body.publicado !== false
    };

    if (!anuncio.titulo) {
        return res.status(400).json({
            erro: "Informe o título."
        });
    }

    if (!urlValida(anuncio.imagem) || !urlValida(anuncio.link)) {
        return res.status(400).json({ erro: "Link inválido." });
    }

    try {
        const dados = await supabase("anuncios", {
            method: "POST",
            body: anuncio
        });

        res.json({
            sucesso: true,
            anuncio: formatarAnuncio(dados[0])
        });
    } catch (erro) {
        tratarErro(res, erro);
    }
});

app.put("/api/admin/anuncios/:id", exigirAdmin, async (req, res) => {
    const anuncio = {
        titulo: texto(req.body.titulo, 120),
        descricao: texto(req.body.descricao, 1000),
        imagem: texto(req.body.imagem, 1000),
        link: texto(req.body.link, 1000),
        ativo: req.body.publicado !== false
    };

    if (!anuncio.titulo ||
        !urlValida(anuncio.imagem) ||
        !urlValida(anuncio.link)) {
        return res.status(400).json({
            erro: "Confira os dados do anúncio."
        });
    }

    try {
        const dados = await supabase("anuncios", {
            method: "PATCH",
            query: {
                id: `eq.${req.params.id}`,
                select: "*"
            },
            body: anuncio
        });

        if (!dados.length) {
            return res.status(404).json({
                erro: "Anúncio não encontrado."
            });
        }

        res.json({
            sucesso: true,
            anuncio: formatarAnuncio(dados[0])
        });
    } catch (erro) {
        tratarErro(res, erro);
    }
});

app.delete("/api/admin/anuncios/:id", exigirAdmin, async (req, res) => {
    try {
        const dados = await supabase("anuncios", {
            method: "DELETE",
            query: {
                id: `eq.${req.params.id}`,
                select: "*"
            }
        });

        if (!dados.length) {
            return res.status(404).json({
                erro: "Anúncio não encontrado."
            });
        }

        res.json({ sucesso: true });
    } catch (erro) {
        tratarErro(res, erro);
    }
});

// PROJETOS

const DIVISOES = [
    "NIC DIGITAL",
    "NIC GAMES",
    "NIC SOFTWARE",
    "NIC SYSTEMS",
    "NIC LABS"
];

const STATUS_PROJETOS = [
    "Em planejamento",
    "Em desenvolvimento",
    "Concluído"
];

function validarProjeto(dados) {
    const projeto = {
        nome: texto(dados.nome, 100),
        descricao: texto(dados.descricao, 1000),
        divisao: texto(dados.divisao, 50),
        imagem: texto(dados.imagem, 1000),
        link: texto(dados.link, 1000),
        status: texto(dados.status, 50)
    };

    if (!projeto.nome) {
        return { erro: "Informe o nome do projeto." };
    }

    if (!DIVISOES.includes(projeto.divisao)) {
        return { erro: "Divisão inválida." };
    }

    if (!STATUS_PROJETOS.includes(projeto.status)) {
        return { erro: "Status inválido." };
    }

    if (!urlValida(projeto.imagem) || !urlValida(projeto.link)) {
        return {
            erro: "Os links devem começar com http:// ou https://."
        };
    }

    return { projeto };
}

app.get("/api/projetos", async (req, res) => {
    try {
        const dados = await supabase("projetos", {
            query: {
                select: "*",
                order: "criado_em.asc"
            }
        });

        res.json(dados.map(formatarProjeto));
    } catch (erro) {
        tratarErro(res, erro);
    }
});

app.get("/api/admin/projetos", exigirAdmin, async (req, res) => {
    try {
        const dados = await supabase("projetos", {
            query: {
                select: "*",
                order: "criado_em.asc"
            }
        });

        res.json(dados.map(formatarProjeto));
    } catch (erro) {
        tratarErro(res, erro);
    }
});

app.post("/api/admin/projetos", exigirAdmin, async (req, res) => {
    const validacao = validarProjeto(req.body);

    if (validacao.erro) {
        return res.status(400).json({
            erro: validacao.erro
        });
    }

    try {
        const dados = await supabase("projetos", {
            method: "POST",
            body: validacao.projeto
        });

        res.json({
            sucesso: true,
            projeto: formatarProjeto(dados[0])
        });
    } catch (erro) {
        tratarErro(res, erro);
    }
});

app.put("/api/admin/projetos/:id", exigirAdmin, async (req, res) => {
    const validacao = validarProjeto(req.body);

    if (validacao.erro) {
        return res.status(400).json({
            erro: validacao.erro
        });
    }

    try {
        const dados = await supabase("projetos", {
            method: "PATCH",
            query: {
                id: `eq.${req.params.id}`,
                select: "*"
            },
            body: validacao.projeto
        });

        if (!dados.length) {
            return res.status(404).json({
                erro: "Projeto não encontrado."
            });
        }

        res.json({
            sucesso: true,
            projeto: formatarProjeto(dados[0])
        });
    } catch (erro) {
        tratarErro(res, erro);
    }
});

app.delete("/api/admin/projetos/:id", exigirAdmin, async (req, res) => {
    try {
        const dados = await supabase("projetos", {
            method: "DELETE",
            query: {
                id: `eq.${req.params.id}`,
                select: "*"
            }
        });

        if (!dados.length) {
            return res.status(404).json({
                erro: "Projeto não encontrado."
            });
        }

        res.json({ sucesso: true });
    } catch (erro) {
        tratarErro(res, erro);
    }
});

// VENDAS

const STATUS_VENDAS = [
    "Pendente",
    "Em andamento",
    "Concluída",
    "Cancelada"
];

function formatarVenda(v) {
    return {
        id: v.id,
        cliente: v.cliente,
        servico: v.servico,
        valor: Number(v.valor),
        status: v.status,
        observacoes: v.observacoes || "",
        criadoEm: v.criado_em
    };
}

function validarVenda(dados) {
    const valor = Number(dados.valor);

    const venda = {
        cliente: texto(dados.cliente, 120),
        servico: texto(dados.servico, 120),
        valor,
        status: texto(dados.status, 30) || "Pendente",
        observacoes: texto(dados.observacoes, 1000)
    };

    if (!venda.cliente || !venda.servico) {
        return { erro: "Informe o cliente e o serviço." };
    }

    if (!Number.isFinite(valor) || valor < 0) {
        return { erro: "Informe um valor válido." };
    }

    if (!STATUS_VENDAS.includes(venda.status)) {
        return { erro: "Status inválido." };
    }

    return { venda };
}

app.get("/api/admin/vendas", exigirAdmin, async (req, res) => {
    try {
        const dados = await supabase("vendas", {
            query: {
                select: "*",
                order: "criado_em.desc"
            }
        });

        res.json(dados.map(formatarVenda));
    } catch (erro) {
        tratarErro(res, erro);
    }
});

app.post("/api/admin/vendas", exigirAdmin, async (req, res) => {
    const validacao = validarVenda(req.body || {});

    if (validacao.erro) {
        return res.status(400).json({ erro: validacao.erro });
    }

    try {
        const dados = await supabase("vendas", {
            method: "POST",
            body: validacao.venda
        });

        res.json({
            sucesso: true,
            venda: formatarVenda(dados[0])
        });
    } catch (erro) {
        tratarErro(res, erro);
    }
});

app.put("/api/admin/vendas/:id", exigirAdmin, async (req, res) => {
    const validacao = validarVenda(req.body || {});

    if (validacao.erro) {
        return res.status(400).json({ erro: validacao.erro });
    }

    try {
        const dados = await supabase("vendas", {
            method: "PATCH",
            query: {
                id: `eq.${req.params.id}`,
                select: "*"
            },
            body: validacao.venda
        });

        if (!dados.length) {
            return res.status(404).json({
                erro: "Venda não encontrada."
            });
        }

        res.json({
            sucesso: true,
            venda: formatarVenda(dados[0])
        });
    } catch (erro) {
        tratarErro(res, erro);
    }
});

app.delete("/api/admin/vendas/:id", exigirAdmin, async (req, res) => {
    try {
        const dados = await supabase("vendas", {
            method: "DELETE",
            query: {
                id: `eq.${req.params.id}`,
                select: "*"
            }
        });

        if (!dados.length) {
            return res.status(404).json({
                erro: "Venda não encontrada."
            });
        }

        res.json({ sucesso: true });
    } catch (erro) {
        tratarErro(res, erro);
    }
});

// INICIAR SERVIDOR

app.listen(PORT, () => {
    console.log(`NIC GROUP rodando na porta ${PORT}`);
    console.log("Supabase conectado por configuração.");
    console.log("Painel ADMIN disponível em /admin");
});
