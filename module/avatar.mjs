import { MODULO, MODULO_AVATARES, opcao } from "./config.mjs";
import { DEUSES_POR_ID, DEUS_LIVRE, deusDoNome } from "./data/deuses.mjs";
import { ndNumero, normalizar, textoPuro } from "./logica.mjs";

/*
 * Avatar de um jogador: uma ficha de ameaça (npc) do mundo com a flag
 *   flags.t20-retorno-dos-deuses.avatar = { usuario, deus, nomeDeus, cor, origem }
 * Cada jogador tem no máximo um avatar. A escolha e a Forja Divina leem os compêndios pelo mestre conectado
 * (os jogadores nem sempre podem abrir os compêndios de ameaças), por meio do socket do módulo.
 */

const FLAG = "avatar";
const PASTA = "Panteão";
const TIPOS_HABILIDADE = new Set(["poder", "arma", "magia"]);
const CANAL = `module.${MODULO}`;

/* ---------- Leitura ---------- */

export function dadosAvatar(actor) {
	return actor?.getFlag?.(MODULO, FLAG) ?? null;
}

export function ehAvatar(actor) {
	return !!dadosAvatar(actor);
}

export function avataresDoMundo() {
	return game.actors.filter(ehAvatar);
}

export function avatarDoUsuario(usuario = game.user) {
	return avataresDoMundo().find((a) => dadosAvatar(a).usuario === usuario.id) ?? null;
}

export function deusDoAvatar(actor) {
	const dados = dadosAvatar(actor);
	if (!dados) return null;
	const base = DEUSES_POR_ID.get(dados.deus) ?? DEUS_LIVRE;
	return { ...base, nome: dados.nomeDeus || base.nome, cor: dados.cor || base.cor };
}

export function corDoAvatar(actor) {
	return deusDoAvatar(actor)?.cor ?? null;
}

/* ---------- Pedidos ao mestre (socket) ---------- */

const pendentes = new Map();

function gmResponsavel() {
	return game.user.isGM && game.users.activeGM?.isSelf;
}

export function registrarSocket() {
	game.socket.on(CANAL, async (msg) => {
		if (msg?.tipo === "pedido" && gmResponsavel()) {
			const usuario = game.users.get(msg.usuario);
			let resposta = null;
			let erro = null;
			try {
				if (!ACOES[msg.acao]) throw new Error(`Ação desconhecida: ${msg.acao}`);
				resposta = await ACOES[msg.acao](msg.dados ?? {}, usuario);
			} catch (e) {
				console.error(`${MODULO} |`, e);
				erro = e.message;
			}
			game.socket.emit(CANAL, { tipo: "resposta", id: msg.id, usuario: msg.usuario, resposta, erro });
		} else if (msg?.tipo === "resposta" && msg.usuario === game.user.id) {
			const p = pendentes.get(msg.id);
			if (!p) return;
			pendentes.delete(msg.id);
			clearTimeout(p.relogio);
			if (msg.erro) p.rejeitar(new Error(msg.erro));
			else p.resolver(msg.resposta);
		} else if (msg?.tipo === "abrirEscolha" && msg.usuario === game.user.id) {
			Hooks.callAll(`${MODULO}.abrirEscolha`);
		}
	});
}

/* Executa uma ação no mestre: direto se o usuário é mestre, pelo socket se é jogador. */
export async function chamar(acao, dados = {}) {
	if (game.user.isGM) return ACOES[acao](dados, game.user);
	/* Sem mestre online, a Forja roda no próprio jogador, com os compêndios que ele pode ver. */
	if (!game.users.activeGM && LOCAIS.has(acao)) return ACOES[acao](dados, game.user);
	if (!game.users.activeGM) throw new Error(game.i18n.localize("RETORNO.Aviso.SemMestre"));
	const id = foundry.utils.randomID();
	return new Promise((resolver, rejeitar) => {
		const relogio = setTimeout(() => {
			pendentes.delete(id);
			rejeitar(new Error(game.i18n.localize("RETORNO.Aviso.MestreNaoRespondeu")));
		}, 60000);
		pendentes.set(id, { resolver, rejeitar, relogio });
		game.socket.emit(CANAL, { tipo: "pedido", id, usuario: game.user.id, acao, dados });
	});
}

