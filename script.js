
// NIC GROUP - SCRIPT PRINCIPAL

const observer = new IntersectionObserver((entradas) => {
    entradas.forEach((entrada) => {
        if (entrada.isIntersecting) {
            entrada.target.classList.add("visible");
            observer.unobserve(entrada.target);
        }
    });
}, { threshold: 0.1 });

// ANIMAÇÕES
document.querySelectorAll(".reveal").forEach(elemento => {
    observer.observe(elemento);
});

// MENU
const menuToggle = document.getElementById("menuToggle");
const navigation = document.getElementById("navigation");

if (menuToggle && navigation) {
    menuToggle.addEventListener("click", () => {
        navigation.classList.toggle("active");
    });

    navigation.querySelectorAll("a").forEach(link => {
        link.addEventListener("click", () => {
            navigation.classList.remove("active");
        });
    });
}

// ANO
const ano = document.getElementById("currentYear");
if (ano) ano.textContent = new Date().getFullYear();

// ANÚNCIOS
async function carregarAnuncios() {
    const lista = document.getElementById("listaAnuncios");
    if (!lista) return;

    try {
        const resposta = await fetch("/api/anuncios");
        if (!resposta.ok) throw new Error("Erro nos anúncios");

        const anuncios = await resposta.json();
        lista.innerHTML = "";

        if (!anuncios.length) {
            lista.textContent = "Nenhum anúncio publicado no momento.";
            return;
        }

        anuncios.slice().reverse().forEach(anuncio => {
            const card = document.createElement("article");
            card.className = "announcement-card reveal";

            const etiqueta = document.createElement("span");
            etiqueta.className = "announcement-label";
            etiqueta.textContent = "NIC GROUP / COMUNICADO";

            const titulo = document.createElement("h3");
            titulo.textContent = anuncio.titulo || "Sem título";

            const descricao = document.createElement("p");
            descricao.textContent = anuncio.descricao || "";

            card.append(etiqueta, titulo, descricao);
            lista.appendChild(card);
            observer.observe(card);
        });
    } catch (erro) {
        console.error(erro);
        lista.textContent = "Não foi possível carregar os anúncios.";
    }
}

// PROJETOS
async function carregarProjetos() {
    const lista = document.getElementById("listaProjetos");
    if (!lista) return;

    try {
        const resposta = await fetch("/api/projetos");
        if (!resposta.ok) throw new Error("Erro nos projetos");

        const projetos = await resposta.json();
        lista.innerHTML = "";

        if (!projetos.length) {
            lista.textContent = "Nenhum projeto cadastrado no momento.";
            return;
        }

        projetos.slice().reverse().forEach(projeto => {
            const card = document.createElement("article");
            card.className = "project-card reveal";

            const imagemArea = document.createElement("div");
            imagemArea.className = "project-image";

            if (projeto.imagem) {
                const img = document.createElement("img");
                img.src = projeto.imagem;
                img.alt = projeto.nome || "Projeto NIC GROUP";
                img.style.width = "100%";
                img.style.height = "100%";
                img.style.objectFit = "cover";
                imagemArea.appendChild(img);
            } else {
                const nome = document.createElement("strong");
                nome.textContent = projeto.nome || "NIC GROUP";
                imagemArea.appendChild(nome);
            }

            const categoria = document.createElement("span");
            categoria.className = "project-category";
            categoria.textContent = projeto.divisao || "NIC GROUP";
            imagemArea.appendChild(categoria);

            const info = document.createElement("div");
            info.className = "project-info";

            const status = document.createElement("span");
            status.className = "project-status";
            status.textContent = (projeto.status || "Em planejamento").toUpperCase();

            const titulo = document.createElement("h3");
            titulo.textContent = projeto.nome || "Projeto sem nome";

            const descricao = document.createElement("p");
            descricao.textContent = projeto.descricao || "";

            info.append(status, titulo, descricao);
            card.append(imagemArea, info);
            lista.appendChild(card);
            observer.observe(card);
        });
    } catch (erro) {
        console.error(erro);
        lista.textContent = "Não foi possível carregar os projetos.";
    }
}

// PRODUTOS NIC STORE
async function carregarProdutos() {
    const lista = document.getElementById("listaProdutos");
    if (!lista) return;

    try {
        const resposta = await fetch("/api/produtos");
        if (!resposta.ok) throw new Error("Erro nos produtos");

        const produtos = await resposta.json();
        lista.innerHTML = "";

        if (!Array.isArray(produtos) || produtos.length === 0) {
            lista.textContent = "Nenhum produto disponível no momento.";
            return;
        }

        produtos.slice().reverse().forEach(produto => {
            const card = document.createElement("article");
            card.className = "project-card product-card reveal";

            // ÁREA DA IMAGEM
            const imagemArea = document.createElement("div");
            imagemArea.className = "product-image-area";

            if (produto.imagem) {
                const img = document.createElement("img");
                img.src = produto.imagem;
                img.alt = produto.nome || "Produto NIC GROUP";
                img.className = "product-image-real";
                imagemArea.appendChild(img);
            } else {
                const arte = document.createElement("div");
                arte.className = "product-placeholder";

                const marca = document.createElement("span");
                marca.textContent = "NIC";

                const grupo = document.createElement("strong");
                grupo.textContent = "STORE";

                arte.append(marca, grupo);
                imagemArea.appendChild(arte);
            }

            // CONTEÚDO
            const info = document.createElement("div");
            info.className = "project-info";

            const categoria = document.createElement("span");
            categoria.className = "project-status";
            categoria.textContent = "NIC STORE";

            const titulo = document.createElement("h3");
            titulo.textContent = produto.nome || "Produto sem nome";

            const descricao = document.createElement("p");
            descricao.textContent = produto.descricao || "";

            const preco = document.createElement("strong");
            preco.className = "product-price";
            preco.textContent = produto.preco
                ? "R$ " + produto.preco
                : "Consulte o preço";

            info.append(categoria, titulo, descricao, preco);

            // BOTÃO
            const botao = document.createElement("a");
            botao.className = "product-button";

            if (produto.link) {
                try {
                    const endereco = new URL(produto.link, window.location.origin);

                    if (["http:", "https:"].includes(endereco.protocol)) {
                        botao.href = endereco.href;
                        botao.target = "_blank";
                        botao.rel = "noopener noreferrer";
                        botao.textContent = "VER PRODUTO ↗";
                    }
                } catch (erro) {
                    console.warn("Link inválido:", produto.link);
                }
            }

            if (!botao.href) {
                botao.href = "#contato";
                botao.textContent = "SOLICITAR ORÇAMENTO ↗";
            }

            info.appendChild(botao);

            card.append(imagemArea, info);
            lista.appendChild(card);
            observer.observe(card);
        });

    } catch (erro) {
        console.error(erro);
        lista.textContent = "Não foi possível carregar os produtos.";
    }
}

// INICIAR
carregarAnuncios();
carregarProjetos();
carregarProdutos();

console.log("NIC GROUP carregada com sucesso!");
