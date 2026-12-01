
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

            // IMAGEM
            const imagemArea = document.createElement("div");
            imagemArea.className = "project-image";

            if (projeto.imagem) {
                const img = document.createElement("img");
                img.src = projeto.imagem;
                img.alt = projeto.nome || "Projeto NIC GROUP";
                img.loading = "lazy";
                imagemArea.appendChild(img);
            } else {
                const nome = document.createElement("strong");
                nome.textContent = projeto.nome || "NIC GROUP";
                imagemArea.appendChild(nome);
            }

            // DIVISÃO
            const categoria = document.createElement("span");
            categoria.className = "project-category";
            categoria.textContent = projeto.divisao || "NIC GROUP";
            imagemArea.appendChild(categoria);

            // INFORMAÇÕES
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

            // BOTÃO DE DEMONSTRAÇÃO
            if (projeto.link) {
                try {
                    const endereco = new URL(projeto.link, window.location.origin);

                    if (["http:", "https:"].includes(endereco.protocol)) {
                        const botao = document.createElement("a");
                        botao.className = "project-button";
                        botao.href = endereco.href;
                        botao.target = "_blank";
                        botao.rel = "noopener noreferrer";
                        botao.textContent = "VISUALIZAR DEMONSTRAÇÃO ↗";

                        info.appendChild(botao);
                    }
                } catch (erro) {
                    console.warn("Link inválido:", projeto.link);
                }
            }

            card.append(imagemArea, info);
            lista.appendChild(card);
            observer.observe(card);
        });

    } catch (erro) {
        console.error(erro);
        lista.textContent = "Não foi possível carregar os projetos.";
    }
}

// INICIAR
carregarProjetos();

console.log("NIC GROUP carregada com sucesso!");
