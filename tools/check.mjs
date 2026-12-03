// Verificação rápida antes da release: sintaxe dos .mjs, JSON válido e chaves de tradução usadas que existem.
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const arquivos = (pasta) => readdirSync(pasta).flatMap((nome) => {
	const caminho = join(pasta, nome);
	return statSync(caminho).isDirectory() ? arquivos(caminho) : [caminho];
});

let erros = 0;
const falha = (msg) => { erros++; console.error(`✗ ${msg}`); };

const codigo = arquivos(join(RAIZ, "module")).filter((a) => a.endsWith(".mjs"));
for (const arquivo of codigo) {
	try { execFileSync(process.execPath, ["--check", arquivo], { stdio: "pipe" }); }
	catch (e) { falha(`${relative(RAIZ, arquivo)}: ${e.stderr}`); }
}

const lerJSON = (caminho) => {
	try { return JSON.parse(readFileSync(caminho, "utf8")); }
	catch (e) { falha(`${relative(RAIZ, caminho)}: ${e.message}`); return {}; }
};
const manifesto = lerJSON(join(RAIZ, "module.json"));
const lang = lerJSON(join(RAIZ, "lang", "pt-BR.json"));

for (const estilo of manifesto.styles ?? []) {
	try { statSync(join(RAIZ, estilo)); } catch { falha(`module.json aponta para ${estilo}, que não existe`); }
}

const tem = (chave) => chave.split(".").reduce((o, k) => o?.[k], lang) !== undefined;
const fontes = [...codigo, ...arquivos(join(RAIZ, "templates"))];
const usadas = new Set();
for (const arquivo of fontes) {
	for (const [, chave] of readFileSync(arquivo, "utf8").matchAll(/["'`(\s]((?:RETORNO)\.[A-Za-z0-9_.]+[A-Za-z0-9])/g)) usadas.add(chave);
}
for (const chave of usadas) if (!tem(chave)) falha(`chave de tradução sem texto: ${chave}`);

if (erros) process.exit(1);
console.log(`Verificação ok: ${codigo.length} scripts, ${usadas.size} chaves de tradução.`);
