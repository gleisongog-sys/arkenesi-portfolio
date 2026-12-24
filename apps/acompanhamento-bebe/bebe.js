'use strict';
/* Página da família — face pública do Primeiro Ano do Bebê.
   A família acessa SOMENTE o primeiro ano do seu bebê com o nome
   dele + código de 4 dígitos definido pelo profissional. Os dados
   vêm da LojaDB (camada compartilhada com o painel); nada de outro
   bebê é renderizado nesta página. */
const $ = s => document.querySelector(s);
const esc = LojaDB.esc, fmtNum = LojaDB.fmtNum, fmtData = LojaDB.fmtData;
const SESSAO = 'arkenesi_bebe_familia_id';

let db = LojaDB.getDb();
let bebeId = ArkStorage.session.getItem(SESSAO) || '';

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
  document.title = 'Primeiro ano do bebê — ' + db.biz.nome;
}

function bebeAtual() { return bebeId ? LojaDB.bebe(db, bebeId) : null; }

function renderBebe() {
  const g = bebeAtual();
  const logada = !!g;
  $('#loginBox').hidden = logada;
  $('#conteudoBebe').hidden = !logada;
  $('#btnSair').hidden = !logada;
  if (!logada) return;
  const foto = $('#gFoto'), avatar = $('#gAvatar');
  if (g.foto) { foto.src = g.foto; foto.hidden = false; avatar.hidden = true; }
  else {
    foto.hidden = true; avatar.hidden = false;
    avatar.textContent = g.nome.trim().split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase();
  }
  $('#gNomePessoa').textContent = g.nome;
  const ig = LojaDB.idade(g);
  $('#gSemana').textContent = g.nome.split(' ')[0] + ' está com ' + LojaDB.textoIdade(ig);
  const dppISO = LojaDB.umAno(g);
  const faltam = LojaDB.diffDias(LojaDB.hojeISO(), dppISO);
  $('#gDpp').innerHTML = 'Nasceu em <strong>' + fmtData(g.nascimento) + '</strong>' +
    (faltam >= 0 ? ' · faz 1 ano em ' + fmtData(dppISO) + ' (faltam ' + faltam + ' dias)' : '');

  const ms = LojaDB.marcosDe(db, g.id);
  $('#gMarcos').innerHTML = ms.length ? ms.map(m => {
    const estado = m.feito ? '<span class="badge b-ok">feito' + (m.dataFeito ? ' em ' + fmtData(m.dataFeito) : '') + '</span>'
      : (ig && ig.mesesFloat > m.ate) ? '<span class="badge b-vencido">passou da janela</span>'
      : (ig && ig.mesesFloat >= m.de) ? '<span class="badge b-alerta">é agora: fique de olho nesta janela</span>' : '<span class="badge">aguardando</span>';
    return '<div class="card"><div class="linha-flex"><div><div class="nome">' + esc(m.titulo) + '</div><div class="sub">por volta de ' + m.de + (m.ate !== m.de ? ' a ' + m.ate : '') + (m.ate === 1 ? ' mês' : ' meses') + '</div></div>' + estado + '</div></div>';
  }).join('') : '<div class="card vazio">Nenhum marco por aqui ainda.</div>';

  const cs = LojaDB.consultasDe(db, g.id);
  $('#gConsultas').innerHTML = cs.length ? cs.slice().reverse().map(c => {
    const sem = LojaDB.idade(g, c.data)?.mesesFloat;
    return '<div class="card"><div class="linha-flex"><span>' + fmtData(c.data) + (sem !== null ? ' · ' + Math.floor(sem) + (Math.floor(sem) === 1 ? ' mês' : ' meses') : '') + '</span><span class="valor">' + fmtNum(c.peso) + ' kg</span></div>' +
      '<div class="sub">Altura ' + fmtNum(c.altura) + ' cm · perímetro cefálico ' + fmtNum(c.perimetro) + ' cm</div></div>';
  }).join('') : '<div class="card vazio">Nenhuma consulta registrada ainda.</div>';

  const ori = $('#gOrientacoes');
  ori.textContent = g.orientacoes || '';
  const mostra = !!g.orientacoes;
  ori.parentElement.style.display = mostra ? '' : 'none';
  $('#gOrientacoesTitulo').style.display = mostra ? '' : 'none';
}

$('#formAcesso').addEventListener('submit', e => {
  e.preventDefault();
  const g = LojaDB.autenticarBebe($('#geNome').value, $('#geCodigo').value);
  const erro = $('#geErro');
  if (!g) {
    erro.textContent = 'Nome ou código não conferem. Confira os dados que seu profissional te passou.';
    erro.hidden = false;
    return;
  }
  erro.hidden = true;
  bebeId = g.id;
  ArkStorage.session.setItem(SESSAO, bebeId);
  db = LojaDB.getDb();
  renderBebe();
  toast('Olá! Este é o primeiro ano do(a) ' + g.nome.split(' ')[0] + '.');
});
$('#btnSair').addEventListener('click', () => {
  bebeId = '';
  ArkStorage.session.removeItem(SESSAO);
  $('#geCodigo').value = '';
  renderBebe();
});

/* Se o profissional lançar uma consulta no painel (outra aba), atualiza. */
window.addEventListener('storage', e => {
  if (e.key === ArkStorage.key(LojaDB.KEY)) { db = LojaDB.getDb(); aplicarBiz(); renderBebe(); }
});
if (window.matchMedia) {
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  if (mq.addEventListener) mq.addEventListener('change', () => { if ((db.biz.tema || 'auto') === 'auto') aplicarBiz(); });
}

aplicarBiz();
renderBebe();
if ('serviceWorker' in navigator) { navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {}); }
