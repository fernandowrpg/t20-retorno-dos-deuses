import { MODULO, aoMudarConfiguracao, opcao, registrarConfiguracoes } from "./config.mjs";
import { aquecerCaches, avatarDoUsuario, avataresDoMundo, chamar, dadosAvatar, deusDoAvatar, ehAvatar, registrarSocket } from "./avatar.mjs";
import { aplicarTema, atualizarCorDoUsuario, registrarTema } from "./tema.mjs";
import { EscolhaAvatarApp } from "./apps/escolha.mjs";
import { ForjaDivinaApp } from "./apps/forja.mjs";
import { PainelPanteaoApp } from "./apps/painel-panteao.mjs";
import { PainelAmeacasApp } from "./apps/painel-ameacas.mjs";
import { PainelTesteApp } from "./apps/painel-teste.mjs";
import { TesteEstendidoApp } from "./apps/teste-estendido.mjs";
import { importarTestes } from "./teste-estendido.mjs";
import { desafioParaTeste, exportarNota, lerDoVault, macroDoTeste, testeParaDesafio } from "./vault.mjs";
import { DEUSES } from "./data/deuses.mjs";

const atualizarPanteao = foundry.utils.debounce(() => {
	PainelPanteaoApp.sincronizar();
	EscolhaAvatarApp.atualizar();
	atualizarCorDoUsuario();
}, 100);
const atualizarPainelAmeacas = foundry.utils.debounce(() => PainelAmeacasApp.sincronizar(), 100);
const atualizarTeste = foundry.utils.debounce(() => {
	PainelTesteApp.sincronizar();
	TesteEstendidoApp.atualizar();
}, 100);

/* Abre a escolha para o jogador que ainda não tem avatar. */
function oferecerEscolha() {
	if (game.user.isGM || avatarDoUsuario()) return;
	EscolhaAvatarApp.abrir();
}

function botaoForja(actor) {
	return actor && (ehAvatar(actor) || game.user.isGM) && (game.user.isGM || (opcao("forjaJogadores") && actor.isOwner));
}

Hooks.once("init", () => {
	registrarConfiguracoes();
	registrarTema();
	aplicarTema();
	aoMudarConfiguracao(() => {
		atualizarPanteao();
		atualizarPainelAmeacas();
		if (game.ready) atualizarTeste();
	});
	game.modules.get(MODULO).api = {
		escolher: (opcoes) => EscolhaAvatarApp.abrir(opcoes),
		forja: (actor) => ForjaDivinaApp.abrir(actor ?? avatarDoUsuario() ?? canvas?.tokens?.controlled[0]?.actor),
		painelPanteao: () => PainelPanteaoApp.sincronizar(),
		painelAmeacas: () => PainelAmeacasApp.sincronizar(),
		painelTeste: () => PainelTesteApp.sincronizar(),
		testeEstendido: () => TesteEstendidoApp.abrir(),
		/* Usada pelas macros das notas do Vault: cria ou atualiza (pelo título) o teste, guarda e mostra a todos. */
		desafio: async (dados, { mostrar = true } = {}) => {
			if (!game.user.isGM) return ui.notifications.warn(game.i18n.localize("RETORNO.Aviso.SomenteMestreTeste"));
			const [teste] = await importarTestes([{ teste: desafioParaTeste(dados), progresso: dados?.progresso ?? null }], { mostrar });
			if (teste) ui.notifications.info(`Teste estendido na tela: ${teste.titulo || "sem título"}.`);
			return teste ?? null;
		},
		vault: { lerDoVault, exportarNota, macroDoTeste, desafioParaTeste, testeParaDesafio },
		avatarDoUsuario,
		avataresDoMundo,
		dadosAvatar,
		deusDoAvatar,
		chamar,
		deuses: DEUSES
	};
});

Hooks.once("ready", () => {
	if (game.system.id !== "tormenta20") {
		console.warn(`${MODULO} | Este módulo foi feito para o sistema Tormenta20; sistema atual: ${game.system.id}`);
	}
	registrarSocket();
	PainelPanteaoApp.sincronizar();
	PainelAmeacasApp.sincronizar();
	PainelTesteApp.sincronizar();
	if (opcao("escolhaAoEntrar")) setTimeout(oferecerEscolha, 800);
	setTimeout(aquecerCaches, 4000);
});

/* O mestre pediu, pelo painel do Panteão, para este jogador escolher. */
Hooks.on(`${MODULO}.abrirEscolha`, () => EscolhaAvatarApp.abrir());

