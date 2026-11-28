
const express = require("express");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

const ADMIN_USER = process.env.ADMIN_USER || "nicadmin";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "troque-esta-senha";
const SESSION_SECRET =
    process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");

const EM_PRODUCAO = process.env.NODE_ENV === "production";

app.set("trust proxy", 1);

// PASTA DE DADOS
const DATA_DIR = fs.existsSync(path.join(__dirname, "data"))
    ? path.join(__dirname, "data")
    : fs.existsSync(path.join(__dirname, "DATA"))
        ? path.join(__dirname, "DATA")
        : path.join(__dirname, "data");

if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}

// ARQUIVOS
function escolherArquivo(nomePrincipal, nomeAlternativo) {
    const principal = path.join(DATA_DIR, nomePrincipal);
    const alternativo = path.join(DATA_DIR, nomeAlternativo);

    if (fs.existsSync(principal)) return principal;
    if (fs.existsSync(alternativo)) return alternativo;

    return principal;
}

const PRODUCTS_FILE = escolherArquivo("produtos.json", "products.json");
const ANNOUNCEMENTS_FILE = path.join(DATA_DIR, "anuncios.json");
const PROJECTS_FILE = path.join(DATA_DIR, "projetos.json");

function prepararArquivo(arquivo) {
    if (!fs.existsSync(arquivo)) {
        fs.writeFileSync(arquivo, "[]", "utf8");
    }
}

prepararArquivo(PRODUCTS_FILE);
prepararArquivo(ANNOUNCEMENTS_FILE);
prepararArquivo(PROJECTS_FILE);

function lerArquivo(arquivo) {
    try {
        const dados = JSON.parse(fs.readFileSync(arquivo, "utf8"));
        return Array.isArray(dados) ? dados : [];
    } catch {
        return [];
    }
}

function salvarArquivo(arquivo, dados) {
    fs.writeFileSync(arquivo, JSON.stringify(dados, null, 2), "utf8");
}

