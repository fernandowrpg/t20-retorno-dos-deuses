/* Texto simples dos campos do mestre em HTML: **negrito**, *itálico*, uma linha por item. */

function escapar(texto) {
	return String(texto).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function emLinha(texto) {
	return escapar(texto)
		.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
		.replace(/\*([^*]+)\*/g, "<em>$1</em>");
}

/* Uma regra por linha, cada uma vira um item; o marcador "-" ou "•" no começo é opcional. */
export function textoEmItens(texto) {
	return String(texto ?? "")
		.split(/\r?\n/)
		.map((l) => l.trim().replace(/^[-•*]\s+/, ""))
		.filter(Boolean)
		.map(emLinha);
}

/* Anotações livres: parágrafos separados por linha em branco, quebras de linha mantidas. */
export function textoEmParagrafos(texto) {
	return String(texto ?? "")
		.split(/\r?\n\s*\r?\n/)
		.map((p) => p.trim())
		.filter(Boolean)
		.map((p) => p.split(/\r?\n/).map(emLinha).join("<br>"));
}
