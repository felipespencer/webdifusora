# Webdifusora

Portfólio da Webdifusora, de Felipe Spencer e Victor Spencer. A Webdifusora faz sites, aplicativos para celular, sistemas, softwares, blogs, vlogs e fotologs.

## O que tem aqui

- `index.html`: o site inteiro numa página só, com CSS e JS dentro. É só hospedar a pasta do jeito que está.
- `img/`: a logo em SVG, `thumbs/` com os quadrados da grade (600x600) e `telas/` com a tela inteira de cada projeto (1280x800).
- `fonte/`: o molde e os scripts que montam o `index.html`.

## Como mexer

A lista de projetos e os textos dos serviços ficam em `fonte/montar.mjs`. O visual (CSS) e o comportamento (JS) ficam em `fonte/index.src.html`.

```
cd fonte
npm install
node montar.mjs
```

Isso reescreve o `index.html` da raiz. Não edite o `index.html` na mão, porque a próxima montagem apaga a mudança.

Para incluir um projeto: salve `img/thumbs/<nome>.jpg` (600x600) e `img/telas/<nome>.jpg` (1280x800), acrescente uma linha em `PROJETOS` no `montar.mjs` e monte de novo. Em cada projeto, `quem` diz quem fez: `f` é Felipe, `v` é Victor, `fv` são os dois.

A logo sai de `fonte/logo.mjs`, que converte o wordmark em curvas e grava os SVG em `img/` (`npm run logo`).

## Como funciona

- Fundo: um canvas fixo com faixas de água e linhas de onda. É estático de propósito, para não pesar.
- Vidro: desfoque e aro em CSS. No Chrome e no Edge entra a refração de verdade, com um mapa de deslocamento em SVG gerado para cada elemento. Nos outros navegadores fica só o desfoque.
- Topo: seletor dos sete serviços com uma lente que desliza.
- Portfólio: grade de quadrados. No desktop o quadrado embaixo do ponteiro cresce e empurra os vizinhos. O clique abre uma ficha (`<dialog>`) com o descritivo e o link, que abre em outra aba, então a pessoa não sai do site.
- Cuidado: a classe `lente` é da lente do seletor de serviços. A grade usa a classe `viva` quando a lente do ponteiro está ligada.

## Falta

- Contato: a seção está sem e-mail e sem WhatsApp.
- Projetos do Victor: só Rede Projetemos e Videodifusora estão marcados com ele.
- Publicar num domínio.

---

## Versão clara (pastas `site/` e `site-fonte/`)

Uma segunda versão do portfólio, em tons claros, que convive com a de cima sem mexer nela. Cada projeto tem uma página própria com a **versão condensada** do site: o retrato da página inicial inteira, no computador (numa janela que rola) e no celular, e o link para o site original quando ele está no ar. Se um site sair do ar, o retrato continua aqui.

- `site/`: o site pronto. É só publicar esta pasta em qualquer hospedagem estática (Vercel, GitHub Pages, HostGator). Usa caminhos relativos e fontes próprias, sem depender do Google Fonts.
- `site-fonte/projetos.json`: a lista de projetos (nome, tipo, quem fez, endereço, descrição).
- `site-fonte/config.json`: textos da abertura, serviços, quem faz, contato e o endereço final do site.
- `site-fonte/capturar.mjs`: tira os retratos com o Edge instalado no computador (Playwright).
- `site-fonte/montar.mjs`: gera o `site/` a partir disso tudo.

```
cd site-fonte
npm install
npm run capturar                 # todos os retratos (uns 5 minutos)
npm run capturar -- aquanta      # ou só os que mudaram
npm run montar                   # gera o site/
```

Para conferir antes de publicar: `python -m http.server 4173 --directory site` e abra http://localhost:4173.

Quando o domínio estiver definido, preencha `siteUrl` em `config.json` e monte de novo: aí saem o `sitemap.xml`, o canonical e a imagem de compartilhamento.
