// Portfólio da Webdifusora: animações ligadas à rolagem.
// Sem JavaScript, ou com movimento reduzido ligado no sistema, tudo aparece parado e inteiro.
(() => {
  const html = document.documentElement;
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');
  html.classList.add('js');
  if (!calmo.matches) html.classList.add('anima');
  const anima = html.classList.contains('anima');
  calmo.addEventListener?.('change', () => location.reload());

  const limita = (v) => Math.min(1, Math.max(0, v));

  // Sites que rolam sozinhos (na abertura da página inicial e na do projeto): um botão para parar.
  if (anima) {
    for (const botao of document.querySelectorAll('.pausa[data-controla]')) {
      const alvo = document.getElementById(botao.dataset.controla);
      if (!alvo) continue;
      botao.hidden = false;
      botao.addEventListener('click', () => {
        const parada = alvo.classList.toggle('parada');
        const nome = botao.getAttribute('aria-label').replace(/^(Pausar|Continuar)/, parada ? 'Continuar' : 'Pausar');
        botao.toggleAttribute('data-parada', parada);
        botao.setAttribute('aria-label', nome);
        botao.title = nome;
      });
    }
  }

  // Roda de projetos: giram sozinhos, devagar, em volta do título, e podem ser arrastados.
  // O site que está na frente pinta o fundo da página com a sua cor.
  const roda = document.querySelector('.roda');
  if (roda && anima) {
    const itens = [...roda.querySelectorAll('.peca')];
    const pausaRoda = document.querySelector('.pausa-roda');
    const POR_SEGUNDO = 360 / 52; // uma volta a cada 52 segundos
    const grausPorPx = () => Math.max(0.2, 200 / roda.clientWidth); // na tela estreita, um arrasto curto gira mais
    let angulo = 0, meta = 0, vel = 0, giro = 0, alvo = null, parada = false, sobre = false, visivel = false, rodando = false;
    let ultimo = 0, arrasto = null, historico = [], semCliqueAte = 0, frenteAtual = null, luzLigada = false;
    let g = {};

    const medirRoda = () => {
      const r = roda.getBoundingClientRect();
      const estreito = r.width < 760;
      g = estreito
        ? { cy: r.height * 0.58, rx: r.width * 0.5, ry: 70, rz: 380, p: 1500, lado: 190 }
        : { cy: r.height * 0.38, rx: Math.min(520, r.width / 2 - 220), ry: 190, rz: 520, p: 1500, lado: r.width < 1100 ? 220 : 260 };
      roda.style.setProperty('--cy', `${Math.round(g.cy)}px`);
      roda.style.setProperty('--lado', `${g.lado}px`);
    };

    const desenhar = () => {
      const r = roda.getBoundingClientRect();
      let frente = null, maiorZ = -Infinity;
      itens.forEach((el, i) => {
        const t = ((angulo + (i * 360) / itens.length) * Math.PI) / 180;
        const c = Math.cos(t), z = c * g.rz, s = g.p / (g.p - z);
        el.style.transform = `translate(-50%, -50%) translate(${(Math.sin(t) * g.rx * s).toFixed(1)}px, ${(c * g.ry * s).toFixed(1)}px) scale(${s.toFixed(3)})`;
        el.style.opacity = (0.14 + 0.86 * ((c + 1) / 2) ** 1.6).toFixed(3);
        el.style.setProperty('--f', Math.max(0, c).toFixed(3)); // 0 atrás e nas laterais, 1 bem na frente
        el.style.zIndex = z > 0 ? 3 : 1;
        if (z > maiorZ) { maiorZ = z; frente = el; }
      });
      const noMeio = r.top < innerHeight * 0.55 && r.bottom > innerHeight * 0.45;
      // A cor do fundo só troca com a roda calma: girando rápido, trocar a cada site pesaria a página toda.
      const calma = !arrasto?.moveu && Math.abs(vel) < 40;
      if (noMeio && calma && frente !== frenteAtual) {
        frenteAtual = frente;
        document.body.style.setProperty('--luz', getComputedStyle(frente).getPropertyValue('--luz-p').trim());
        luzLigada = true;
      } else if (!noMeio && luzLigada) {
        document.body.style.removeProperty('--luz');
        luzLigada = false;
        frenteAtual = null;
      }
    };

    const tique = (agora) => {
      const dt = Math.min(0.05, (agora - (ultimo || agora)) / 1000);
      ultimo = agora;
      // "meta" é onde a roda deve estar; o desenho segue a meta com ~40 ms de suavização,
      // o que tira os pulinhos quando o mouse manda menos posições do que a tela desenha.
      if (arrasto?.moveu) {
        giro = 0; // enquanto arrasta, a meta vem direto do pointermove
      } else {
        // O giro sozinho acelera e freia aos poucos (com o mouse em cima, ao pausar, depois de soltar).
        const giroAlvo = parada || sobre || alvo !== null ? 0 : POR_SEGUNDO;
        giro += (giroAlvo - giro) * Math.min(1, dt * 1.5);
        if (alvo !== null) {
          meta += ((((alvo - meta) % 360) + 540) % 360 - 180) * Math.min(1, dt * 6);
        } else if (vel) {
          // Embalo depois de soltar: vai freando devagar.
          meta += vel * dt;
          vel *= 0.3 ** dt;
          if (Math.abs(vel) < 1) vel = 0;
        }
        meta += giro * dt;
      }
      angulo += (meta - angulo) * Math.min(1, dt * 25);
      desenhar();
      if (visivel) requestAnimationFrame(tique);
      else { rodando = false; ultimo = 0; }
    };
    const liga = () => { if (!rodando) { rodando = true; requestAnimationFrame(tique); } };

    new IntersectionObserver(([e]) => { visivel = e.isIntersecting; if (visivel) liga(); }).observe(roda);
    addEventListener('resize', () => { medirRoda(); desenhar(); });

    // Arrastar para girar (na horizontal; na vertical a página rola normalmente).
    roda.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      arrasto = { x: e.clientX, a: meta, moveu: false, id: e.pointerId };
      historico = [];
    });
    roda.addEventListener('pointermove', (e) => {
      if (!arrasto || e.pointerId !== arrasto.id) return;
      const agora = performance.now();
      if (!arrasto.moveu) {
        if (Math.abs(e.clientX - arrasto.x) < 6) return;
        // Pegou a roda: ela para de girar sozinha e passa a seguir o movimento, a partir de onde está.
        arrasto.moveu = true;
        arrasto.x = e.clientX;
        arrasto.a = meta;
        vel = 0;
        alvo = null;
        roda.setPointerCapture(e.pointerId);
        roda.classList.add('arrastando');
      }
      meta = arrasto.a + (e.clientX - arrasto.x) * grausPorPx();
      historico.push([agora, meta]);
      while (historico.length > 2 && agora - historico[0][0] > 120) historico.shift();
    });
    const solta = () => {
      if (!arrasto) return;
      if (arrasto.moveu) {
        // Velocidade dos últimos ~100 ms: puxão rápido gira bastante; segurar parado e soltar não gira.
        const agora = performance.now();
        const [t1, a1] = historico[historico.length - 1] || [agora, meta];
        const [t0, a0] = historico[0] || [t1, a1];
        const v = t1 > t0 ? ((a1 - a0) / (t1 - t0)) * 1000 : 0;
        vel = agora - t1 > 80 ? 0 : Math.max(-900, Math.min(900, v));
        semCliqueAte = agora + 350; // o clique que vem junto com o soltar não abre o site
        roda.classList.remove('arrastando');
      }
      arrasto = null;
    };
    roda.addEventListener('pointerup', solta);
    roda.addEventListener('pointercancel', solta);
    roda.addEventListener('click', (e) => { if (performance.now() < semCliqueAte) e.preventDefault(); }, true);

    // Com o mouse em cima de um site, a roda espera; com o teclado, o site focado vem para a frente.
    roda.addEventListener('pointerover', (e) => { sobre = !!e.target.closest('.peca'); });
    roda.addEventListener('pointerleave', () => { sobre = false; });
    roda.addEventListener('focusin', (e) => {
      const i = itens.indexOf(e.target.closest('.peca'));
      if (i < 0) return;
      alvo = (-i * 360) / itens.length;
      liga();
      // O site focado vai para a frente, na parte de baixo da roda: a roda inteira precisa estar na tela.
      const r = roda.getBoundingClientRect();
      if (r.top < 0 || r.bottom > innerHeight) roda.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
    roda.addEventListener('focusout', (e) => { if (!roda.contains(e.relatedTarget)) alvo = null; });

    if (pausaRoda) {
      pausaRoda.hidden = false;
      pausaRoda.addEventListener('click', () => {
        parada = !parada;
        const nome = parada ? 'Continuar a roda de projetos' : 'Pausar a roda de projetos';
        pausaRoda.toggleAttribute('data-parada', parada);
        pausaRoda.setAttribute('aria-label', nome);
        pausaRoda.title = nome;
      });
    }
    medirRoda();
    desenhar();
  }

  // Página do projeto: os celulares deslizam em ritmos diferentes enquanto a página desce.
  const fileira = document.querySelector('.telas-cel');
  if (fileira && anima) {
    const celulares = [...fileira.children];
    const ritmos = [-36, 28, -18, 40, -28, 22];
    let pedido = 0;
    const quadro = () => {
      pedido = 0;
      const r = fileira.getBoundingClientRect(), vh = innerHeight;
      if (r.bottom < -100 || r.top > vh + 100) return;
      const passo = limita((vh - r.top) / (vh + r.height)) * 2 - 1; // -1 entrando, 1 saindo
      const fator = innerWidth < 760 ? 0.5 : 1;
      celulares.forEach((li, i) => li.style.setProperty('--par', `${(passo * ritmos[i % ritmos.length] * fator).toFixed(1)}px`));
    };
    const agenda = () => { if (!pedido) pedido = requestAnimationFrame(quadro); };
    addEventListener('scroll', agenda, { passive: true });
    addEventListener('resize', agenda);
    quadro();
  }
})();
