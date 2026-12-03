import { MODULO } from "./config.mjs";
import { avatarDoUsuario, corDoAvatar, deusDoAvatar, ehAvatar } from "./avatar.mjs";

const FONTES = "https://fonts.googleapis.com/css2?family=Cinzel:wght@500;700&family=Cinzel+Decorative:wght@700&family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&display=swap";
const DOURADO = "#d4af37";

/*
 * Tema Panteão: céu cósmico escuro com filetes dourados. O acento de cor é o deus de cada um:
 *  - na interface inteira, a cor do deus do avatar do usuário (o mestre fica no dourado);
 *  - na ficha de um avatar e na Forja, a cor do deus daquele avatar.
 */
export function registrarTema() {
	game.settings.register(MODULO, "tema", {
		name: "RETORNO.Config.tema.Nome",
		hint: "RETORNO.Config.tema.Dica",
		scope: "client",
		config: true,
		type: String,
		choices: {
			tudo: "RETORNO.Config.tema.Tudo",
			modulo: "RETORNO.Config.tema.Modulo",
			desligado: "RETORNO.Config.tema.Desligado"
		},
		default: "tudo",
		requiresReload: true
	});
}

function escurecer(elemento) {
	if (!elemento?.classList) return;
	elemento.classList.remove("theme-light");
	elemento.classList.add("themed", "theme-dark");
}

/* Cor de acento da interface do usuário: o deus do avatar dele. */
export function atualizarCorDoUsuario() {
	const cor = corDoAvatar(avatarDoUsuario()) ?? DOURADO;
	document.body.style.setProperty("--rd-deus", cor);
	document.body.style.setProperty("--rd-deus-usuario", cor);
}

/* Fichas de avatar ganham a cor do próprio deus e uma faixa com o nome dele. */
function marcarFicha(app, raiz) {
	const actor = app.document ?? app.actor;
	if (!raiz || !actor || actor.documentName !== "Actor") return;
	if (!ehAvatar(actor)) {
		raiz.classList.remove("rd-ficha-avatar");
		return;
	}
	const deus = deusDoAvatar(actor);
	raiz.classList.add("rd-ficha-avatar");
	raiz.style.setProperty("--rd-deus", deus.cor);
	raiz.dataset.rdDeus = deus.nome;
	const cabecalho = raiz.querySelector(":scope > .window-header");
	if (cabecalho) cabecalho.dataset.rdDeus = deus.nome;
}

export function aplicarTema() {
	const modo = game.settings.get(MODULO, "tema");
	if (modo !== "tudo" && modo !== "modulo") return;
	document.body.classList.add(`rd-tema-${modo}`);

	const fontes = document.createElement("link");
	fontes.rel = "stylesheet";
	fontes.href = FONTES;
	document.head.append(fontes);

	const cobre = (elemento) => modo === "tudo" || elemento?.classList?.contains("retorno-deuses");
	Hooks.on("renderApplicationV2", (app, elemento) => {
		const raiz = app.element ?? elemento;
		if (cobre(raiz)) escurecer(raiz);
		marcarFicha(app, raiz);
	});
	Hooks.on("renderApplication", (app, html) => {
		const raiz = html instanceof HTMLElement ? html : html?.[0];
		if (cobre(raiz)) escurecer(raiz);
		marcarFicha(app, raiz?.closest?.(".app") ?? raiz);
	});
	if (modo === "tudo") {
		for (const gancho of ["setup", "ready"]) Hooks.once(gancho, () => escurecer(document.body));
	}
	Hooks.once("ready", atualizarCorDoUsuario);
}
