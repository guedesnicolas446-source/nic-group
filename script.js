// NIC GROUP — funcionalidades do site
const menuToggle = document.getElementById("menuToggle");
const navigation = document.getElementById("navigation");

if (menuToggle && navigation) {
  menuToggle.addEventListener("click", () => {
    const aberto = navigation.classList.toggle("active");
    menuToggle.setAttribute("aria-expanded", String(aberto));
    menuToggle.setAttribute("aria-label", aberto ? "Fechar menu" : "Abrir menu");
    menuToggle.textContent = aberto ? "×" : "☰";
  });
  navigation.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", () => {
      navigation.classList.remove("active");
      menuToggle.setAttribute("aria-expanded", "false");
      menuToggle.setAttribute("aria-label", "Abrir menu");
      menuToggle.textContent = "☰";
    });
  });
}

const ano = document.getElementById("currentYear");
if (ano) ano.textContent = new Date().getFullYear();

function openService(service) {
  const grid = document.getElementById("servicesGrid");
  document.querySelectorAll(".service-detail").forEach(el => el.classList.remove("active"));
  const selected = document.getElementById("detail-" + service);
  if (grid && selected) {
    grid.hidden = true;
    selected.classList.add("active");
    selected.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}
function closeService() {
  document.querySelectorAll(".service-detail").forEach(el => el.classList.remove("active"));
  const grid = document.getElementById("servicesGrid");
  if (grid) {
    grid.hidden = false;
    grid.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}
function contactFor(servico) {
  const texto = encodeURIComponent("Olá! Tenho interesse no serviço: " + servico + ". Gostaria de conversar sobre um orçamento.");
  window.open("https://www.instagram.com/nicgroup.oficial/", "_blank", "noopener,noreferrer");
}
function criarElemento(tag, classe, texto) {
  const el = document.createElement(tag);
  if (classe) el.className = classe;
  if (texto !== undefined) el.textContent = texto;
  return el;
}

async function carregarAnuncios() {
  const lista = document.getElementById("listaAnuncios");
  if (!lista) return;
  try {
    const resposta = await fetch("/api/anuncios");
    if (!resposta.ok) throw new Error("Erro ao buscar anúncios");
    const anuncios = await resposta.json();
    lista.replaceChildren();
    if (!Array.isArray(anuncios) || anuncios.length === 0) {
      lista.append(criarElemento("p", "loading-message", "Nenhum anúncio publicado no momento."));
      return;
    }
    anuncios.slice().reverse().forEach(anuncio => {
      const card = criarElemento("article", "announcement-card");
      card.append(
        criarElemento("span", "announcement-label", "NIC GROUP / COMUNICADO"),
        criarElemento("h3", "", anuncio.titulo || "Sem título"),
        criarElemento("p", "", anuncio.descricao || "")
      );
      lista.append(card);
    });
  } catch (erro) {
    console.error(erro);
    lista.replaceChildren(criarElemento("p", "loading-message", "Não foi possível carregar os anúncios."));
  }
}

async function carregarProjetos() {
  const lista = document.getElementById("listaProjetos");
  if (!lista) return;
  try {
    const resposta = await fetch("/api/projetos");
    if (!resposta.ok) throw new Error("Erro ao buscar projetos");
    const projetos = await resposta.json();
    lista.replaceChildren();
    if (!Array.isArray(projetos) || projetos.length === 0) {
      lista.append(criarElemento("p", "loading-message", "Nenhum projeto cadastrado no momento."));
      return;
    }
    projetos.slice().reverse().forEach(projeto => {
      const card = criarElemento("article", "project-card");
      const imagemArea = criarElemento("div", "project-image");
      if (projeto.imagem) {
        const img = document.createElement("img");
        img.src = projeto.imagem;
        img.alt = projeto.nome || "Projeto NIC GROUP";
        img.loading = "lazy";
        imagemArea.append(img);
      } else {
        imagemArea.append(criarElemento("strong", "", projeto.nome || "NIC GROUP"));
      }
      imagemArea.append(criarElemento("span", "project-category", projeto.divisao || "NIC GROUP"));
      const info = criarElemento("div", "project-info");
      info.append(
        criarElemento("span", "project-status", (projeto.status || "Em planejamento").toUpperCase()),
        criarElemento("h3", "", projeto.nome || "Projeto sem nome"),
        criarElemento("p", "", projeto.descricao || "")
      );
      card.append(imagemArea, info);
      lista.append(card);
    });
  } catch (erro) {
    console.error(erro);
    lista.replaceChildren(criarElemento("p", "loading-message", "Não foi possível carregar os projetos."));
  }
}

async function carregarProdutos() {
  const lista = document.getElementById("listaProdutos");
  if (!lista) return;
  try {
    const resposta = await fetch("/api/produtos");
    if (!resposta.ok) throw new Error("Erro ao buscar produtos");
    const produtos = await resposta.json();
    lista.replaceChildren();
    if (!Array.isArray(produtos) || produtos.length === 0) {
      lista.append(criarElemento("p", "loading-message", "Nenhum produto disponível no momento."));
      return;
    }
    produtos.slice().reverse().forEach(produto => {
      const card = criarElemento("article", "project-card product-card");
      const imagemArea = criarElemento("div", "product-image-area");
      if (produto.imagem) {
        const img = document.createElement("img");
        img.src = produto.imagem;
        img.alt = produto.nome || "Produto NIC GROUP";
        img.className = "product-image-real";
        img.loading = "lazy";
        imagemArea.append(img);
      } else {
        const placeholder = criarElemento("div", "product-placeholder");
        placeholder.append(criarElemento("span", "", "NIC"), criarElemento("strong", "", "STORE"));
        imagemArea.append(placeholder);
      }
      const info = criarElemento("div", "project-info");
      info.append(
        criarElemento("span", "project-status", "NIC STORE"),
        criarElemento("h3", "", produto.nome || "Produto sem nome"),
        criarElemento("p", "", produto.descricao || ""),
        criarElemento("strong", "product-price", produto.preco ? "R$ " + produto.preco : "Consulte o preço")
      );
      const botao = criarElemento("a", "product-button", produto.link ? "VER PRODUTO ↗" : "SOLICITAR ORÇAMENTO ↗");
      let linkValido = false;
      if (produto.link) {
        try {
          const url = new URL(produto.link, window.location.origin);
          if (["http:", "https:"].includes(url.protocol)) {
            botao.href = url.href;
            botao.target = "_blank";
            botao.rel = "noopener noreferrer";
            linkValido = true;
          }
        } catch (e) { console.warn("Link inválido:", produto.link); }
      }
      if (!linkValido) botao.href = "#contato";
      info.append(botao);
      card.append(imagemArea, info);
      lista.append(card);
    });
  } catch (erro) {
    console.error(erro);
    lista.replaceChildren(criarElemento("p", "loading-message", "Não foi possível carregar os produtos."));
  }
}

carregarAnuncios();
carregarProjetos();
carregarProdutos();
console.log("NIC GROUP carregada.");
