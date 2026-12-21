# Cronosfera · caderno da galáxia procedural

**Uma obra imaginada, não uma visualização de dados científicos.** Uma placa emissiva deformada no espaço contém filamentos de poeira, faixas de absorção, aglomerados e regiões de gás carmim. Uma população volumétrica de estrelas, um halo e dois círculos armilares interrompidos (mais um pequeno arco auxiliar) dão profundidade. O núcleo é pérola; o azul e o rubi dependem de regiões locais, não de uma roda cromática.

## O que é código

- `art/generate_disk.py`: partindo de uma semente e sem imagens de entrada, constrói a matéria da galáxia usando campos de ruído, filamentos curvos, aglomerados estelares e absorção. Para regenerar: Python com NumPy, SciPy e Pillow. Execute o script; ele grava `disk.inline.ts`. A aplicação não precisa de Python para abrir.
- `disk.inline.ts`: material emissivo original de 1280 × 1280, embutido no bundle (WebP de 287.706 bytes). O armazenamento de emissão pré-calculada dispensa dezenas de avaliações de ruído para cada pixel e cada quadro; não é uma foto ou imagem de IA.
- `sky.ts`: estrelas resolvidas e difrativas em buffers 3D determinísticos, envelope disperso, linhas e graduações armilares. A câmera revela as diferentes alturas e a espessura estelar.
- `dust.ts`: deformação real da superfície óptica e dispersão no limite da esfera por shaders GLSL.
- `galaxy.ts`: único contexto WebGL2/Three.js, três câmeras/enquadramentos, agendamento e liberação de recursos. Sem controles próprios para não competir com a interface HTML. Sem rede/CDN em execução.

## Integração

`mountChronosphere(host, options?)` devolve de forma síncrona `Chronosphere | null`; o elemento precisa estar dimensionado e posicionado. `null` deixa o fallback do site intocado. O canvas é decorativo, transparente e não captura rolagem, toques nem teclado.

- `setView('overview'|'core'|'rim')`: enquadramento geral, aproximação do núcleo ou perfil baixo do disco. Reinicia o deslocamento manual.
- `setOrbit(yaw, pitch)`: deslocamento absoluto em radianos relativo ao enquadramento, limitado a ±1,1 e ±0,55.
- `setPaused(boolean)`: movimento parado preserva o último momento orbital. Trocar de vista nesse estado redesenha somente uma vez.
- `setQuality('auto'|'low'|'high')`: ajusta resolução e população de estrelas, sem suplementos de rede ou outras texturas.
- `destroy()`: interrompe quadros, solta geometria, material, textura, contexto e ouvintes. Pode ser chamado mais de uma vez.
- Eventos no host: `chronosphere:ready` após o material carregar e `chronosphere:lost` quando o contexto se perde ou a placa falha. Na perda, mostrar a alternativa estática do site. A inicialização sem WebGL2 retorna `null` sem eventos. `reducedMotion` explícito prevalece; se omitido, a preferência de movimento do SO é acompanhada.

## Orçamento e validação

Cinco chamadas de desenho observadas para uma troca de vista manual. Geometria estelar detalhada com 19.600 pontos mais estrelas difrativas; a geometria principal compacta mostra 10.200. Sem passagem de bloom, sombras dinâmicas ou geometria reconstruída a cada quadro. Rotação de 0,014 rad/s; orçamento de cerca de 30 atualizações/s; densidade de pixels automática, com redução de resolução se o desempenho cair.

O candidato foi compilado com TypeScript estrito e Three.js 0.188.0. Seis capturas reais de WebGL2/Chromium com SwiftShader foram inspecionadas: janelas de 760 × 520 e 390 × 335 (CSS, DPR 2 emulado), nos três enquadramentos. Sem erros JavaScript ou GLSL observados. Foram simuladas falta de WebGL2 e perda do contexto; também testados troca de qualidade, rotação, descarte duplo e interação sem animação.

Na verificação de comportamento, não houve chamadas de desenho durante janelas de 350 ms com pausa, movimento reduzido, gráfico fora da tela ou após descarte. Voltaram ao recolocar a obra na tela. Isso não equivale a benchmark em telefone real, GPU integrada específica ou Safari/iOS. As medidas se referem ao piloto da arte, não a todos os recursos do site integrado.
