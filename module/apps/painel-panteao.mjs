import { MODULO, opcao } from "../config.mjs";
import { avatarDoUsuario, avataresDoMundo, chamar, dadosAvatar, deusDoAvatar, pedirEscolha } from "../avatar.mjs";
import { recurso } from "../logica.mjs";
import { PainelFlutuante, barra } from "./painel.mjs";
import { EscolhaAvatarApp } from "./escolha.mjs";
import { ForjaDivinaApp } from "./forja.mjs";
import { TesteEstendidoApp } from "./teste-estendido.mjs";

const { DialogV2 } = foundry.applications.api;

/* Painel dos jogadores: os deuses que já desceram a Arton, com vida, mana e atalhos para ficha e Forja. */
export class PainelPanteaoApp extends PainelFlutuante {
	static CHAVE = "panteao";

	static instancia = null;

	static deveExibir() {
		if (!opcao("painelPanteao")) return false;
		return game.user.isGM || avataresDoMundo().length > 0 || !avatarDoUsuario();
	}

	static DEFAULT_OPTIONS = {
		classes: ["rd-painel-panteao"],
		actions: {
			abrirFicha: PainelPanteaoApp.#abrirFicha,
			forja: PainelPanteaoApp.#forja,
			focar: PainelPanteaoApp.#focar,
			escolher: PainelPanteaoApp.#escolher,
			liberar: PainelPanteaoApp.#liberar,
			pedirEscolha: PainelPanteaoApp.#pedirEscolha,
			teste: PainelPanteaoApp.#teste
		}
	};

	static PARTS = {
		corpo: { template: `modules/${MODULO}/templates/painel-panteao.hbs`, scrollable: [".rd-painel-lista"] }
	};

	posicaoPadrao() {
		const nav = document.getElementById("scene-navigation")?.getBoundingClientRect();
		if (!nav?.width) return super.posicaoPadrao();
		return { left: Math.round(nav.left), top: Math.round(Math.min(nav.bottom + 12, 160)) };
	}

	async _prepareContext() {
		const gm = game.user.isGM;
		const meu = avatarDoUsuario();
		const deuses = avataresDoMundo()
			.map((actor) => {
				const dados = dadosAvatar(actor);
				const deus = deusDoAvatar(actor);
				const dono = game.users.get(dados.usuario);
				const pm = recurso(actor.system?.attributes?.pm);
				return {
					id: actor.id,
					nome: actor.name,
					img: actor.img,
					deus,
					jogador: dono?.name ?? "—",
					online: !!dono?.active,
					meu: actor.id === meu?.id,
					dono: actor.isOwner,
					nd: actor.system?.attributes?.nd ?? "—",
					barras: [barra("pv", "PV", recurso(actor.system?.attributes?.pv)), pm?.max > 0 ? barra("pm", "PM", pm) : null].filter(Boolean)
				};
			})
			.sort((a, b) => Number(b.meu) - Number(a.meu) || a.deus.nome.localeCompare(b.deus.nome, "pt-BR"));
		const semAvatar = gm ? game.users.filter((u) => !u.isGM && !avatarDoUsuario(u)).map((u) => ({ id: u.id, nome: u.name, online: u.active })) : [];
		return {
			gm,
			deuses,
			semAvatar,
			podeEscolher: !gm && !meu,
			forja: gm || opcao("forjaJogadores"),
			recolhido: this.recolhido,
			minimizado: this.minimizado
		};
	}

	#ator(alvo) {
		return game.actors.get(alvo.closest("[data-actor]")?.dataset.actor);
	}

	static #abrirFicha(event, alvo) {
		const actor = this.#ator(alvo);
		if (actor?.testUserPermission(game.user, "LIMITED")) actor.sheet.render(true);
	}

	static #forja(event, alvo) {
		ForjaDivinaApp.abrir(this.#ator(alvo));
	}

	static #focar(event, alvo) {
		const actor = this.#ator(alvo);
		const token = actor?.getActiveTokens()?.[0];
		if (!token) return;
		if (token.isOwner) token.control({ releaseOthers: true });
		canvas.animatePan({ x: token.center.x, y: token.center.y });
	}

	static #escolher(event, alvo) {
		EscolhaAvatarApp.abrir({ usuarioAlvo: alvo.dataset.usuario });
	}

	static #pedirEscolha(event, alvo) {
		pedirEscolha(alvo.dataset.usuario);
		ui.notifications.info(game.i18n.format("RETORNO.Aviso.EscolhaPedida", { nome: game.users.get(alvo.dataset.usuario)?.name ?? "" }));
	}

	static async #liberar(event, alvo) {
		const actor = this.#ator(alvo);
		if (!actor) return;
		const ok = await DialogV2.confirm({
			window: { title: game.i18n.localize("RETORNO.Liberar") },
			content: `<p>${game.i18n.format("RETORNO.ConfirmarLiberar", { nome: foundry.utils.escapeHTML(actor.name) })}</p>`
		});
		if (ok) await chamar("liberar", { actorId: actor.id });
	}

	static #teste() {
		TesteEstendidoApp.abrir();
	}
}