/* O mestre pede para um jogador abrir a janela de escolha. */
export function pedirEscolha(usuarioId) {
	game.socket.emit(CANAL, { tipo: "abrirEscolha", usuario: usuarioId });
}

/* ---------- Catálogo dos compêndios (roda no mestre) ---------- */

let cacheAmeacas = null;
let cacheHabilidades = null;
let carregandoHabilidades = null;

/* No mestre, monta o catálogo e o índice de habilidades em segundo plano, para a primeira busca da Forja não demorar. */
export function aquecerCaches() {
	if (!game.users.activeGM?.isSelf) return;
	catalogoAmeacas()
		.then(() => indiceHabilidades())
		.catch((erro) => console.warn(`${MODULO} | Falha ao preparar o índice de habilidades`, erro));
}

export function limparCaches() {
	cacheAmeacas = null;
	cacheHabilidades = null;
	carregandoHabilidades = null;
}

function pacotesDeAtores() {
	return game.packs.filter((p) => p.documentName === "Actor" && (game.user.isGM || p.visible) && (!p.metadata.system || p.metadata.system === game.system.id));
}

function ehFichaDeAvatar(pacote, entrada) {
	return pacote.metadata.packageName === MODULO_AVATARES || /^avatar d[aeo] /i.test(entrada.name);
}

async function catalogoAmeacas() {
	if (cacheAmeacas) return filtrarCatalogo(cacheAmeacas);
	const lista = [];
	for (const pacote of pacotesDeAtores()) {
		const indice = await pacote.getIndex({ fields: ["type", "img", "system.attributes.nd", "system.detalhes.tipo", "system.detalhes.divindade", `flags.${MODULO_AVATARES}`] });
		for (const e of indice) {
			if (e.type !== "npc") continue;
			const extra = foundry.utils.getProperty(e, `flags.${MODULO_AVATARES}`) ?? {};
			const ndBruto = extra.nd ?? foundry.utils.getProperty(e, "system.attributes.nd");
			const avatar = ehFichaDeAvatar(pacote, e);
			const deus = DEUSES_POR_ID.get(extra.avatar) ?? (avatar ? deusDoNome(e.name) : null);
			lista.push({
				uuid: e.uuid,
				nome: e.name,
				img: e.img,
				nd: ndNumero(ndBruto),
				ndRotulo: String(ndBruto ?? "—"),
				pacote: pacote.title,
				oficial: pacote.metadata.packageName === MODULO_AVATARES,
				avatar,
				deus: deus?.id ?? null
			});
		}
	}
	cacheAmeacas = lista;
	return filtrarCatalogo(lista);
}

function filtrarCatalogo(lista) {
	const minimo = opcao("ndMinimo");
	const sempre = opcao("avataresSempre");
	return lista
		.filter((e) => e.nd >= minimo || (sempre && e.avatar))
		.sort((a, b) => Number(b.oficial) - Number(a.oficial) || Number(b.avatar) - Number(a.avatar) || b.nd - a.nd || a.nome.localeCompare(b.nome, "pt-BR"));
}

function resumoItem(item) {
	return {
		uuid: item.uuid,
		nome: item.name,
		tipo: item.type,
		img: item.img,
		descricao: item.system?.description?.value ?? ""
	};
}

async function detalheAmeaca({ uuid }) {
	const actor = await fromUuid(uuid);
	if (!actor) throw new Error("Ficha não encontrada.");
	const s = actor.system ?? {};
	return {
		uuid,
		nome: actor.name,
		img: actor.img,
		nd: String(s.attributes?.nd ?? "—"),
		pv: s.attributes?.pv?.max ?? 0,
		defesa: s.attributes?.defesa?.value ?? 0,
		tipo: [s.detalhes?.raca, s.tracos?.tamanho].filter(Boolean).join(" "),
		biografia: s.detalhes?.biography?.value ?? "",
		itens: actor.items.filter((i) => TIPOS_HABILIDADE.has(i.type)).map(resumoItem)
	};
}

