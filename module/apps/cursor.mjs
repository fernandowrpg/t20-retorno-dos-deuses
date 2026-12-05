/* Campos de texto que sobrevivem a um render: a janela é redesenhada a cada busca, e o Foundry devolve o foco
   ao campo mas com o cursor no início. Antes do render guardamos o campo focado (pelo name), o texto e a seleção;
   depois devolvemos tudo, inclusive o que foi digitado enquanto a busca rodava. */
export function guardarCursor(raiz) {
	const campo = raiz?.ownerDocument?.activeElement;
	if (!campo || !raiz.contains(campo) || !campo.name || !/^(INPUT|TEXTAREA)$/.test(campo.tagName)) return null;
	try {
		return { nome: campo.name, valor: campo.value, inicio: campo.selectionStart, fim: campo.selectionEnd, direcao: campo.selectionDirection };
	} catch {
		return null; // tipos de campo sem seleção (number, color…)
	}
}

export function restaurarCursor(raiz, estado) {
	if (!raiz || !estado) return;
	const campo = raiz.querySelector(`[name="${CSS.escape(estado.nome)}"]`);
	if (!campo) return;
	if (campo.value !== estado.valor) campo.value = estado.valor;
	campo.focus({ preventScroll: true });
	try {
		campo.setSelectionRange(estado.inicio ?? campo.value.length, estado.fim ?? campo.value.length, estado.direcao ?? "none");
	} catch {
		/* campo sem seleção */
	}
}