/* Quando um avatar surge, muda de dono ou é liberado, o atalho do diretório e as fichas abertas trocam Escolha por Forja. */
const atualizarAtalhos = foundry.utils.debounce(() => {
	ui.actors?.render();
	for (const actor of game.actors) if (actor.sheet?.rendered) actor.sheet.render();
}, 150);

Hooks.on("createActor", (actor) => {
	if (!ehAvatar(actor)) return;
	atualizarPanteao();
	atualizarAtalhos();
});
Hooks.on("deleteActor", () => atualizarPanteao());
Hooks.on("updateActor", (actor, mudancas) => {
	if (ehAvatar(actor) || foundry.utils.hasProperty(mudancas, `flags.${MODULO}`) || foundry.utils.hasProperty(mudancas, `flags.-=${MODULO}`)) {
		atualizarPanteao();
		if (foundry.utils.hasProperty(mudancas, `flags.${MODULO}`) || foundry.utils.hasProperty(mudancas, `flags.-=${MODULO}`) || "ownership" in mudancas) atualizarAtalhos();
	}
	atualizarPainelAmeacas();
});
Hooks.on("updateUser", (usuario, mudancas) => {
	if ("character" in mudancas || "active" in mudancas) atualizarPanteao();
	if ("character" in mudancas && usuario.isSelf) atualizarAtalhos();
});
Hooks.on("userConnected", () => atualizarPanteao());
Hooks.on("createUser", () => atualizarPanteao());
Hooks.on("deleteUser", () => atualizarPanteao());

for (const gancho of ["createItem", "updateItem", "deleteItem"]) {
	Hooks.on(gancho, (item) => {
		if (item.parent?.documentName === "Actor") ForjaDivinaApp.atualizar(item.parent);
	});
}

for (const gancho of [
	"createCombat",
	"updateCombat",
	"deleteCombat",
	"combatStart",
	"createCombatant",
	"updateCombatant",
	"deleteCombatant",
	"updateActorDelta",
	"createActiveEffect",
	"updateActiveEffect",
	"deleteActiveEffect",
	"canvasReady"
]) {
	Hooks.on(gancho, atualizarPainelAmeacas);
}

Hooks.on("updateToken", (token, mudancas) => {
	if ("disposition" in mudancas || "name" in mudancas) atualizarPainelAmeacas();
});

/* Botão "Forja Divina" no cabeçalho das fichas (V1 e V2). */
Hooks.on("getActorSheetHeaderButtons", (sheet, botoes) => {
	const actor = sheet.actor ?? sheet.document;
	if (!botaoForja(actor)) return;
	botoes.unshift({
		label: game.i18n.localize("RETORNO.Forja"),
		class: "retorno-deuses-forja",
		icon: "fa-solid fa-fire-flame-curved",
		onclick: () => ForjaDivinaApp.abrir(actor)
	});
});

Hooks.on("getHeaderControlsActorSheetV2", (sheet, controles) => {
	const actor = sheet.document;
	if (!botaoForja(actor)) return;
	controles.unshift({
		label: "RETORNO.Forja",
		icon: "fa-solid fa-fire-flame-curved",
		action: "retornoForja",
		onClick: () => ForjaDivinaApp.abrir(actor)
	});
});

/* Atalho no diretório de atores: jogadores escolhem ou abrem a Forja; o mestre abre a escolha. */
Hooks.on("renderActorDirectory", (app, html) => {
	const raiz = html instanceof HTMLElement ? html : html?.[0];
	if (!raiz) return;
	raiz.querySelector(".retorno-deuses-diretorio")?.remove();
	const destino = raiz.querySelector(".header-actions") ?? raiz.querySelector(".directory-header");
	if (!destino) return;
	const botao = document.createElement("button");
	botao.type = "button";
	botao.className = "retorno-deuses-diretorio";
	const meu = avatarDoUsuario();
	if (!game.user.isGM && meu) {
		botao.innerHTML = `<i class="fa-solid fa-fire-flame-curved"></i> ${game.i18n.localize("RETORNO.Forja")}`;
		botao.addEventListener("click", () => ForjaDivinaApp.abrir(meu));
	} else {
		botao.innerHTML = `<i class="fa-solid fa-sun"></i> ${game.i18n.localize("RETORNO.Escolha")}`;
		botao.addEventListener("click", () => EscolhaAvatarApp.abrir());
	}
	destino.append(botao);
});
