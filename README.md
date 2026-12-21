# FORGLESS · 2.0 · edição pessoal offline

Esta é a edição pessoal offline, com oito imagens (seis de jogos, incluindo a imagem Roblox enviada pelo usuário, e dois pôsteres oficiais). Os dois cartazes ficam com seus bytes intactos em um único arquivo local. Não publique nem redistribua esta cópia ou suas capturas: os direitos dos materiais continuam com seus titulares.

## Como testar
Extraia `Forgless/2.0/` ou acesse a pasta instalada e abra `index.html` com duplo clique. A galáxia funciona offline. O convite de Discord somente surge depois de ativar a estrela **Portal Forgless**; uma segunda ação de clique abre o Discord na web. Nenhum convite, site ou conta é modificado por navegar pelo mapa. O convite é a única saída externa criada pela interface do Forgless. O player integrado do YouTube conserva seus próprios controles, marca e links. Todas as referências e créditos externos estão no arquivo local FONTES-E-ARTES.md.

**Para assistir aos clipes no Windows:** execute `ABRIR-FORGLESS.cmd` com o Node.js disponível. Ele abre um endereço `127.0.0.1` somente no seu computador, sem instalar um serviço ou pedir login. Feche a janela do lançador quando terminar. O navegador acessa o YouTube apenas quando você carrega um clipe; não é preciso fazer login nos sete vídeos conforme a validação desta edição. Ao abrir `index.html` diretamente, o mapa e os clipes locais continuam disponíveis, mas os sete vídeos integrados pedem o lançador, porque a abertura como arquivo não envia a origem exigida pelo player. O conteúdo do YouTube depende de internet e das permissões mantidas pelo dono dos vídeos.

- **Mover a câmera:** arraste com o mouse ou um dedo na galáxia ou em um portal. A direção usa os eixos locais da câmera e passa pelos polos sem travar; a câmera pode ficar de cabeça para baixo. Use **Recentrar** para voltar. **Girar** abre setas para quem prefere botões; também dá para focar a cena com Tab e usar setas, ou Shift+Setas para um ajuste menor.
- **Zoom:** roda à frente aproxima; roda atrás afasta. Os botões + e − também funcionam. Rolar o painel não mexe na cena. Cada vista guarda câmera/zoom até fechar ou recarregar, e Escape ou **Voltar ao mapa** retorna à vista guardada.
- **Rótulos:** no Lobby 3D, cada jogo tem uma área própria para imagem e nome. A faixa central protege a esfera durante toda a órbita; os conectores permanecem visíveis fora das áreas de leitura. Mapa e Cine mantêm seu posicionamento adaptativo.
- **Clipes:** o portal mostra sete vídeos na ordem indicada, com os títulos confirmados no YouTube. Abra pelo lançador e selecione **Carregar**; depois pressione **Reproduzir** dentro do player. O Forgless não redireciona para o YouTube. Só um player fica aberto por vez. Em **Adicionar clipe local**, pré-visualize um arquivo próprio e baixe o manifesto local se quiser conservá-lo. Isso não altera a lista de sete vídeos nem envia arquivos.
- **Cine:** apenas *Krampus: O Terror do Natal* (2015) e *Obsession* (2026 comercial, 2025 em festival). Os dois cartazes aparecem offline sem recorte. Krampus usa o cartaz teatral internacional que a distribuidora checa CinemArt publica para download; Obsession usa o cartaz hospedado pela Focus Features. Os créditos e endereços oficiais ficam no documento local.
- **Fallback:** WebGL indisponível substitui a cena por SVG em 2D, sem fingir que há órbita. Sem JavaScript ficam título, mapa estático e lista de obras, sem CTA do Discord. Redução de movimento fixa o ambiente e deixa as interações manuais.

## Fontes e reprodução
As fontes do TypeScript, CSS, HTML, shaders, catálogo e licenças estão junto ao `index.html`. Com Node 24, execute `npm ci` e `npm run build`. O relatório de QA descreve a emulação, medidas e limitações. Consulte `FONTES-E-ARTES.md` para origem e uso de cada ativo.

## Revisão do Lobby 3D (21/12)
A correção de órbita está documentada em qa/hotfix-3d/REVISAO.md. A troca posterior do PNG do Roblox, sem nova alteração de órbita, está em qa/hotfix-3d/TROCA-IMAGEM.md. Os demais relatórios e capturas de qa/ documentam a entrega anterior. Para empacotar a build já validada, execute: python scripts/zip-local.py CAMINHO-DO-ZIP (escolha um arquivo fora da pasta 2.0).
