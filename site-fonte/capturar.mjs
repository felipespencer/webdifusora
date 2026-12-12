// Tira o retrato da página inicial de cada projeto, no computador e no celular,
// e grava em ../site/capturas/<slug>/ as versões que o site usa:
//   desktop.webp  página inteira a 1440 px de largura (cortada em ALTURA_MAX_DESKTOP)
//   mobile.webp   página inteira a 390 px, em 2x (cortada em ALTURA_MAX_MOBILE)
//   card.webp     o topo da página no computador, 960x600, para a grade
// Também atualiza capturas.json com as medidas e a data de cada retrato.
//
// Uso: node capturar.mjs            (todos)
//      node capturar.mjs oleiro ... (só os slugs pedidos)
import fs from 'node:fs';
import path from 'node:path';
import { chromium, devices } from 'playwright';
import sharp from 'sharp';

const SAIDA = path.resolve('../site/capturas');
const REGISTRO = path.resolve('capturas.json');
const ALTURA_MAX_DESKTOP = 7200; // px CSS
const ALTURA_MAX_MOBILE = 6400;  // px CSS (vira 12800 em 2x; o WebP aceita até 16383)
const SIMULTANEOS = 3;

const { projetos } = JSON.parse(fs.readFileSync('projetos.json', 'utf8'));
const pedidos = process.argv.slice(2);
const fila = projetos.filter((p) => (pedidos.length ? pedidos.includes(p.slug) : true));
const registro = fs.existsSync(REGISTRO) ? JSON.parse(fs.readFileSync(REGISTRO, 'utf8')) : {};
const hoje = new Date().toLocaleDateString('sv-SE'); // AAAA-MM-DD no fuso local

// Recusa o aviso de cookies quando existe (a opção mais restritiva), e esconde o que sobrar.
const RECUSAR = /^(recusar|rejeitar|recusar todos|rejeitar todos|apenas (os )?essenciais|s[óo] (os )?essenciais|somente essenciais|n[ãa]o aceito|decline|reject all|reject)$/i;

async function rolarAteOFim(page) {
  await page.evaluate(async () => {
    const passo = Math.max(300, Math.floor(window.innerHeight * 0.8));
    let y = 0;
    for (let i = 0; i < 80; i++) {
      const fim = document.documentElement.scrollHeight;
      if (y >= fim) break;
      y += passo;
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 260));
    }
    window.scrollTo(0, 0);
  });
}

// Carrega de uma vez as imagens que esperariam a rolagem.
async function semPreguica(page) {
  await page.evaluate(() => {
    document.querySelectorAll('img[loading="lazy"]').forEach((img) => { img.loading = 'eager'; });
    document.querySelectorAll('iframe[loading="lazy"]').forEach((f) => { f.loading = 'eager'; });
  });
}

// Esconde o que cada site pede em projetos.json (campo "esconder": seletores CSS), como avisos que flutuam na tela.
async function esconder(page, p) {
  if (!p.esconder?.length) return;
  await page.addStyleTag({ content: `${p.esconder.join(',')}{display:none!important}` });
}

async function recusarCookies(page) {
  for (const el of await page.locator('button, a[role="button"], [role="button"]').all()) {
    try {
      const txt = ((await el.innerText({ timeout: 300 })) || '').trim();
      if (RECUSAR.test(txt) && (await el.isVisible())) { await el.click({ timeout: 1000 }); await page.waitForTimeout(400); return true; }
    } catch { /* segue */ }
  }
  return false;
}

