// Monta o index.html da raiz a partir do molde, da logo em vetor e da lista de projetos.
// Também gera fonte/teste.html, igual, só que com as fontes locais (pra conferir o render sem internet).
import fs from 'node:fs';
import path from 'node:path';

const logo = JSON.parse(fs.readFileSync('logo.json', 'utf8'));
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const dois = (n) => String(n).padStart(2, '0');

const SERVICOS = [
  ['Sites', 'Institucionais, de projeto, de campanha e páginas únicas. Do desenho à publicação no domínio.'],
  ['Aplicativos', 'Apps para celular, do Android instalado ao web app que abre direto do navegador.'],
  ['Sistemas', 'Painéis, áreas com login e ferramentas internas ligadas aos dados de quem usa.'],
  ['Softwares', 'Programas sob medida que rodam no navegador, do editor 3D ao mapeamento de vídeo.'],
  ['Blogs', 'Texto publicado em endereço próprio, com a identidade do projeto.'],
  ['Vlogs', 'Vídeo em série, organizado em página e arquivo próprios.'],
  ['Fotologs', 'Diário de fotos em ordem cronológica, como a web fazia nos anos 2000.'],
];

// quem: f = Felipe, v = Victor, fv = os dois. Só entra link conferido no ar.
// img: nome do arquivo em img/thumbs (quadrado 600x600, pra grade) e img/telas (1280x800, pra ficha). Retratos de 26/11/2026.
// curto: nome que cabe embaixo do quadrado.
const PROJETOS = [
  { nome: 'Projecionista', curto: 'Projecionista', img: 'projecionista', tipo: 'aplicativo', quem: 'f', url: 'https://projecionista.vercel.app', oque: 'Mapeamento de vídeo direto no navegador. Camadas de texto, imagem, vídeo e câmera, com malha para ajustar a projeção em qualquer superfície.' },
  { nome: 'Oleiro', curto: 'Oleiro', img: 'oleiro', tipo: 'aplicativo', quem: 'f', url: 'https://oleiro.app', oque: 'Editor de jarros para impressão 3D. Você desenha a silhueta, vê o modelo em 3D e exporta o arquivo pronto para imprimir.' },
  { nome: 'Rede Projetemos', curto: 'Projetemos', img: 'projetemos', tipo: 'site', quem: 'fv', url: 'https://www.projetemos.org', oque: 'Site da Rede Nacional de Projecionistas Livres, com galeria de projeções, envio de artes e cadastro na rede.' },
  { nome: 'Videodifusora', curto: 'Videodifusora', img: 'videodifusora', tipo: 'site', quem: 'fv', url: 'https://videodifusora.com.br', oque: 'Site do estúdio de projeção mapeada em grande escala, com navegação em 3D e galeria de projetos.' },
  { nome: 'Vovó, Sou Eu', curto: 'Vovó, Sou Eu', img: 'vovo-sou-eu', tipo: 'jogo', quem: 'f', url: 'https://vovosoueu.app', oque: 'Jogo 8-bit sobre cuidado e cannabis medicinal. A avó esqueceu o nome do neto e o jogador cuida dela.' },
  { nome: 'Furmiga Dub & Seu Bando', curto: 'Furmiga Dub', img: 'furmiga-dub', tipo: 'site', quem: 'f', url: 'https://furmigadub.com', oque: 'Site do grupo de João Pessoa, com vídeos ao vivo, lançamentos, agenda de shows e podcast.' },
  { nome: 'Amigos Ubuntu', curto: 'Amigos Ubuntu', img: 'amigos-ubuntu', tipo: 'site', quem: 'f', url: 'https://amigos-ubuntu.vercel.app', oque: 'Site da associação que atua há 23 anos no Parque Guarani, na Zona Leste de São Paulo.' },
  { nome: 'Senado 2026', curto: 'Senado 2026', img: 'senado-2026', tipo: 'sistema', quem: 'f', url: 'https://senado-2026-two.vercel.app', oque: 'Projeção do Senado depois de 2026, estado por estado, com a chance de cada nome e o desenho das 81 cadeiras.' },
  { nome: 'ASCII Cam', curto: 'ASCII Cam', img: 'ascii-cam', tipo: 'aplicativo', quem: 'f', url: 'https://ascii-cam-tawny.vercel.app', oque: 'Filtro de câmera em tempo real que transforma a imagem em arte ASCII. Roda inteiro no aparelho, sem enviar nada.' },
  { nome: 'Velocímetro Projetemos', curto: 'Velocímetro', img: 'velocimetro', tipo: 'sistema', quem: 'f', url: null, oque: 'Painel interno que mede o arranque dos posts de Instagram com dados puxados ao vivo.' },
  { nome: 'Quantos Dias', curto: 'Quantos Dias', img: 'quantos-dias', tipo: 'site', quem: 'f', url: 'https://quantosdias.org', oque: 'Contagem regressiva em tela cheia para o segundo turno de 2026.' },
];
const TIPOS = { site: ['Site', 'Sites'], aplicativo: ['Aplicativo', 'Aplicativos'], sistema: ['Sistema', 'Sistemas'], jogo: ['Jogo', 'Jogos'] };
const EXTENSO = ['Zero', 'Um', 'Dois', 'Três', 'Quatro', 'Cinco', 'Seis', 'Sete', 'Oito', 'Nove', 'Dez', 'Onze', 'Doze', 'Treze', 'Quatorze', 'Quinze', 'Dezesseis', 'Dezessete', 'Dezoito', 'Dezenove', 'Vinte'];

