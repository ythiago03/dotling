# Dotling

Editor de personagens em pixel art no navegador. O personagem é um documento editável
(camadas, paleta, partes), não um PNG achatado: o PNG é só uma exportação.

Local-first: sem backend e sem contas. Tudo fica no IndexedDB do navegador.

## Rodar

Precisa de Node 22.12 ou mais novo.

```
npm install
npm run dev
```

`npm test`, `npm run lint` e `npm run build` rodam também no CI.

## O que o MVP faz

- Canvas de 64×64 com lápis, borracha, conta-gotas, balde, linha e retângulo.
- Pincel de 1 a 8 px, simetria vertical e trava de transparência.
- Seleção retangular e varinha, mover, copiar/recortar/colar (em camada nova) e espelhar.
- Prévia em 1× e 2×; duplicar e mesclar camadas.
- Zoom de 1× a 32× (roda do mouse), pan (espaço + arrastar ou botão do meio) e grade.
- Camadas com nome, visibilidade, opacidade, ordem e parte do personagem.
- Desfazer e refazer (100 passos).
- Biblioteca local, salvamento manual com confirmação (Ctrl+S), exportação PNG (1×, 4×, 8×) e arquivo `.dotling.json`.

Atalhos: B, E, I, G, L, U, V, M, W, H para as ferramentas; `[` e `]` para o pincel; Shift+H espelha;
Ctrl+A, Ctrl+D ou Esc para a seleção; Ctrl+C, Ctrl+X, Ctrl+V e Delete; Ctrl+Z, Ctrl+Y ou
Ctrl+Shift+Z; `+`, `-`, `0`.

## Arquitetura

```
src/core         TypeScript puro: documento, ferramentas, histórico, serialização
src/persistence  IndexedDB e controle do que falta salvar
src/ui           React: só lê o núcleo e despacha ações
```

Decisões:

- **O núcleo é a fonte da verdade.** O React assina um contador de revisão; os pixels não
  entram no estado do React. O lint impede `src/core` de importar React.
- **Undo por comandos.** Um traço vira um comando que guarda apenas os pixels alterados.
- **PNG com `fast-png`, não com canvas.** O canvas premultiplica o alpha e altera cores
  semitransparentes na ida e volta.
- **Formato versionado.** JSON com `schemaVersion`; cada camada é um PNG em base64.

## Limites conhecidos

- Abrir o mesmo personagem em duas abas: vale a última gravação.
- No celular não há gesto de pinça; o zoom é pelos botões.
- Não há importação de imagem, animação nem outros tamanhos de canvas.
- O histórico de desfazer não é salvo entre sessões.
