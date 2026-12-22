/* Arkenesi · Proteção dos apps vendáveis
   Modo demo: selo de demonstração e dados apagados a cada nova sessão.
   Modo cliente: o app só abre com código de ativação assinado pela Arkenesi. */
(function () {
  'use strict';
  var LIC_APP = 'catalogo';
  var LIC_NOME = 'Cardápio Digital';
  var LIC_MODO = 'demo'; // a cópia entregue ao cliente é gerada com 'cliente'
  var LIC_CHAVES = ["arkenesi_catalogo_v1","arkenesi_catalogo_loja_v1"];
  var LIC_PUB = { kty: 'EC', crv: 'P-256', x: 'ScMhpTMd3Wydvt8-CwWz1bIXiqaJ1cPNQbj0mDNf4dk', y: 'ZKxaImNVoQf5Y-PwQbzrT4pTSuDh5FQ8ECBWElbbaOI' };
  var LIC_KEY = 'arkenesi_licenca_' + LIC_APP;

  function estilo() {
    if (document.getElementById('lic-estilo')) return;
    var s = document.createElement('style');
    s.id = 'lic-estilo';
    s.textContent =
      '.lic-demo-barra{background:#14101f;color:#e3b959;font:600 12px/1.5 Manrope,system-ui,sans-serif;text-align:center;padding:6px 12px;letter-spacing:.02em}' +
      '.lic-demo-nota{font-size:13px;color:var(--muted,#8a90a6);margin:0 2px 12px}' +
      '.lic-licenciado{font-size:13px;color:var(--muted,#8a90a6);margin:0 2px 12px}' +
      '.lic-licenciado strong{color:var(--texto,#e8eaf2)}' +
      '.lic-trava{position:fixed;inset:0;z-index:9999;background:#0a0c14;display:flex;align-items:center;justify-content:center;padding:20px;overflow:auto}' +
      '.lic-card{background:#12172a;border:1px solid #232a45;border-radius:18px;padding:26px 22px;max-width:380px;width:100%;color:#e8eaf2;font-family:Manrope,system-ui,sans-serif;box-shadow:0 24px 60px rgba(0,0,0,.5)}' +
      '.lic-marca{font-size:12px;font-weight:700;letter-spacing:.22em;color:#e3b959;text-transform:uppercase}' +
      '.lic-card h1{font-size:21px;margin:10px 0 6px;font-weight:700}' +
      '.lic-card p{font-size:14px;line-height:1.55;color:#aab0c4;margin:0 0 14px}' +
      '.lic-card textarea{width:100%;box-sizing:border-box;background:#0a0c14;border:1px solid #2b3352;border-radius:12px;color:#fff;padding:12px;font:13px/1.5 ui-monospace,Menlo,monospace;resize:vertical;min-height:76px}' +
      '.lic-card textarea:focus{outline:2px solid #e3b959;outline-offset:1px}' +
      '.lic-btn{width:100%;margin-top:12px;background:#e3b959;color:#171106;border:0;border-radius:12px;padding:14px;font:700 15px Manrope,system-ui,sans-serif;cursor:pointer}' +
      '.lic-erro{display:none;margin-top:12px;background:rgba(224,82,82,.12);border:1px solid rgba(224,82,82,.45);color:#ff9c9c;border-radius:10px;padding:10px 12px;font-size:13px;line-height:1.45}' +
      '.lic-rodape{margin-top:16px;font-size:12.5px;color:#7d84a0;line-height:1.5}';
    document.head.appendChild(s);
  }

  function b64urlParaBytes(txt) {
    var s = String(txt).replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var bin = atob(s);
    var b = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
    return b;
  }

  function verificarCodigo(bruto) {
    var codigo = String(bruto || '').replace(/\s+/g, '');
    var partes = codigo.split('.');
    if (partes.length !== 2 || !window.crypto || !crypto.subtle) return Promise.resolve(null);
    var payloadBytes, sigBytes, payload;
    try {
      payloadBytes = b64urlParaBytes(partes[0]);
      sigBytes = b64urlParaBytes(partes[1]);
      payload = JSON.parse(new TextDecoder().decode(payloadBytes));
    } catch (e) { return Promise.resolve(null); }
    if (!payload || payload.a !== LIC_APP) return Promise.resolve(null);
    return crypto.subtle.importKey('jwk', LIC_PUB, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'])
      .then(function (chave) {
        return crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, chave, sigBytes, payloadBytes);
      })
      .then(function (ok) { return ok ? payload : null; })
      .catch(function () { return null; });
  }

  function linhaNosAjustes(html, classe) {
    var v = document.getElementById('view-ajustes');
    if (!v || v.querySelector('.' + classe)) return;
    var p = document.createElement('p');
    p.className = classe;
    p.innerHTML = html;
    v.insertBefore(p, v.firstChild);
  }

  if (LIC_MODO === 'demo') {
    try {
      if (!sessionStorage.getItem('arkDemoSessao')) {
        for (var i = 0; i < LIC_CHAVES.length; i++) localStorage.removeItem(LIC_CHAVES[i]);
        sessionStorage.setItem('arkDemoSessao', '1');
      }
    } catch (e) { /* sem armazenamento: a demonstração segue com os dados de exemplo */ }
    document.addEventListener('DOMContentLoaded', function () {
      estilo();
      var barra = document.createElement('div');
      barra.className = 'lic-demo-barra';
      barra.textContent = 'Versão de demonstração · os dados são apagados ao fechar';
      document.body.insertBefore(barra, document.body.firstChild);
      linhaNosAjustes('Você está na <strong>versão de demonstração</strong>. Os dados são apagados ao fechar o app.', 'lic-demo-nota');
    });
    return;
  }

  /* Modo cliente: trava de ativação */
  estilo();
  var trava = document.createElement('div');
  trava.className = 'lic-trava';
  trava.innerHTML =
    '<div class="lic-card">' +
    '<div class="lic-marca">Arkenesi</div>' +
    '<h1>Ative o seu ' + LIC_NOME + '</h1>' +
    '<p>Digite o código de ativação que você recebeu após a compra. Ele fica salvo neste aparelho e o app funciona sem internet.</p>' +
    '<textarea id="licCodigo" placeholder="Cole aqui o seu código de ativação" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>' +
    '<button class="lic-btn" id="licAtivar" type="button">Ativar</button>' +
    '<div class="lic-erro" id="licErro">Código não reconhecido. Confira se você copiou o código completo, exatamente como recebeu, e se ele é deste aplicativo.</div>' +
    '<div class="lic-rodape">Não encontrou o seu código? Ele está na sua Área do Cliente em arkenesi.com, junto do seu aplicativo.</div>' +
    '</div>';
  document.body.appendChild(trava);
  document.body.style.overflow = 'hidden';

  function liberar(payload) {
    trava.remove();
    document.body.style.overflow = '';
    if (payload && payload.c) {
      linhaNosAjustes('Licenciado para <strong></strong>', 'lic-licenciado');
      var forte = document.querySelector('.lic-licenciado strong');
      if (forte) forte.textContent = payload.c;
    }
  }

  var salvo = null;
  try { salvo = localStorage.getItem(LIC_KEY); } catch (e) { }
  verificarCodigo(salvo || '').then(function (payload) {
    if (payload) { liberar(payload); return; }
    var btn = document.getElementById('licAtivar');
    var campo = document.getElementById('licCodigo');
    var erro = document.getElementById('licErro');
    btn.addEventListener('click', function () {
      erro.style.display = 'none';
      btn.textContent = 'Conferindo...';
      btn.disabled = true;
      verificarCodigo(campo.value).then(function (p) {
        btn.textContent = 'Ativar';
        btn.disabled = false;
        if (!p) { erro.style.display = 'block'; return; }
        try { localStorage.setItem(LIC_KEY, String(campo.value).replace(/\s+/g, '')); } catch (e) { }
        liberar(p);
      });
    });
  });
})();
