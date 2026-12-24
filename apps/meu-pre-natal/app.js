'use strict';
/* Meu Pré-Natal — diário pessoal da gestante. Estado na LojaDB. */
const $ = s => document.querySelector(s);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const hoje = () => LojaDB.hojeISO();
const esc = LojaDB.esc, fmtNum = LojaDB.fmtNum, fmtData = LojaDB.fmtData;

let db = LojaDB.getDb();
function save() { LojaDB.saveDb(db); }
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 2200); }
const ig = ref => LojaDB.idadeGestacional(db.perfil, ref);
const porData = (a, b) => a.data.localeCompare(b.data);

/* ------- Início ------- */
function renderInicio() {
  const i = ig();
  const faltam = LojaDB.diasParaDpp(db.perfil);
  const prox = LojaDB.proximaConsulta(db);
  $('#nomeGestante').textContent = db.perfil.nome || 'Minha gestação';
  $('#inicioCabecalho').innerHTML = `<div class="linha-flex"><span class="nome" style="font-size:17px">Minha gestação</span><span class="ig-selo">${i ? i.semanas + ' semanas' : ''}</span></div>
  <div class="ig-grande">${LojaDB.textoIG(i)}</div>
  <div class="sub">${i ? 'Data provável do parto: <strong>' + fmtData(LojaDB.dpp(db.perfil)) + '</strong>' + (faltam != null ? ' · faltam ' + faltam + ' dias' : '') : 'Informe a data da última menstruação nos Ajustes.'}</div>
  ${prox ? `<div class="sub">Próxima consulta: <strong>${fmtData(prox)}</strong></div>` : ''}
  <div class="sub">${db.perfil.medico ? 'Médico(a): ' + esc(db.perfil.medico) : ''}${db.perfil.maternidade ? ' · ' + esc(db.perfil.maternidade) : ''}</div>`;
  const naJanela = db.marcos.filter(m => LojaDB.estadoMarco(m, i) === 'janela');
  const vencidos = db.marcos.filter(m => LojaDB.estadoMarco(m, i) === 'vencido');
  $('#inicioMarcos').innerHTML = (naJanela.length || vencidos.length) ? `<h2 class="titulo-view">Marcos nesta fase</h2><div class="lista">${naJanela.concat(vencidos).map(m => {
    const e = LojaDB.estadoMarco(m, i);
    return `<div class="card"><div class="linha-flex"><span class="nome">${esc(m.titulo)}</span><span class="badge ${e === 'vencido' ? 'b-vencido' : 'b-alerta'}">${e === 'vencido' ? 'janela vencida' : 'na janela'}</span></div><div class="sub">entre ${m.de} e ${m.ate} semanas</div></div>`;
  }).join('')}</div>` : '';
  const ors = db.orientacoes.slice().sort((a, b) => b.data.localeCompare(a.data)).slice(0, 2);
  $('#inicioOrientacoes').innerHTML = ors.length ? ors.map(o => `<div class="card"><div class="sub">${fmtData(o.data)}${o.origem ? ' · ' + esc(o.origem) : ''}</div><div style="margin-top:4px">${esc(o.texto)}</div></div>`).join('') : `<div class="card vazio">Nenhuma orientação registrada ainda.</div>`;
}

/* ------- Consultas ------- */
function renderConsultas() {
  const lista = db.consultas.slice().sort((a, b) => b.data.localeCompare(a.data) || b.id.localeCompare(a.id));
  $('#listaConsultas').innerHTML = lista.length ? lista.map(c => `<div class="card clicavel" data-cs="${c.id}"><div class="linha-flex"><div><div class="nome">${fmtData(c.data)}</div>
  <div class="sub">${LojaDB.textoIG(ig(c.data))}${c.obs ? ' · ' + esc(c.obs) : ''}</div></div>
  <span class="valor">${fmtNum(c.peso)} kg</span></div>
  <div class="sub">Pressão ${c.paSys && c.paDia ? c.paSys + '×' + c.paDia : '—'}${c.proximaData ? ' · próxima em ' + fmtData(c.proximaData) : ''}</div></div>`).join('') : `<div class="card vazio">Nenhuma consulta registrada ainda.</div>`;
  $('#listaConsultas').querySelectorAll('[data-cs]').forEach(el => el.addEventListener('click', () => abrirConsulta(el.dataset.cs)));
}

