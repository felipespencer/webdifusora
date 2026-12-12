// Monta o site claro do portfólio em ../site a partir de projetos.json, config.json e capturas.json.
// Uso: node montar.mjs
// Tudo sai com caminhos relativos, então a pasta site/ funciona em qualquer hospedagem estática
// (Vercel, GitHub Pages, HostGator) e até aberta direto do disco.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const SITE = path.resolve('../site');
const ler = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const { projetos } = ler('projetos.json');
const config = ler('config.json');
const capturas = fs.existsSync('capturas.json') ? ler('capturas.json') : {};
const avisos = [];

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const dominio = (u) => u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
const dataBR = (iso) => iso.split('-').reverse().join('/');
const TIPOS = { site: ['Site', 'Sites'], aplicativo: ['Aplicativo', 'Aplicativos'], sistema: ['Sistema', 'Sistemas'], jogo: ['Jogo', 'Jogos'] };
const SETA = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 3.5h7v7M12.5 3.5 3.5 12.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ABRE_FORA = 'target="_blank" rel="noopener"';

// ---------- arquivos fixos ----------
fs.mkdirSync(path.join(SITE, 'assets/fontes'), { recursive: true });
const fontes = [
  ['unbounded', 400], ['unbounded', 500], ['onest', 400], ['onest', 500], ['onest', 600], ['martian-mono', 400],
];
for (const [fam, peso] of fontes) {
  fs.copyFileSync(`node_modules/@fontsource/${fam}/files/${fam}-latin-${peso}-normal.woff2`, path.join(SITE, `assets/fontes/${fam}-${peso}.woff2`));
}
fs.copyFileSync('site.js', path.join(SITE, 'assets/site.js'));
fs.copyFileSync('../img/logo-webdifusora.svg', path.join(SITE, 'assets/logo-webdifusora.svg'));
fs.copyFileSync('../img/favicon.svg', path.join(SITE, 'favicon.svg'));

