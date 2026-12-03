/* Faixa de vida para quem não vê os números: ileso, leve, ferido, crítico ou caído. */
export function faixaRecurso(valor, max) {
	if (valor <= 0) return "caido";
	if (max <= 0 || valor >= max) return "ileso";
	const fracao = valor / max;
	if (fracao <= 0.25) return "critico";
	if (fracao <= 0.5) return "ferido";
	return "leve";
}

/* PV ou PM da ficha do T20 em números prontos para as barras dos painéis. */
export function recurso(dados) {
	if (!dados || typeof dados !== "object") return null;
	const valor = Number(dados.value) || 0;
	const max = Number(dados.max) || 0;
	const temp = Number(dados.temp) || 0;
	const pct = max > 0 ? Math.max(0, Math.min(100, Math.round((valor / max) * 100))) : 0;
	return { valor, max, temp, pct, faixa: faixaRecurso(valor, max) };
}

/* ND do T20 em número: "1/2" → 0.5, "S" e "S+" → 20. */
export function ndNumero(nd) {
	const texto = String(nd ?? "").trim().toUpperCase();
	if (!texto) return 0;
	if (texto.startsWith("S")) return 20;
	if (texto.includes("/")) {
		const [a, b] = texto.split("/").map(Number);
		return b ? a / b : 0;
	}
	return Number(texto) || 0;
}

export function normalizar(texto) {
	return String(texto ?? "")
		.normalize("NFD")
		.replace(/[̀-ͯ]/g, "")
		.toLowerCase()
		.trim();
}

/* Texto puro de um HTML de descrição, para resumos e busca. */
export function textoPuro(html, limite = 0) {
	const div = document.createElement("div");
	div.innerHTML = String(html ?? "");
	const texto = (div.textContent ?? "").replace(/\s+/g, " ").trim();
	return limite && texto.length > limite ? `${texto.slice(0, limite - 1).trimEnd()}…` : texto;
}
