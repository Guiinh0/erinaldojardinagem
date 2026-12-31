const fs = require('fs');
const path = require('path');

const LOCAL_FILE = path.join(process.cwd(), 'dados', 'agenda.json');
const BLOB_PATH = 'erinaldo-agenda.json';
const DEFAULT_DATA = { ocupados: {}, pedidos: [] };

function getAdminPin() {
  return process.env.ADMIN_PIN || 'erinaldo2026';
}

function isAuth(req) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  return token && token === getAdminPin();
}

async function lerDados() {
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    try {
      const { get } = require('@vercel/blob');
      const result = await get(BLOB_PATH, { access: 'private', useCache: false });
      if (!result || result.statusCode !== 200 || !result.stream) return structuredClone(DEFAULT_DATA);
      const json = await new Response(result.stream).json();
      return {
        ocupados: json.ocupados && typeof json.ocupados === 'object' ? json.ocupados : {},
        pedidos: Array.isArray(json.pedidos) ? json.pedidos : []
      };
    } catch {
      return structuredClone(DEFAULT_DATA);
    }
  }

  try {
    if (!fs.existsSync(LOCAL_FILE)) return structuredClone(DEFAULT_DATA);
    const json = JSON.parse(fs.readFileSync(LOCAL_FILE, 'utf8'));
    return {
      ocupados: json.ocupados && typeof json.ocupados === 'object' ? json.ocupados : {},
      pedidos: Array.isArray(json.pedidos) ? json.pedidos : []
    };
  } catch {
    return structuredClone(DEFAULT_DATA);
  }
}

async function salvarDados(dados) {
  const payload = JSON.stringify(dados, null, 2);

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { put } = require('@vercel/blob');
    await put(BLOB_PATH, payload, {
      access: 'private',
      addRandomSuffix: false,
      allowOverwrite: true,
      cacheControlMaxAge: 0,
      contentType: 'application/json'
    });
    return;
  }

  if (process.env.VERCEL) {
    throw new Error('BLOB_READ_WRITE_TOKEN não encontrado nas Environment Variables da Vercel.');
  }

  fs.mkdirSync(path.dirname(LOCAL_FILE), { recursive: true });
  fs.writeFileSync(LOCAL_FILE, payload, 'utf8');
}

function lerBody(req) {
  if (req.body && typeof req.body === 'object') return Promise.resolve(req.body);
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => {
      raw += chunk;
      if (raw.length > 100_000) reject(new Error('Payload muito grande'));
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', reject);
  });
}

function responder(res, status, obj) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
}

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }

  try {
    if (req.method === 'GET') {
      const dados = await lerDados();
      const admin = isAuth(req);
      if (req.url && req.url.includes('admin=1')) {
        if (!admin) return responder(res, 401, { erro: 'Senha incorreta' });
        return responder(res, 200, dados);
      }
      /* rota pública: devolve apenas as chaves ocupadas (sem expor dados pessoais de clientes) */
      return responder(res, 200, { ocupados: Object.keys(dados.ocupados) });
    }

    if (req.method === 'POST') {
      const body = await lerBody(req);
      const acao = String(body.acao || '');

      /* cliente enviando pedido pelo site (não bloqueia horário até o Erinaldo confirmar) */
      if (acao === 'pedido') {
        const nome = String(body.nome || '').trim().slice(0, 80);
        const bairro = String(body.bairro || '').trim().slice(0, 50);
        const dia = String(body.dia || '').trim();
        const per = String(body.per || '').trim();
        const obs = String(body.obs || '').trim().slice(0, 400);
        const servicos = Array.isArray(body.servicos)
          ? body.servicos.map(s => String(s).trim().slice(0, 50)).filter(Boolean).slice(0, 10)
          : [];

        if (!nome || !bairro || !/^\d{4}-\d{2}-\d{2}$/.test(dia) || !['manhã', 'tarde'].includes(per) || !servicos.length) {
          return responder(res, 400, { erro: 'Dados do pedido incompletos' });
        }

        const dados = await lerDados();
        const pedido = {
          id: 'p_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          criadoEm: new Date().toISOString(),
          nome,
          bairro,
          servicos,
          dia,
          per,
          obs,
          status: 'pendente'
        };
        dados.pedidos.unshift(pedido);
        dados.pedidos = dados.pedidos.slice(0, 200);
        await salvarDados(dados);
        return responder(res, 201, { ok: true, id: pedido.id });
      }

      /* ações administrativas (exigem senha) */
      if (!isAuth(req)) return responder(res, 401, { erro: 'Não autorizado' });

      const dados = await lerDados();

      if (acao === 'alternar_horario') {
        const chave = String(body.chave || '');
        if (!/^\d{4}-\d{2}-\d{2}_(manhã|tarde)$/.test(chave)) {
          return responder(res, 400, { erro: 'Horário inválido' });
        }
        if (dados.ocupados[chave]) {
          delete dados.ocupados[chave];
        } else {
          dados.ocupados[chave] = {
            motivo: String(body.motivo || 'Bloqueado manualmente').slice(0, 80),
            atualizadoEm: new Date().toISOString()
          };
        }
        await salvarDados(dados);
        return responder(res, 200, dados);
      }

      if (acao === 'atualizar_pedido') {
        const id = String(body.id || '');
        const status = String(body.status || '');
        const pedido = dados.pedidos.find(p => p.id === id);
        if (!pedido) return responder(res, 404, { erro: 'Pedido não encontrado' });
        if (!['pendente', 'confirmado', 'cancelado'].includes(status)) {
          return responder(res, 400, { erro: 'Status inválido' });
        }

        pedido.status = status;
        const chave = `${pedido.dia}_${pedido.per}`;
        if (status === 'confirmado') {
          dados.ocupados[chave] = {
            motivo: `${pedido.nome} (${pedido.bairro})`,
            pedidoId: pedido.id,
            atualizadoEm: new Date().toISOString()
          };
        } else if (dados.ocupados[chave]?.pedidoId === pedido.id) {
          delete dados.ocupados[chave];
        }

        await salvarDados(dados);
        return responder(res, 200, dados);
      }

      if (acao === 'remover_pedido') {
        const id = String(body.id || '');
        const pedido = dados.pedidos.find(p => p.id === id);
        if (pedido) {
          const chave = `${pedido.dia}_${pedido.per}`;
          if (dados.ocupados[chave]?.pedidoId === pedido.id) delete dados.ocupados[chave];
          dados.pedidos = dados.pedidos.filter(p => p.id !== id);
          await salvarDados(dados);
        }
        return responder(res, 200, dados);
      }

      return responder(res, 400, { erro: 'Ação desconhecida' });
    }

    return responder(res, 405, { erro: 'Método não permitido' });
  } catch (err) {
    return responder(res, 500, { erro: err.message || 'Erro interno' });
  }
};
