'use strict';
/* Agenda pública — face do paciente final.
   Lê o catálogo e a disponibilidade pela LojaDB (camada compartilhada)
   e registra a solicitação, que bloqueia o horário até o empresário
   confirmar ou recusar no painel. */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtBRL = v => 'R$ ' + Number(v || 0).toFixed(2).replace('.', ',');
const DIAS_SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const DIAS_CURTO = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

let adm = LojaDB.getAdminDb();
let sel = { serviceId: null, proId: null, data: null, hora: null };

function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 2400); }

/* Com logomarca do estabelecimento, mostra a imagem; sem, as iniciais. */
function pintarLogo(el, logoImg, iniciais) {
  if (!el) return;
  if (logoImg) {
    el.classList.add('tem-img'); el.textContent = '';
    const img = document.createElement('img'); img.className = 'logo-img'; img.alt = ''; img.src = logoImg;
    el.appendChild(img);
  } else {
    el.classList.remove('tem-img'); el.textContent = iniciais;
  }
}

function aplicarBiz() {
  document.documentElement.style.setProperty('--cor', adm.biz.cor);
  const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  const t = adm.biz.tema === 'escuro' ? 'escuro' : adm.biz.tema === 'claro' ? 'claro' : adm.biz.tema === 'auto' ? (mq && mq.matches ? 'escuro' : 'claro') : 'claro';
  document.documentElement.setAttribute('data-tema', t);
  document.querySelector('meta[name=theme-color]').setAttribute('content', adm.biz.cor);
  $('#bizName').textContent = adm.biz.nome;
  pintarLogo($('#logoBox'), adm.biz.logoImg, adm.biz.logo || adm.biz.nome.slice(0, 2).toUpperCase());
  document.title = 'Agendar horário — ' + adm.biz.nome;
}

function diasOferecidos() {
  const disp = LojaDB.getDisponibilidade();
  const dias = [];
  for (let i = 0; i < 14; i++) {
    const iso = LojaDB.somaDias(LojaDB.hojeISO(), i);
    const dow = new Date(iso + 'T12:00:00').getDay();
    dias.push({ iso, dow, aberto: disp.dias.includes(dow) });
  }
  return dias;
}

function renderServicos() {
  const box = $('#listaServicosPub');
  box.innerHTML = adm.services.map(s => `
    <button type="button" class="card pub-servico ${s.id === sel.serviceId ? 'sel' : ''}" data-sv="${s.id}">
      <span class="pub-servico-nome">${esc(s.nome)}</span>
      <span class="muted">${s.dur} min</span>
      <span class="preco">${fmtBRL(s.preco)}</span>
    </button>`).join('');
  box.querySelectorAll('[data-sv]').forEach(b => b.addEventListener('click', () => { sel.serviceId = b.dataset.sv; sel.hora = null; renderTudo(); }));
}
function renderPros() {
  const box = $('#listaProsPub');
  box.innerHTML = adm.pros.map(p => `<button type="button" class="chip ${p.id === sel.proId ? 'ativa' : ''}" data-pr="${p.id}">${esc(p.nome)}</button>`).join('');
  box.querySelectorAll('[data-pr]').forEach(b => b.addEventListener('click', () => { sel.proId = b.dataset.pr; sel.hora = null; renderHoras(); renderPros(); renderResumo(); }));
}
function renderDias() {
  const box = $('#listaDiasPub');
  const dias = diasOferecidos();
  box.innerHTML = dias.map(d => {
    const dt = new Date(d.iso + 'T12:00:00');
    const rotulo = d.iso === LojaDB.hojeISO() ? 'hoje' : DIAS_CURTO[d.dow];
    return `<button type="button" class="dia-chip ${d.iso === sel.data ? 'ativa' : ''}" data-dia="${d.iso}" ${d.aberto ? '' : 'disabled'}>
      <span class="dia-sem">${rotulo}</span>
      <span class="dia-num">${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}</span>
      ${d.aberto ? '' : '<span class="dia-off">fechado</span>'}
    </button>`;
  }).join('');
  box.querySelectorAll('[data-dia]').forEach(b => b.addEventListener('click', () => { sel.data = b.dataset.dia; sel.hora = null; renderDias(); renderHoras(); renderResumo(); }));
}
function renderHoras() {
  const grade = $('#gradeHoras');
  if (!sel.serviceId || !sel.proId || !sel.data) { grade.innerHTML = ''; $('#semHoras').hidden = true; return; }
  const livres = LojaDB.horariosLivres(sel.data, sel.serviceId, sel.proId);
  $('#semHoras').hidden = livres.length > 0;
  grade.innerHTML = livres.map(h => `<button type="button" class="hora-chip ${h === sel.hora ? 'ativa' : ''}" data-hora="${h}">${h}</button>`).join('');
  grade.querySelectorAll('[data-hora]').forEach(b => b.addEventListener('click', () => { sel.hora = b.dataset.hora; renderHoras(); renderResumo(); }));
}
function renderResumo() {
  const box = $('#pubResumo');
  const svc = adm.services.find(s => s.id === sel.serviceId);
  const pro = adm.pros.find(p => p.id === sel.proId);
  if (!svc || !pro || !sel.data || !sel.hora) { box.innerHTML = '<span class="muted">Escolha serviço, profissional, dia e horário para concluir.</span>'; return; }
  const dt = new Date(sel.data + 'T12:00:00');
  const quando = DIAS_SEMANA[dt.getDay()] + ', ' + String(dt.getDate()).padStart(2, '0') + '/' + String(dt.getMonth() + 1).padStart(2, '0');
  box.innerHTML = `<strong>${esc(svc.nome)}</strong> com ${esc(pro.nome)}<br>${quando} às <strong>${sel.hora}</strong> · ${fmtBRL(svc.preco)}`;
}
function renderTudo() { aplicarBiz(); renderServicos(); renderPros(); renderDias(); renderHoras(); renderResumo(); }

