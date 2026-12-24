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
  window.ArkStorage = Object.freeze({ key, local: wrap('localStorage'), session: wrap('sessionStorage') });
}());
