(() => {
  const { ZAP, SERVICOS: S, $, el } = window.Erinaldo;

  const st = { serv: [], dia: '', per: '', sem: 0, nome: '', bairro: '', obs: '' };
  let ocupados = new Set();
  let toastTimer;

  async function carregarOcupados() {
    if (location.protocol === 'file:') return;
    try {
      const res = await fetch('/api/agenda', { cache: 'no-store' });
      if (!res.ok) return;
      const json = await res.json();
      ocupados = new Set(Array.isArray(json.ocupados) ? json.ocupados : []);
      if (st.dia && ocupados.has(`${st.dia}_${st.per}`)) {
        st.dia = '';
        st.per = '';
      }
      sync();
    } catch {
      /* segue normalmente se estiver sem backend */
    }
  }

  function avisar(textoToast) {
    const t = $('toast');
    if (!t) return;
    t.textContent = textoToast;
    t.classList.add('visivel');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('visivel'), 2600);
  }

  /* Menu mobile */
  const menuBtn = $('menu-btn');
  const menuNav = $('menu-nav');
  if (menuBtn && menuNav) {
    const fecharMenu = () => {
      menuNav.classList.remove('aberto');
      menuBtn.setAttribute('aria-expanded', 'false');
      menuBtn.setAttribute('aria-label', 'Abrir menu');
    };
    menuBtn.onclick = () => {
      const abriu = menuNav.classList.toggle('aberto');
      menuBtn.setAttribute('aria-expanded', String(abriu));
      menuBtn.setAttribute('aria-label', abriu ? 'Fechar menu' : 'Abrir menu');
    };
    menuNav.querySelectorAll('a').forEach(a => a.onclick = fecharMenu);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') fecharMenu(); });
  }

  /* Abas da seção de prevenção */
  const prevAbas = [...document.querySelectorAll('.prev-abas [role="tab"]')];
  const prevPaineis = [...document.querySelectorAll('.prev-painel')];
  let abaAtiva = 'piscina';

  prevAbas.forEach(aba => {
    aba.onclick = () => {
      abaAtiva = aba.dataset.tab;
      prevAbas.forEach(b => b.setAttribute('aria-selected', String(b === aba)));
      prevPaineis.forEach(p => p.hidden = p.id !== `painel-${abaAtiva}`);
    };
  });

  if ($('prev-cta')) {
    $('prev-cta').onclick = () => {
      const servico = abaAtiva === 'piscina' ? 'Limpeza de piscina' : 'Manutenção mensal';
      if (!st.serv.includes(servico)) st.serv.push(servico);
      sync();
      $('agenda').scrollIntoView();
      avisar(`${servico} adicionado ao seu pedido`);
    };
  }

  S.forEach(([id, nome, desc]) => {
    const b = el('button', $('modos'), { type: 'button', textContent: nome });
    b.dataset.id = id;
    b.setAttribute('aria-pressed', 'false');
    b.onclick = () => window.Erinaldo.mostrar(id);

    const d = el('div', $('lista'), { className: 'item' });
    el('div', d, { className: 'mini', innerHTML: `<img id="mini-${id}" alt="">` });
    el('h3', d, { textContent: nome });
    el('p', d, { textContent: desc });
    el('button', d, { type: 'button', textContent: 'Agendar este' }).onclick = () => {
      if (!st.serv.includes(nome)) st.serv.push(nome);
      sync();
      $('agenda').scrollIntoView();
      avisar(`${nome} adicionado ao seu pedido`);
    };

    const l = el('label', $('chips'));
    const c = el('input', l, { type: 'checkbox', value: nome });
    el('span', l, { textContent: nome });
    c.onchange = () => {
      st.serv = [...document.querySelectorAll('#chips input:checked')].map(x => x.value);
      sync();
    };
  });

  const P = [['Manhã', 'manhã'], ['Tarde', 'tarde']];
  const DS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const br = d => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;

  function dias() {
    const out = [], d = new Date();
    d.setHours(12, 0, 0, 0);
    while (out.length < (st.sem + 1) * 6) {
      d.setDate(d.getDate() + 1);
      if (d.getDay()) out.push(new Date(d));
    }
    return out.slice(-6);
  }

  function tabela() {
    const ds = dias();
    $('intervalo').textContent = `${br(ds[0])} a ${br(ds[5])}`;
    $('ant').disabled = st.sem === 0;
    $('prox').disabled = st.sem >= 5;
    $('cab').innerHTML = '<tr><th scope="col">Período</th>' + ds.map(d => `<th scope="col">${DS[d.getDay()]}<small>${br(d)}</small></th>`).join('') + '</tr>';
    $('corpo').innerHTML = '';

    P.forEach(([nome, v]) => {
      const tr = el('tr', $('corpo'));
      el('th', tr, { textContent: nome, scope: 'row' });
      ds.forEach(d => {
        const k = iso(d), chave = `${k}_${v}`, occ = ocupados.has(chave), sel = !occ && st.dia === k && st.per === v;
        const b = el('button', el('td', tr), {
          type: 'button',
          textContent: occ ? 'Ocupado' : (sel ? 'Escolhido' : 'Escolher'),
          disabled: occ
        });
        if (occ) b.className = 'ocupado';
        b.setAttribute('aria-pressed', sel);
        b.setAttribute('aria-label', `${DS[d.getDay()]} ${br(d)}, ${v}${occ ? ' (ocupado)' : ''}`);
        b.onclick = () => {
          if (occ) return;
          st.dia = k;
          st.per = v;
          const i = [...$('corpo').querySelectorAll('button')].indexOf(b);
          sync();
          $('corpo').querySelectorAll('button')[i].focus();
          avisar(`Selecionado: ${DS[d.getDay()]}, ${br(d)} (${v})`);
        };
      });
    });
  }

  function mensagem() {
    const [a, m, d] = st.dia.split('-');
    return [
      'Olá, Erinaldo! Quero agendar um serviço.',
      '',
      `Serviços: ${st.serv.join(', ') || '(escolher)'}`,
      `Data: ${st.dia ? `${DS[new Date(+a, m - 1, +d).getDay()]}, ${d}/${m}/${a}, período da ${st.per}` : '(escolher)'}`,
      `Nome: ${st.nome.trim() || '(informar)'}`,
      `Bairro: ${st.bairro.trim() || '(informar)'}`,
      ...(st.obs.trim() ? [`Detalhes: ${st.obs.trim()}`] : [])
    ].join('\n');
  }

  const faltas = () => [
    [!st.serv.length, 'um serviço'],
    [!st.dia, 'o dia e período'],
    [!st.nome.trim(), 'seu nome'],
    [!st.bairro.trim(), 'o bairro']
  ].filter(x => x[0]).map(x => x[1]);

  function sync() {
    document.querySelectorAll('#chips input').forEach(c => c.checked = st.serv.includes(c.value));
    tabela();
    texto();
  }

  function texto() {
    const m = mensagem();
    $('previa').textContent = m;
    $('enviar').href = `https://wa.me/${ZAP}?text=${encodeURIComponent(m)}`;
    $('aviso').textContent = '';
  }

  ['nome', 'obs'].forEach(i => $(i).oninput = e => {
    st[i] = e.target.value;
    texto();
  });

  document.querySelectorAll('#bairros-opcoes input[name="bairro"]').forEach(r => {
    r.onchange = () => {
      st.bairro = r.value;
      texto();
    };
  });

  $('ficha').onsubmit = e => {
    e.preventDefault();
    $('enviar').click();
  };

  $('enviar').onclick = e => {
    const f = faltas();
    if (f.length) {
      e.preventDefault();
      $('aviso').textContent = 'Falta informar: ' + f.join(', ') + '.';
      return;
    }
    if (location.protocol !== 'file:') {
      fetch('/api/agenda', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({
          acao: 'pedido',
          nome: st.nome.trim(),
          bairro: st.bairro.trim(),
          servicos: st.serv,
          dia: st.dia,
          per: st.per,
          obs: st.obs.trim()
        })
      }).catch(() => {});
    }
  };

  $('copiar').onclick = async () => {
    try {
      await navigator.clipboard.writeText(mensagem());
      $('copiar').textContent = 'Mensagem copiada';
      avisar('Mensagem copiada! Agora é só colar no WhatsApp.');
    } catch {
      $('copiar').textContent = 'Selecione o texto acima para copiar';
    }
  };

  $('ant').onclick = () => { st.sem--; tabela(); };
  $('prox').onclick = () => { st.sem++; tabela(); };
  const zapUrl = `https://wa.me/${ZAP}?text=${encodeURIComponent('Olá, Erinaldo! Vim pelo site.')}`;
  $('zap').href = zapUrl;
  if ($('zap-float')) $('zap-float').href = zapUrl;

  function iniciar(d) {
    Object.assign(st, d);
    ['nome', 'obs'].forEach(i => $(i).value = st[i]);
    document.querySelectorAll('#bairros-opcoes input[name="bairro"]').forEach(r => {
      r.checked = r.value === st.bairro;
    });
    if (st.dia && st.dia <= iso(new Date())) {
      st.dia = '';
      st.per = '';
    }
    sync();
  }

  window.claude?.hot?.snapshot(() => st);
  window.claude?.hot?.ready ? window.claude.hot.ready(iniciar) : iniciar(window.claude?.hot?.data ?? {});
  carregarOcupados();
})();
