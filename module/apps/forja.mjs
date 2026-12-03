import { MODULO, opcao } from "../config.mjs";
import { avisarMestre, chamar, deusDoAvatar } from "../avatar.mjs";
import { textoPuro } from "../logica.mjs";

const { ApplicationV2, HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;

const TIPOS = { poder: "Poder", arma: "Ataque", magia: "Magia" };
const ICONES = { poder: "fa-solid fa-star", arma: "fa-solid fa-khanda", magia: "fa-solid fa-wand-magic-sparkles" };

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
			mais: ForjaDivinaApp.#mais
		}
	};

	static PARTS = {
		corpo: { template: `modules/${MODULO}/templates/forja.hbs`, scrollable: [".rd-forja-essencia ul", ".rd-forja-resultados"] }
	};

	constructor({ actor, ...opcoes }) {
		super({ ...opcoes, id: `retorno-deuses-forja-${actor.id}` });
		this.actor = actor;
		this.termo = "";
		this.tipoFiltro = "";
		this.limite = 60;
		this.resultados = null;
		this.total = 0;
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

	async #buscar() {
		this.buscando = true;
		this.render();
		try {
			const r = await chamar("buscarHabilidades", { termo: this.termo, tipo: this.tipoFiltro, limite: this.limite });
			this.resultados = r.itens;
			this.total = r.total;
			this.erro = null;
		} catch (e) {
			this.erro = e.message;
			this.resultados = [];
		}
		this.buscando = false;
		this.render();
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
		const resultados = (this.resultados ?? []).map((h) => ({
			...h,
			tipoRotulo: TIPOS[h.tipo] ?? h.tipo,
			icone: ICONES[h.tipo] ?? "fa-solid fa-star",
			aberto: h.uuid === this.aberto,
			detalhe: h.uuid === this.aberto ? this.detalhes.get(h.uuid) : null,
			jaTem: this.actor.items.some((i) => i.getFlag(MODULO, "origem")?.uuid === h.uuid)
		}));
		return {
			actor: { nome: this.actor.name, img: this.actor.img, nd: this.actor.system?.attributes?.nd ?? "—" },
			deus,
			essencia,
			termo: this.termo,
			tipos: [{ id: "", nome: "Tudo" }, ...Object.entries(TIPOS).map(([id, nome]) => ({ id, nome }))].map((t) => ({ ...t, ativo: t.id === this.tipoFiltro })),
			resultados,
			total: this.total,
			mostrando: resultados.length,
			temMais: this.total > resultados.length,
			buscando: this.buscando,
			primeiraBusca: this.resultados === null,
			erro: this.erro
		};
	}

	async _onRender(context, options) {
		await super._onRender(context, options);
		if (context.deus) this.element.style.setProperty("--rd-deus", context.deus.cor);
		const campo = this.element.querySelector("[name='termo']");
		campo?.addEventListener(
			"input",
			foundry.utils.debounce((ev) => {
				this.termo = ev.target.value;
				this.limite = 60;
				this.#buscar().then(() => {
					const c = this.element.querySelector("[name='termo']");
					c?.focus();
					c?.setSelectionRange(c.value.length, c.value.length);
				});
			}, 350)
		);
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
		this.tipoFiltro = alvo.dataset.tipo ?? "";
		this.limite = 60;
		this.#buscar();
	}

	static #mais() {
		this.limite += 60;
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