async function pasta() {
	const existente = game.folders.find((f) => f.type === "Actor" && f.name === PASTA);
	return existente ?? Folder.create({ name: PASTA, type: "Actor", color: "#b8860b", sorting: "a" });
}

async function escolher({ uuid, deus, nomeDeus, cor, usuarioAlvo }, usuario) {
	const alvo = usuario.isGM && usuarioAlvo ? game.users.get(usuarioAlvo) : usuario;
	if (!alvo) throw new Error("Jogador não encontrado.");
	if (avatarDoUsuario(alvo)) throw new Error(game.i18n.format("RETORNO.Aviso.JaTemAvatar", { nome: alvo.name }));
	const origem = await fromUuid(uuid);
	if (!origem || origem.documentName !== "Actor") throw new Error("Ficha não encontrada.");
	const base = DEUSES_POR_ID.get(deus) ?? DEUS_LIVRE;
	const dados = game.actors.fromCompendium(origem, { keepId: false });
	const DONO = CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER;
	dados.ownership = { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.LIMITED, [alvo.id]: DONO };
	dados.folder = (await pasta()).id;
	foundry.utils.setProperty(dados, `flags.${MODULO}.${FLAG}`, {
		usuario: alvo.id,
		deus: base.id,
		nomeDeus: (nomeDeus || "").trim() || base.nome,
		cor: cor || base.cor,
		origem: uuid,
		desde: Date.now()
	});
	foundry.utils.mergeObject(dados, {
		"prototypeToken.actorLink": true,
		"prototypeToken.disposition": CONST.TOKEN_DISPOSITIONS.FRIENDLY,
		"prototypeToken.sight.enabled": true
	});
	const actor = await Actor.create(dados);
	await alvo.update({ character: actor.id });
	const deusFinal = deusDoAvatar(actor);
	await ChatMessage.create({
		speaker: { alias: deusFinal.nome },
		content: `<div class="rd-chat-ascensao" style="--rd-deus: ${deusFinal.cor}">
			<img src="${actor.img}" alt="">
			<div><strong>${foundry.utils.escapeHTML(deusFinal.nome)}</strong> desce a Endor como <em>${foundry.utils.escapeHTML(actor.name)}</em>.
			<small>${foundry.utils.escapeHTML(alvo.name)}</small></div>
		</div>`
	});
	return actor.id;
}

async function liberar({ actorId }, usuario) {
	if (!usuario.isGM) throw new Error("Apenas o mestre libera uma nova escolha.");
	const actor = game.actors.get(actorId);
	const dados = dadosAvatar(actor);
	if (!dados) return false;
	const dono = game.users.get(dados.usuario);
	await actor.unsetFlag(MODULO, FLAG);
	if (dono?.character?.id === actor.id) await dono.update({ character: null });
	return true;
}

const TIPOS_CRIATURA = { ani: "Animal", con: "Construto", esp: "Espírito", hum: "Humanoide", mon: "Monstro", mor: "Morto-vivo" };
const EXECUCOES = {
	"": "Sem ação (passiva)", padrao: "Padrão", standard: "Padrão", action: "Padrão", move: "Movimento", movimento: "Movimento",
	full: "Completa", completa: "Completa", free: "Livre", livre: "Livre", reaction: "Reação", reacao: "Reação"
};
const rotuloExecucao = (e) => EXECUCOES[e] ?? e;

/* Todas as habilidades (poderes, ataques e magias) das ameaças dos compêndios, mais os compêndios de habilidades.
   Cada entrada guarda o que os filtros da Forja usam; a descrição vai normalizada para a busca no texto. */
