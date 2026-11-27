// Gera a logo da Webdifusora em vetor: marca (onda em W dentro de um squircle) + wordmark.
// Saída: logo.json (paths pra injetar na página) e SVGs em ../img
import fs from 'node:fs';
import path from 'node:path';
import opentype from 'opentype.js';

const FONTES = 'node_modules/@fontsource/unbounded/files';
const carregar = (peso) => {
  const buf = fs.readFileSync(path.join(FONTES, `unbounded-latin-${peso}-normal.woff`));
  return opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
};

const AZUL = '#0B57F0';
const r2 = (n) => Math.round(n * 100) / 100;

// ---------- squircle (superelipse n=5) como curva fechada suave ----------
function squircle(tam, n = 5, amostras = 144) {
  const R = tam / 2;
  const pts = [];
  for (let i = 0; i < amostras; i++) {
    const t = (i / amostras) * Math.PI * 2;
    const c = Math.cos(t), s = Math.sin(t);
    pts.push([R + R * Math.sign(c) * Math.abs(c) ** (2 / n), R + R * Math.sign(s) * Math.abs(s) ** (2 / n)]);
  }
  // Catmull-Rom fechado -> Bézier cúbica
  const P = (i) => pts[(i + amostras) % amostras];
  let d = `M${r2(P(0)[0])} ${r2(P(0)[1])}`;
  for (let i = 0; i < amostras; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${r2(c1[0])} ${r2(c1[1])} ${r2(c2[0])} ${r2(c2[1])} ${r2(p2[0])} ${r2(p2[1])}`;
  }
  return d + 'Z';
}

// ---------- onda em W: dois períodos de cosseno ----------
// caixa 100x100; x0..x1 = largura do W, yAlto/yBaixo = cristas e vales, k = "maciez" da curva
function onda({ x0 = 23, x1 = 77, yAlto = 34, yBaixo = 66, k = 0.4 } = {}, escala = 1) {
  const L = (x1 - x0) / 4; // meio período
  const h = L * k;
  const X = (i) => x0 + L * i;
  const Y = (i) => (i % 2 === 0 ? yAlto : yBaixo);
  let d = `M${r2(X(0) * escala)} ${r2(Y(0) * escala)}`;
  for (let i = 0; i < 4; i++) {
    d += `C${r2((X(i) + h) * escala)} ${r2(Y(i) * escala)} ${r2((X(i + 1) - h) * escala)} ${r2(Y(i + 1) * escala)} ${r2(X(i + 1) * escala)} ${r2(Y(i + 1) * escala)}`;
  }
  return d;
}

// ---------- wordmark ----------
function wordmark({ pesoWeb = 700, pesoDif = 300, tam = 100, tracking = 0.01, respiro = 0.05 } = {}) {
  const fW = carregar(pesoWeb), fD = carregar(pesoDif);
  const capH = (fW.tables.os2.sCapHeight / fW.unitsPerEm) * tam;
  const opts = { kerning: true, letterSpacing: tracking };
  const pW = fW.getPath('WEB', 0, capH, tam, opts);
  const larguraWeb = fW.getAdvanceWidth('WEB', tam, opts);
  const xDif = larguraWeb + tam * respiro;
  const pD = fD.getPath('DIFUSORA', xDif, capH, tam, opts);
  const bbW = pW.getBoundingBox(), bbD = pD.getBoundingBox();
  // serializa na mão: o toPathData do opentype 2.0 solta NaN em alguns valores
  const dPath = (p) => p.commands.map((c) => {
    if (c.type === 'M' || c.type === 'L') return `${c.type}${r2(c.x)} ${r2(c.y)}`;
    if (c.type === 'C') return `C${r2(c.x1)} ${r2(c.y1)} ${r2(c.x2)} ${r2(c.y2)} ${r2(c.x)} ${r2(c.y)}`;
    if (c.type === 'Q') return `Q${r2(c.x1)} ${r2(c.y1)} ${r2(c.x)} ${r2(c.y)}`;
    return 'Z';
  }).join('');
  return {
    web: dPath(pW), dif: dPath(pD),
    largura: r2(bbD.x2), altura: r2(capH), x1: r2(bbW.x1), yMin: r2(Math.min(bbW.y1, bbD.y1)), yMax: r2(Math.max(bbW.y2, bbD.y2)),
  };
}

const variante = process.argv[2] ? JSON.parse(process.argv[2]) : {};
const wm = wordmark(variante.wm);
const TAM_MARCA = 100;
const sq = squircle(TAM_MARCA);
const od = onda(variante.onda);
const TRACO = variante.traco ?? 10.5;

// lockup: marca à esquerda, wordmark centrado na altura da marca
const escalaWm = variante.escalaWm ?? 0.46;         // altura de caixa-alta em relação à marca
const k = (TAM_MARCA * escalaWm) / wm.altura;
const gap = variante.gap ?? 30;
const yWm = (TAM_MARCA - wm.altura * k) / 2;
const larguraTotal = r2(TAM_MARCA + gap + wm.largura * k);

const svgMarca = (cor = AZUL, glifo = '#fff') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" role="img" aria-label="Webdifusora"><path d="${sq}" fill="${cor}"/><path d="${od}" fill="none" stroke="${glifo}" stroke-width="${TRACO}" stroke-linecap="round" stroke-linejoin="round"/></svg>\n`;
const svgLockup = (cor = AZUL, glifo = '#fff') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${larguraTotal} 100" role="img" aria-label="Webdifusora"><path d="${sq}" fill="${cor}"/><path d="${od}" fill="none" stroke="${glifo}" stroke-width="${TRACO}" stroke-linecap="round" stroke-linejoin="round"/><g transform="translate(${TAM_MARCA + gap} ${r2(yWm)}) scale(${r2(k * 1000) / 1000})" fill="${cor}"><path d="${wm.web}"/><path d="${wm.dif}"/></g></svg>\n`;

const dados = { squircle: sq, onda: od, traco: TRACO, wm, lockup: { largura: larguraTotal, altura: 100, xWm: TAM_MARCA + gap, yWm: r2(yWm), escala: r2(k * 1000) / 1000 } };
const saida = variante.saida ?? 'logo.json';
fs.writeFileSync(saida, JSON.stringify(dados));
if (!variante.semArquivos) {
  const img = '../img';
  fs.writeFileSync(path.join(img, 'marca-webdifusora.svg'), svgMarca());
  fs.writeFileSync(path.join(img, 'favicon.svg'), svgMarca());
  fs.writeFileSync(path.join(img, 'logo-webdifusora.svg'), svgLockup());
  fs.writeFileSync(path.join(img, 'logo-webdifusora-negativo.svg'), svgLockup('#fff', AZUL));
}
console.log(JSON.stringify({ largura: larguraTotal, capH: wm.altura, wmLargura: wm.largura, bytesSquircle: sq.length }));