async function retrato(browser, p, modo) {
  const ctx = modo === 'mobile'
    ? await browser.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, deviceScaleFactor: 2, locale: 'pt-BR', reducedMotion: 'reduce' })
    : await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: 'pt-BR', reducedMotion: 'reduce' });
  // Movimento reduzido: a maioria dos sites mostra o conteúdo direto, sem esperar a animação de entrada.
  const page = await ctx.newPage();
  try {
    await page.goto(p.url, { waitUntil: 'load', timeout: 60000 });
  } catch (e) {
    await ctx.close();
    throw new Error(`não abriu (${e.message.split('\n')[0]})`);
  }
  await page.waitForTimeout(2500);
  await recusarCookies(page);
  await semPreguica(page);
  await rolarAteOFim(page);
  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
  await esconder(page, p);
  // O que fica preso na parte de baixo da tela (barra de botões, aviso, botão de WhatsApp) sairia no meio do retrato
  // da página inteira. Some só na hora da foto. O que fica preso no topo (o cabeçalho) continua.
  await page.evaluate(() => {
    for (const el of document.querySelectorAll('body *')) {
      const cs = getComputedStyle(el);
      if (cs.position !== 'fixed' && cs.position !== 'sticky') continue;
      const r = el.getBoundingClientRect();
      if (cs.position === 'fixed' && r.top > innerHeight * 0.4 && r.height < innerHeight * 0.6) el.style.setProperty('display', 'none', 'important');
    }
  });
  await page.waitForTimeout(1500);
  // Pausa vídeos no primeiro quadro visível e para o que fica girando, para o retrato sair estável.
  await page.evaluate(() => { document.querySelectorAll('video').forEach((v) => { try { v.pause(); } catch {} }); });
  const largura = modo === 'mobile' ? 390 : 1440;
  const alturaMax = modo === 'mobile' ? ALTURA_MAX_MOBILE : ALTURA_MAX_DESKTOP;
  const alturaPagina = await page.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0));
  const altura = Math.min(alturaPagina, alturaMax);
  const png = await page.screenshot({ fullPage: true, clip: { x: 0, y: 0, width: largura, height: altura }, timeout: 120000 });
  await ctx.close();
  return { png, alturaPagina };
}

async function processar(browser, p) {
  const pasta = path.join(SAIDA, p.slug);
  fs.mkdirSync(pasta, { recursive: true });
  const info = { data: hoje };

  if (p.capturar === false) {
    // Sem endereço público: usa a imagem que já existe (1280x800) no lugar do retrato do computador.
    const img = sharp(path.resolve(p.telaFixa));
    const meta = await img.metadata();
    await img.clone().resize({ width: 1440, withoutEnlargement: true }).webp({ quality: 78 }).toFile(path.join(pasta, 'desktop.webp'));
    await img.clone().resize(960, 600, { fit: 'cover', position: 'top' }).webp({ quality: 78 }).toFile(path.join(pasta, 'card.webp'));
    const d = await sharp(path.join(pasta, 'desktop.webp')).metadata();
    info.desktop = { w: d.width, h: d.height, cortada: false };
    info.data = registro[p.slug]?.data || '2026-11-26';
    info.origem = `imagem fixa (${meta.width}x${meta.height})`;
    return info;
  }

  const d = await retrato(browser, p, 'desktop');
  const dImg = sharp(d.png);
  await dImg.clone().webp({ quality: 72, effort: 5 }).toFile(path.join(pasta, 'desktop.webp'));
  await dImg.clone().extract({ left: 0, top: 0, width: 1440, height: Math.min(900, (await dImg.metadata()).height) })
    .resize(960, 600, { fit: 'cover', position: 'top' }).webp({ quality: 80 }).toFile(path.join(pasta, 'card.webp'));
  const dm = await sharp(path.join(pasta, 'desktop.webp')).metadata();
  info.desktop = { w: dm.width, h: dm.height, cortada: d.alturaPagina > ALTURA_MAX_DESKTOP };

  const m = await retrato(browser, p, 'mobile');
  await sharp(m.png).webp({ quality: 70, effort: 5 }).toFile(path.join(pasta, 'mobile.webp'));
  const mm = await sharp(path.join(pasta, 'mobile.webp')).metadata();
  info.mobile = { w: mm.width, h: mm.height, cortada: m.alturaPagina > ALTURA_MAX_MOBILE };
  return info;
}

const browser = await chromium.launch({ channel: 'msedge' }); // usa o Edge já instalado, sem baixar navegador
const erros = [];
let i = 0;
async function trabalhador() {
  while (i < fila.length) {
    const p = fila[i++];
    const t0 = Date.now();
    try {
      registro[p.slug] = await processar(browser, p);
      console.log(`ok  ${p.slug}  ${((Date.now() - t0) / 1000).toFixed(0)}s  ${JSON.stringify(registro[p.slug])}`);
    } catch (e) {
      erros.push(p.slug);
      console.log(`ERRO ${p.slug}: ${e.message}`);
    }
    fs.writeFileSync(REGISTRO, JSON.stringify(registro, null, 2) + '\n');
  }
}
await Promise.all(Array.from({ length: SIMULTANEOS }, trabalhador));
await browser.close();
console.log(erros.length ? `Falharam: ${erros.join(', ')}` : 'Todos os retratos prontos.');