async function indiceHabilidades() {
	if (cacheHabilidades) return cacheHabilidades;
	carregandoHabilidades ??= (async () => {
		const lista = [];
		const entrada = (item, { fonte, pacote, nd = "", criatura = "" }) => {
			const descricao = textoPuro(item.system?.description?.value, 1200);
			return {
				uuid: item.uuid,
				nome: item.name,
				tipo: item.type,
				img: item.img,
				fonte,
				pacote,
				nd,
				ndNum: nd === "" ? null : ndNumero(nd),
				criatura,
				execucao: rotuloExecucao(item.system?.ativacao?.execucao ?? ""),
				resumo: descricao.slice(0, 160),
				busca: normalizar(`${item.name} ${fonte}`),
				buscaTexto: normalizar(descricao),
				// Habilidades iguais em várias criaturas (o mesmo Sopro de cada dragão) viram uma entrada só, se o filtro pedir.
				chave: `${item.type}|${normalizar(item.name)}|${normalizar(descricao.slice(0, 200))}`
			};
		};
		for (const pacote of pacotesDeAtores()) {
			const docs = await pacote.getDocuments();
			for (const actor of docs) {
				if (actor.type !== "npc") continue;
				const nd = String(actor.system?.attributes?.nd ?? "");
				const tipoCriatura = actor.system?.detalhes?.tipo ?? "";
				const criatura = TIPOS_CRIATURA[tipoCriatura] ?? (tipoCriatura ? String(tipoCriatura) : "");
				for (const item of actor.items) {
					if (TIPOS_HABILIDADE.has(item.type)) lista.push(entrada(item, { fonte: actor.name, pacote: pacote.title, nd, criatura }));
				}
			}
		}
		const pacotesDeHabilidades = game.packs.filter((p) => p.documentName === "Item" && (game.user.isGM || p.visible) && /habilidade/i.test(`${p.metadata.name} ${p.title}`));
		for (const pacote of pacotesDeHabilidades) {
			const docs = await pacote.getDocuments();
			for (const item of docs) {
				if (TIPOS_HABILIDADE.has(item.type)) lista.push(entrada(item, { fonte: pacote.title, pacote: pacote.title }));
			}
		}
		lista.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
		const contar = (campo) => [...lista.reduce((m, h) => (h[campo] ? m.set(h[campo], (m.get(h[campo]) ?? 0) + 1) : m), new Map())]
			.sort((a, b) => a[0].localeCompare(b[0], "pt-BR"))
			.map(([valor, n]) => ({ valor, n }));
		cacheHabilidades = {
			lista,
			opcoes: { pacotes: contar("pacote"), criaturas: contar("criatura"), execucoes: contar("execucao") }
		};
		return cacheHabilidades;
	})();
	return carregandoHabilidades;
}

/* Busca da Forja, feita no mestre: filtra, agrupa, ordena e devolve só a página pedida. */
async function buscarHabilidades({
	termo = "", tipo = "", pacote = "", criatura = "", execucao = "", ndMin = null, ndMax = null,
	noTexto = false, agrupar = true, ocultarNomes = [], ordem = "nome", pagina = 1, porPagina = 25, comOpcoes = false
}) {
	const { lista, opcoes } = await indiceHabilidades();
	const partes = normalizar(termo).split(/\s+/).filter(Boolean);
	const ocultas = new Set(ocultarNomes.map(normalizar));
	const min = ndMin === null || ndMin === "" ? null : Number(ndMin);
	const max = ndMax === null || ndMax === "" ? null : Number(ndMax);
	let achados = lista.filter((h) => {
		if (tipo && h.tipo !== tipo) return false;
		if (pacote && h.pacote !== pacote) return false;
		if (criatura && h.criatura !== criatura) return false;
		if (execucao && h.execucao !== execucao) return false;
		if ((min !== null || max !== null) && h.ndNum === null) return false;
		if (min !== null && h.ndNum < min) return false;
		if (max !== null && h.ndNum > max) return false;
		if (ocultas.size && ocultas.has(normalizar(h.nome))) return false;
		return partes.every((p) => h.busca.includes(p) || (noTexto && h.buscaTexto.includes(p)));
	});
	if (agrupar) {
		const grupos = new Map();
		for (const h of achados) {
			const g = grupos.get(h.chave);
			if (g) {
				g.repeticoes++;
				if (g.outras.length < 4) g.outras.push(h.fonte);
				if (h.ndNum !== null && (g.ndNum === null || h.ndNum < g.ndNum)) Object.assign(g, { ndNum: h.ndNum, nd: h.nd });
			} else {
				grupos.set(h.chave, { ...h, repeticoes: 1, outras: [] });
			}
		}
		achados = [...grupos.values()];
	}
	if (ordem === "nd") achados.sort((a, b) => (b.ndNum ?? -1) - (a.ndNum ?? -1) || a.nome.localeCompare(b.nome, "pt-BR"));
	else if (ordem === "ndAsc") achados.sort((a, b) => (a.ndNum ?? 99) - (b.ndNum ?? 99) || a.nome.localeCompare(b.nome, "pt-BR"));
	else if (ordem === "fonte") achados.sort((a, b) => a.fonte.localeCompare(b.fonte, "pt-BR") || a.nome.localeCompare(b.nome, "pt-BR"));
	// "nome" já vem em ordem do índice.
	const tamanho = Math.min(Math.max(Number(porPagina) || 25, 5), 100);
	const paginas = Math.max(1, Math.ceil(achados.length / tamanho));
	const atual = Math.min(Math.max(Number(pagina) || 1, 1), paginas);
	const itens = achados.slice((atual - 1) * tamanho, atual * tamanho).map(({ busca, buscaTexto, chave, ...h }) => h);
	return { total: achados.length, pagina: atual, paginas, porPagina: tamanho, itens, opcoes: comOpcoes ? opcoes : undefined };
}

