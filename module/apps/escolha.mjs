import { MODULO, MODULO_AVATARES } from "../config.mjs";
import { DEUSES, DEUSES_POR_ID, DEUS_LIVRE } from "../data/deuses.mjs";
import { avatarDoUsuario, avataresDoMundo, chamar, dadosAvatar, deusDoAvatar } from "../avatar.mjs";
import { normalizar, recurso } from "../logica.mjs";
import { ForjaDivinaApp } from "./forja.mjs";

import { guardarCursor, restaurarCursor } from "./cursor.mjs";

const { ApplicationV2, HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;

/* Escolha do avatar: o jogador escolhe uma ameaça dos compêndios (ND mínimo nas configurações) e o deus que ela encarna.
   O mestre usa a mesma janela para escolher por um jogador. */
export class EscolhaAvatarApp extends HandlebarsApplicationMixin(ApplicationV2) {
	static instancia = null;

	static abrir(opcoes = {}) {
		this.instancia ??= new this(opcoes);
		if (opcoes.usuarioAlvo) this.instancia.usuarioAlvo = opcoes.usuarioAlvo;
		this.instancia.render({ force: true });
		return this.instancia;
	}

	static atualizar() {
		if (this.instancia?.rendered) this.instancia.render();
	}

	static DEFAULT_OPTIONS = {
		id: "retorno-deuses-escolha",
		classes: ["retorno-deuses", "rd-escolha-app"],
		window: { title: "RETORNO.Escolha", icon: "fa-solid fa-sun", resizable: true },
		position: { width: 1040, height: 760 },
		actions: {
			selecionar: EscolhaAvatarApp.#selecionar,
			deus: EscolhaAvatarApp.#deus,
			ascender: EscolhaAvatarApp.#ascender,
			abrirFicha: EscolhaAvatarApp.#abrirFicha,
			abrirForja: EscolhaAvatarApp.#abrirForja,
			verJogador: EscolhaAvatarApp.#verJogador,
			fichaDoResumo: EscolhaAvatarApp.#fichaDoResumo,
			forjaDoResumo: EscolhaAvatarApp.#forjaDoResumo,
			recarregar: EscolhaAvatarApp.#recarregar,
			alternarSoAvatares: EscolhaAvatarApp.#alternarSoAvatares
		}
	};

	static PARTS = {
		corpo: { template: `modules/${MODULO}/templates/escolha.hbs`, scrollable: [".rd-escolha-lista", ".rd-escolha-detalhe"] }
	};

	constructor(opcoes = {}) {
		super(opcoes);
		// O mestre abre no resumo do Panteão; escolhe o jogador no seletor ou nos atalhos do resumo.
		this.usuarioAlvo = opcoes.usuarioAlvo ?? null;
		this.catalogo = null;
		this.erro = null;
		this.termo = "";
		this.soAvatares = false;
		this.selecionado = null;
		this.detalhe = null;
		this.deusEscolhido = null;
		this.nomeDeus = "";
		this.cor = null;
		this.enviando = false;
		this.cursor = null;
		this.filtrarDepois = foundry.utils.debounce(() => this.render(), 250);
	}

	get usuario() {
		return game.user.isGM ? game.users.get(this.usuarioAlvo) : game.user;
	}

	async _onClose(options) {
		await super._onClose(options);
		EscolhaAvatarApp.instancia = null;
	}

	async #carregar() {
		try {
			this.catalogo = await chamar("catalogoAmeacas");
			this.erro = null;
		} catch (e) {
			this.erro = e.message;
			this.catalogo = [];
		}
	}

	/* Sem jogador selecionado, o mestre vê o Panteão inteiro: quem já desceu, em que forma, e quem falta. */
	#resumo() {
		const deuses = avataresDoMundo()
			.map((actor) => {
				const dados = dadosAvatar(actor);
				const deus = deusDoAvatar(actor);
				const dono = game.users.get(dados.usuario);
				const atributos = actor.system?.attributes ?? {};
				const pv = recurso(atributos.pv);
				const pm = recurso(atributos.pm);
				const forjadas = actor.items.filter((i) => i.getFlag(MODULO, "origem")).length;
				return {
					id: actor.id,
					nome: actor.name,
					img: actor.img,
					deus,
					jogador: dono?.name ?? "—",
					usuarioId: dono?.id ?? "",
					online: !!dono?.active,
					nd: foundry.utils.getProperty(actor.flags, `${MODULO_AVATARES}.nd`) ?? atributos.nd ?? "—",
					pv: pv ? `${pv.valor}/${pv.max}` : "—",
					pm: pm?.max > 0 ? `${pm.valor}/${pm.max}` : null,
					defesa: atributos.defesa?.value ?? "—",
					habilidades: actor.items.size,
					forjadas,
					desde: dados.desde ? new Date(dados.desde).toLocaleDateString("pt-BR") : null
				};
			})
			.sort((a, b) => a.deus.nome.localeCompare(b.deus.nome, "pt-BR"));
		const semAvatar = game.users.filter((u) => !u.isGM && !avatarDoUsuario(u)).map((u) => ({ id: u.id, nome: u.name, online: u.active }));
		return { deuses, semAvatar };
	}

	async _prepareContext() {
		const usuario = this.usuario;
		const atual = usuario ? avatarDoUsuario(usuario) : null;
		if (!atual && this.catalogo === null) await this.#carregar();
		const termo = normalizar(this.termo);
		const lista = (this.catalogo ?? [])
			.filter((e) => (!this.soAvatares || e.avatar) && (!termo || normalizar(`${e.nome} ${e.pacote}`).includes(termo)))
			.map((e) => {
				const deus = DEUSES_POR_ID.get(e.deus);
				return { ...e, cor: deus?.cor ?? null, selecionado: e.uuid === this.selecionado };
			});
		const deus = DEUSES_POR_ID.get(this.deusEscolhido) ?? null;
		return {
			gm: game.user.isGM,
			jogadores: game.users.filter((u) => !u.isGM).map((u) => ({ id: u.id, nome: u.name, selecionado: u.id === this.usuarioAlvo, avatar: avatarDoUsuario(u)?.name ?? null })),
			usuario: usuario && { nome: usuario.name },
			atual: atual && { id: atual.id, nome: atual.name, img: atual.img, deus: deusDoAvatar(atual) },
			erro: this.erro,
			carregando: this.catalogo === null,
			termo: this.termo,
			soAvatares: this.soAvatares,
			lista,
			total: this.catalogo?.length ?? 0,
			detalhe: this.detalhe,
			deuses: [...DEUSES, DEUS_LIVRE].map((d) => ({ ...d, selecionado: d.id === this.deusEscolhido })),
			deus,
			livre: this.deusEscolhido === DEUS_LIVRE.id,
			nomeDeus: this.nomeDeus,
			cor: this.cor ?? deus?.cor ?? DEUS_LIVRE.cor,
			resumo: game.user.isGM && !usuario ? this.#resumo() : null,
			podeAscender: !!(usuario && !atual && this.selecionado && this.deusEscolhido && !this.enviando),
			enviando: this.enviando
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
		this.element.style.setProperty("--rd-deus", context.cor);
		const busca = this.element.querySelector("[name='termo']");
		busca?.addEventListener("input", (ev) => {
			this.termo = ev.target.value;
			this.filtrarDepois();
		});
		this.element.querySelector("[name='usuarioAlvo']")?.addEventListener("change", (ev) => {
			this.usuarioAlvo = ev.target.value;
			this.render();
		});
		this.element.querySelector("[name='nomeDeus']")?.addEventListener("change", (ev) => (this.nomeDeus = ev.target.value));
		this.element.querySelector("[name='cor']")?.addEventListener("change", (ev) => {
			this.cor = ev.target.value;
			this.element.style.setProperty("--rd-deus", this.cor);
		});
	}

	static async #selecionar(event, alvo) {
		const uuid = alvo.closest("[data-uuid]")?.dataset.uuid;
		if (!uuid) return;
		this.selecionado = uuid;
		const entrada = this.catalogo?.find((e) => e.uuid === uuid);
		if (entrada?.deus && !this.deusEscolhido) this.deusEscolhido = entrada.deus;
		this.detalhe = { carregando: true, nome: entrada?.nome };
		this.render();
		try {
			const d = await chamar("detalheAmeaca", { uuid });
			for (const item of d.itens) item.descricao = await foundry.applications.ux.TextEditor.implementation.enrichHTML(item.descricao);
			this.detalhe = d;
		} catch (e) {
			this.detalhe = { erro: e.message };
		}
		this.render();
	}

	static #deus(event, alvo) {
		this.deusEscolhido = alvo.dataset.deus;
		this.cor = null;
		this.render();
	}

	static #alternarSoAvatares() {
		this.soAvatares = !this.soAvatares;
		this.render();
	}

	static async #recarregar() {
		this.catalogo = null;
		await chamar("limparCaches").catch(() => null);
		this.render();
	}

	static async #ascender() {
		const usuario = this.usuario;
		const entrada = this.catalogo?.find((e) => e.uuid === this.selecionado);
		if (!usuario || !entrada || !this.deusEscolhido) return;
		const deus = DEUSES_POR_ID.get(this.deusEscolhido);
		const nomeDeus = this.deusEscolhido === DEUS_LIVRE.id ? this.nomeDeus.trim() : deus.nome;
		if (this.deusEscolhido === DEUS_LIVRE.id && !nomeDeus) return ui.notifications.warn(game.i18n.localize("RETORNO.Aviso.NomeDoDeus"));
		const confirmado = await DialogV2.confirm({
			window: { title: game.i18n.localize("RETORNO.Ascender") },
			content: `<p>${game.i18n.format("RETORNO.ConfirmarAscensao", { deus: foundry.utils.escapeHTML(nomeDeus), ficha: foundry.utils.escapeHTML(entrada.nome), jogador: foundry.utils.escapeHTML(usuario.name) })}</p>`
		});
		if (!confirmado) return;
		this.enviando = true;
		this.render();
		try {
			await chamar("escolher", { uuid: entrada.uuid, deus: this.deusEscolhido, nomeDeus, cor: this.cor ?? deus?.cor, usuarioAlvo: usuario.id });
			this.selecionado = null;
			this.detalhe = null;
		} catch (e) {
			ui.notifications.error(e.message);
		}
		this.enviando = false;
		this.render();
	}

	static #verJogador(event, alvo) {
		this.usuarioAlvo = alvo.dataset.usuario || null;
		this.render();
	}

	static #fichaDoResumo(event, alvo) {
		game.actors.get(alvo.closest("[data-actor]")?.dataset.actor)?.sheet.render(true);
	}

	static #forjaDoResumo(event, alvo) {
		const actor = game.actors.get(alvo.closest("[data-actor]")?.dataset.actor);
		if (actor) ForjaDivinaApp.abrir(actor);
	}

	static #abrirFicha() {
		avatarDoUsuario(this.usuario)?.sheet.render(true);
	}

	static #abrirForja() {
		const actor = avatarDoUsuario(this.usuario);
		if (actor) ForjaDivinaApp.abrir(actor);
	}
}
