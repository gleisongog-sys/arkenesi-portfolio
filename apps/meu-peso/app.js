/* Meu Peso · interface */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let db = LojaDB.carregar();
  let dataCardapio = LojaDB.hoje();
  let visaoCardapio = 'dia';
  let refEditando = null;

  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(t._h); t._h = setTimeout(() => { t.hidden = true; }, 2600);
  }
  function confirmarAcao(texto, rotulo) {
    return new Promise(resolve => {
      const dlg = $('#dlgConfirmarAcao');
      if (!dlg || typeof dlg.showModal !== 'function') { resolve(window.confirm(texto)); return; }
      $('#confTexto').textContent = texto;
      const btn = $('#confAcao'); btn.textContent = rotulo || 'Excluir';
      const canc = $('#confCancelar');
      const fim = v => { btn.onclick = canc.onclick = dlg.onclose = null; resolve(v); };
      btn.onclick = () => { dlg.close(); fim(true); };
      canc.onclick = () => { dlg.close(); fim(false); };
      dlg.onclose = () => fim(false);
      dlg.showModal();
    });
  }
  const salvar = () => LojaDB.salvar(db);

  /* Linha de base das conquistas: o que o estado inicial já satisfaz (dados de
     demonstração semeados a cada sessão, ou um histórico recém-importado) nasce
     marcado como visto, sem celebração. A festa é só para o que o usuário
     desbloquear com as próprias ações depois de abrir o app. */
  if (!Array.isArray(db.conquistasVistas)) db.conquistasVistas = [];
  LojaDB.conquistas(db).forEach(c => { if (c.ok && !db.conquistasVistas.includes(c.id)) db.conquistasVistas.push(c.id); });
  salvar();

  function celebrar() {
    const novas = LojaDB.conquistas(db).filter(c => c.ok && !db.conquistasVistas.includes(c.id));
    if (!novas.length) return;
    /* Um modal só por ação, resumindo tudo o que desbloqueou: nunca uma fila. */
    novas.forEach(c => db.conquistasVistas.push(c.id)); salvar();
    const dlg = $('#dlgConquista');
    if (novas.length === 1) {
      $('#conqNome').textContent = novas[0].nome;
      $('#conqDesc').textContent = novas[0].desc;
    } else {
      $('#conqNome').textContent = novas.length + ' conquistas alcançadas';
      $('#conqDesc').innerHTML = novas.map(c => '<strong>' + esc(c.nome) + '</strong> · ' + esc(c.desc)).join('<br>');
    }
    $('#btnFecharConquista').onclick = () => dlg.close();
    if (!dlg.open) dlg.showModal();
  }

  /* ---------- navegação ---------- */
  function ir(view) {
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('ativa', v.id === 'view-' + view));
    document.querySelectorAll('.tabbar button').forEach(b => b.classList.toggle('ativa', b.dataset.view === view));
    window.scrollTo(0, 0);
    render();
  }
  document.querySelectorAll('.tabbar button').forEach(b => b.addEventListener('click', () => ir(b.dataset.view)));
  const menu = $('#menuTopo'), overlay = $('#menuOverlay');
  let menuTimer = null;
  const abrirMenu = () => {
    clearTimeout(menuTimer);
    menu.hidden = false; overlay.hidden = false;
    $('#btnMenuTopo').setAttribute('aria-expanded', 'true');
    document.body.classList.add('menu-aberto');
    requestAnimationFrame(() => requestAnimationFrame(() => { overlay.classList.add('aberto'); menu.classList.add('aberto'); }));
  };
  const fecharMenu = () => {
    if (menu.hidden) return;
    overlay.classList.remove('aberto'); menu.classList.remove('aberto');
    $('#btnMenuTopo').setAttribute('aria-expanded', 'false');
    document.body.classList.remove('menu-aberto');
    clearTimeout(menuTimer);
    menuTimer = setTimeout(() => { overlay.hidden = true; menu.hidden = true; }, 260);
  };
  $('#btnMenuTopo').addEventListener('click', abrirMenu);
  $('#btnFecharMenu').addEventListener('click', fecharMenu);
  overlay.addEventListener('click', fecharMenu);
  $('#menuGuia').addEventListener('click', () => { fecharMenu(); ir('guia'); });
  $('#menuAjustes').addEventListener('click', () => { fecharMenu(); ir('ajustes'); });

  /* ---------- início ---------- */
  function renderInicio() {
    const pr = LojaDB.progresso(db), nv = LojaDB.nivel(db), seq = LojaDB.sequencia(db);
    $('#inicioResumo').innerHTML = pr.perdido == null ? '<div class="nome">Sua jornada começa aqui</div><div class="sub">Complete seu perfil nos Ajustes para acompanhar o progresso.</div>' :
      '<div class="linha-flex"><span class="nome">' + esc(db.perfil.nome) + '</span><span class="badge b-ok">' + LojaDB.fmtKg(LojaDB.pesoAtual(db)) + '</span></div>' +
      '<div class="sub">Perdeu ' + LojaDB.fmtKg(pr.perdido) + ' · faltam ' + LojaDB.fmtKg(pr.restante) + ' para a meta de ' + LojaDB.fmtKg(db.perfil.meta) + '</div>' +
      '<div class="barra"><span style="width:' + pr.pct + '%"></span></div>' +
      '<div class="sub">' + pr.pct + '% do caminho · IMC ' + (LojaDB.imc(db)>0 ? LojaDB.imc(db).toFixed(1).replace('.', ',') : '—') + ' · dia ' + (LojaDB.diffDias(db.perfil.dataInicio, LojaDB.hoje()) + 1) + ' da jornada</div>';
    $('#inicioNivel').innerHTML =
      '<div class="linha-flex"><span class="nome">★ ' + esc(nv.nome) + '</span><span class="badge">' + nv.pontos + ' pontos</span></div>' +
      '<div class="barra barra-nivel"><span style="width:' + nv.pct + '%"></span></div>' +
      '<div class="sub">' + (nv.proxNome ? 'Faltam ' + nv.faltam + ' pontos para ' + esc(nv.proxNome) : 'Nível máximo da jornada') + ' · sequência de ' + seq + (seq === 1 ? ' dia' : ' dias') + '</div>';
    const h = db.habitos[LojaDB.hoje()] || { agua: 0, feitas: {}, atividadeMin: 0, revisao: false };
    const plano = db.cardapio[LojaDB.hoje()] || {};
    const linhas = LojaDB.REFEICOES.filter(([k]) => (plano[k] || []).length).map(([k, nome]) =>
      '<div class="card"><div class="linha-flex"><span class="nome">' + nome + '</span>' + (h.feitas && h.feitas[k] ? '<span class="badge b-ok">feita</span>' : '<span class="badge">pendente</span>') + '</div>' +
      '<div class="sub">' + (plano[k] || []).map(esc).join(' · ') + '</div></div>').join('');
    $('#inicioHoje').innerHTML = (linhas || '<div class="card vazio">Nenhuma refeição planejada para hoje. Monte o cardápio na aba Cardápio.</div>') +
      '<div class="card"><div class="linha-flex"><span class="nome">Água</span><span class="badge">' + (h.agua || 0) + ' de ' + db.perfil.metaAgua + ' copos</span></div>' +
      '<div class="sub">Atividade física: ' + (h.atividadeMin > 0 ? h.atividadeMin + ' min' : 'não registrada') + ' · Revisão do dia: ' + (h.revisao ? 'fechada' : 'aberta') + '</div></div>';
  }

  /* ---------- evolução ---------- */
  function renderEvolucao() {
    const pts = db.pesos;
    if (pts.length >= 2) {
      const kgs = pts.map(p => p.kg).concat(db.perfil.meta > 0 ? [db.perfil.meta] : []);
      const min = Math.min(...kgs) - 1, max = Math.max(...kgs) + 1;
      const X = i => 12 + i * (296 / (pts.length - 1)), Y = v => 118 - ((v - min) / (max - min)) * 96;
      const linha = pts.map((p, i) => X(i).toFixed(1) + ',' + Y(p.kg).toFixed(1)).join(' ');
      const dots = pts.map((p, i) => '<circle cx="' + X(i).toFixed(1) + '" cy="' + Y(p.kg).toFixed(1) + '" r="3.2"/>').join('');
      $('#graficoPeso').innerHTML = '<svg viewBox="0 0 320 130" class="grafico" role="img" aria-label="Gráfico da evolução do peso">' +
        (db.perfil.meta > 0 ? '<line x1="12" x2="308" y1="' + Y(db.perfil.meta).toFixed(1) + '" y2="' + Y(db.perfil.meta).toFixed(1) + '" class="g-meta"/>' +
        '<text x="308" y="' + (Y(db.perfil.meta) - 4).toFixed(1) + '" class="g-txt" text-anchor="end">meta ' + LojaDB.fmtKg(db.perfil.meta) + '</text>' : '') +
        '<polyline points="' + linha + '" class="g-linha"/>' + dots + '</svg>' +
        '<div class="sub">De ' + LojaDB.fmtKg(db.perfil.pesoInicial) + ' em ' + LojaDB.fmtData(db.perfil.dataInicio) + ' a ' + LojaDB.fmtKg(LojaDB.pesoAtual(db)) + ' hoje.</div>';
    } else {
      $('#graficoPeso').innerHTML = '<div class="vazio">Registre o peso mais vezes para ver o gráfico da sua evolução.</div>';
    }
    $('#listaPesos').innerHTML = pts.slice().reverse().map((p, ri) => {
      const i = pts.length - 1 - ri;
      const ant = i > 0 ? pts[i - 1].kg : null;
      const dif = ant == null ? '' : (p.kg - ant === 0 ? ' · estável' : ' · ' + (p.kg - ant > 0 ? '+' : '') + LojaDB.fmtKg(p.kg - ant).replace(' kg', '') + ' kg');
      return '<div class="card"><div class="linha-flex"><span class="nome">' + LojaDB.fmtKg(p.kg) + '</span><span class="sub">' + LojaDB.fmtData(p.data) + '</span></div>' +
        (p.nota || dif ? '<div class="sub">' + esc(p.nota) + dif + '</div>' : '') +
        '<div class="acoes"><button type="button" class="btn ghost mini" data-editar-peso="' + p.id + '">Editar</button>' +
        '<button type="button" class="btn perigo mini" data-excluir-peso="' + p.id + '">Excluir</button></div></div>';
    }).join('') || '<div class="card vazio">Nenhum peso registrado.</div>';
    document.querySelectorAll('[data-editar-peso]').forEach(b => b.addEventListener('click', () => {
      const p = db.pesos.find(x => x.id === b.dataset.editarPeso);
      if (p) abrirPeso(p);
    }));
    document.querySelectorAll('[data-excluir-peso]').forEach(b => b.addEventListener('click', async () => {
      if (!await confirmarAcao('Excluir este registro de peso?', 'Excluir')) return;
      db.pesos = db.pesos.filter(p => p.id !== b.dataset.excluirPeso); salvar(); render(); toast('Registro excluído.');
    }));
    $('#listaMedidas').innerHTML = db.medidas.slice().reverse().map(m =>
      '<div class="card"><div class="linha-flex"><span class="nome">' + LojaDB.fmtData(m.data) + '</span></div>' +
      '<div class="sub">Cintura ' + m.cintura + ' cm · Quadril ' + m.quadril + ' cm · Braço ' + m.braco + ' cm</div>' +
      '<button type="button" class="btn perigo mini" data-excluir-medida="' + m.id + '" style="margin-top:8px">Excluir</button></div>'
    ).join('') || '<div class="card vazio">Nenhuma medida registrada.</div>';
    document.querySelectorAll('[data-excluir-medida]').forEach(b => b.addEventListener('click', async () => {
      if (!await confirmarAcao('Excluir este registro de medidas?', 'Excluir')) return;
      db.medidas = db.medidas.filter(m => m.id !== b.dataset.excluirMedida); salvar(); render(); toast('Registro excluído.');
    }));
  }

  /* ---------- cardápio ---------- */
  function cartaoRefeicao(data, chave, nome) {
    const itens = (db.cardapio[data] || {})[chave] || [];
    return '<div class="card"><div class="linha-flex"><span class="nome">' + nome + '</span>' +
      '<button type="button" class="btn ghost mini" data-editar-ref="' + chave + '">Editar</button></div>' +
      (itens.length ? '<div class="sub">' + itens.map(esc).join('<br>') + '</div>' : '<div class="sub">Nada planejado.</div>') + '</div>';
  }
  function renderCardapio() {
    document.querySelectorAll('#segVisaoCardapio button').forEach(b => b.classList.toggle('ativa', b.dataset.visao === visaoCardapio));
    const area = $('#areaCardapio');
    if (visaoCardapio === 'dia') {
      const d = LojaDB.deISO(dataCardapio);
      $('#rotuloData').textContent = LojaDB.fmtData(dataCardapio) + ' · ' + ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][d.getDay()];
      area.innerHTML = LojaDB.REFEICOES.map(([k, nome]) => cartaoRefeicao(dataCardapio, k, nome)).join('') +
        '<button type="button" class="btn bloco ghost" id="btnRepetirOntem">Repetir o cardápio de ontem</button>';
      document.querySelectorAll('[data-editar-ref]').forEach(b => b.addEventListener('click', () => abrirRefeicao(b.dataset.editarRef)));
      $('#btnRepetirOntem').addEventListener('click', async () => {
        const ontem = LojaDB.addDias(dataCardapio, -1);
        if (!db.cardapio[ontem]) { toast('Ontem não teve cardápio planejado.'); return; }
        if (!await confirmarAcao('Copiar o cardápio de ontem para este dia?', 'Copiar')) return;
        db.cardapio[dataCardapio] = JSON.parse(JSON.stringify(db.cardapio[ontem])); salvar(); render(); celebrar(); toast('Cardápio copiado.');
      });
    } else if (visaoCardapio === 'semana') {
      const seg = (() => { const d = LojaDB.deISO(dataCardapio); const dow = (d.getDay() + 6) % 7; return LojaDB.addDias(dataCardapio, -dow); })();
      $('#rotuloData').textContent = 'Semana de ' + LojaDB.fmtData(seg);
      let html = '';
      for (let i = 0; i < 7; i++) {
        const data = LojaDB.addDias(seg, i);
        const n = LojaDB.planejadasNoDia(db, data);
        html += '<div class="card"><div class="linha-flex"><span class="nome">' + ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'][i] + ' · ' + LojaDB.fmtData(data) + '</span>' +
          (n ? '<span class="badge b-ok">' + n + ' refeições</span>' : '<span class="badge">livre</span>') + '</div>' +
          '<button type="button" class="btn ghost mini" data-ver-dia="' + data + '" style="margin-top:8px">Ver o dia</button></div>';
      }
      area.innerHTML = html;
      document.querySelectorAll('[data-ver-dia]').forEach(b => b.addEventListener('click', () => { dataCardapio = b.dataset.verDia; visaoCardapio = 'dia'; render(); }));
    } else {
      const d0 = LojaDB.deISO(dataCardapio);
      const ano = d0.getFullYear(), mes = d0.getMonth();
      $('#rotuloData').textContent = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'][mes] + ' de ' + ano;
      const diasNoMes = new Date(ano, mes + 1, 0).getDate();
      let html = '<div class="grade-mes">';
      for (let dia = 1; dia <= diasNoMes; dia++) {
        const data = ano + '-' + String(mes + 1).padStart(2, '0') + '-' + String(dia).padStart(2, '0');
        const n = LojaDB.planejadasNoDia(db, data);
        html += '<button type="button" class="dia-mes' + (n ? ' tem' : '') + (data === LojaDB.hoje() ? ' hoje' : '') + '" data-ver-dia="' + data + '"><strong>' + dia + '</strong>' + (n ? '<span>' + n + ' ref.</span>' : '<span>livre</span>') + '</button>';
      }
      area.innerHTML = html + '</div>';
      document.querySelectorAll('[data-ver-dia]').forEach(b => b.addEventListener('click', () => { dataCardapio = b.dataset.verDia; visaoCardapio = 'dia'; render(); }));
    }
  }
  document.querySelectorAll('#segVisaoCardapio button').forEach(b => b.addEventListener('click', () => { visaoCardapio = b.dataset.visao; render(); }));
  $('#btnDataAnt').addEventListener('click', () => { dataCardapio = LojaDB.addDias(dataCardapio, visaoCardapio === 'mes' ? -30 : visaoCardapio === 'semana' ? -7 : -1); render(); });
  $('#btnDataProx').addEventListener('click', () => { dataCardapio = LojaDB.addDias(dataCardapio, visaoCardapio === 'mes' ? 30 : visaoCardapio === 'semana' ? 7 : 1); render(); });

  function abrirRefeicao(chave) {
    refEditando = { data: dataCardapio, chave };
    const nome = LojaDB.REFEICOES.find(([k]) => k === chave)[1];
    $('#refTitulo').textContent = nome + ' · ' + LojaDB.fmtData(dataCardapio);
    $('#refItens').value = ((db.cardapio[dataCardapio] || {})[chave] || []).join('\n');
    $('#dlgRefeicao').showModal();
  }
  $('#formRefeicao').addEventListener('submit', e => {
    e.preventDefault();
    const itens = $('#refItens').value.split('\n').map(s => s.trim()).filter(Boolean);
    db.cardapio[refEditando.data] = db.cardapio[refEditando.data] || {};
    db.cardapio[refEditando.data][refEditando.chave] = itens;
    salvar(); $('#dlgRefeicao').close(); render(); celebrar(); toast('Cardápio salvo.');
  });
  $('#btnCancelarRefeicao').addEventListener('click', () => $('#dlgRefeicao').close());

  /* ---------- hábitos ---------- */
  function habitoHoje() {
    const h = LojaDB.hoje();
    if (!db.habitos[h]) db.habitos[h] = { agua: 0, feitas: {}, atividadeMin: 0, revisao: false, frutas: false, beliscou: false };
    return db.habitos[h];
  }
  function renderHabitos() {
    const h = habitoHoje();
    const plano = db.cardapio[LojaDB.hoje()] || {};
    const refeicoes = LojaDB.REFEICOES.filter(([k]) => (plano[k] || []).length).map(([k, nome]) =>
      '<label class="check-linha"><input type="checkbox" data-feita="' + k + '"' + (h.feitas[k] ? ' checked' : '') + '> <span>' + nome + '</span></label>').join('');
    $('#areaHabitos').innerHTML =
      '<div class="card"><div class="linha-flex"><span class="nome">Água</span><span class="badge">' + h.agua + ' de ' + db.perfil.metaAgua + ' copos</span></div>' +
      '<div class="agua-btns"><button type="button" class="btn ghost" id="btnAguaMenos">− 1 copo</button><button type="button" class="btn" id="btnAguaMais">+ 1 copo</button></div></div>' +
      '<div class="card"><span class="nome">Refeições do plano de hoje</span>' +
      (refeicoes || '<div class="sub" style="margin-top:6px">Nenhuma refeição planejada para hoje. Monte o cardápio na aba Cardápio.</div>') + '</div>' +
      '<div class="card form"><label>Atividade física de hoje (minutos) <input id="inpAtividade" type="number" min="0" max="600" value="' + (h.atividadeMin || 0) + '"></label>' +
      '<div class="chips"><button type="button" class="chip' + (h.frutas ? ' on' : '') + '" id="chipFrutas">Comi frutas hoje</button>' +
      '<button type="button" class="chip' + (h.beliscou ? ' on' : '') + '" id="chipBeliscou">Belisquei fora do plano</button></div>' +
      '<button type="button" class="btn bloco" id="btnSalvarHabitos">Salvar o dia</button>' +
      (h.revisao ? '<div class="sub" style="margin-top:8px">Revisão de hoje já foi fechada. Bom descanso.</div>' : '<button type="button" class="btn bloco ghost" id="btnRevisao">Fechar a revisão do dia</button>') + '</div>';
    $('#btnAguaMais').addEventListener('click', () => { h.agua = Math.min(20, (h.agua || 0) + 1); salvar(); render(); celebrar(); });
    $('#btnAguaMenos').addEventListener('click', () => { h.agua = Math.max(0, (h.agua || 0) - 1); salvar(); render(); });
    document.querySelectorAll('[data-feita]').forEach(c => c.addEventListener('change', () => { h.feitas[c.dataset.feita] = c.checked; salvar(); render(); celebrar(); }));
    $('#chipFrutas').addEventListener('click', () => { h.frutas = !h.frutas; salvar(); render(); });
    $('#chipBeliscou').addEventListener('click', () => { h.beliscou = !h.beliscou; salvar(); render(); });
    $('#btnSalvarHabitos').addEventListener('click', () => { h.atividadeMin = Math.max(0, parseInt($('#inpAtividade').value || '0', 10) || 0); salvar(); render(); celebrar(); toast('Dia salvo.'); });
    const br = $('#btnRevisao');
    if (br) br.addEventListener('click', () => { h.revisao = true; salvar(); render(); celebrar(); toast('Revisão fechada. Até amanhã.'); });
  }

  /* ---------- conquistas ---------- */
  function renderConquistas() {
    const nv = LojaDB.nivel(db), seq = LojaDB.sequencia(db);
    $('#jornadaNivel').innerHTML =
      '<div class="linha-flex"><span class="nome">★ Nível: ' + esc(nv.nome) + '</span><span class="badge b-ok">' + nv.pontos + ' pontos</span></div>' +
      '<div class="barra barra-nivel"><span style="width:' + nv.pct + '%"></span></div>' +
      '<div class="sub">' + (nv.proxNome ? 'Faltam ' + nv.faltam + ' pontos para ' + esc(nv.proxNome) + '.' : 'Você chegou ao nível máximo da jornada.') + ' Sequência atual: ' + seq + (seq === 1 ? ' dia' : ' dias') + '.</div>' +
      '<div class="sub">Os pontos premiam o que você controla: registrar, planejar, cumprir o plano, se hidratar e se mover. Eles só sobem.</div>';
    $('#gradeConquistas').innerHTML = LojaDB.conquistas(db).map(c =>
      '<div class="card conquista' + (c.ok ? ' ok' : '') + '"><div class="medalha">' + (c.ok ? '★' : '☆') + '</div>' +
      '<span class="nome">' + esc(c.nome) + '</span><div class="sub">' + esc(c.desc) + '</div>' +
      '<span class="badge' + (c.ok ? ' b-ok' : '') + '">' + (c.ok ? 'Alcançada' : 'a caminho') + '</span></div>').join('');
  }

  /* ---------- formulários de peso e medidas ---------- */
  let pesoEditando = null;
  function abrirPeso(p) {
    pesoEditando = p ? p.id : null;
    $('#pesoTitulo').textContent = p ? 'Editar peso' : 'Registrar peso';
    $('#pesoData').value = p ? p.data : LojaDB.hoje();
    $('#pesoKg').value = p ? p.kg : '';
    $('#pesoNota').value = p ? (p.nota || '') : '';
    $('#dlgPeso').showModal();
  }
  $('#btnNovoPeso').addEventListener('click', () => abrirPeso());
  $('#btnNovoPesoTopo').addEventListener('click', () => abrirPeso());
  $('#btnCancelarPeso').addEventListener('click', () => { pesoEditando = null; $('#dlgPeso').close(); });
  $('#formPeso').addEventListener('submit', e => {
    e.preventDefault();
    const kg = parseFloat($('#pesoKg').value);
    if (!(kg > 0)) return;
    const dados = { data: $('#pesoData').value || LojaDB.hoje(), kg, nota: $('#pesoNota').value.trim() };
    const existente = pesoEditando ? db.pesos.find(p => p.id === pesoEditando) : null;
    if (existente) { existente.data = dados.data; existente.kg = dados.kg; existente.nota = dados.nota; }
    else db.pesos.push(Object.assign({ id: LojaDB.uid() }, dados));
    db.pesos.sort((a, b) => a.data < b.data ? -1 : 1);
    pesoEditando = null;
    salvar(); $('#dlgPeso').close(); render(); celebrar(); toast(existente ? 'Peso atualizado.' : 'Peso registrado.');
  });
  $('#btnNovaMedida').addEventListener('click', () => { $('#medData').value = LojaDB.hoje(); $('#dlgMedida').showModal(); });
  $('#btnCancelarMedida').addEventListener('click', () => $('#dlgMedida').close());
  $('#formMedida').addEventListener('submit', e => {
    e.preventDefault();
    db.medidas.push({ id: LojaDB.uid(), data: $('#medData').value || LojaDB.hoje(), cintura: parseFloat($('#medCintura').value || 0), quadril: parseFloat($('#medQuadril').value || 0), braco: parseFloat($('#medBraco').value || 0) });
    db.medidas.sort((a, b) => a.data < b.data ? -1 : 1);
    salvar(); $('#dlgMedida').close(); render(); celebrar(); toast('Medidas registradas.');
  });

  /* ---------- ajustes ---------- */
  function renderAjustes() {
    const p = db.perfil;
    $('#ajNome').value = p.nome; $('#ajAltura').value = p.altura; $('#ajPesoInicial').value = p.pesoInicial;
    $('#ajDataInicio').value = p.dataInicio; $('#ajMetaInter').value = p.metaIntermediaria || ''; $('#ajMeta').value = p.meta; $('#ajMetaAgua').value = p.metaAgua;
    document.querySelectorAll('#segTema button').forEach(b => b.classList.toggle('ativa', (p.tema || document.documentElement.getAttribute('data-tema')) === b.dataset.tema));
  }
  $('#btnSalvarPerfil').addEventListener('click', () => {
    const p = db.perfil;
    p.nome = $('#ajNome').value.trim() || p.nome;
    p.altura = parseFloat($('#ajAltura').value) || p.altura;
    p.pesoInicial = parseFloat($('#ajPesoInicial').value) || p.pesoInicial;
    p.dataInicio = $('#ajDataInicio').value || p.dataInicio;
    p.metaIntermediaria = parseFloat($('#ajMetaInter').value) || 0;
    p.meta = parseFloat($('#ajMeta').value) || p.meta;
    p.metaAgua = parseInt($('#ajMetaAgua').value, 10) || p.metaAgua;
    salvar(); render(); toast('Perfil salvo.');
  });
  document.querySelectorAll('#segTema button').forEach(b => b.addEventListener('click', () => {
    db.perfil.tema = b.dataset.tema; document.documentElement.setAttribute('data-tema', b.dataset.tema); salvar(); render();
  }));
  $('#btnExportar').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'meu-peso-backup.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('Backup exportado.');
  });
  $('#inpImportar').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    if (!await confirmarAcao('Importar o backup e substituir os dados atuais?', 'Importar')) { e.target.value = ''; return; }
    try { const d = JSON.parse(await f.text()); if (!d.perfil) throw new Error('formato'); db = d; salvar(); render(); toast('Backup importado.'); }
    catch (_) { toast('Arquivo de backup inválido.'); }
    e.target.value = '';
  });
  function montarRelatorio() {
    const pr = LojaDB.progresso(db), nv = LojaDB.nivel(db), seq = LojaDB.sequencia(db);
    const hojeISO = LojaDB.hoje();
    const h = db.habitos[hojeISO] || { agua: 0, feitas: {}, atividadeMin: 0, revisao: false };
    const plano = db.cardapio[hojeISO] || {};
    const ultPesos = db.pesos.slice(-8).reverse().map(p => '<div>' + LojaDB.fmtData(p.data) + ' · ' + LojaDB.fmtKg(p.kg) + (p.nota ? ' · ' + esc(p.nota) : '') + '</div>').join('');
    const ultMedida = db.medidas.length ? db.medidas[db.medidas.length - 1] : null;
    const refeicoes = LojaDB.REFEICOES.filter(([k]) => (plano[k] || []).length).map(([k, nome]) =>
      '<div><strong>' + nome + ':</strong> ' + (plano[k] || []).map(esc).join(' · ') + (h.feitas && h.feitas[k] ? ' (feita)' : '') + '</div>').join('');
    const conqs = LojaDB.conquistas(db);
    const feitas = conqs.filter(c => c.ok).length;
    $('#relatorioPrint').innerHTML =
      '<div class="rel-topo"><div class="rel-logo rel-logo-txt">MP</div><div><div class="rel-biz">Meu Peso</div><div class="rel-sub">Resumo da jornada · ' + LojaDB.fmtData(hojeISO) + '</div></div></div>' +
      '<div class="rel-pessoa"><div><h2>' + esc(db.perfil.nome) + '</h2><div class="rel-sub">Jornada iniciada em ' + LojaDB.fmtData(db.perfil.dataInicio) + ' · dia ' + (LojaDB.diffDias(db.perfil.dataInicio, hojeISO) + 1) + '</div></div></div>' +
      '<div class="rel-metrica"><h3>Progresso</h3><div class="rel-resumo">' +
      '<span>Peso atual: <strong>' + LojaDB.fmtKg(LojaDB.pesoAtual(db)) + '</strong></span>' +
      '<span>Meta: <strong>' + LojaDB.fmtKg(db.perfil.meta) + '</strong></span>' +
      '<span>Perdido: <strong>' + LojaDB.fmtKg(pr.perdido) + '</strong></span>' +
      '<span>Faltam: <strong>' + LojaDB.fmtKg(pr.restante) + '</strong></span>' +
      '<span>IMC: <strong>' + (LojaDB.imc(db)>0 ? LojaDB.imc(db).toFixed(1).replace('.', ',') : '—') + '</strong></span>' +
      '<span>Caminho percorrido: <strong>' + (pr.perdido==null?'—':pr.pct+'%') + '</strong></span></div></div>' +
      '<div class="rel-metrica"><h3>Últimos registros de peso</h3>' + (ultPesos || '<div>Nenhum registro ainda.</div>') + '</div>' +
      (ultMedida ? '<div class="rel-metrica"><h3>Medidas (' + LojaDB.fmtData(ultMedida.data) + ')</h3><div>Cintura ' + ultMedida.cintura + ' cm · Quadril ' + ultMedida.quadril + ' cm · Braço ' + ultMedida.braco + ' cm</div></div>' : '') +
      '<div class="rel-metrica"><h3>Cardápio de hoje</h3>' + (refeicoes || '<div>Nenhuma refeição planejada para hoje.</div>') + '</div>' +
      '<div class="rel-metrica"><h3>Hábitos de hoje</h3><div>Água: ' + (h.agua || 0) + ' de ' + db.perfil.metaAgua + ' copos · Atividade física: ' + (h.atividadeMin > 0 ? h.atividadeMin + ' min' : 'não registrada') + ' · Revisão do dia: ' + (h.revisao ? 'fechada' : 'aberta') + '</div></div>' +
      '<div class="rel-metrica"><h3>Jornada</h3><div>Nível ' + esc(nv.nome) + ' · ' + nv.pontos + ' pontos · sequência de ' + seq + (seq === 1 ? ' dia' : ' dias') + ' · ' + feitas + ' de ' + conqs.length + ' conquistas alcançadas</div></div>' +
      '<div class="rel-rodape">Meu Peso · Arkenesi</div>';
  }
  $('#btnImprimir').addEventListener('click', () => { montarRelatorio(); window.print(); });

  function render() {
    $('#nomePessoa').textContent = db.perfil.nome || 'Meu Peso';
    renderInicio(); renderEvolucao(); renderCardapio(); renderHabitos(); renderConquistas(); renderAjustes();
  }
  render();
  if ('serviceWorker' in navigator) { navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {}); }
})();
