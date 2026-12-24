'use strict';
/* Página da gestante — face pública do Acompanhamento Gestacional.
   Ela acessa SOMENTE a própria gestação com nome + código de 4
   dígitos definido pelo profissional. Os dados vêm da LojaDB
   (camada compartilhada com o painel); nada de outra gestante
   é renderizado nesta página. */
const $ = s => document.querySelector(s);
const esc = LojaDB.esc, fmtNum = LojaDB.fmtNum, fmtData = LojaDB.fmtData;
const SESSAO = 'arkenesi_gestacional_gestante_id';

let db = LojaDB.getDb();
let gestanteId = ArkStorage.session.getItem(SESSAO) || '';

function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 2200); }

function aplicarBiz() {
  document.documentElement.style.setProperty('--cor', db.biz.cor);
  const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  const t = db.biz.tema === 'escuro' ? 'escuro' : db.biz.tema === 'claro' ? 'claro' : db.biz.tema === 'auto' ? (mq && mq.matches ? 'escuro' : 'claro') : 'claro';
  document.documentElement.setAttribute('data-tema', t);
  document.querySelector('meta[name=theme-color]').setAttribute('content', db.biz.cor);
  $('#bizName').textContent = db.biz.nome;
  const box = $('#logoBox');
  if (db.biz.logoImg) { box.innerHTML = '<img src="' + db.biz.logoImg + '" alt="">'; }
  else { box.textContent = db.biz.logo || db.biz.nome.slice(0, 2).toUpperCase(); }
  document.title = 'Minha gestação — ' + db.biz.nome;
}

function gestanteAtual() { return gestanteId ? LojaDB.gestante(db, gestanteId) : null; }

function renderGestante() {
  const g = gestanteAtual();
  const logada = !!g;
  $('#loginBox').hidden = logada;
  $('#conteudoGestante').hidden = !logada;
  $('#btnSair').hidden = !logada;
  if (!logada) return;
  const foto = $('#gFoto'), avatar = $('#gAvatar');
  if (g.foto) { foto.src = g.foto; foto.hidden = false; avatar.hidden = true; }
  else {
    foto.hidden = true; avatar.hidden = false;
    avatar.textContent = g.nome.trim().split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase();
  }
  $('#gNomePessoa').textContent = g.nome;
  const ig = LojaDB.idadeGestacional(g);
  $('#gSemana').textContent = 'Você está com ' + LojaDB.textoIG(ig);
  const dppISO = LojaDB.dpp(g);
  const faltam = LojaDB.diffDias(LojaDB.hojeISO(), dppISO);
  $('#gDpp').innerHTML = 'Data provável do parto: <strong>' + fmtData(dppISO) + '</strong>' +
    (faltam >= 0 ? ' · faltam ' + faltam + ' dia' + (faltam === 1 ? '' : 's') : '');

  const ms = LojaDB.marcosDe(db, g.id);
  $('#gMarcos').innerHTML = ms.length ? ms.map(m => {
    const estado = m.feito ? '<span class="badge b-ok">feito' + (m.dataFeito ? ' em ' + fmtData(m.dataFeito) : '') + '</span>'
      : (ig && ig.semanas > m.ate) ? '<span class="badge b-vencido">passou da janela</span>'
      : (ig && ig.semanas >= m.de) ? '<span class="badge b-alerta">é agora: faça nesta janela</span>' : '<span class="badge">aguardando</span>';
    return '<div class="card"><div class="linha-flex"><div><div class="nome">' + esc(m.titulo) + '</div><div class="sub">entre ' + m.de + ' e ' + m.ate + ' semanas</div></div>' + estado + '</div></div>';
  }).join('') : '<div class="card vazio">Nenhum marco por aqui ainda.</div>';

  const cs = LojaDB.consultasDe(db, g.id);
  $('#gConsultas').innerHTML = cs.length ? cs.slice().reverse().map(c => {
    const sem = LojaDB.semanaNaData(g, c.data);
    return '<div class="card"><div class="linha-flex"><span>' + fmtData(c.data) + (sem !== null ? ' · ' + sem + ' semanas' : '') + '</span><span class="valor">' + fmtNum(c.peso) + ' kg</span></div>' +
      '<div class="sub">Pressão ' + (c.paSys || '—') + '/' + (c.paDia || '—') + ' · altura uterina ' + fmtNum(c.alturaUterina) + ' cm · BCF ' + (c.bcf || '—') + ' bpm</div></div>';
  }).join('') : '<div class="card vazio">Nenhuma consulta registrada ainda.</div>';

  const ori = $('#gOrientacoes');
  ori.textContent = g.orientacoes || '';
  const mostra = !!g.orientacoes;
  ori.parentElement.style.display = mostra ? '' : 'none';
  $('#gOrientacoesTitulo').style.display = mostra ? '' : 'none';
}

$('#formAcesso').addEventListener('submit', e => {
  e.preventDefault();
  const g = LojaDB.autenticarGestante($('#geNome').value, $('#geCodigo').value);
  const erro = $('#geErro');
  if (!g) {
    erro.textContent = 'Nome ou código não conferem. Confira os dados que seu profissional te passou.';
    erro.hidden = false;
    return;
  }
  erro.hidden = true;
  gestanteId = g.id;
  ArkStorage.session.setItem(SESSAO, gestanteId);
  db = LojaDB.getDb();
  renderGestante();
  toast('Olá, ' + g.nome.split(' ')[0] + '! Esta é a sua gestação.');
});
$('#btnSair').addEventListener('click', () => {
  gestanteId = '';
  ArkStorage.session.removeItem(SESSAO);
  $('#geCodigo').value = '';
  renderGestante();
});

/* Se o profissional lançar uma consulta no painel (outra aba), atualiza. */
window.addEventListener('storage', e => {
  if (e.key === ArkStorage.key(LojaDB.KEY)) { db = LojaDB.getDb(); aplicarBiz(); renderGestante(); }
});
if (window.matchMedia) {
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  if (mq.addEventListener) mq.addEventListener('change', () => { if ((db.biz.tema || 'auto') === 'auto') aplicarBiz(); });
}

aplicarBiz();
renderGestante();
if ('serviceWorker' in navigator) { navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {}); }
