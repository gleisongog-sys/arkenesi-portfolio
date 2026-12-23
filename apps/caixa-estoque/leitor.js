'use strict';
/* ============================================================
   LeitorBarras — leitura de código de barras pela câmera do
   aparelho (Caixa & Estoque).

   Estratégia em camadas, sempre com arquivos locais (o app
   continua 100% offline depois de instalado):
   1) BarcodeDetector nativo do navegador (Chrome/Brave no
      Android) — rápido e sem peso extra;
   2) ZXing-JS vendorizado (zxing.min.js, carregado sob demanda
      só quando o nativo não existe) — decodifica os quadros da
      câmera em aparelhos/navegadores sem o detector nativo.

   A API é pequena e substituível (os testes trocam esta camada
   e exercitam só a lógica do app):
     LeitorBarras.iniciar(video, onCodigo) -> Promise<{motor}>
     LeitorBarras.parar()
   Erros chegam como { tipo, mensagem } com texto humano:
   'inseguro' | 'sem-camera' | 'negado' | 'indisponivel'.
   ============================================================ */
var LeitorBarras = (function () {
  var stream = null;        /* câmera aberta pelo caminho nativo */
  var rafId = 0;            /* laço de detecção nativa */
  var controles = null;     /* controles do leitor ZXing */
  var ativo = false;
  var sessao = 0;           /* sobe a cada parar(): invalida inícios de câmera ainda pendentes */

  var FORMATOS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'code_93', 'itf'];

  function erro(tipo, mensagem) { return { tipo: tipo, mensagem: mensagem }; }

  function temCamera() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); }
  function temNativo() { return typeof window !== 'undefined' && 'BarcodeDetector' in window; }

  function carregarZXing() {
    return new Promise(function (resolve, reject) {
      if (window.ZXingBrowser && window.ZXingBrowser.BrowserMultiFormatReader) { resolve(); return; }
      var s = document.createElement('script');
      s.src = 'zxing.min.js';
      s.onload = function () {
        if (window.ZXingBrowser && window.ZXingBrowser.BrowserMultiFormatReader) resolve();
        else reject(new Error('zxing-incompleto'));
      };
      s.onerror = function () { reject(new Error('zxing-falhou')); };
      document.head.appendChild(s);
    });
  }

  function mapearErroCamera(e) {
    if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) {
      return erro('negado', 'A permissão da câmera foi negada. Libere a câmera nas configurações do navegador ou digite o código abaixo.');
    }
    if (e && (e.name === 'NotFoundError' || e.name === 'OverconstrainedError' || e.name === 'NotReadableError')) {
      return erro('sem-camera', 'Não encontrei uma câmera disponível neste aparelho. Você pode digitar o código abaixo.');
    }
    return erro('sem-camera', 'Não consegui abrir a câmera deste aparelho. Você pode digitar o código abaixo.');
  }

  function parar() {
    sessao++;
    ativo = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    if (controles) { try { controles.stop(); } catch (e) { /* já parado */ } controles = null; }
    if (stream) { stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) { /* ok */ } }); stream = null; }
  }

  /* Caminho 1: BarcodeDetector nativo sobre o nosso próprio stream. */
  function iniciarNativo(video, onCodigo, s) {
    return navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      .then(function (st) {
        if (s !== sessao) { /* o leitor fechou enquanto a câmera abria: desliga o stream na hora */
          st.getTracks().forEach(function (t) { try { t.stop(); } catch (e) { /* ok */ } });
          throw erro('indisponivel', 'O leitor foi fechado antes de a câmera abrir.');
        }
        stream = st;
        video.srcObject = st;
        return video.play();
      })
      .then(function () {
        var detector;
        try { detector = new BarcodeDetector({ formats: FORMATOS }); }
        catch (e) { detector = new BarcodeDetector(); }
        ativo = true;
        var laco = function () {
          if (!ativo) return;
          detector.detect(video).then(function (codigos) {
            if (ativo && codigos && codigos.length && codigos[0].rawValue) onCodigo(String(codigos[0].rawValue));
          }).catch(function () { /* quadro ilegível: segue tentando */ })
            .then(function () { if (ativo) rafId = requestAnimationFrame(laco); });
        };
        laco();
        return { motor: 'nativo' };
      })
      .catch(function (e) { parar(); if (e && e.tipo) throw e; throw mapearErroCamera(e); });
  }

  /* Caminho 2: ZXing abre a câmera e decodifica continuamente. */
  function iniciarZXing(video, onCodigo, s) {
    var leitor = new window.ZXingBrowser.BrowserMultiFormatReader();
    return Promise.resolve(leitor.decodeFromVideoDevice(null, video, function (resultado) {
      if (resultado && ativo) onCodigo(String(resultado.getText()));
    })).then(function (ctrl) {
      if (s !== sessao) { /* o leitor fechou enquanto a câmera abria */
        try { ctrl.stop(); } catch (e) { /* ok */ }
        throw erro('indisponivel', 'O leitor foi fechado antes de a câmera abrir.');
      }
      controles = ctrl;
      ativo = true;
      return { motor: 'zxing' };
    }).catch(function (e) { parar(); if (e && e.tipo) throw e; throw mapearErroCamera(e); });
  }

  function iniciar(video, onCodigo) {
    parar();
    var s = sessao;
    if (!window.isSecureContext) {
      return Promise.reject(erro('inseguro', 'A câmera só funciona em endereço seguro (HTTPS). Neste endereço, digite o código abaixo.'));
    }
    if (!temCamera()) {
      return Promise.reject(erro('sem-camera', 'Este aparelho ou navegador não oferece acesso à câmera. Você pode digitar o código abaixo.'));
    }
    if (temNativo()) return iniciarNativo(video, onCodigo, s);
    return carregarZXing()
      .then(function () {
        if (s !== sessao) throw erro('indisponivel', 'O leitor foi fechado antes de a câmera abrir.');
        return iniciarZXing(video, onCodigo, s);
      })
      .catch(function (e) {
        if (e && e.tipo) throw e;
        throw erro('indisponivel', 'O leitor de código de barras não está disponível neste aparelho. Você pode digitar o código abaixo.');
      });
  }

  return { iniciar: iniciar, parar: parar, temNativo: temNativo };
})();
