export const MODULO = "t20-retorno-dos-deuses";
export const MODULO_AVATARES = "t20-avatares-de-arton";

const ouvintes = new Set();

/* Avisa as janelas abertas quando uma configuração do módulo muda. */
export function aoMudarConfiguracao(fn) {
	ouvintes.add(fn);
}

function notificar() {
	for (const fn of ouvintes) fn();
}

export function registrarConfiguracoes() {
	const registrar = (chave, dados) =>
		game.settings.register(MODULO, chave, {
			name: `RETORNO.Config.${chave}.Nome`,
			hint: `RETORNO.Config.${chave}.Dica`,
			config: true,
			onChange: notificar,
			...dados
		});

	registrar("escolhaAoEntrar", { scope: "world", type: Boolean, default: true });
	registrar("ndMinimo", {
		scope: "world",
		type: new foundry.data.fields.NumberField({ min: 0, max: 20, step: 1, integer: true, nullable: false, initial: 20 }),
		default: 20
	});
	registrar("avataresSempre", { scope: "world", type: Boolean, default: true });
	registrar("forjaJogadores", { scope: "world", type: Boolean, default: true });
	registrar("avisarForja", { scope: "world", type: Boolean, default: true });

	const painel = (chave) => registrar(chave, { scope: "client", type: Boolean, default: true });
	painel("painelPanteao");
	painel("painelAmeacas");
	painel("painelTeste");

	registrar("ameacasJogadores", {
		scope: "world",
		type: String,
		choices: {
			nenhum: "RETORNO.Config.ameacasJogadores.Nenhum",
			estado: "RETORNO.Config.ameacasJogadores.Estado",
			valores: "RETORNO.Config.ameacasJogadores.Valores"
		},
		default: "estado"
	});

	/* Teste estendido do painel flutuante (veja teste-estendido.mjs). */
	game.settings.register(MODULO, "testeEstendido", {
		scope: "world",
		config: false,
		type: Object,
		default: { visivel: false, atual: {}, sucessos: 0, falhas: 0, salvos: [] },
		onChange: notificar
	});

	/* Posição, recolhimento e minimização dos painéis, por usuário. */
	game.settings.register(MODULO, "paineis", {
		scope: "client",
		config: false,
		type: Object,
		default: {},
		onChange: notificar
	});
}

export function opcao(chave) {
	return game.settings.get(MODULO, chave);
}

export function estadoPainel(chave) {
	return opcao("paineis")?.[chave] ?? {};
}

export async function salvarEstadoPainel(chave, dados) {
	const todos = foundry.utils.deepClone(opcao("paineis") ?? {});
	todos[chave] = { ...todos[chave], ...dados };
	return game.settings.set(MODULO, "paineis", todos);
}
