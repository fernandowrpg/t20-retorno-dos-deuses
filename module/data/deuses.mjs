/* Os deuses do Panteão, com a cor de acento do tema e o ícone de cada um.
   "avatar" é a chave da ficha no módulo Avatares de Arton (t20-avatares-de-arton). */
export const DEUSES = [
	{ id: "aharadak", nome: "Aharadak", titulo: "o Deus da Tormenta", cor: "#b3123a", icone: "fa-solid fa-eye", avatar: "aharadak" },
	{ id: "allihanna", nome: "Allihanna", titulo: "a Deusa da Natureza", cor: "#4f8a3a", icone: "fa-solid fa-leaf", avatar: "allihanna" },
	{ id: "arsenal", nome: "Arsenal", titulo: "o Deus da Guerra", cor: "#8c8f96", icone: "fa-solid fa-hammer", avatar: "arsenal" },
	{ id: "azgher", nome: "Azgher", titulo: "o Deus-Sol", cor: "#e0a526", icone: "fa-solid fa-sun", avatar: "azgher" },
	{ id: "hyninn", nome: "Hyninn", titulo: "o Deus da Trapaça", cor: "#3f9e8f", icone: "fa-solid fa-mask", avatar: "hyninn" },
	{ id: "kallyadranoch", nome: "Kallyadranoch", titulo: "o Deus dos Dragões", cor: "#c0262d", icone: "fa-solid fa-dragon", avatar: "kallyadranoch" },
	{ id: "khalmyr", nome: "Khalmyr", titulo: "o Deus da Justiça", cor: "#3b6fc4", icone: "fa-solid fa-scale-balanced", avatar: "khalmyr" },
	{ id: "lena", nome: "Lena", titulo: "a Deusa da Vida", cor: "#d8cf9c", icone: "fa-solid fa-hand-holding-heart", avatar: "lena" },
	{ id: "lin-wu", nome: "Lin-Wu", titulo: "o Deus da Honra", cor: "#c33b2e", icone: "fa-solid fa-torii-gate", avatar: "lin-wu" },
	{ id: "marah", nome: "Marah", titulo: "a Deusa da Paz", cor: "#e58fb5", icone: "fa-solid fa-dove", avatar: "marah" },
	{ id: "megalokk", nome: "Megalokk", titulo: "o Deus dos Monstros", cor: "#8a5a2b", icone: "fa-solid fa-paw", avatar: "megalokk" },
	{ id: "nimb", nome: "Nimb", titulo: "o Deus do Caos", cor: "#9b4fd1", icone: "fa-solid fa-dice", avatar: "nimb" },
	{ id: "oceano", nome: "Oceano", titulo: "o Deus dos Mares", cor: "#1f7fa8", icone: "fa-solid fa-water", avatar: "oceano" },
	{ id: "sszzaas", nome: "Sszzaas", titulo: "o Deus da Traição", cor: "#3d8b3d", icone: "fa-solid fa-staff-snake", avatar: "sszzaas" },
	{ id: "tanna-toh", nome: "Tanna-Toh", titulo: "a Deusa do Conhecimento", cor: "#3a6ea5", icone: "fa-solid fa-book-open", avatar: "tanna-toh" },
	{ id: "tenebra", nome: "Tenebra", titulo: "a Deusa das Trevas", cor: "#6b3fa0", icone: "fa-solid fa-moon", avatar: "tenebra" },
	{ id: "thwor", nome: "Thwor", titulo: "o Deus dos Duyshidakk", cor: "#8a2b1a", icone: "fa-solid fa-hand-fist", avatar: "thwor" },
	{ id: "thyatis", nome: "Thyatis", titulo: "o Deus da Ressurreição", cor: "#e8641c", icone: "fa-solid fa-feather", avatar: "thyatis" },
	{ id: "valkaria", nome: "Valkaria", titulo: "a Deusa da Ambição", cor: "#c9a227", icone: "fa-solid fa-crown", avatar: "valkaria" },
	{ id: "wynna", nome: "Wynna", titulo: "a Deusa da Magia", cor: "#6c5ce7", icone: "fa-solid fa-wand-sparkles", avatar: "wynna" }
];

export const DEUS_LIVRE = { id: "outro", nome: "Outro deus", titulo: "um deus menor ou esquecido", cor: "#d4af37", icone: "fa-solid fa-star", avatar: null };

export const DEUSES_POR_ID = new Map([...DEUSES, DEUS_LIVRE].map((d) => [d.id, d]));

/* Acha o deus pelo nome de uma ficha ("Avatar de Tanna-Toh") ou pelo campo divindade. */
export function deusDoNome(texto) {
	const n = String(texto ?? "")
		.normalize("NFD")
		.replace(/[̀-ͯ]/g, "")
		.toLowerCase();
	return DEUSES.find((d) => n.includes(d.nome.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase())) ?? null;
}
