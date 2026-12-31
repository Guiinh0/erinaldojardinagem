(() => {
  const $ = i => document.getElementById(i);
  const P = [['Manhã', 'manhã'], ['Tarde', 'tarde']];
  const DS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const br = d => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;

  let pin = sessionStorage.getItem('erinaldo_pin') || '';
  let dados = { ocupados: {}, pedidos: [] };
  let sem = 0;
  let toastTimer;
  let fila = Promise.resolve();

  function enfileirar(fn) {
    fila = fila.then(fn, fn);
    return fila;
  }

  function avisar(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('visivel');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('visivel'), 2400);
  }

  async function api(method, body) {
    const opts = {
      method,
      headers: { Authorization: `Bearer ${pin}` }
    };
    if (body) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    const url = method === 'GET' ? '/api/agenda?admin=1' : '/api/agenda';
    const res = await fetch(url, opts);
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.erro || `Erro ${res.status}`);
    return json;
  }

  function dias() {
    const out = [], d = new Date();
    d.setHours(12, 0, 0, 0);
    while (out.length < (sem + 1) * 6) {
      d.setDate(d.getDate() + 1);
      if (d.getDay()) out.push(new Date(d));
    }
    return out.slice(-6);
  }

  function renderResumo() {
    const pendentes = dados.pedidos.filter(p => p.status === 'pendente').length;
    const confirmados = dados.pedidos.filter(p => p.status === 'confirmado').length;
    const bloqueados = Object.keys(dados.ocupados).length;
    $('badge-pendentes').textContent = pendentes;
    $('resumo').innerHTML = `
      <div class="stat"><small>Pedidos pendentes</small><strong>${pendentes}</strong></div>
      <div class="stat"><small>Confirmados</small><strong>${confirmados}</strong></div>
      <div class="stat"><small>Horários bloqueados</small><strong>${bloqueados}</strong></div>
    `;
  }

  function renderTabela() {
    const ds = dias();
    $('intervalo').textContent = `${br(ds[0])} a ${br(ds[5])}`;
    $('ant').disabled = sem === 0;
    $('prox').disabled = sem >= 5;
    $('cab').innerHTML = '<tr><th>Período</th>' + ds.map(d => `<th>${DS[d.getDay()]}<small>${br(d)}</small></th>`).join('') + '</tr>';
    $('corpo').innerHTML = '';

    P.forEach(([nome, v]) => {
      const tr = document.createElement('tr');
      const th = document.createElement('th');
      th.textContent = nome;
      tr.appendChild(th);

      ds.forEach(d => {
        const td = document.createElement('td');
        const chave = `${iso(d)}_${v}`;
        const info = dados.ocupados[chave];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = info ? 'ocupado' : 'livre';
        btn.innerHTML = info
          ? `<strong>Ocupado</strong><small title="${info.motivo || ''}">${info.motivo || 'Bloqueado'}</small>`
          : `<strong>Livre</strong><small>Toque p/ travar</small>`;

        btn.onclick = () => {
          btn.disabled = true;
          enfileirar(async () => {
            try {
              dados = await api('POST', { acao: 'alternar_horario', chave });
              render();
              avisar(dados.ocupados[chave] ? 'Horário marcado como ocupado' : 'Horário liberado');
            } catch (e) {
              avisar(e.message);
              btn.disabled = false;
            }
          });
        };

        td.appendChild(btn);
        tr.appendChild(td);
      });

      $('corpo').appendChild(tr);
    });
  }

  function formatarData(isoStr) {
    if (!isoStr || !isoStr.includes('-')) return isoStr || '-';
    const [a, m, d] = isoStr.split('-');
    return `${DS[new Date(+a, m - 1, +d).getDay()]}, ${d}/${m}/${a}`;
  }

  function renderPedidos() {
    const box = $('lista-pedidos');
    if (!dados.pedidos.length) {
      box.innerHTML = '<p class="vazio">Nenhum pedido recebido ainda. Quando um cliente enviar pelo site, ele aparecerá aqui.</p>';
      return;
    }

    box.innerHTML = '';
    dados.pedidos.forEach(p => {
      const art = document.createElement('article');
      art.className = 'pedido';
      art.innerHTML = `
        <div class="pedido-topo">
          <h3>${p.nome} — ${p.bairro}</h3>
          <span class="status ${p.status}">${p.status}</span>
        </div>
        <div class="pedido-meta">
          <div><strong>Data:</strong> ${formatarData(p.dia)} (${p.per})</div>
          <div><strong>Serviços:</strong> ${(p.servicos || []).join(', ')}</div>
          ${p.obs ? `<div><strong>Detalhes:</strong> ${p.obs}</div>` : ''}
        </div>
      `;

      const acoes = document.createElement('div');
      acoes.className = 'pedido-acoes';

      if (p.status !== 'confirmado') {
        const bOk = document.createElement('button');
        bOk.type = 'button';
        bOk.className = 'ok';
        bOk.textContent = 'Confirmar e travar horário';
        bOk.onclick = () => atualizarPedido(p.id, 'confirmado', 'Pedido confirmado e horário bloqueado!');
        acoes.appendChild(bOk);
      }

      if (p.status !== 'cancelado') {
        const bCan = document.createElement('button');
        bCan.type = 'button';
        bCan.textContent = 'Cancelar e liberar horário';
        bCan.onclick = () => atualizarPedido(p.id, 'cancelado', 'Pedido cancelado e horário liberado.');
        acoes.appendChild(bCan);
      }

      const bRem = document.createElement('button');
      bRem.type = 'button';
      bRem.className = 'perigo';
      bRem.textContent = 'Excluir';
      bRem.onclick = async () => {
        try {
          dados = await api('POST', { acao: 'remover_pedido', id: p.id });
          render();
          avisar('Pedido removido');
        } catch (e) {
          avisar(e.message);
        }
      };
      acoes.appendChild(bRem);

      art.appendChild(acoes);
      box.appendChild(art);
    });
  }

  async function atualizarPedido(id, status, msg) {
    try {
      dados = await api('POST', { acao: 'atualizar_pedido', id, status });
      render();
      avisar(msg);
    } catch (e) {
      avisar(e.message);
    }
  }

  function render() {
    renderResumo();
    renderTabela();
    renderPedidos();
  }

  async function carregar() {
    dados = await api('GET');
    $('tela-login').hidden = true;
    $('tela-painel').hidden = false;
    $('btn-sair').hidden = false;
    render();
  }

  $('form-login').onsubmit = async e => {
    e.preventDefault();
    $('login-erro').textContent = '';
    pin = $('pin').value.trim();
    try {
      await carregar();
      sessionStorage.setItem('erinaldo_pin', pin);
      $('pin').value = '';
    } catch (err) {
      $('login-erro').textContent = err.message === 'Failed to fetch'
        ? 'Abra o painel pelo servidor (http://localhost:3000/admin.html ou na Vercel).'
        : err.message;
    }
  };

  $('btn-sair').onclick = () => {
    sessionStorage.removeItem('erinaldo_pin');
    pin = '';
    $('tela-painel').hidden = true;
    $('btn-sair').hidden = true;
    $('tela-login').hidden = false;
  };

  $('btn-atualizar').onclick = async () => {
    try {
      await carregar();
      avisar('Agenda atualizada');
    } catch (e) {
      avisar(e.message);
    }
  };

  $('ant').onclick = () => { sem--; renderTabela(); };
  $('prox').onclick = () => { sem++; renderTabela(); };

  document.querySelectorAll('.abas [role="tab"]').forEach(aba => {
    aba.onclick = () => {
      const qual = aba.dataset.aba;
      document.querySelectorAll('.abas [role="tab"]').forEach(b => b.setAttribute('aria-selected', String(b === aba)));
      $('aba-calendario').hidden = qual !== 'calendario';
      $('aba-pedidos').hidden = qual !== 'pedidos';
    };
  });

  if (pin) {
    carregar().catch(() => {
      sessionStorage.removeItem('erinaldo_pin');
      pin = '';
    });
  }
})();
