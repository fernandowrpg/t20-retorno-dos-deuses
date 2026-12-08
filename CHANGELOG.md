# Changelog

## 0.3.3

- A Forja Divina funciona sem mestre conectado: o jogador busca, vê e absorve habilidades usando os compêndios que tem permissão de ver (Observador). A escolha do avatar continua precisando do mestre online.

## 0.3.2

- Depois que o avatar é definido, o atalho do diretório de atores do jogador troca de "Escolha" para "Forja Divina" na hora, e as fichas abertas se atualizam, sem precisar recarregar a página.

## 0.3.1

- Corrige o cursor que voltava para o início ao digitar na busca da Forja e da escolha de avatar. O campo mantém o cursor e a seleção a cada atualização da janela, e o que é digitado enquanto a busca roda não se perde.

## 0.3.0

- Forja Divina com mais filtros (botão de filtros ao lado dos tipos):
  - compêndio;
  - tipo de criatura;
  - execução (padrão, movimento, livre, reação, passiva…);
  - faixa de ND da criatura de origem;
  - ordenação por nome, ND ou criatura.
- Opções da busca: procurar também na descrição, juntar habilidades repetidas (o mesmo Sopro de vários dragões vira uma linha, com "+N" e as outras criaturas no tooltip) e esconder as que a ficha já tem.
- Paginação: o mestre filtra e envia só a página atual (15, 25, 50 ou 100 por página), com navegação por números. A lista não desenha as linhas fora da tela.
- Buscas que chegam atrasadas são descartadas, então digitar rápido não troca os resultados.

## 0.2.0

- Janela O Retorno dos Deuses, para o mestre: sem jogador selecionado, mostra o resumo do Panteão. Cada avatar aparece com o deus (na cor dele), o jogador (e se está conectado), ND, PV, PM, Defesa e quantas habilidades vieram da Forja, com atalhos para a ficha, a Forja e o jogador. Embaixo ficam os jogadores ainda sem avatar, que abrem a escolha com um clique.
- A janela agora abre no resumo para o mestre; o painel do Panteão continua abrindo direto no jogador escolhido.

## 0.1.4

- O painel do Panteão se atualiza quando um jogador é criado ou apagado.

## 0.1.3

- O cenário é Endor: os deuses descem a Endor (escolha, painel do Panteão, cartão do chat e teste estendido de exemplo).

## 0.1.2

- Corrige os painéis flutuantes (Panteão, ameaças e teste estendido), que apareciam presos no canto da tela, por cima da barra lateral.
- O índice de habilidades da Forja é montado em segundo plano quando o mestre entra: a primeira busca não demora mais cerca de 30 segundos.

## 0.1.1

- O manifesto deixa de listar módulos relacionados (Avatares de Arton e Escalar Ameaças): o Foundry não tenta mais instalá-los junto. Eles continuam funcionando se estiverem instalados.

## 0.1.0

- Escolha do avatar ao entrar: cada jogador escolhe uma ameaça de ND 20 ou mais dos compêndios (os avatares dos deuses em destaque) e o deus que ela encarna. Um avatar por jogador; o mestre libera uma nova escolha.
- Forja Divina: o dono do avatar adiciona e remove habilidades, ataques e magias de qualquer ameaça dos compêndios, com busca e arrastar e soltar. O mestre recebe um recado de cada mudança.
- Painéis flutuantes do Panteão (jogadores), das ameaças e do teste estendido, vindos da Academia Arcana.
- Tema Panteão: céu cósmico e dourado, com a cor do deus de cada jogador e de cada ficha de avatar.
