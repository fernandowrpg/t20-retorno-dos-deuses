# O Retorno dos Deuses

Módulo de Foundry VTT (v13) para Tormenta20 (1.5.015): os deuses voltaram a Endor, e cada jogador é um deles.

## Como funciona

- **Escolha ao entrar.** O jogador sem avatar vê a janela *O Retorno dos Deuses*, onde:
  - escolhe uma ameaça de **ND 20 ou mais** de qualquer compêndio de atores (os avatares dos deuses aparecem em destaque);
  - escolhe o deus que ela encarna, entre os 20 do Panteão ou outro, com nome e cor livres.

  A ficha é copiada para a pasta **Panteão**, fica com o jogador e vira o personagem dele. Cada jogador tem **um único avatar**; para trocar, o mestre libera uma nova escolha no painel do Panteão.
- **Forja Divina.** Pelo botão no cabeçalho da ficha, o dono do avatar busca habilidades, ataques e magias de qualquer ameaça dos compêndios e as adiciona à sua ficha (também dá para arrastar e soltar). As habilidades também podem ser removidas. O mestre recebe um recado de cada mudança.
- **Painéis flutuantes** (vindos da Academia Arcana):
  - **Panteão:** os avatares com PV, PM e atalhos.
  - **Ameaças:** aparece durante o combate.
  - **Teste estendido:** com o editor do mestre.
- **Tema Panteão:** céu cósmico com filetes dourados. A interface de cada jogador fica na cor do seu deus, e cada ficha de avatar, na cor do deus dela.

A escolha e a Forja leem os compêndios pelo mestre, por isso **um mestre precisa estar conectado**.

## Configurações

Em *Configurações → Módulos*:

- ND mínimo (padrão 20; ND S e S+ contam como 20).
- Avatares sempre disponíveis, mesmo os de ND 18 e 19.
- Forja liberada aos jogadores.
- Aviso ao mestre.
- Cada painel.
- Tema.

## Módulos recomendados

- **Avatares de Arton** (`t20-avatares-de-arton`): os 20 avatares de *Deuses de Arton*.
- **Escalar Ameaças** (`t20-escalar-ameacas`): para levar ao ND 20 as fichas dos deuses sem avatar.

## API

`game.modules.get("t20-retorno-dos-deuses").api`:

- `escolher()`
- `forja(actor)`
- `testeEstendido()`
- `desafio(dados)`
- `avatarDoUsuario(user)`
- `avataresDoMundo()`
- `deuses`

## Desenvolvimento

```
npm install
npm run build   # verificação + dist/module.zip e dist/module.json
```

Para lançar uma versão:

1. Suba a versão no `package.json`.
2. Escreva a seção `## <versão>` no `CHANGELOG.md`.
3. Faça o push na `main`.

O workflow *Release* publica a release no GitHub.
