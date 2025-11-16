# Prova Emsoft — Cadastro de CEP (Node.js)

## Visão geral
Aplicação web simples para consultar CEP (ViaCEP) e salvar endereços em `data/ceps.json`. Desenvolvida com HTML5, Bootstrap 5, CSS3, JavaScript e backend em Node.js (sem frameworks).

## Requisitos
- Node.js (versão 14+ recomendada)
- Sistema operacional com terminal

## Estrutura
projeto/
├── index.html
├── style.css
├── script.js
├── backend/
│ └── server.js
└── data/
└── ceps.json
## Como executar
1. Abra um terminal na pasta `projeto` (a pasta que contém `index.html` e a pasta `backend`).
2. Rode:
```bash
node backend/server.js
Abra no navegador: http://localhost:3000

Como funciona

Digite um CEP (apenas números, 8 dígitos) e clique em Buscar.