/* ------- Ultrassons ------- */
function renderUltrassons() {
  const lista = db.ultrassons.slice().sort((a, b) => b.data.localeCompare(a.data) || b.id.localeCompare(a.id));
  $('#listaUltrassons').innerHTML = lista.length ? lista.map(u => `<div class="card clicavel" data-us="${u.id}">
  ${u.foto ? `<img src="${u.foto}" alt="" style="width:100%;border-radius:12px;margin-bottom:10px">` : ''}
  <div class="linha-flex"><div class="nome">${esc(u.titulo)}</div><span class="badge">${LojaDB.textoIG(ig(u.data))}</span></div>
  <div class="sub">${fmtData(u.data)}${u.pesoEstimado ? ' · peso estimado ' + fmtNum(u.pesoEstimado, 0) + ' g' : ''}${u.comprimento ? ' · ' + fmtNum(u.comprimento) + ' cm' : ''}</div>
  ${u.obs ? `<div style="margin-top:4px">${esc(u.obs)}</div>` : ''}</div>`).join('') : `<div class="card vazio">Nenhum ultrassom guardado ainda.</div>`;
  $('#listaUltrassons').querySelectorAll('[data-us]').forEach(el => el.addEventListener('click', () => abrirUltrassom(el.dataset.us)));
}

/* ------- Registros ------- */
function renderRegistros() {
  const ors = db.orientacoes.slice().sort((a, b) => b.data.localeCompare(a.data) || b.id.localeCompare(a.id));
  $('#listaOrientacoes').innerHTML = ors.length ? ors.map(o => `<div class="card clicavel" data-or="${o.id}"><div class="sub">${fmtData(o.data)}${o.origem ? ' · ' + esc(o.origem) : ''}</div><div style="margin-top:4px">${esc(o.texto)}</div></div>`).join('') : `<div class="card vazio">Nenhuma orientação registrada ainda.</div>`;
  $('#listaOrientacoes').querySelectorAll('[data-or]').forEach(el => el.addEventListener('click', () => abrirOrientacao(el.dataset.or)));
  const exs = db.exames.slice().sort((a, b) => b.data.localeCompare(a.data) || b.id.localeCompare(a.id));
  $('#listaExames').innerHTML = exs.length ? exs.map(x => `<div class="card clicavel" data-ex="${x.id}"><div class="linha-flex"><span class="nome">${esc(x.nome)}</span><span class="sub">${fmtData(x.data)}</span></div>
  ${x.resultado ? `<div style="margin-top:4px">${esc(x.resultado)}</div>` : ''}${x.foto ? `<div class="sub" style="margin-top:4px">com foto do laudo</div>` : ''}</div>`).join('') : `<div class="card vazio">Nenhum exame registrado ainda.</div>`;
  $('#listaExames').querySelectorAll('[data-ex]').forEach(el => el.addEventListener('click', () => abrirExame(el.dataset.ex)));
}

/* ------- Marcos ------- */
function renderMarcos() {
  const i = ig();
  $('#listaMarcos').innerHTML = db.marcos.map(m => {
    const e = LojaDB.estadoMarco(m, i);
    const selo = e === 'feito' ? '<span class="badge b-ok">feito' + (m.dataFeito ? ' em ' + fmtData(m.dataFeito) : '') + '</span>'
      : e === 'vencido' ? '<span class="badge b-vencido">janela vencida</span>'
      : e === 'janela' ? '<span class="badge b-alerta">na janela</span>' : '<span class="badge">aguardando</span>';
    return `<div class="card marco-item"><div class="linha-flex"><div><div class="nome">${esc(m.titulo)}</div><div class="sub">entre ${m.de} e ${m.ate} semanas</div></div>${selo}</div>
    <button type="button" class="btn mini ${m.feito ? 'ghost' : ''}" data-marco="${m.id}">${m.feito ? 'Desfazer' : 'Marcar como feito'}</button></div>`;
  }).join('');
  $('#listaMarcos').querySelectorAll('[data-marco]').forEach(btn => btn.addEventListener('click', () => {
    const m = db.marcos.find(x => x.id === btn.dataset.marco);
    if (!m) return;
    m.feito = !m.feito; m.dataFeito = m.feito ? hoje() : '';
    save(); renderMarcos(); renderInicio(); toast(m.feito ? 'Marco marcado como feito.' : 'Marco desfeito.');
  }));
}