/* defaults: primeiro serviço, primeiro profissional, primeiro dia aberto */
if (adm.services.length) sel.serviceId = adm.services[0].id;
if (adm.pros.length) sel.proId = adm.pros[0].id;
const primeiroAberto = diasOferecidos().find(d => d.aberto);
if (primeiroAberto) sel.data = primeiroAberto.iso;
renderTudo();

$('#formSolicitar').addEventListener('submit', e => {
  e.preventDefault();
  const erro = $('#pubErro');
  const nome = $('#pubNome').value.trim();
  const fone = $('#pubFone').value.replace(/\D/g, '');
  const mostraErro = m => { erro.textContent = m; erro.hidden = false; };
  if (!sel.serviceId || !sel.proId || !sel.data || !sel.hora) { mostraErro('Escolha serviço, profissional, dia e horário.'); return; }
  const r = LojaDB.solicitar({ nome, fone, serviceId: sel.serviceId, proId: sel.proId, data: sel.data, hora: sel.hora });
  if (!r.ok) { mostraErro(r.erro); sel.hora = null; renderHoras(); renderResumo(); return; }
  erro.hidden = true;
  const svc = adm.services.find(s => s.id === sel.serviceId);
  const pro = adm.pros.find(p => p.id === sel.proId);
  const dt = new Date(sel.data + 'T12:00:00');
  $('#sucessoTexto').innerHTML = `<strong>${esc(svc.nome)}</strong> com ${esc(pro.nome)}<br>${DIAS_SEMANA[dt.getDay()]}, ${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')} às <strong>${sel.hora}</strong>`;
  $('#fluxo').hidden = true;
  $('#sucesso').hidden = false;
  window.scrollTo({ top: 0 });
});
$('#btnOutra').addEventListener('click', () => {
  sel.hora = null;
  $('#sucesso').hidden = true;
  $('#fluxo').hidden = false;
  renderTudo();
});

/* Se o painel confirmar/recusar em outra aba, a grade se atualiza sozinha. */
window.addEventListener('storage', e => {
  if (e.key === ArkStorage.key(LojaDB.LOJA_KEY) || e.key === ArkStorage.key(LojaDB.ADMIN_KEY)) {
    adm = LojaDB.getAdminDb();
    if (sel.hora && !LojaDB.horariosLivres(sel.data, sel.serviceId, sel.proId).includes(sel.hora)) sel.hora = null;
    renderTudo();
  }
});
if (window.matchMedia) {
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  if (mq.addEventListener) mq.addEventListener('change', () => { if ((adm.biz.tema || 'auto') === 'auto') aplicarBiz(); });
}
if ('serviceWorker' in navigator) { navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {}); }