const estacoes = SERVICOS.map(([nome, texto], i) =>
  `          <button class="estacao" type="button" aria-pressed="${i === 0}" data-nome="${esc(nome)}" data-texto="${esc(texto)}"><span class="num">${dois(i + 1)}</span><span class="nome">${esc(nome)}</span></button>`).join('\n');

const dominio = (u) => u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
const apps = PROJETOS.map((p) => {
  for (const pasta of ['thumbs', 'telas']) if (!fs.existsSync(`../img/${pasta}/${p.img}.jpg`)) throw new Error(`falta img/${pasta}/${p.img}.jpg`);
  const dados = [
    `data-tipo="${p.tipo}"`, `data-tipo-nome="${TIPOS[p.tipo][0]}"`, `data-nome="${esc(p.nome)}"`, `data-oque="${esc(p.oque)}"`, `data-quem="${p.quem}"`,
    `data-tela="img/telas/${p.img}.jpg"`, p.url ? `data-url="${p.url}" data-dominio="${dominio(p.url)}"` : '',
  ].filter(Boolean).join(' ');
  return `        <button class="app" type="button" aria-haspopup="dialog" ${dados}>
          <span class="app-icone"><img src="img/thumbs/${p.img}.jpg" alt="" width="600" height="600" loading="lazy" decoding="async"><svg viewBox="0 0 100 100" aria-hidden="true"><use href="#g-aro"/></svg></span>
          <span class="app-nome">${esc(p.curto)}</span>
          <span class="app-tipo">${TIPOS[p.tipo][0]}</span>
        </button>`;
}).join('\n');

const conta = (t) => PROJETOS.filter((p) => p.tipo === t).length;
const filtros = [`          <button class="filtro" type="button" aria-pressed="true" data-tipo="todos">Todos <span>${dois(PROJETOS.length)}</span></button>`]
  .concat(Object.keys(TIPOS).filter(conta).map((t) => `          <button class="filtro" type="button" aria-pressed="false" data-tipo="${t}">${TIPOS[t][1]} <span>${dois(conta(t))}</span></button>`)).join('\n');

const FONTES_WEB = `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Martian+Mono:wght@400;500&family=Onest:wght@400;500;600&family=Unbounded:wght@300;400;500&display=swap" rel="stylesheet">`;
const local = (fam, pasta, pesos) => pesos.map((p) => `@font-face{font-family:"${fam}";font-weight:${p};src:url("file://${path.resolve(`node_modules/@fontsource/${pasta}/files/${pasta}-latin-${p}-normal.woff2`)}") format("woff2")}`).join('');
const FONTES_LOCAL = `<style>${local('Unbounded', 'unbounded', [300, 400, 500])}${local('Onest', 'onest', [400, 500, 600])}${local('Martian Mono', 'martian-mono', [400, 500])}</style>`;

const molde = fs.readFileSync('index.src.html', 'utf8');
const troca = {
  SQ: logo.squircle, ONDA: logo.onda, TRACO: logo.traco,
  WM_WEB: logo.wm.web, WM_DIF: logo.wm.dif, WM_X: logo.lockup.xWm, WM_Y: logo.lockup.yWm, WM_K: logo.lockup.escala, LOGO_W: logo.lockup.largura,
  ESTACOES: estacoes, APPS: apps, FILTROS: filtros, N_EXTENSO: EXTENSO[PROJETOS.length],
  LEGENDA0: `<strong>${esc(SERVICOS[0][0])}.</strong>${esc(SERVICOS[0][1])}`,
};
const montar = (fontes) => {
  let s = molde.replace('%%FONTES%%', fontes);
  for (const [k, v] of Object.entries(troca)) s = s.split(`%%${k}%%`).join(String(v));
  const sobra = s.match(/%%[A-Z0-9_]+%%/g);
  if (sobra) throw new Error('marcador sem troca: ' + sobra.join(', '));
  return s;
};
fs.writeFileSync('../index.html', montar(FONTES_WEB));
fs.writeFileSync('teste.html', montar(FONTES_LOCAL).split('"img/').join('"../img/'));
const final = fs.readFileSync('../index.html', 'utf8');
const js = final.match(/<script>([\s\S]*)<\/script>/)[1]; new Function(js); // confere a sintaxe do script
console.log(JSON.stringify({ bytes: final.length, projetos: PROJETOS.length, travessoes: (final.match(/[—–]/g) || []).length, quadrados: (final.match(/class="app"/g) || []).length }));