/* ------- Contrações ------- */
let timerInicio = null, timerInt = null;
function fmtTimer(ms) { const s = Math.floor(ms / 1000); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
function renderContracoes() {
  const lista = db.contracoes.slice().sort((a, b) => b.inicio - a.inicio);
  $('#btnLimparContracoes').hidden = !lista.length;
  $('#listaContracoes').innerHTML = lista.length ? lista.map(c => {
    const d = new Date(c.inicio);
    const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    return `<div class="card"><div class="linha-flex"><span class="nome">${hora}</span><span class="valor">${LojaDB.fmtDur(c.duracao)}</span></div>
    <div class="sub">duração ${LojaDB.fmtDur(c.duracao)}${c.intervalo != null ? ' · intervalo desde a anterior: ' + LojaDB.fmtDur(c.intervalo) : ' · primeira registrada'}</div></div>`;
  }).join('') : `<div class="card vazio">Nenhuma contração registrada.</div>`;
}
$('#btnTimer').addEventListener('click', () => {
  if (timerInicio == null) {
    timerInicio = Date.now();
    $('#btnTimer').textContent = 'Encerrar contração';
    $('#timerEstado').textContent = 'Contração em andamento...';
    timerInt = setInterval(() => { $('#timerVisor').textContent = fmtTimer(Date.now() - timerInicio); }, 250);
  } else {
    clearInterval(timerInt);
    const fim = Date.now();
    const dur = Math.round((fim - timerInicio) / 1000);
    const anterior = db.contracoes.slice().sort((a, b) => b.inicio - a.inicio)[0];
    const intervalo = anterior ? Math.round((timerInicio - anterior.inicio) / 1000) : null;
    db.contracoes.push({ id: uid(), inicio: timerInicio, fim, duracao: dur, intervalo });
    save();
    timerInicio = null;
    $('#timerVisor').textContent = '00:00';
    $('#btnTimer').textContent = 'Iniciar contração';
    $('#timerEstado').textContent = 'Contração registrada: ' + LojaDB.fmtDur(dur) + '.';
    renderContracoes();
  }
});
$('#btnLimparContracoes').addEventListener('click', async () => { if (await confirmarAcao('Apagar todos os registros de contrações?', 'Apagar registros')) { db.contracoes = []; save(); renderContracoes(); toast('Registros apagados.'); } });

/* ------- Biz / tema ------- */
function aplicarBiz() {
  document.documentElement.style.setProperty('--cor', db.biz.cor);
  aplicarTema();
  document.querySelector('meta[name=theme-color]').setAttribute('content', db.biz.cor);
  $('#bizName').textContent = db.biz.nome;
  $('#logoBox').textContent = db.biz.logo || 'MP';
  $('#bizNomeInput').value = db.biz.nome; $('#bizCorInput').value = db.biz.cor;
  document.title = db.biz.nome + ' — Meu Pré-Natal';
}
function preencherPerfil() {
  const p = db.perfil;
  $('#pfNome').value = p.nome || ''; $('#pfDum').value = p.dum || ''; $('#pfSangue').value = p.tipoSanguineo || '';
  $('#pfConvenio').value = p.convenio || ''; $('#pfMedico').value = p.medico || ''; $('#pfMaternidade').value = p.maternidade || '';
  $('#pfAlergias').value = p.alergias || ''; $('#pfObs').value = p.obs || '';
}
function renderTudo() { aplicarBiz(); preencherPerfil(); renderInicio(); renderConsultas(); renderUltrassons(); renderRegistros(); renderMarcos(); renderContracoes(); }

/* ------- Diálogos ------- */
function abrirConsulta(id) {
  const c = db.consultas.find(x => x.id === id);
  $('#dlgConsultaTitulo').textContent = c ? 'Editar consulta' : 'Nova consulta';
  $('#csId').value = c ? c.id : ''; $('#csData').value = c ? c.data : hoje(); $('#csPeso').value = c ? (c.peso ?? '') : '';
  $('#csPaSys').value = c ? (c.paSys ?? '') : ''; $('#csPaDia').value = c ? (c.paDia ?? '') : '';
  $('#csObs').value = c ? (c.obs || '') : ''; $('#csProxima').value = c ? (c.proximaData || '') : '';
  $('#btnExcluirConsulta').hidden = !c;
  $('#dlgConsulta').showModal();
}
$('#formConsulta').addEventListener('submit', e => {
  e.preventDefault();
  const num = v => { const n = Number(v); return v !== '' && isFinite(n) ? n : null; };
  const dados = { data: $('#csData').value, peso: num($('#csPeso').value), paSys: num($('#csPaSys').value), paDia: num($('#csPaDia').value), obs: $('#csObs').value.trim(), proximaData: $('#csProxima').value || '' };
  if (!dados.data) { toast('Informe a data da consulta.'); return; }
  const id = $('#csId').value;
  if (id) Object.assign(db.consultas.find(c => c.id === id), dados); else db.consultas.push({ id: uid(), ...dados });
  save(); $('#dlgConsulta').close(); renderTudo(); toast('Consulta salva.');
});
$('#btnExcluirConsulta').addEventListener('click', async () => { if(!await confirmarAcao('Excluir esta consulta?', 'Excluir')) return; db.consultas = db.consultas.filter(c => c.id !== $('#csId').value); save(); $('#dlgConsulta').close(); renderTudo(); toast('Consulta excluída.'); });

let fotoUs = '', fotoEx = '';
function abrirUltrassom(id) {
  const u = db.ultrassons.find(x => x.id === id);
  $('#dlgUltrassomTitulo').textContent = u ? 'Editar ultrassom' : 'Novo ultrassom';
  $('#usId').value = u ? u.id : ''; $('#usTitulo').value = u ? u.titulo : ''; $('#usData').value = u ? u.data : hoje();
  $('#usPeso').value = u ? (u.pesoEstimado ?? '') : ''; $('#usComp').value = u ? (u.comprimento ?? '') : ''; $('#usObs').value = u ? (u.obs || '') : '';
  fotoUs = u ? (u.foto || '') : '';
  $('#usFotoPreview').hidden = !fotoUs; if (fotoUs) $('#usFotoPreview').src = fotoUs;
  $('#btnRemoverFotoUs').hidden = !fotoUs;
  $('#btnExcluirUltrassom').hidden = !u;
  $('#dlgUltrassom').showModal();
}
$('#fileFotoUs').addEventListener('change', e => { const f = e.target.files[0]; if (!f) return; LojaDB.reduzirImagem(f, 1000, url => { if (url) { fotoUs = url; $('#usFotoPreview').src = url; $('#usFotoPreview').hidden = false; $('#btnRemoverFotoUs').hidden = false; } else toast('Não foi possível ler a imagem.'); }); e.target.value = ''; });
$('#btnRemoverFotoUs').addEventListener('click', () => { fotoUs = ''; $('#usFotoPreview').hidden = true; $('#btnRemoverFotoUs').hidden = true; });
$('#formUltrassom').addEventListener('submit', e => {
  e.preventDefault();
  const num = v => { const n = Number(v); return v !== '' && isFinite(n) ? n : null; };
  const dados = { titulo: $('#usTitulo').value.trim(), data: $('#usData').value, pesoEstimado: num($('#usPeso').value), comprimento: num($('#usComp').value), obs: $('#usObs').value.trim(), foto: fotoUs };
  if (!dados.titulo || !dados.data) { toast('Dê um nome ao exame e informe a data.'); return; }
  const id = $('#usId').value;
  if (id) Object.assign(db.ultrassons.find(u => u.id === id), dados); else db.ultrassons.push({ id: uid(), ...dados });
  save(); $('#dlgUltrassom').close(); renderTudo(); toast('Ultrassom guardado.');
});
$('#btnExcluirUltrassom').addEventListener('click', async () => { if(!await confirmarAcao('Excluir este ultrassom?', 'Excluir')) return; db.ultrassons = db.ultrassons.filter(u => u.id !== $('#usId').value); save(); $('#dlgUltrassom').close(); renderTudo(); toast('Ultrassom excluído.'); });

function abrirOrientacao(id) {
  const o = db.orientacoes.find(x => x.id === id);
  $('#dlgOrientacaoTitulo').textContent = o ? 'Editar orientação' : 'Nova orientação';
  $('#orId').value = o ? o.id : ''; $('#orData').value = o ? o.data : hoje(); $('#orOrigem').value = o ? (o.origem || '') : ''; $('#orTexto').value = o ? o.texto : '';
  $('#btnExcluirOrientacao').hidden = !o;
  $('#dlgOrientacao').showModal();
}
$('#formOrientacao').addEventListener('submit', e => {
  e.preventDefault();
  const dados = { data: $('#orData').value, origem: $('#orOrigem').value.trim(), texto: $('#orTexto').value.trim() };
  if (!dados.data || !dados.texto) { toast('Informe a data e a orientação.'); return; }
  const id = $('#orId').value;
  if (id) Object.assign(db.orientacoes.find(o => o.id === id), dados); else db.orientacoes.push({ id: uid(), ...dados });
  save(); $('#dlgOrientacao').close(); renderTudo(); toast('Orientação salva.');
});
$('#btnExcluirOrientacao').addEventListener('click', async () => { if(!await confirmarAcao('Excluir esta orientação?', 'Excluir')) return; db.orientacoes = db.orientacoes.filter(o => o.id !== $('#orId').value); save(); $('#dlgOrientacao').close(); renderTudo(); toast('Orientação excluída.'); });

function abrirExame(id) {
  const x = db.exames.find(v => v.id === id);
  $('#dlgExameTitulo').textContent = x ? 'Editar exame' : 'Novo exame';
  $('#exId').value = x ? x.id : ''; $('#exNome').value = x ? x.nome : ''; $('#exData').value = x ? x.data : hoje(); $('#exResultado').value = x ? (x.resultado || '') : '';
  fotoEx = x ? (x.foto || '') : '';
  $('#exFotoPreview').hidden = !fotoEx; if (fotoEx) $('#exFotoPreview').src = fotoEx;
  $('#btnRemoverFotoEx').hidden = !fotoEx;
  $('#btnExcluirExame').hidden = !x;
  $('#dlgExame').showModal();
}
$('#fileFotoEx').addEventListener('change', e => { const f = e.target.files[0]; if (!f) return; LojaDB.reduzirImagem(f, 1000, url => { if (url) { fotoEx = url; $('#exFotoPreview').src = url; $('#exFotoPreview').hidden = false; $('#btnRemoverFotoEx').hidden = false; } else toast('Não foi possível ler a imagem.'); }); e.target.value = ''; });
$('#btnRemoverFotoEx').addEventListener('click', () => { fotoEx = ''; $('#exFotoPreview').hidden = true; $('#btnRemoverFotoEx').hidden = true; });
$('#formExame').addEventListener('submit', e => {
  e.preventDefault();
  const dados = { nome: $('#exNome').value.trim(), data: $('#exData').value, resultado: $('#exResultado').value.trim(), foto: fotoEx };
  if (!dados.nome || !dados.data) { toast('Dê um nome ao exame e informe a data.'); return; }
  const id = $('#exId').value;
  if (id) Object.assign(db.exames.find(x => x.id === id), dados); else db.exames.push({ id: uid(), ...dados });
  save(); $('#dlgExame').close(); renderTudo(); toast('Exame salvo.');
});
$('#btnExcluirExame').addEventListener('click', async () => { if(!await confirmarAcao('Excluir este exame?', 'Excluir')) return; db.exames = db.exames.filter(x => x.id !== $('#exId').value); save(); $('#dlgExame').close(); renderTudo(); toast('Exame excluído.'); });

$('#btnRelatorio').addEventListener('click', () => { $('#relatorioPrint').innerHTML = LojaDB.montarRelatorio(db); window.print(); });

/* ------- Navegação e menu ------- */
function ativarView(nome) { document.querySelectorAll('.tabbar button').forEach(x => x.classList.toggle('ativa', x.dataset.view === nome)); document.querySelectorAll('.view').forEach(v => v.classList.toggle('ativa', v.id === 'view-' + nome)); window.scrollTo({ top: 0 }); }
document.querySelectorAll('.tabbar button').forEach(b => b.addEventListener('click', () => ativarView(b.dataset.view)));
const menuTopoEl = $('#menuTopo'), menuOverlayEl = $('#menuOverlay'), btnMenuEl = $('#btnMenuTopo'), btnFecharMenuEl = $('#btnFecharMenu');
let menuTimer;
function abrirMenu() { clearTimeout(menuTimer); menuOverlayEl.hidden = false; menuTopoEl.hidden = false; btnMenuEl.setAttribute('aria-expanded', 'true'); document.body.classList.add('menu-aberto'); requestAnimationFrame(() => requestAnimationFrame(() => { menuOverlayEl.classList.add('aberto'); menuTopoEl.classList.add('aberto'); })); }
function fecharMenu() { if (menuTopoEl.hidden) return; menuOverlayEl.classList.remove('aberto'); menuTopoEl.classList.remove('aberto'); btnMenuEl.setAttribute('aria-expanded', 'false'); document.body.classList.remove('menu-aberto'); clearTimeout(menuTimer); menuTimer = setTimeout(() => { menuOverlayEl.hidden = true; menuTopoEl.hidden = true; }, 260); }
let viewAnterior = 'inicio';
function abrirGuia() { const atual = document.querySelector('.view.ativa'); if (atual && atual.id !== 'view-guia') viewAnterior = atual.id.replace('view-', ''); ativarView('guia'); }
btnMenuEl.addEventListener('click', e => { e.stopPropagation(); if (menuTopoEl.classList.contains('aberto')) fecharMenu(); else abrirMenu(); });
menuOverlayEl.addEventListener('click', fecharMenu);
btnFecharMenuEl.addEventListener('click', fecharMenu);
document.addEventListener('keydown', e => { if (e.key === 'Escape') fecharMenu(); });
$('#menuGuia').addEventListener('click', () => { fecharMenu(); abrirGuia(); });
$('#menuAjustes').addEventListener('click', () => { fecharMenu(); ativarView('ajustes'); });
$('#btnVoltarGuia').addEventListener('click', () => ativarView(viewAnterior === 'contracoes' ? 'inicio' : viewAnterior));
$('#btnAbrirContracoes').addEventListener('click', () => { viewAnterior = 'inicio'; ativarView('contracoes'); });
$('#btnVoltarContracoes').addEventListener('click', () => ativarView('inicio'));
$('#btnNovaConsultaTopo').addEventListener('click', () => abrirConsulta(null));
$('#btnNovaConsulta').addEventListener('click', () => abrirConsulta(null));
$('#btnNovoUltrassom').addEventListener('click', () => abrirUltrassom(null));
$('#btnNovaOrientacao').addEventListener('click', () => abrirOrientacao(null));
$('#btnNovoExame').addEventListener('click', () => abrirExame(null));
document.querySelectorAll('[data-fechar]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));

/* ------- Perfil, personalização e dados ------- */
$('#formPerfil').addEventListener('submit', e => {
  e.preventDefault();
  db.perfil = { nome: $('#pfNome').value.trim(), dum: $('#pfDum').value, tipoSanguineo: $('#pfSangue').value.trim(), convenio: $('#pfConvenio').value.trim(), medico: $('#pfMedico').value.trim(), maternidade: $('#pfMaternidade').value.trim(), alergias: $('#pfAlergias').value.trim(), obs: $('#pfObs').value.trim() };
  if (!db.perfil.dum) { toast('A data da última menstruação é a base dos cálculos.'); return; }
  save(); renderTudo(); toast('Perfil salvo.');
});
const CORES = ['#ad5389', '#c14b7e', '#7c3aed', '#0ea5e9', '#059669', '#db2777', '#b45309', '#111827'];
$('#swatches').innerHTML = CORES.map(c => `<button type="button" style="background:${c}" data-cor="${c}" aria-label="Cor ${c}"></button>`).join('');
$('#swatches').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { $('#bizCorInput').value = b.dataset.cor; }));
$('#formBiz').addEventListener('submit', e => { e.preventDefault(); db.biz.nome = $('#bizNomeInput').value.trim() || db.biz.nome; db.biz.cor = $('#bizCorInput').value; save(); aplicarBiz(); toast('Personalização salva.'); });
$('#btnBackup').addEventListener('click', () => { const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'meu-pre-natal-backup.json'; a.click(); URL.revokeObjectURL(a.href); toast('Backup exportado.'); });
$('#fileRestore').addEventListener('change', e => { const f = e.target.files[0]; if (!f) return; f.text().then(t => { try { const novo = JSON.parse(t); if (!novo.perfil || !Array.isArray(novo.consultas)) throw 0; db = LojaDB.normalizar(novo); save(); renderTudo(); toast('Backup restaurado.'); } catch (_) { toast('Arquivo de backup inválido.'); } }); });
$('#btnReset').addEventListener('click', async () => { if(!ArkStorage.isDemo) return; if (await confirmarAcao('Apagar todos os dados e voltar à demonstração?', 'Apagar tudo')) { ArkStorage.local.removeItem(LojaDB.KEY); db = LojaDB.getDb(); renderTudo(); toast('Demonstração restaurada.'); } });