function texto(valor, limite = 1000) {
    return typeof valor === "string" ? valor.trim().slice(0, limite) : "";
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

// MIDDLEWARES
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

function exigirAdmin(req, res, next) {
    if (req.session && req.session.admin === true) {
        return next();
    }

    return res.status(401).json({ erro: "Acesso não autorizado." });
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
    const senha = typeof req.body.senha === "string" ? req.body.senha : "";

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
app.get("/api/produtos", (req, res) => {
    res.json(lerArquivo(PRODUCTS_FILE));
});

app.get("/api/admin/produtos", exigirAdmin, (req, res) => {
    res.json(lerArquivo(PRODUCTS_FILE));
});

app.post("/api/admin/produtos", exigirAdmin, (req, res) => {
    const produtos = lerArquivo(PRODUCTS_FILE);

    const produto = {
        id: crypto.randomUUID(),
        nome: texto(req.body.nome, 100),
        descricao: texto(req.body.descricao, 1000),
        preco: texto(req.body.preco, 50),
        imagem: texto(req.body.imagem, 1000),
        link: texto(req.body.link, 1000),
        criadoEm: new Date().toISOString()
    };

    if (!produto.nome) {
        return res.status(400).json({
            erro: "Informe o nome do produto."
        });
    }

    if (!urlValida(produto.imagem) || !urlValida(produto.link)) {
        return res.status(400).json({ erro: "Link inválido." });
    }

    produtos.push(produto);
    salvarArquivo(PRODUCTS_FILE, produtos);

    res.json({ sucesso: true, produto });
});

app.put("/api/admin/produtos/:id", exigirAdmin, (req, res) => {
    const produtos = lerArquivo(PRODUCTS_FILE);
    const indice = produtos.findIndex(p => p.id === req.params.id);

    if (indice === -1) {
        return res.status(404).json({
            erro: "Produto não encontrado."
        });
    }

    const produto = {
        ...produtos[indice],
        nome: texto(req.body.nome, 100),
        descricao: texto(req.body.descricao, 1000),
        preco: texto(req.body.preco, 50),
        imagem: texto(req.body.imagem, 1000),
        link: texto(req.body.link, 1000)
    };

    if (!produto.nome || !urlValida(produto.imagem) || !urlValida(produto.link)) {
        return res.status(400).json({
            erro: "Confira os dados do produto."
        });
    }

    produtos[indice] = produto;
    salvarArquivo(PRODUCTS_FILE, produtos);

    res.json({ sucesso: true, produto });
});

app.delete("/api/admin/produtos/:id", exigirAdmin, (req, res) => {
    const produtos = lerArquivo(PRODUCTS_FILE);
    const atualizados = produtos.filter(p => p.id !== req.params.id);

    if (atualizados.length === produtos.length) {
        return res.status(404).json({
            erro: "Produto não encontrado."
        });
    }

    salvarArquivo(PRODUCTS_FILE, atualizados);
    res.json({ sucesso: true });
});

// ANÚNCIOS
app.get("/api/anuncios", (req, res) => {
    const anuncios = lerArquivo(ANNOUNCEMENTS_FILE);
    res.json(anuncios.filter(a => a.publicado === true));
});

app.get("/api/admin/anuncios", exigirAdmin, (req, res) => {
    res.json(lerArquivo(ANNOUNCEMENTS_FILE));
});

app.post("/api/admin/anuncios", exigirAdmin, (req, res) => {
    const anuncios = lerArquivo(ANNOUNCEMENTS_FILE);

    const anuncio = {
        id: crypto.randomUUID(),
        titulo: texto(req.body.titulo, 120),
        descricao: texto(req.body.descricao, 1000),
        publicado: req.body.publicado !== false,
        criadoEm: new Date().toISOString()
    };

    if (!anuncio.titulo) {
        return res.status(400).json({ erro: "Informe o título." });
    }

    anuncios.push(anuncio);
    salvarArquivo(ANNOUNCEMENTS_FILE, anuncios);

    res.json({ sucesso: true, anuncio });
});

app.put("/api/admin/anuncios/:id", exigirAdmin, (req, res) => {
    const anuncios = lerArquivo(ANNOUNCEMENTS_FILE);
    const indice = anuncios.findIndex(a => a.id === req.params.id);

    if (indice === -1) {
        return res.status(404).json({
            erro: "Anúncio não encontrado."
        });
    }

    anuncios[indice] = {
        ...anuncios[indice],
        titulo: texto(req.body.titulo, 120),
        descricao: texto(req.body.descricao, 1000),
        publicado: req.body.publicado !== false
    };

    if (!anuncios[indice].titulo) {
        return res.status(400).json({ erro: "Informe o título." });
    }

    salvarArquivo(ANNOUNCEMENTS_FILE, anuncios);
    res.json({ sucesso: true, anuncio: anuncios[indice] });
});

app.delete("/api/admin/anuncios/:id", exigirAdmin, (req, res) => {
    const anuncios = lerArquivo(ANNOUNCEMENTS_FILE);
    const atualizados = anuncios.filter(a => a.id !== req.params.id);

    if (atualizados.length === anuncios.length) {
        return res.status(404).json({
            erro: "Anúncio não encontrado."
        });
    }

    salvarArquivo(ANNOUNCEMENTS_FILE, atualizados);
    res.json({ sucesso: true });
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

app.get("/api/projetos", (req, res) => {
    res.json(lerArquivo(PROJECTS_FILE));
});

app.get("/api/admin/projetos", exigirAdmin, (req, res) => {
    res.json(lerArquivo(PROJECTS_FILE));
});

app.post("/api/admin/projetos", exigirAdmin, (req, res) => {
    const validacao = validarProjeto(req.body);
    if (validacao.erro) {
        return res.status(400).json({ erro: validacao.erro });
    }

    const projetos = lerArquivo(PROJECTS_FILE);

    const projeto = {
        id: crypto.randomUUID(),
        ...validacao.projeto,
        criadoEm: new Date().toISOString()
    };

    projetos.push(projeto);
    salvarArquivo(PROJECTS_FILE, projetos);

    res.json({ sucesso: true, projeto });
});

app.put("/api/admin/projetos/:id", exigirAdmin, (req, res) => {
    const projetos = lerArquivo(PROJECTS_FILE);
    const indice = projetos.findIndex(p => p.id === req.params.id);

    if (indice === -1) {
        return res.status(404).json({
            erro: "Projeto não encontrado."
        });
    }

    const validacao = validarProjeto(req.body);
    if (validacao.erro) {
        return res.status(400).json({ erro: validacao.erro });
    }

    projetos[indice] = {
        ...projetos[indice],
        ...validacao.projeto
    };

    salvarArquivo(PROJECTS_FILE, projetos);
    res.json({ sucesso: true, projeto: projetos[indice] });
});

app.delete("/api/admin/projetos/:id", exigirAdmin, (req, res) => {
    const projetos = lerArquivo(PROJECTS_FILE);
    const atualizados = projetos.filter(p => p.id !== req.params.id);

    if (atualizados.length === projetos.length) {
        return res.status(404).json({
            erro: "Projeto não encontrado."
        });
    }

    salvarArquivo(PROJECTS_FILE, atualizados);
    res.json({ sucesso: true });
});

// INICIAR SERVIDOR
app.listen(PORT, () => {
    console.log(`NIC GROUP rodando na porta ${PORT}`);
    console.log(`Painel ADMIN disponível em /admin`);
});
