# Forgless

Site da galera do Forgless: uma galáxia em 3D em que cada estrela-portal abre uma parte do grupo.

**No ar:** https://lebot007.github.io/forgless/

| Portal | O que tem |
| --- | --- |
| Portal Forgless | Convite para o servidor no Discord |
| Clipes da Galera | Vídeos do grupo, tocados na própria página |
| Lobby de Jogos | Jogos em um carrossel 3D que gira em volta da galáxia |
| Cine Forgless | Filmes, séries e animes que a galera viu junto |

## Como usar

- **Girar:** arraste com o mouse ou o dedo. No teclado, use as setas.
- **Zoom:** roda do mouse, pinça ou os botões `+` e `−`.
- **Lobby e Cine:** arraste o anel, clique em uma carta ou use as setas.
- **Voltar:** botão da página, `Esc` ou o voltar do celular. O mapa volta como você deixou.
- **Pausar:** para todas as animações e fica guardado para a próxima visita. É o único controle de movimento: o site anima mesmo quando o sistema pede menos movimento.

## Abrir no computador

Baixe o projeto e abra o `index.html` com dois cliques; tudo funciona sem internet, menos os vídeos do YouTube. Para assistir aos clipes, abra o `ABRIR-FORGLESS.cmd` (precisa do Node.js).

## Trocar o conteúdo

| Para mudar | Edite | Precisa reconstruir? |
| --- | --- | --- |
| Clipes do YouTube | lista no começo de `clipes.youtube.js` | Não |
| Clipes em arquivo | `clipes.manifesto.js` e a pasta `clipes/` | Não |
| Jogos e filmes | `media/catalogo.json` | Sim |

As artes de jogos seguem um padrão: WebP, 16:9, até 960 × 540 e 140 KB. Os cartazes ficam em 2:3. O carrossel se ajusta sozinho à quantidade de itens.

## Desenvolvimento

```
npm ci
npm run build    # confere os tipos e gera o index.html
npm test         # uso real do site e 16 tamanhos de tela (usa o Microsoft Edge)
```

| Pasta ou arquivo | Função |
| --- | --- |
| `src/galaxy/` | A galáxia: gás, poeira, estrelas, orbes e portal, em WebGL 2 |
| `src/director.ts` | Câmera, entrada, saída e transições |
| `src/ring.ts` | Carrossel 3D do Lobby e do Cine |
| `src/labels.ts` | Posição dos rótulos, sem sobreposição |
| `src/app.ts` | Painel, teclado, pausa, histórico e clipes |
| `assets/galaxia/` | Mapas da galáxia, gerados por `npm run galaxia` |
| `assets/capa.jpg` | Imagem que aparece ao compartilhar o link, gerada por `npm run fotos` |

A qualidade gráfica se ajusta sozinha ao aparelho. Sem WebGL, o site mostra uma foto da galáxia e tudo continua clicável.

Origem e direitos das imagens: [FONTES-E-ARTES.md](FONTES-E-ARTES.md).