/* ------- Tema ------- */
function normalizarTema() { if (db && db.biz && !['auto', 'claro', 'escuro'].includes(db.biz.tema)) db.biz.tema = 'claro'; }
function aplicarTema() {
  normalizarTema(); if (!db || !db.biz) return;
  const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  const t = db.biz.tema === 'escuro' ? 'escuro' : db.biz.tema === 'claro' ? 'claro' : db.biz.tema === 'auto' ? (mq && mq.matches ? 'escuro' : 'claro') : 'claro';
  document.documentElement.setAttribute('data-tema', t);
  document.querySelectorAll('#segTema button').forEach(b => b.classList.toggle('ativa', b.dataset.tema === db.biz.tema));
}
if (window.matchMedia) { const mqT = window.matchMedia('(prefers-color-scheme: dark)'); if (mqT.addEventListener) mqT.addEventListener('change', () => { if (db && db.biz && (db.biz.tema || 'auto') === 'auto') aplicarTema(); }); }
document.querySelectorAll('#segTema button').forEach(b => b.addEventListener('click', () => { db.biz.tema = b.dataset.tema; save(); aplicarTema(); toast('Aparência atualizada.'); }));

/* ------- Início ------- */
renderTudo();
if ('serviceWorker' in navigator) { navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {}); }
aplicarTema();

/* ------- Confirmação de ação destrutiva (padrão da linha) ------- */
function confirmarAcao(texto, rotulo) {
  return new Promise(resolve => {
    const dlg = document.getElementById('dlgConfirmarAcao');
    if (!dlg) { resolve(window.confirm(texto)); return; }
    document.getElementById('confTexto').textContent = texto;
    const btnAcao = document.getElementById('confAcao');
    const btnCancelar = document.getElementById('confCancelar');
    btnAcao.textContent = rotulo || 'Excluir';
    const limpar = valor => {
      btnAcao.removeEventListener('click', ok);
      btnCancelar.removeEventListener('click', nao);
      dlg.removeEventListener('cancel', nao);
      if (dlg.open) dlg.close();
      resolve(valor);
    };
    const ok = () => limpar(true);
    const nao = () => limpar(false);
    btnAcao.addEventListener('click', ok);
    btnCancelar.addEventListener('click', nao);
    dlg.addEventListener('cancel', nao);
    dlg.showModal();
  });
}
