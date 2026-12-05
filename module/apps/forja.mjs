import { MODULO, opcao } from "../config.mjs";
import { avisarMestre, chamar, deusDoAvatar } from "../avatar.mjs";
import { textoPuro } from "../logica.mjs";

import { guardarCursor, restaurarCursor } from "./cursor.mjs";

const { ApplicationV2, HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;

const TIPOS = { poder: "Poder", arma: "Ataque", magia: "Magia" };
const ICONES = { poder: "fa-solid fa-star", arma: "fa-solid fa-khanda", magia: "fa-solid fa-wand-magic-sparkles" };
const ORDENS = [
	{ valor: "nome", nome: "Nome" },
	{ valor: "nd", nome: "ND maior primeiro" },
	{ valor: "ndAsc", nome: "ND menor primeiro" },
	{ valor: "fonte", nome: "Criatura / fonte" }
];
const FILTROS_PADRAO = {
	termo: "", tipo: "", pacote: "", criatura: "", execucao: "", ndMin: "", ndMax: "",
	noTexto: false, agrupar: true, ocultarTenho: false, ordem: "nome", pagina: 1, porPagina: 25
};

/* Forja Divina: o dono do avatar troca habilidades da ficha por habilidades de qualquer ameaça dos compêndios. */
export class ForjaDivinaApp extends HandlebarsApplicationMixin(ApplicationV2) {
	static instancias = new Map();

	static abrir(actor) {
		if (!actor) return null;
		if (!game.user.isGM && !(opcao("forjaJogadores") && actor.isOwner)) {
			ui.notifications.warn(game.i18n.localize("RETORNO.Aviso.SemPermissaoForja"));
			return null;
		}
		let app = this.instancias.get(actor.id);
		if (!app) {
			app = new this({ actor });
			this.instancias.set(actor.id, app);
		}
		app.render({ force: true });
		return app;
	}

	static atualizar(actor) {
		const app = actor ? this.instancias.get(actor.id) : null;
		if (app?.rendered) app.render();
	}

	static DEFAULT_OPTIONS = {
		classes: ["retorno-deuses", "rd-forja-app"],
		window: { title: "RETORNO.Forja", icon: "fa-solid fa-fire-flame-curved", resizable: true },
		position: { width: 980, height: 720 },
		actions: {
			tipo: ForjaDivinaApp.#tipo,
			expandir: ForjaDivinaApp.#expandir,
			adicionar: ForjaDivinaApp.#adicionar,
			verItem: ForjaDivinaApp.#verItem,
			removerItem: ForjaDivinaApp.#removerItem,
			abrirFicha: ForjaDivinaApp.#abrirFicha,
			pagina: ForjaDivinaApp.#pagina,
			alternarFiltros: ForjaDivinaApp.#alternarFiltros,
			limparFiltros: ForjaDivinaApp.#limparFiltros
		}
	};

	static PARTS = {
		corpo: { template: `modules/${MODULO}/templates/forja.hbs`, scrollable: [".rd-forja-essencia ul", ".rd-forja-resultados"] }
	};

	constructor({ actor, ...opcoes }) {
		super({ ...opcoes, id: `retorno-deuses-forja-${actor.id}` });
		this.actor = actor;
		this.filtros = { ...FILTROS_PADRAO };
		this.filtrosAbertos = false;
		this.opcoes = null;
		this.resultados = null;
		this.total = 0;
		this.paginas = 1;
		this.pedido = 0;
		this.voltarAoTopo = false;
		this.cursor = null;
		this.buscarDepois = foundry.utils.debounce(() => this.#buscar(), 350);
		this.buscando = false;
		this.erro = null;
		this.aberto = null;
		this.detalhes = new Map();
	}

	get title() {
		return `${game.i18n.localize("RETORNO.Forja")}: ${this.actor.name}`;
	}

	async _onClose(options) {
		await super._onClose(options);
		ForjaDivinaApp.instancias.delete(this.actor.id);
	}

	/* Pede ao mestre só a página atual; respostas atrasadas de buscas anteriores são descartadas. */
	async #buscar({ manterPagina = false } = {}) {
		if (!manterPagina) this.filtros.pagina = 1;
		const pedido = ++this.pedido;
		this.buscando = true;
		this.render();
		const f = this.filtros;
		try {
			const r = await chamar("buscarHabilidades", {
				termo: f.termo, tipo: f.tipo, pacote: f.pacote, criatura: f.criatura, execucao: f.execucao,
				ndMin: f.ndMin, ndMax: f.ndMax, noTexto: f.noTexto, agrupar: f.agrupar, ordem: f.ordem,
				ocultarNomes: f.ocultarTenho ? this.actor.items.map((i) => i.name) : [],
				pagina: f.pagina, porPagina: f.porPagina, comOpcoes: !this.opcoes
			});
			if (pedido !== this.pedido) return;
			if (r.opcoes) this.opcoes = r.opcoes;
			this.resultados = r.itens;
			this.total = r.total;
			this.paginas = r.paginas;
			this.filtros.pagina = r.pagina;
			this.erro = null;
		} catch (e) {
			if (pedido !== this.pedido) return;
			this.erro = e.message;
			this.resultados = [];
		}
		this.buscando = false;
		this.voltarAoTopo = true;
		this.render();
	}

	#ativos() {
		const f = this.filtros;
		return ["pacote", "criatura", "execucao", "ndMin", "ndMax"].filter((k) => f[k] !== "" && f[k] !== null).length + (f.noTexto ? 1 : 0) + (f.ocultarTenho ? 1 : 0) + (f.agrupar ? 0 : 1);
	}

	/* Botões de página: a primeira, a última e duas em volta da atual, com reticências no meio. */
	#botoesDePagina() {
		const { pagina } = this.filtros;
		const total = this.paginas;
		const numeros = new Set([1, total, pagina - 2, pagina - 1, pagina, pagina + 1, pagina + 2].filter((n) => n >= 1 && n <= total));
		const botoes = [];
		let anterior = 0;
		for (const n of [...numeros].sort((a, b) => a - b)) {
			if (n - anterior > 1) botoes.push({ reticencias: true });
			botoes.push({ n, atual: n === pagina });
			anterior = n;
		}
		return botoes;
	}

	async _prepareContext() {
		const deus = deusDoAvatar(this.actor);
		const essencia = this.actor.items
			.filter((i) => TIPOS[i.type])
			.sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name, "pt-BR"))
			.map((i) => {
				const origem = i.getFlag(MODULO, "origem");
				return { id: i.id, nome: i.name, img: i.img, tipo: TIPOS[i.type], icone: ICONES[i.type], resumo: textoPuro(i.system?.description?.value, 140), origem: origem?.fonte ?? null };
			});
		const nomesNaFicha = new Set(this.actor.items.map((i) => i.name));
		const resultados = (this.resultados ?? []).map((h) => ({
			...h,
			outrasTexto: h.repeticoes > 1 ? `Também em: ${h.outras.join(", ")}${h.repeticoes - 1 > h.outras.length ? ` e mais ${h.repeticoes - 1 - h.outras.length}` : ""}` : "",
			tipoRotulo: TIPOS[h.tipo] ?? h.tipo,
			icone: ICONES[h.tipo] ?? "fa-solid fa-star",
			aberto: h.uuid === this.aberto,
			detalhe: h.uuid === this.aberto ? this.detalhes.get(h.uuid) : null,
			jaTem: nomesNaFicha.has(h.nome)
		}));
		const f = this.filtros;
		const marcar = (lista = [], valor) => lista.map((o) => ({ ...o, selecionado: o.valor === valor }));
		const inicio = this.total ? (f.pagina - 1) * f.porPagina + 1 : 0;
		return {
			actor: { nome: this.actor.name, img: this.actor.img, nd: this.actor.system?.attributes?.nd ?? "—" },
			deus,
			essencia,
			f,
			tipos: [{ id: "", nome: "Tudo" }, ...Object.entries(TIPOS).map(([id, nome]) => ({ id, nome }))].map((t) => ({ ...t, ativo: t.id === f.tipo })),
			pacotes: marcar(this.opcoes?.pacotes, f.pacote),
			criaturas: marcar(this.opcoes?.criaturas, f.criatura),
			execucoes: marcar(this.opcoes?.execucoes, f.execucao),
			ordens: ORDENS.map((o) => ({ ...o, selecionado: o.valor === f.ordem })),
			tamanhos: [15, 25, 50, 100].map((n) => ({ n, selecionado: n === f.porPagina })),
			filtrosAbertos: this.filtrosAbertos,
			ativos: this.#ativos(),
			resultados,
			total: this.total,
			faixa: this.total ? `${inicio}–${inicio + resultados.length - 1}` : "0",
			paginas: this.paginas,
			botoesPagina: this.paginas > 1 ? this.#botoesDePagina() : [],
			temAnterior: f.pagina > 1,
			temProxima: f.pagina < this.paginas,
			buscando: this.buscando,
			primeiraBusca: this.resultados === null,
			erro: this.erro
		};
	}

	async _preRender(context, options) {
		await super._preRender(context, options);
		this.cursor = guardarCursor(this.element);
	}

	async _onRender(context, options) {
		await super._onRender(context, options);
		restaurarCursor(this.element, this.cursor);
		this.cursor = null;
		if (context.deus) this.element.style.setProperty("--rd-deus", context.deus.cor);
		const campo = this.element.querySelector("[name='termo']");
		// O texto vai para o estado a cada tecla (um render no meio da digitação não perde nada); a busca espera uma pausa.
		campo?.addEventListener("input", (ev) => {
			this.filtros.termo = ev.target.value;
			this.buscarDepois();
		});
		/* Demais filtros: cada campo com data-filtro grava o valor e refaz a busca a partir da página 1. */
		for (const el of this.element.querySelectorAll("[data-filtro]")) {
			el.addEventListener("change", (ev) => {
				const chave = ev.currentTarget.dataset.filtro;
				const alvo = ev.currentTarget;
				let valor = alvo.type === "checkbox" ? alvo.checked : alvo.value;
				if (chave === "porPagina") valor = Number(valor);
				if (chave === "ndMin" || chave === "ndMax") valor = valor === "" ? "" : Math.max(0, Math.min(25, Number(valor)));
				this.filtros[chave] = valor;
				this.#buscar();
			});
		}
		if (this.voltarAoTopo) {
			this.voltarAoTopo = false;
			const lista = this.element.querySelector(".rd-forja-resultados");
			if (lista) lista.scrollTop = 0;
		}
		/* Arrastar uma habilidade de qualquer compêndio ou ficha para a coluna da essência também funciona. */
		const essencia = this.element.querySelector(".rd-forja-essencia");
		essencia?.addEventListener("dragover", (ev) => ev.preventDefault());
		essencia?.addEventListener("drop", (ev) => this.#soltar(ev));
		if (this.resultados === null && !this.buscando) this.#buscar();
	}

	async #soltar(ev) {
		ev.preventDefault();
		const dados = foundry.applications.ux.TextEditor.implementation.getDragEventData(ev);
		if (dados?.type !== "Item" || !dados.uuid) return;
		await this.#incluir(dados.uuid);
	}

	async #incluir(uuid) {
		try {
			await chamar("adicionarHabilidade", { actorId: this.actor.id, uuid });
		} catch (e) {
			ui.notifications.error(e.message);
		}
		this.render();
	}

	static #tipo(event, alvo) {
		this.filtros.tipo = alvo.dataset.tipo ?? "";
		this.#buscar();
	}

	static #pagina(event, alvo) {
		const destino = alvo.dataset.pagina;
		const atual = this.filtros.pagina;
		const n = destino === "anterior" ? atual - 1 : destino === "proxima" ? atual + 1 : Number(destino);
		if (!n || n < 1 || n > this.paginas || n === atual) return;
		this.filtros.pagina = n;
		this.aberto = null;
		this.#buscar({ manterPagina: true });
	}

	static #alternarFiltros() {
		this.filtrosAbertos = !this.filtrosAbertos;
		this.render();
	}

	static #limparFiltros() {
		this.filtros = { ...FILTROS_PADRAO, termo: this.filtros.termo, tipo: this.filtros.tipo, porPagina: this.filtros.porPagina };
		this.#buscar();
	}

	static async #expandir(event, alvo) {
		const uuid = alvo.closest("[data-uuid]")?.dataset.uuid;
		if (!uuid) return;
		this.aberto = this.aberto === uuid ? null : uuid;
		if (this.aberto && !this.detalhes.has(uuid)) {
			try {
				const d = await chamar("detalheHabilidade", { uuid });
				d.descricao = await foundry.applications.ux.TextEditor.implementation.enrichHTML(d.descricao);
				this.detalhes.set(uuid, d);
			} catch (e) {
				this.detalhes.set(uuid, { descricao: `<p>${foundry.utils.escapeHTML(e.message)}</p>` });
			}
		}
		this.render();
	}

	static async #adicionar(event, alvo) {
		const uuid = alvo.closest("[data-uuid]")?.dataset.uuid;
		if (uuid) await this.#incluir(uuid);
	}

	static #verItem(event, alvo) {
		this.actor.items.get(alvo.closest("[data-item]")?.dataset.item)?.sheet.render(true);
	}

	static async #removerItem(event, alvo) {
		const item = this.actor.items.get(alvo.closest("[data-item]")?.dataset.item);
		if (!item) return;
		const ok = await DialogV2.confirm({
			window: { title: game.i18n.localize("RETORNO.RemoverHabilidade") },
			content: `<p>${game.i18n.format("RETORNO.ConfirmarRemocao", { nome: foundry.utils.escapeHTML(item.name) })}</p>`
		});
		if (!ok) return;
		await item.delete();
		if (opcao("avisarForja") && !game.user.isGM) avisarMestre(`${foundry.utils.escapeHTML(this.actor.name)} abriu mão de <strong>${foundry.utils.escapeHTML(item.name)}</strong>.`, this.actor);
	}

	static #abrirFicha() {
		this.actor.sheet.render(true);
	}
}