async function detalheHabilidade({ uuid }) {
	const item = await fromUuid(uuid);
	if (!item) throw new Error("Habilidade não encontrada.");
	return { ...resumoItem(item), fonte: item.parent?.name ?? item.compendium?.title ?? "" };
}

async function adicionarHabilidade({ actorId, uuid }, usuario) {
	const actor = game.actors.get(actorId);
	if (!actor) throw new Error("Ficha não encontrada.");
	if (!usuario.isGM && !(opcao("forjaJogadores") && actor.testUserPermission(usuario, "OWNER"))) {
		throw new Error(game.i18n.localize("RETORNO.Aviso.SemPermissaoForja"));
	}
	const origem = await fromUuid(uuid);
	if (!origem || origem.documentName !== "Item") throw new Error("Habilidade não encontrada.");
	const dados = origem.toObject();
	delete dados._id;
	foundry.utils.setProperty(dados, `flags.${MODULO}.origem`, { uuid, fonte: origem.parent?.name ?? origem.compendium?.title ?? "" });
	const [criado] = await actor.createEmbeddedDocuments("Item", [dados]);
	if (opcao("avisarForja")) avisarMestre(`${foundry.utils.escapeHTML(actor.name)} absorveu <strong>${foundry.utils.escapeHTML(origem.name)}</strong>${origem.parent ? ` de <em>${foundry.utils.escapeHTML(origem.parent.name)}</em>` : ""}.`, actor, usuario);
	return criado?.id ?? null;
}

/* Recado no chat só para os mestres sobre mudanças na Forja. */
export async function avisarMestre(html, actor, usuario = game.user) {
	const cor = corDoAvatar(actor) ?? "#d4af37";
	return ChatMessage.create({
		speaker: { alias: game.i18n.localize("RETORNO.Forja") },
		whisper: game.users.filter((u) => u.isGM).map((u) => u.id),
		content: `<div class="rd-chat-forja" style="--rd-deus: ${cor}"><i class="fa-solid fa-fire-flame-curved"></i> <span>${html}</span> <small>${foundry.utils.escapeHTML(usuario.name)}</small></div>`
	});
}

/* Ações que o jogador consegue fazer sozinho quando não há mestre conectado. */
const LOCAIS = new Set(["buscarHabilidades", "detalheHabilidade", "adicionarHabilidade", "detalheAmeaca"]);

const ACOES = {
	limparCaches: async () => limparCaches(),
	catalogoAmeacas,
	detalheAmeaca,
	escolher,
	liberar,
	buscarHabilidades,
	detalheHabilidade,
	adicionarHabilidade
};
