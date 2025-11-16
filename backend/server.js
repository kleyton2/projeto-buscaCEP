// server.js - Node.js puro (sem frameworks)
// Serve arquivos estáticos da raiz e fornece endpoint POST /api/save
// Para rodar: node backend/server.js
// Porta por padrão: 3000 (ou PORT env)

const http = require('http');
const fs = require('fs');
const fsPromises = fs.promises;
const path = require('path');
const url = require('url');

const PORT = process.env.PORT || 3000;
const ROOT = path.resolve(__dirname, '..'); // pasta do projeto
const DATA_DIR = path.join(ROOT, 'data');
const DATA_FILE = path.join(DATA_DIR, 'ceps.json');

// Mutex simples (in-memory) para evitar race conditions ao escrever
let writeLock = false;
const writeQueue = [];

function acquireLock(fn) {
  if (!writeLock) {
    writeLock = true;
    fn().then(() => {
      writeLock = false;
      if (writeQueue.length) {
        const next = writeQueue.shift();
        acquireLock(next);
      }
    });
  } else {
    writeQueue.push(fn);
  }
}

async function ensureDataFile() {
  try {
    await fsPromises.mkdir(DATA_DIR, { recursive: true });
    try {
      await fsPromises.access(DATA_FILE, fs.constants.F_OK);
    } catch (_) {
      await fsPromises.writeFile(DATA_FILE, '[]', 'utf8');
    }
  } catch (err) {
    console.error('Erro criando data file:', err);
    throw err;
  }
}

function sendJSON(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body, 'utf8')
  });
  res.end(body);
}

function serveStatic(req, res, pathname) {
  // Mapeia "/" => /index.html
  if (pathname === '/') pathname = '/index.html';
  // Normaliza para não permitir saída da pasta ROOT
  const safePath = path.normalize(path.join(ROOT, pathname));
  if (!safePath.startsWith(ROOT)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fsPromises.readFile(safePath)
    .then(data => {
      const ext = path.extname(safePath).toLowerCase();
      const mime = {
        '.html': 'text/html; charset=utf-8',
        '.css': 'text/css; charset=utf-8',
        '.js': 'application/javascript; charset=utf-8',
        '.json': 'application/json; charset=utf-8',
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.svg': 'image/svg+xml',
      }[ext] || 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': mime });
      res.end(data);
    })
    .catch(err => {
      if (err.code === 'ENOENT') {
        res.writeHead(404, {'Content-Type':'text/plain; charset=utf-8'});
        res.end('Not found');
      } else {
        res.writeHead(500, {'Content-Type':'text/plain; charset=utf-8'});
        res.end('Server error');
      }
    });
}

async function handleApiSave(req, res) {
  // Apenas POST
  if (req.method !== 'POST') {
    sendJSON(res, 405, { message: 'Method Not Allowed' });
    return;
  }

  // Ler body
  let body = '';
  req.on('data', chunk => { body += chunk.toString(); });
  req.on('end', async () => {
    let payload;
    try {
      payload = JSON.parse(body);
    } catch {
      sendJSON(res, 400, { message: 'JSON inválido' });
      return;
    }

    // Validar campos mínimos
    if (!payload.cep || !/^\d{8}$/.test(payload.cep)) {
      sendJSON(res, 400, { message: 'CEP inválido (esperado 8 dígitos numéricos).' });
      return;
    }

    // Garantir existência do arquivo
    try {
      await ensureDataFile();
    } catch (err) {
      sendJSON(res, 500, { message: 'Erro interno preparando armazenamento.' });
      return;
    }

    // Função que fará a leitura/escrita (executada sob lock)
    const job = async () => {
      try {
        const raw = await fsPromises.readFile(DATA_FILE, 'utf8');
        let arr;
        try { arr = JSON.parse(raw); } catch (e) { arr = []; }
        // Verificar duplicidade
        const exists = arr.some(item => String(item.cep) === String(payload.cep));
        if (exists) {
          sendJSON(res, 409, { message: 'CEP já cadastrado.' });
          return;
        }
        // Construir objeto
        const now = new Date().toISOString();
        const obj = {
          cep: String(payload.cep),
          endereco: payload.endereco || '',
          bairro: payload.bairro || '',
          cidade: payload.cidade || '',
          estado: payload.estado || '',
          pais: payload.pais || 'Brasil',
          dataHora: now
        };
        arr.push(obj);
        // Escrever de forma atômica: escrever em tmp e renomear
        const tmpFile = DATA_FILE + '.tmp';
        await fsPromises.writeFile(tmpFile, JSON.stringify(arr, null, 2), 'utf8');
        await fsPromises.rename(tmpFile, DATA_FILE);
        sendJSON(res, 201, { message: 'Salvo com sucesso.' });
      } catch (err) {
        console.error('Erro salvando:', err);
        try { sendJSON(res, 500, { message: 'Erro interno ao salvar.' }); } catch {}
      }
    };

    // Enfileira ou executa imediatamente
    acquireLock(job);
  });
}

const server = http.createServer((req, res) => {
  const parsed = url.parse(req.url, true);
  const pathname = parsed.pathname;

  // Roteamento simples
  if (pathname === '/api/save') {
    handleApiSave(req, res);
    return;
  }

  // Servir arquivos estáticos
  serveStatic(req, res, pathname);
});

server.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
  console.log(`Servindo a partir de: ${ROOT}`);
});