// ---------- dados prontos para os moldes ----------
// Endereço provisório da Vercel (*.vercel.app) não entra: fica com cara de site inacabado.
const provisorio = (u) => /\.vercel\.app(\/|$)/i.test(u || '');
for (const p of projetos) if (provisorio(p.url)) avisos.push(`fora do portfólio: ${p.slug} está num endereço .vercel.app`);
const lista = projetos.filter((p) => !provisorio(p.url)).map((p) => {
  const cap = capturas[p.slug];
  if (!cap) avisos.push(`sem retrato: ${p.slug} (rode npm run capturar -- ${p.slug})`);
  return { ...p, curto: p.curto || p.nome, cap, dom: p.url ? dominio(p.url) : null };
});
// ---------- cores e retratos leves de cada projeto ----------
// A cor vem do próprio site (o tom mais vivo do retrato): o fundo da página toma essa luz quando o projeto passa.
const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
function paraHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function deHsl(h, s, l) {
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}
const luminancia = (c) => { const t = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * t(c[0]) + 0.7152 * t(c[1]) + 0.0722 * t(c[2]); };
const contraste = (a, b) => { const [x, y] = [luminancia(a), luminancia(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

async function coresDe(slug) {
  const card = path.join(SITE, 'capturas', slug, 'card.webp');
  let h = 221, s = 0.9; // sem cor viva no retrato: azul da marca
  if (fs.existsSync(card)) {
    const { data } = await sharp(card).resize(64, 40, { fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const caixas = Array.from({ length: 24 }, () => ({ peso: 0, x: 0, y: 0, s: 0 }));
    for (let i = 0; i < data.length; i += 3) {
      const [hh, ss, ll] = paraHsl(data[i], data[i + 1], data[i + 2]);
      if (ss < 0.3 || ll < 0.15 || ll > 0.9) continue;
      const peso = ss * (1 - Math.abs(ll - 0.5) * 1.4);
      const c = caixas[Math.floor(hh / 15) % 24];
      c.peso += peso; c.x += Math.cos((hh * Math.PI) / 180) * peso; c.y += Math.sin((hh * Math.PI) / 180) * peso; c.s += ss * peso;
    }
    const melhor = caixas.reduce((a, b) => (b.peso > a.peso ? b : a));
    if (melhor.peso > 40) { h = ((Math.atan2(melhor.y, melhor.x) * 180) / Math.PI + 360) % 360; s = melhor.s / melhor.peso; }
  }
  const luz = deHsl(h, Math.min(0.75, s), 0.935);
  let tom;
  // Amarelo escurecido vira verde-oliva: nesses casos o tom escuro puxa para o âmbar.
  const hTom = h > 45 && h < 80 ? 36 : h;
  for (let l = 0.42; l >= 0.1; l -= 0.02) {
    tom = deHsl(hTom, Math.min(0.85, Math.max(0.5, s)), l);
    if (contraste(tom, luz) >= 4.8 && contraste(tom, [245, 248, 252]) >= 4.8) break;
  }
  return { luz: hex(luz), tom: hex(tom) };
}

// Versões menores dos retratos para as vitrines da página inicial (o retrato inteiro fica para a página do projeto).
async function derivado(de, para, largura, alturaMax) {
  if (!fs.existsSync(de)) return null;
  if (!fs.existsSync(para) || fs.statSync(para).mtimeMs < fs.statSync(de).mtimeMs) {
    const { data, info } = await sharp(de).resize({ width: largura }).toBuffer({ resolveWithObject: true });
    await sharp(data).extract({ left: 0, top: 0, width: info.width, height: Math.min(info.height, alturaMax) }).webp({ quality: 74 }).toFile(para);
  }
  const m = await sharp(para).metadata();
  return { w: m.width, h: m.height };
}

// Recorta o retrato da página inteira em "telas" (o que cabe numa tela de cada aparelho), espalhadas
// de cima a baixo. Ficam em tela-pc-1.webp, tela-cel-1.webp... e são refeitas quando o retrato muda.
async function telas(de, dir, prefixo, altTela, maximo, largura) {
  if (!fs.existsSync(de)) return [];
  const { width, height } = await sharp(de).metadata();
  const n = Math.max(1, Math.min(maximo, Math.floor(height / altTela)));
  const saida = [];
  for (let k = 0; k < n; k++) {
    const arquivo = `${prefixo}-${k + 1}.webp`, para = path.join(dir, arquivo);
    const topo = n === 1 ? 0 : Math.round((k * (height - altTela)) / (n - 1));
    if (!fs.existsSync(para) || fs.statSync(para).mtimeMs < fs.statSync(de).mtimeMs) {
      await sharp(de).extract({ left: 0, top: topo, width, height: Math.min(altTela, height - topo) }).resize({ width: largura }).webp({ quality: 76 }).toFile(para);
    }
    const m = await sharp(para).metadata();
    saida.push({ arquivo, w: m.width, h: m.height });
  }
  for (const f of fs.readdirSync(dir)) {
    const num = f.match(new RegExp(`^${prefixo}-(\\d+)\\.webp$`));
    if (num && +num[1] > n) fs.rmSync(path.join(dir, f));
  }
  return saida;
}

for (const p of lista) {
  const dir = path.join(SITE, 'capturas', p.slug);
  Object.assign(p, await coresDe(p.slug), p.cores || {});
  p.mural = await derivado(path.join(dir, 'desktop.webp'), path.join(dir, 'mural.webp'), 720, 2880);
  fs.rmSync(path.join(dir, 'palco.webp'), { force: true });
  p.palcoCel = await derivado(path.join(dir, 'mobile.webp'), path.join(dir, 'palco-cel.webp'), 420, 5600);
  p.telasPc = await telas(path.join(dir, 'desktop.webp'), dir, 'tela-pc', 900, 6, 900);
  p.telasCel = await telas(path.join(dir, 'mobile.webp'), dir, 'tela-cel', 1688, 6, 390);
}
fs.writeFileSync(path.join(SITE, 'assets/site.css'), fs.readFileSync('estilo.css', 'utf8')
  + '\n/* Cores de cada projeto, tiradas do próprio site pelo montar.mjs. */\n'
  + lista.map((p) => {
    const segundos = (img, porTela) => (img ? Math.round(Math.min(64, Math.max(16, (img.h / img.w) * porTela))) : 30);
    return `.p-${p.slug} { --luz-p: ${p.luz}; --tom: ${p.tom}; --dur-pc: ${segundos(p.cap?.desktop, 8)}s; --dur-cel: ${segundos(p.cap?.mobile, 3.2)}s; }`;
  }).join('\n') + '\n');

const noAr = lista.filter((p) => p.url).length;
const datas = lista.map((p) => p.cap?.data).filter(Boolean).sort();
const ultimaData = datas.at(-1);

// ---------- pedaços comuns ----------
function cabecaHtml({ titulo, descricao, raiz, caminho, imagem }) {
  const absoluto = config.siteUrl ? `${config.siteUrl}/${caminho}` : null;
  const extras = [];
  if (absoluto) {
    extras.push(`<link rel="canonical" href="${absoluto}">`, `<meta property="og:url" content="${absoluto}">`);
    if (imagem) extras.push(`<meta property="og:image" content="${config.siteUrl}/${imagem}">`, '<meta name="twitter:card" content="summary_large_image">');
  }
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(descricao)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Webdifusora">
<meta property="og:locale" content="pt_BR">
<meta property="og:title" content="${esc(titulo)}">
<meta property="og:description" content="${esc(descricao)}">
${extras.join('\n')}
<meta name="theme-color" content="#FFFFFF">
<link rel="icon" href="${raiz}favicon.svg" type="image/svg+xml">
<link rel="preload" href="${raiz}assets/fontes/unbounded-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${raiz}assets/fontes/onest-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${raiz}assets/site.css">
</head>`;
}

function topoHtml(raiz, atual) {
  const item = (href, txt, fica) => `<li${fica ? ' class="fica"' : ''}><a href="${raiz}${href}"${atual === href ? ' aria-current="page"' : ''}>${txt}</a></li>`;
  return `<a class="pular" href="#conteudo">Pular para o conteúdo</a>
<header class="topo">
  <div class="miolo">
    <a class="marca" href="${raiz}" aria-label="Webdifusora, início"><img src="${raiz}assets/logo-webdifusora.svg" alt="Webdifusora" width="196" height="26"></a>
    <nav aria-label="Principal">
      <ul class="menu">
        ${item('#projetos', 'Projetos', true)}
        ${item('#servicos', 'Serviços')}
        ${item('#contato', 'Contato', true)}
      </ul>
    </nav>
  </div>
</header>`;
}

function rodapeHtml(raiz) {
  return `<footer class="rodape">
  <div class="miolo">
    <p>© ${new Date().getFullYear()} Webdifusora.</p>
    <p>As páginas mostradas aqui são retratos da página inicial de cada site${ultimaData ? `, tirados em ${dataBR(ultimaData)}` : ''}. Cada site pertence a quem o encomendou.</p>
  </div>
</footer>
<script src="${raiz}assets/site.js" defer></script>
</body>
</html>
`;
}

// ---------- contato ----------
function contatoHtml() {
  const c = config.contato || {};
  const itens = [];
  if (c.email) itens.push(`<li><a class="botao" href="mailto:${esc(c.email)}">Escrever para ${esc(c.email)}</a></li>`);
  if (c.telefone) {
    const numero = String(c.telefone).replace(/\D/g, '');
    itens.push(`<li><a class="botao${itens.length ? ' claro' : ''}" href="tel:+55${numero}">Ligar para ${esc(c.telefone)}</a></li>`);
  }
  if (c.whatsapp) {
    const numero = String(c.whatsapp).replace(/\D/g, '');
    itens.push(`<li><a class="botao claro" href="https://wa.me/${numero}" ${ABRE_FORA}>Conversar no WhatsApp${SETA}</a></li>`);
  }
  if (c.instagram) {
    const user = String(c.instagram).replace(/^@/, '');
    itens.push(`<li><a class="botao claro" href="https://www.instagram.com/${esc(user)}/" ${ABRE_FORA}>@${esc(user)} no Instagram${SETA}</a></li>`);
  }
  if (!itens.length) {
    avisos.push('contato vazio: preencha email, telefone ou whatsapp em config.json');
    return '<p class="pendente">Falta preencher o e-mail e o WhatsApp de contato em <code>site-fonte/config.json</code>. Este aviso some quando eles forem preenchidos.</p>';
  }
  return `<ul class="contato-lista">${itens.join('')}</ul>`;
}

// ---------- página inicial ----------
// Abertura: três celulares com os sites de config.destaques rolando sozinhos (com botão de pausa).
function paredeHtml() {
  const escolhidos = (config.destaques || []).map((s) => lista.find((p) => p.slug === s && p.palcoCel)).filter(Boolean).slice(0, 3);
  if (!escolhidos.length) return '';
  return `<div class="parede-bloco">
        <div class="parede" id="parede" aria-hidden="true">
          ${escolhidos.map((p, i) => `<div class="tel"><img src="capturas/${p.slug}/palco-cel.webp" width="${p.palcoCel.w}" height="${p.palcoCel.h}" alt=""${i === 1 ? ' fetchpriority="high"' : ''} decoding="async"></div>`).join('\n          ')}
        </div>
        <button class="pausa" type="button" data-controla="parede" aria-controls="parede" aria-label="Pausar a rolagem dos sites" title="Pausar a rolagem dos sites" hidden><svg class="icone-pausa" viewBox="0 0 16 16" aria-hidden="true"><rect x="4" y="3" width="2.6" height="10" rx="1"/><rect x="9.4" y="3" width="2.6" height="10" rx="1"/></svg><svg class="icone-play" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3.2v9.6a.7.7 0 0 0 1.06.6l7.6-4.8a.7.7 0 0 0 0-1.2l-7.6-4.8A.7.7 0 0 0 5 3.2Z"/></svg></button>
      </div>`;
}

// Mural: todos os projetos de uma vez, em colunas desencontradas. O site rola dentro de cada janela enquanto a página desce.
function pecaHtml(p) {
  const tela = p.mural ? `<div class="visor"><img draggable="false" src="capturas/${p.slug}/mural.webp" width="${p.mural.w}" height="${p.mural.h}" alt="" loading="lazy" decoding="async"></div>` : '<div class="visor"></div>';
  return `      <li class="peca p-${p.slug}" id="${p.slug}">
        <a href="projetos/${p.slug}/" draggable="false">
          <div class="janela"><div class="barra"><span class="endereco">${p.dom ? esc(p.dom) : 'uso interno'}</span></div>${tela}</div>
          <h3>${esc(p.nome)}</h3>
          <p class="rotulo">${esc(p.rotulo || TIPOS[p.tipo][0])}</p>
        </a>
      </li>`;
}

const descricaoSite = 'Portfólio da Webdifusora: sites, aplicativos e sistemas para instituições, campanhas, artistas e movimentos. Veja alguns dos nossos projetos.';
const index = `${cabecaHtml({ titulo: 'Webdifusora: sites, aplicativos e sistemas', descricao: descricaoSite, raiz: '', caminho: '', imagem: lista[0]?.cap ? `capturas/${lista[0].slug}/card.webp` : null })}
<body>
${topoHtml('', '')}
<main id="conteudo">
  <section class="abertura">
    <div class="miolo">
      <div class="abertura-texto">
        <h1>${esc(config.abertura.titulo)}</h1>
        <p class="texto">${esc(config.abertura.texto)}</p>
        <ul class="acoes">
          <li><a class="botao" href="#projetos">Ver os projetos</a></li>
          <li><a class="botao claro" href="#contato">Falar com a gente</a></li>
        </ul>
      </div>
      ${paredeHtml()}
    </div>
  </section>

  <section class="projetos" id="projetos" aria-labelledby="t-projetos">
    <div class="roda">
      <div class="miolo roda-centro">
        <h2 id="t-projetos">Veja alguns dos nossos projetos</h2>
        <p class="apoio">Abra um projeto para ver a página inicial inteira, no computador e no celular.</p>
      </div>
      <ul class="mural">
${lista.map(pecaHtml).join('\n')}
      </ul>
    </div>
    <div class="roda-pe"><p class="dica-roda">Arraste para girar. Clique num site para ver a página inicial inteira.</p><button class="pausa pausa-roda" type="button" aria-label="Pausar a roda de projetos" title="Pausar a roda de projetos" hidden><svg class="icone-pausa" viewBox="0 0 16 16" aria-hidden="true"><rect x="4" y="3" width="2.6" height="10" rx="1"/><rect x="9.4" y="3" width="2.6" height="10" rx="1"/></svg><svg class="icone-play" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3.2v9.6a.7.7 0 0 0 1.06.6l7.6-4.8a.7.7 0 0 0 0-1.2l-7.6-4.8A.7.7 0 0 0 5 3.2Z"/></svg></button></div>
  </section>

  <section class="secao" id="servicos" aria-labelledby="t-servicos">
    <div class="miolo">
      <h2 id="t-servicos">O que fazemos</h2>
      <p class="apoio">Do primeiro desenho à publicação, e a manutenção depois que o site está no ar.</p>
      <dl class="servicos">
        ${config.servicos.map(([n, t]) => `<div><dt>${esc(n)}</dt><dd>${esc(t)}</dd></div>`).join('\n        ')}
      </dl>
    </div>
  </section>

  <section class="secao contato" id="contato" aria-labelledby="t-contato">
    <div class="miolo">
      <h2 id="t-contato">Tem um projeto em mente? Fale com a gente.</h2>
      <p class="apoio">Conte o que você precisa. A gente responde com uma proposta e um prazo.</p>
      ${contatoHtml()}
    </div>
  </section>
</main>
${rodapeHtml('')}`;
fs.writeFileSync(path.join(SITE, 'index.html'), index);

// ---------- configuração da Vercel ----------
// As páginas de projeto usam caminhos relativos (../../assets), então o endereço precisa terminar em barra.
{
  const host = config.siteUrl ? new URL(config.siteUrl).host : null;
  const seguranca = [
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'geolocation=(), microphone=(), camera=(), payment=()' },
    { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
    { key: 'Content-Security-Policy', value: "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; font-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'" },
  ];
  const vercel = {
    $schema: 'https://openapi.vercel.sh/vercel.json',
    trailingSlash: true,
    redirects: [
      // Sem www vai para com www. O padrão /(.*) também pega "/" e os endereços terminados em barra.
      ...(host && host.startsWith('www.') ? [{ source: '/(.*)', has: [{ type: 'host', value: host.slice(4) }], destination: `${config.siteUrl}/$1`, permanent: true }] : []),
      // /projetos/ não tem página própria: leva à lista na página inicial.
      { source: '/projetos/', destination: '/#projetos', permanent: false },
    ],
    headers: [
      { source: '/(.*)', headers: seguranca },
      { source: '/assets/fontes/(.*)', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: '/capturas/(.*)', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }] },
      { source: '/assets/(site.css|site.js|logo-webdifusora.svg)', headers: [{ key: 'Cache-Control', value: 'public, max-age=3600, stale-while-revalidate=86400' }] },
    ],
  };
  fs.writeFileSync(path.join(SITE, 'vercel.json'), JSON.stringify(vercel, null, 2) + '\n');
}

// ---------- uma página por projeto ----------
fs.rmSync(path.join(SITE, 'projetos'), { recursive: true, force: true });
lista.forEach((p, i) => {
  const ant = lista[(i - 1 + lista.length) % lista.length];
  const prox = lista[(i + 1) % lista.length];
  const raiz = '../../';
  const cap = p.cap || {};
  const quando = cap.data ? dataBR(cap.data) : null;
  const icones = '<svg class="icone-pausa" viewBox="0 0 16 16" aria-hidden="true"><rect x="4" y="3" width="2.6" height="10" rx="1"/><rect x="9.4" y="3" width="2.6" height="10" rx="1"/></svg><svg class="icone-play" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3.2v9.6a.7.7 0 0 0 1.06.6l7.6-4.8a.7.7 0 0 0 0-1.2l-7.6-4.8A.7.7 0 0 0 5 3.2Z"/></svg>';
  const abrir = (classe) => p.url ? `<a class="${classe}" href="${p.url}" ${ABRE_FORA}>Abrir ${esc(p.dom)}${SETA}<span class="so-leitor"> (abre em outra aba)</span></a>` : '';

  // Abertura: o site rola sozinho numa janela de computador, com o celular na frente.
  const palco = cap.desktop || cap.mobile ? `<div class="palco-bloco">
        <div class="palco" id="palco">
          ${cap.desktop ? `<div class="janela palco-pc">
            <div class="barra"><span class="endereco">${esc(p.dom || 'uso interno')}</span></div>
            <div class="visor"><img src="${raiz}capturas/${p.slug}/desktop.webp" width="${cap.desktop.w}" height="${cap.desktop.h}" alt="Página inicial de ${esc(p.nome)} no computador" fetchpriority="high" decoding="async"></div>
          </div>` : ''}
          ${p.palcoCel ? `<div class="tel palco-cel"><div class="visor"><img src="${raiz}capturas/${p.slug}/palco-cel.webp" width="${p.palcoCel.w}" height="${p.palcoCel.h}" alt="Página inicial de ${esc(p.nome)} no celular" decoding="async"></div></div>` : ''}
        </div>
        <div class="palco-pe">
          <button class="pausa" type="button" data-controla="palco" aria-controls="palco" aria-label="Pausar a rolagem do site" title="Pausar a rolagem do site" hidden>${icones}</button>
          ${quando ? `<p>Retrato da página inicial em ${quando}.</p>` : ''}
        </div>
      </div>` : '';

  const telasPc = p.telasPc.length ? `<section class="telas" aria-labelledby="t-pc">
    <div class="miolo">
      <h2 id="t-pc">No computador</h2>
      <p class="apoio">A página inicial, de cima a baixo, no tamanho de uma tela de notebook.</p>
      <ol class="telas-pc">
        ${p.telasPc.map((t, k) => `<li><img src="${raiz}capturas/${p.slug}/${t.arquivo}" width="${t.w}" height="${t.h}" alt="${esc(p.nome)} no computador, tela ${k + 1} de ${p.telasPc.length}" loading="lazy" decoding="async"></li>`).join('\n        ')}
      </ol>
    </div>
  </section>` : '';
  const telasCel = p.telasCel.length ? `<section class="telas" aria-labelledby="t-cel">
    <div class="miolo">
      <h2 id="t-cel">No celular</h2>
      <p class="apoio">A mesma página, do jeito que aparece num celular.</p>
      <ol class="telas-cel">
        ${p.telasCel.map((t, k) => `<li><div class="tel"><img src="${raiz}capturas/${p.slug}/${t.arquivo}" width="${t.w}" height="${t.h}" alt="${esc(p.nome)} no celular, tela ${k + 1} de ${p.telasCel.length}" loading="lazy" decoding="async"></div></li>`).join('\n        ')}
      </ol>
    </div>
  </section>` : '';

  const vizinho = (q, rotulo, classe) => `<a class="viz ${classe}" href="../${q.slug}/">${q.cap ? `<img src="${raiz}capturas/${q.slug}/card.webp" width="960" height="600" alt="" loading="lazy" decoding="async">` : ''}<span><small>${rotulo}</small><strong>${esc(q.nome)}</strong></span></a>`;

  const html = `${cabecaHtml({ titulo: `${p.nome}: ${TIPOS[p.tipo][0].toLowerCase()} feito pela Webdifusora`, descricao: p.oque, raiz, caminho: `projetos/${p.slug}/`, imagem: p.cap ? `capturas/${p.slug}/card.webp` : null })}
<body class="pagina-projeto p-${p.slug}">
${topoHtml(raiz, '')}
<main id="conteudo">
  <div class="projeto-abertura">
    <div class="miolo">
      <a class="voltar" href="${raiz}#${p.slug}">Todos os projetos</a>
      <div class="projeto-grade">
        <header class="cabeca">
          <h1>${esc(p.nome)}</h1>
          <p class="area">${esc(p.rotulo || TIPOS[p.tipo][0])}</p>
          <p class="descricao">${esc(p.oque)}</p>
          ${abrir('botao')}
        </header>
        ${palco}
      </div>
    </div>
  </div>
  ${telasPc}
  ${telasCel}
  <div class="miolo">
    ${p.url ? `<p class="fecho">${abrir('botao')}</p>` : ''}
    <nav class="vizinhos" aria-label="Outros projetos">
      ${vizinho(ant, 'Projeto anterior', 'ant')}
      ${vizinho(prox, 'Próximo projeto', 'prox')}
    </nav>
  </div>
</main>
${rodapeHtml(raiz)}`;
  fs.mkdirSync(path.join(SITE, 'projetos', p.slug), { recursive: true });
  fs.writeFileSync(path.join(SITE, 'projetos', p.slug, 'index.html'), html);
});

// ---------- 404, robots e sitemap ----------
fs.writeFileSync(path.join(SITE, '404.html'), `${cabecaHtml({ titulo: 'Página não encontrada: Webdifusora', descricao: descricaoSite, raiz: '/', caminho: '404.html' })}
<body>
${topoHtml('/', '')}
<main id="conteudo">
  <section class="simples"><div class="miolo">
    <h1>Esta página não existe.</h1>
    <p>O endereço pode ter mudado. <a href="/#projetos">Veja todos os projetos</a>.</p>
  </div></section>
</main>
${rodapeHtml('/')}`);

if (config.siteUrl) {
  fs.writeFileSync(path.join(SITE, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${config.siteUrl}/sitemap.xml\n`);
  const urls = ['', ...lista.map((p) => `projetos/${p.slug}/`)];
  fs.writeFileSync(path.join(SITE, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${config.siteUrl}/${u}</loc></url>`).join('\n')}\n</urlset>\n`);
} else {
  fs.writeFileSync(path.join(SITE, 'robots.txt'), 'User-agent: *\nAllow: /\n');
  fs.rmSync(path.join(SITE, 'sitemap.xml'), { force: true });
  avisos.push('siteUrl vazio em config.json: sem canonical, og:image e sitemap.xml');
}

const total = (dir) => fs.readdirSync(dir, { withFileTypes: true }).reduce((s, e) => s + (e.isDirectory() ? total(path.join(dir, e.name)) : fs.statSync(path.join(dir, e.name)).size), 0);
console.log(JSON.stringify({ projetos: lista.length, noAr, paginas: lista.length + 1, megabytes: +(total(SITE) / 1048576).toFixed(1) }));
for (const a of avisos) console.log('aviso: ' + a);
