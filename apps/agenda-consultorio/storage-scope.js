/* Arkenesi • armazenamento por instalação. Não é uma barreira de
   autorização: a identidade do diretório separa dados locais acidentalmente
   compartilhados pelo mesmo domínio. Nunca migra/apaga chaves legadas. */
(function () {
  'use strict';
  const script = new URL(document.currentScript.src, window.location.href);
  const scope = new URL('./', script);
  if (scope.origin !== window.location.origin || !new URL(window.location.href).pathname.startsWith(scope.pathname)) {
    throw new Error('Escopo de instalação inválido');
  }
  const prefix = 'arkenesi:instance:v1:' + encodeURIComponent(scope.pathname) + ':';
  const key = name => prefix + String(name);
  const wrap = kind => Object.freeze({
    getItem(name) { return window[kind].getItem(key(name)); },
    setItem(name, value) { window[kind].setItem(key(name), value); },
    removeItem(name) { window[kind].removeItem(key(name)); },
  });
  // Só a vitrine /apps/<produto>/ recebe exemplos. Cópias /c/<id>/ e
  // qualquer outro contexto partem limpas; este marcador não autoriza acesso.
  const isDemo = /^\/apps\/[a-z0-9-]+\/$/.test(scope.pathname);
  function assertFresh(name) {
    if (isDemo || window.localStorage.getItem(key(name)) === null) return;
    const erro = 'Dados locais existentes não puderam ser lidos. Não foram substituídos; preserve o backup e procure o suporte.';
    if (document.body && document.createElement && !document.getElementById('ark-data-error')) {
      const aviso = document.createElement('p');
      aviso.id = 'ark-data-error'; aviso.setAttribute('role', 'alert');
      aviso.style.cssText = 'position:fixed;inset:0;z-index:10000;background:#161b29;color:#fff;padding:24px;display:flex;align-items:center;justify-content:center;text-align:center;font:16px/1.5 system-ui';
      aviso.textContent = erro; document.body.appendChild(aviso);
    }
    throw new Error(erro);
  }
  if (!isDemo) document.addEventListener('DOMContentLoaded', () => {
    const reset = document.getElementById('btnReset');
    if (reset) { reset.hidden = true; reset.style.display = 'none'; reset.disabled = true; }
  });
  window.ArkStorage = Object.freeze({ key, isDemo, assertFresh, local: wrap('localStorage'), session: wrap('sessionStorage') });
}());
