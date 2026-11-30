/* =====================================================================
   EFEITOS.JS — a parte "inteligente" das animações (CR Store)
   O visual está no efeitos.css; aqui ficam os efeitos que dependem do
   mouse, da rolagem e do tempo.

   >>> PAINEL DE LIGA/DESLIGA: mude true/false e pronto <<<
   ===================================================================== */
const EFEITOS = {
  abertura:      true,   // tela de abertura com o logo girando (1x por visita; teste com ?intro no endereço)
  barraProgresso:true,   // fio dourado no topo que enche conforme você rola
  aura:          true,   // luz dourada suave que segue o mouse (só computador)
  fagulhas:      true,   // fagulhas douradas no rastro do mouse e ao clicar (só computador)
  inclinarCards: true,   // cards inclinam em 3D e ganham "holofote" (só computador)
  parallax:      true,   // o fundo do topo se move mais devagar que a página
  autoPaginas:   true,   // a coleção passa sozinha de página, em ordem ALEATÓRIA, só nas páginas que têm foto
  autoPaginasSegundos: 6,// quantos segundos cada página fica na tela (mínimo 3)
  autoPaginasRetomarSegundos: 3 // depois que a pessoa toca/clica, quantos segundos ele espera antes de voltar a passar
};

(function(){
  const menosMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const temMouse = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const novo = (tag, id, cls) => { const e = document.createElement(tag); if(id) e.id = id; if(cls) e.className = cls; return e; };

  /* ---------- ABERTURA ---------- */
  if(EFEITOS.abertura && !menosMovimento){
    let jaViu = false;
    try{ jaViu = sessionStorage.getItem('cr_intro') === '1'; }catch(e){}
    if(!jaViu || /[?&]intro/.test(location.search)){
      try{ sessionStorage.setItem('cr_intro', '1'); }catch(e){}
      const sp = novo('div', 'ef-splash');
      sp.innerHTML = '<div class="ef-splash-logo"><img src="images/logo.jpg" alt=""></div><div class="ef-splash-nome">CR STORE</div><div class="ef-splash-barra"><i></i></div>';
      document.documentElement.appendChild(sp);
      document.documentElement.style.overflow = 'hidden';
      const inicio = Date.now();
      const sair = () => { sp.classList.add('ef-sai'); document.documentElement.style.overflow = ''; setTimeout(() => sp.remove(), 1000); };
      window.addEventListener('load', () => setTimeout(sair, Math.max(0, 1500 - (Date.now() - inicio))));
      setTimeout(sair, 3500); // garantia: nunca trava o site
    }
  }

  /* ---------- BARRA DE PROGRESSO + PARALLAX ---------- */
  const barra = EFEITOS.barraProgresso ? document.body.appendChild(novo('div', 'ef-progresso')) : null;
  const hero = document.querySelector('.hero');
  let ticking = false;
  function aoRolar(){
    ticking = false;
    const y = window.scrollY, h = document.documentElement.scrollHeight - innerHeight;
    if(barra) barra.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, y / h) : 0) + ')';
    if(EFEITOS.parallax && hero && !menosMovimento && y < innerHeight * 1.2) hero.style.backgroundPositionY = 'calc(50% + ' + (y * 0.25) + 'px)';
  }
  addEventListener('scroll', () => { if(!ticking){ ticking = true; requestAnimationFrame(aoRolar); } }, {passive:true});
  aoRolar();

  /* ---------- CARDS EM CASCATA (entram um depois do outro) ---------- */
  const grade = document.getElementById('product-grid');
  if(grade) new MutationObserver(() => {
    Array.prototype.forEach.call(grade.children, (c, i) => { c.style.transitionDelay = (i % 4) * 90 + 'ms'; });
  }).observe(grade, {childList:true});

  /* ---------- CONTADOR DO CARRINHO PULA AO MUDAR ---------- */
  ['cart-count', 'fav-nav-count'].forEach(id => {
    const el = document.getElementById(id);
    if(el) new MutationObserver(() => { el.classList.remove('ef-pula'); void el.offsetWidth; el.classList.add('ef-pula'); })
      .observe(el, {childList:true, characterData:true, subtree:true});
  });

  /* ---------- PASSAR AS PÁGINAS DA COLEÇÃO SOZINHO (ordem aleatória, só páginas COM FOTO) ----------
     Como escolhe a próxima página: sorteia entre as páginas que ainda não apareceram nessa "rodada";
     quando todas já apareceram, sorteia uma rodada nova (nunca repete a mesma página duas vezes seguidas).
     Página SEM FOTO é pulada: só entra no giro se pelo menos um produto dela tiver foto na pasta images/.
     Pra não atrapalhar quem está escolhendo, ele PAUSA sozinho quando:
       - o mouse (só mouse de computador) está em cima da coleção, ou a pessoa clicou/tocou/digitou nela
         (espera só autoPaginasRetomarSegundos antes de voltar — o toque de ROLAR a tela não conta como clique)
       - a pessoa está rolando a página (espera 2s)
       - a seção da coleção não está na tela, ou a aba do navegador está em segundo plano
       - o carrinho, a foto ampliada, o pop-up de promoção ou o painel admin estão abertos
       - a busca está em uso (campo com texto ou selecionado)
     Pra desligar tudo: autoPaginas:false no painel lá em cima. Botão de pausa fica embaixo dos números. */
  if(EFEITOS.autoPaginas && !menosMovimento){
    const secao = document.getElementById('colecao'), nav = document.getElementById('pagination'),
          grade2 = document.getElementById('product-grid'), busca = document.getElementById('search-input');
    if(secao && nav && grade2 && typeof renderGrid === 'function'){
      const DUR = Math.max(3, Number(EFEITOS.autoPaginasSegundos) || 8) * 1000;
      const RETOMAR = Math.max(1, Number(EFEITOS.autoPaginasRetomarSegundos) || 3) * 1000;
      let decorrido = 0, pausaAte = 0, pausaLeve = 0, ignoraScroll = 0, visivel = false, mouseEm = false, trocando = false;
      let ligado = true, ultimo = Date.now(), paginaVista = 1;
      try{ ligado = sessionStorage.getItem('cr_auto_pag') !== '0'; }catch(e){}

      const ctrl = novo('div', '', 'ef-auto-ctrl'), btn = novo('button', '', 'ef-auto-btn');
      btn.type = 'button'; ctrl.appendChild(btn); nav.parentNode.insertBefore(ctrl, nav.nextSibling);
      const progresso = p => nav.style.setProperty('--ef-prog', Math.max(0, Math.min(1, p)));
      function rotulo(){ btn.textContent = ligado ? '❚❚  Passando sozinho · clique para pausar' : '▶  Retomar passagem automática'; nav.classList.toggle('ef-auto-on', ligado); }
      btn.addEventListener('click', () => {
        ligado = !ligado; decorrido = 0; progresso(0); rotulo();
        try{ sessionStorage.setItem('cr_auto_pag', ligado ? '1' : '0'); }catch(e){}
      });
      rotulo();

      new IntersectionObserver(en => { visivel = en[0].isIntersecting; }, {threshold: 0.1}).observe(grade2);
      // só MOUSE de verdade pausa ao passar por cima. No celular o toque "finge" um mouse que nunca sai,
      // e isso deixava a passagem travada pra sempre depois do primeiro toque.
      [grade2, nav, ctrl].forEach(el => {
        el.addEventListener('pointerenter', e => { if(e.pointerType === 'mouse') mouseEm = true; });
        el.addEventListener('pointerleave', e => { if(e.pointerType === 'mouse') mouseEm = false; });
      });
      // a pessoa USOU a coleção (tocou num botão/card, digitou): espera uns segundos e continua de onde parou.
      // (usamos "click", que só acontece em toque de verdade — arrastar o dedo pra rolar não dispara)
      ['click', 'keydown', 'input'].forEach(ev => secao.addEventListener(ev, e => {
        if(e.target === btn) return;
        pausaAte = Date.now() + RETOMAR;
      }, true));
      addEventListener('scroll', () => { if(Date.now() > ignoraScroll) pausaLeve = Date.now() + 2000; }, {passive:true}); // scroll causado pela troca automática não conta

      const algoAberto = () => !!document.querySelector('.drawer.open, .modal-overlay.open, .lightbox-overlay.open, .promo-overlay, .pa-aberto')
        || (busca && (busca.value.trim() !== '' || document.activeElement === busca));

      // ---- escolha aleatória + pular páginas sem foto ----
      const fotoCache = {};                                       // id do produto -> tem foto? (guarda pra não testar de novo)
      const temFoto = pid => new Promise(res => {
        if(pid in fotoCache) return res(fotoCache[pid]);
        procurarFotoNoServidor(pid, 0, 0, src => { fotoCache[pid] = !!src; res(!!src); });   // mesma checagem que o site usa nos cards
      });
      async function paginaTemFoto(n){
        const itens = filteredProducts().slice((n - 1) * ITENS_POR_PAGINA, n * ITENS_POR_PAGINA);
        return (await Promise.all(itens.map(p => temFoto(p.id)))).some(Boolean);
      }
      const embaralhar = a => { for(let i = a.length - 1; i > 0; i--){ const k = Math.floor(Math.random() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; } return a; };
      let fila = [], filaAssin = '';
      async function proximaPagina(total){
        const assin = currentFilter + '|' + searchTerm + '|' + total;
        if(assin !== filaAssin){ fila = []; filaAssin = assin; }   // trocou de aba/busca: sorteio novo
        for(let tentativa = 0; tentativa < 2; tentativa++){
          if(!fila.length) fila = embaralhar(Array.from({length: total}, (_, i) => i + 1).filter(n => n !== currentPage));
          while(fila.length){ const n = fila.shift(); if(await paginaTemFoto(n)) return n; }
        }
        return null;                                               // nenhuma outra página tem foto: fica onde está
      }

      async function avancar(total){
        trocando = true;
        const destino = await proximaPagina(total);
        if(!destino){ decorrido = 0; progresso(0); trocando = false; return; }
        ignoraScroll = Date.now() + 1800;
        grade2.style.minHeight = grade2.offsetHeight + 'px';   // segura a altura pra página não "pular"
        grade2.classList.add('ef-troca');                        // some suavemente
        setTimeout(() => {
          currentPage = destino;
          renderGrid();                                          // (sem rolar a tela, diferente do clique manual)
          paginaVista = currentPage; decorrido = 0; progresso(0);
          grade2.classList.remove('ef-troca');                   // aparece em cascata
          setTimeout(() => { grade2.style.minHeight = ''; trocando = false; }, 700);
        }, 280);
      }

      setInterval(() => {
        const agora = Date.now(), dt = agora - ultimo; ultimo = agora;
        const total = Math.ceil(filteredProducts().length / ITENS_POR_PAGINA);
        ctrl.hidden = total <= 1;
        if(currentPage !== paginaVista){ paginaVista = currentPage; decorrido = 0; progresso(0); } // alguém trocou de página/aba
        if(!ligado || total <= 1 || trocando || !visivel || document.hidden || mouseEm || agora < pausaAte || agora < pausaLeve || algoAberto()) return;
        decorrido += dt; progresso(decorrido / DUR);
        if(decorrido >= DUR) avancar(total);
      }, 100);
    }
  }

  if(!temMouse || menosMovimento) return; // o resto é só pra quem usa mouse

  /* ---------- AURA + FAGULHAS + INCLINAÇÃO DOS CARDS ---------- */
  const aura = EFEITOS.aura ? document.body.appendChild(novo('div', 'ef-aura')) : null;
  let ax = 0, ay = 0, mx = 0, my = 0, ultimaFagulha = 0, animando = false;
  function seguir(){
    ax += (mx - ax) * 0.14; ay += (my - ay) * 0.14;
    aura.style.transform = 'translate(' + ax + 'px,' + ay + 'px)';
    if(Math.abs(mx - ax) + Math.abs(my - ay) > 0.5) requestAnimationFrame(seguir); else animando = false;
  }
  function fagulha(x, y, forte){
    const f = novo('span', '', 'ef-fagulha');
    f.textContent = Math.random() > .5 ? '✦' : '✧';
    const ang = Math.random() * Math.PI * 2, dist = forte ? 40 + Math.random() * 50 : 8 + Math.random() * 14;
    f.style.cssText = 'left:' + x + 'px;top:' + y + 'px;--dx:' + Math.cos(ang) * dist + 'px;--dy:' + (Math.sin(ang) * dist + (forte ? 0 : 18)) + 'px;--d:' + (forte ? .9 : .7) + 's;font-size:' + (8 + Math.random() * 8) + 'px';
    document.body.appendChild(f);
    setTimeout(() => f.remove(), 1000);
  }
  let cardAtual = null;
  addEventListener('pointermove', e => {
    mx = e.clientX; my = e.clientY;
    if(aura){ aura.classList.add('ef-on'); if(!animando){ animando = true; requestAnimationFrame(seguir); } }
    if(EFEITOS.fagulhas && Date.now() - ultimaFagulha > 70){ ultimaFagulha = Date.now(); fagulha(mx, my, false); }
    if(EFEITOS.inclinarCards){
      const card = e.target.closest && e.target.closest('.card');
      if(cardAtual && cardAtual !== card) soltar(cardAtual);
      if(card){
        cardAtual = card;
        const r = card.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        card.classList.remove('ef-solta');
        card.style.setProperty('--mx', (px * 100) + '%'); card.style.setProperty('--my', (py * 100) + '%');
        if(card.classList.contains('in-view')) card.style.transform = 'perspective(900px) rotateX(' + ((.5 - py) * 7) + 'deg) rotateY(' + ((px - .5) * 9) + 'deg) translateY(-4px)';
      }
    }
  }, {passive:true});
  function soltar(c){ c.classList.add('ef-solta'); c.style.transform = ''; if(c === cardAtual) cardAtual = null; }
  document.addEventListener('pointerleave', () => { if(aura) aura.classList.remove('ef-on'); if(cardAtual) soltar(cardAtual); });
  // explosão de fagulhas ao clicar em botões e links
  if(EFEITOS.fagulhas) addEventListener('click', e => {
    if(e.target.closest && e.target.closest('button, a, .chip')) for(let i = 0; i < 9; i++) fagulha(e.clientX, e.clientY, true);
  });
})();
