// script.js — Vanilla JS (AJAX com fetch)
// Regras: buscar ViaCEP, preencher campos, enviar ao backend (/api/save)

const buscarBtn = document.getElementById('buscar-btn');
const enviarBtn = document.getElementById('enviar-btn');
const limparBtn = document.getElementById('limpar-btn');
const cepInput = document.getElementById('cep');
const alertaArea = document.getElementById('alert-area');
const enderecoArea = document.getElementById('endereco-area');
const loadingIndicator = document.getElementById('loading-indicator');

const logradouroInput = document.getElementById('logradouro');
const bairroInput = document.getElementById('bairro');
const cidadeInput = document.getElementById('cidade');
const estadoInput = document.getElementById('estado');
const paisInput = document.getElementById('pais');

function showMessage(type, text, timeout = 5000) {
  alertaArea.innerHTML = `
    <div class="alert alert-${type} alert-dismissible fade show" role="alert">
      ${text}
      <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
    </div>
  `;
  if (timeout) {
    setTimeout(() => {
      const current = alertaArea.querySelector('.alert');
      if (current) current.classList.remove('show');
    }, timeout);
  }
}

function setLoading(on=true) {
  loadingIndicator.style.display = on ? 'flex' : 'none';
  buscarBtn.disabled = on;
  enviarBtn.disabled = on;
  limparBtn.disabled = on;
  cepInput.disabled = on;
}

function normalizeCep(s) {
  return (s || '').replace(/\D/g,'');
}

function validarCepFormat(cep) {
  return /^[0-9]{8}$/.test(cep);
}

function mostrarCamposEndereco(visible=true) {
  enderecoArea.style.display = visible ? 'block' : 'none';
}

// Ação: Buscar
buscarBtn.addEventListener('click', async () => {
  const raw = normalizeCep(cepInput.value);
  if (!validarCepFormat(raw)) {
    showMessage('warning', 'Por favor digite um CEP válido com 8 dígitos (apenas números).');
    return;
  }

  // visual
  setLoading(true);
  mostrarCamposEndereco(false);

  try {
    const resp = await fetch(`https://viacep.com.br/ws/${raw}/json/`);
    if (!resp.ok) throw new Error('Erro na consulta ViaCEP.');
    const data = await resp.json();

    if (data.erro) {
      showMessage('danger', 'CEP não encontrado na base do ViaCEP.');
      setLoading(false);
      return;
    }

    // Preenchendo campos
    logradouroInput.value = data.logradouro || '';
    bairroInput.value = data.bairro || '';
    cidadeInput.value = data.localidade || '';
    estadoInput.value = data.uf || '';
    paisInput.value = 'Brasil';

    mostrarCamposEndereco(true);
    showMessage('success', 'Endereço encontrado. Revise os dados e clique em Enviar.');
  } catch (err) {
    console.error(err);
    showMessage('danger', 'Erro ao consultar o ViaCEP. Verifique a conexão e tente novamente.');
  } finally {
    setLoading(false);
  }
});

// Ação: Enviar para backend
enviarBtn.addEventListener('click', async () => {
  const cep = normalizeCep(cepInput.value);
  if (!validarCepFormat(cep)) {
    showMessage('warning', 'CEP inválido.');
    return;
  }

  const payload = {
    cep,
    endereco: logradouroInput.value || '',
    bairro: bairroInput.value || '',
    cidade: cidadeInput.value || '',
    estado: estadoInput.value || '',
    pais: paisInput.value || 'Brasil'
  };

  setLoading(true);
  try {
    const resp = await fetch('/api/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const result = await resp.json().catch(()=>({}));

    if (resp.status === 201) {
      showMessage('success', 'Endereço salvo com sucesso!');
      // opcional: esconder campos e limpar CEP
      // limparCampos();
    } else if (resp.status === 409) {
      showMessage('info', result.message || 'CEP já cadastrado.');
    } else {
      showMessage('danger', result.message || 'Erro ao salvar. Tente novamente.');
    }

  } catch (err) {
    console.error(err);
    showMessage('danger', 'Erro na comunicação com o servidor.');
  } finally {
    setLoading(false);
  }
});

// Ação: Limpar
limparBtn.addEventListener('click', () => {
  cepInput.value = '';
  logradouroInput.value = '';
  bairroInput.value = '';
  cidadeInput.value = '';
  estadoInput.value = '';
  paisInput.value = 'Brasil';
  mostrarCamposEndereco(false);
  alertaArea.innerHTML = '';
  cepInput.focus();
});

// Permitir pressionar Enter no campo CEP
cepInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    buscarBtn.click();
  }
});
