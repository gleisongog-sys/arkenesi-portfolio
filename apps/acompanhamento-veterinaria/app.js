'use strict';
const KEY='arkenesi_veterinaria_v1';
const $=s=>document.querySelector(s);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const hoje=()=>{const d=new Date();return d.toISOString().slice(0,10)};
const somaDias=(iso,n)=>{const d=new Date(iso+'T12:00:00');d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)};
const fmtData=iso=>{const d=new Date(iso+'T12:00:00');return d.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric'})};
const fmtDataCurta=iso=>{const d=new Date(iso+'T12:00:00');return d.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmtNum=v=>{const n=Number(v); if(!isFinite(n)) return '—'; return (Math.round(n*10)/10).toString().replace('.',',')};
const fmtAssinado=v=>{const n=Number(v); const s=fmtNum(Math.abs(n)); return (n>0?'+':n<0?'−':'')+s};

function seed(){
  /* A demonstração canônica vive na LojaDB (mesma massa de dados nas
     duas faces). O seedLegado abaixo só é usado se a loja.js faltar. */
  if(window.LojaDB&&LojaDB.seedDemo) return LojaDB.seedDemo();
  if(!ArkStorage.isDemo) throw new Error("Camada de dados indisponível");
  return seedLegado();
}
function seedLegado(){
  const h=hoje();
  const mPeso={id:uid(),nome:'Peso',unidade:'kg'};
  const mAbd={id:uid(),nome:'Escore corporal',unidade:'pts'};
  const mTreino={id:uid(),nome:'Atividade física',unidade:'sessões/mês'};
  const p1={id:uid(),nome:'Thor',objetivo:'Perder peso',inicio:somaDias(h,-56),obs:'Tutor: Mariana · golden, 3 anos.'};
  const p2={id:uid(),nome:'Mel',objetivo:'Recuperar da cirurgia',inicio:somaDias(h,-56),obs:'Tutor: Rafael · vira-lata, 2 anos.'};
  const p3={id:uid(),nome:'Luna',objetivo:'Manter o peso ideal',inicio:somaDias(h,-56),obs:'Tutora: Juliana · persa, 5 anos.'};
  const records=[];
  const serie=(paciente,metrica,valores)=>{ valores.forEach((v,i)=>{ records.push({id:uid(),personId:paciente.id,metricId:metrica.id,valor:v,data:somaDias(h,-49+i*7),obs:''}); }); };
  const serieDias=(paciente,metrica,pares)=>{ pares.forEach(([dias,v])=>{ records.push({id:uid(),personId:paciente.id,metricId:metrica.id,valor:v,data:somaDias(h,dias),obs:''}); }); };
  // Peso semanal — últimos ~2 meses (8 pontos por paciente)
  serie(p1,mPeso,[38.6,38.1,37.6,36.9,36.3,35.7,35.2,34.9]);
  serie(p2,mPeso,[16.8,17.1,17.4,17.7,18.0,18.3,18.6,18.8]);
  serie(p3,mPeso,[5.4,5.4,5.3,5.3,5.2,5.2,5.1,5.1]);
  // Escore corporal (escala de 1 a 9) — a cada 2 semanas
  serieDias(p1,mAbd,[[-49,8],[-35,7.5],[-21,7],[-7,6.5]]);
  serieDias(p2,mAbd,[[-49,4],[-35,4],[-21,4.5],[-7,4.5]]);
  serieDias(p3,mAbd,[[-49,5.5],[-35,5.5],[-21,5],[-7,5]]);
  // Atividade física no mês
  serieDias(p1,mTreino,[[-30,8],[0,10]]);
  serieDias(p2,mTreino,[[-30,6],[0,8]]);
  serieDias(p3,mTreino,[[-30,4],[0,6]]);
  return {
    biz:{nome:'VetCare',logo:'VC',cor:'#0f766e',tema:'claro'},
    metrics:[mPeso,mAbd,mTreino],
    people:[p1,p2,p3],
    records
  };
}
let db;
function normalizarDb(){
  if(!db||typeof db!=='object') return;
  if(typeof db.biz.logoImg!=='string') db.biz.logoImg='';
  if(!Array.isArray(db.goals)) db.goals=[];
  if(!db.config||typeof db.config!=='object') db.config={diasAlerta:14};
  if(!(Number(db.config.diasAlerta)>0)) db.config.diasAlerta=14;
  db.people.forEach(p=>{ if(typeof p.fone!=='string')p.fone=''; if(typeof p.codigo!=='string')p.codigo=''; if(typeof p.foto!=='string')p.foto=''; if(typeof p.plano!=='string')p.plano=''; });
}
function load(){ try{ db=JSON.parse(ArkStorage.local.getItem(KEY))||null; }catch(e){ db=null; } if(!db||!db.biz||!Array.isArray(db.people)||!Array.isArray(db.records)||!Array.isArray(db.metrics)){ ArkStorage.assertFresh(KEY); db=seed(); } normalizarDb(); save(); }
function save(){ ArkStorage.local.setItem(KEY,JSON.stringify(db)); }
function toast(msg){ const t=$('#toast'); t.textContent=msg; t.classList.add('show'); setTimeout(()=>t.classList.remove('show'),2200); }

const paciente=id=>db.people.find(p=>p.id===id)||{nome:'(removida)'};
const metrica=id=>db.metrics.find(m=>m.id===id)||{nome:'(removida)',unidade:''};
const registrosDe=(personId,metricId)=>db.records.filter(r=>(!personId||r.personId===personId)&&(!metricId||r.metricId===metricId));

/* ------- Pacientes ------- */
function renderPacientes(){
  const q=($('#buscaPaciente').value||'').toLowerCase();
  const box=$('#listaPacientes');
  const lista=db.people.filter(p=>p.nome.toLowerCase().includes(q)).sort((a,b)=>a.nome.localeCompare(b.nome));
  box.innerHTML= lista.length? lista.map(p=>{
    const total=db.records.filter(r=>r.personId===p.id).length;
    const foto=p.foto?`<img class="foto-mini" src="${p.foto}" alt="">`:`<span class="foto-mini foto-mini-txt">${esc(p.nome.trim().split(/\s+/).map(x=>x[0]).slice(0,2).join('').toUpperCase())}</span>`;
    return `<div class="card clicavel" data-pe="${p.id}"><div class="linha-flex"><span class="paciente-id">${foto}<span class="nome">${esc(p.nome)}</span></span><span class="badge">${total} registro${total===1?'':'s'}</span></div>
    <div class="sub">${p.objetivo?'Objetivo: '+esc(p.objetivo):'Sem objetivo definido'}${p.inicio?' · desde '+fmtData(p.inicio):''}</div>
    ${p.obs?`<div class="sub">${esc(p.obs)}</div>`:''}</div>`;
  }).join('') : `<div class="card vazio">Nenhum paciente encontrado.</div>`;
  box.querySelectorAll('[data-pe]').forEach(el=>el.addEventListener('click',()=>abrirPaciente(el.dataset.pe)));
}

/* ------- Lembrete de medição (atrasadas) ------- */
function renderAtrasadas(){
  const box=$('#alertaAtrasadas');
  if(!box) return;
  if(!(window.LojaDB&&LojaDB.atrasadas)){ box.innerHTML=''; return; }
  const lista=LojaDB.atrasadas(db);
  if(!lista.length){ box.innerHTML=''; return; }
  box.innerHTML=`<div class="card alerta-card"><div class="nome" style="margin-bottom:8px">⏰ Medição atrasada</div>`+lista.map(x=>{
    const link=LojaDB.linkWhatsAppCobranca(db,x.paciente,x.dias);
    const quando=x.ultimoISO?`última medição em ${fmtData(x.ultimoISO)} · há ${x.dias} dias`:'nenhuma medição registrada ainda';
    return `<div class="linha-flex atraso-linha"><div><div class="nome">${esc(x.paciente.nome)}</div><div class="sub">${quando}</div></div>
    ${link?`<a class="btn mini" href="${link}" target="_blank" rel="noopener">Cobrar no WhatsApp</a>`:`<span class="sub">sem WhatsApp cadastrado</span>`}</div>`;
  }).join('')+`</div>`;
}

/* ------- Metas (na tela de Evolução, da paciente selecionada) ------- */
function renderMetas(){
  const box=$('#listaMetas');
  if(!box) return;
  const metas=(db.goals||[]).filter(g=>g.personId===evoPacienteId);
  box.innerHTML= metas.length? metas.map(g=>{
    const m=metrica(g.metricId);
    const pr=(window.LojaDB&&LojaDB.progressoMeta)?LojaDB.progressoMeta(db,g):{semDados:true,pct:0,atingida:false};
    const barra=pr.semDados?0:Math.round(pr.pct);
    return `<div class="card clicavel" data-meta="${g.id}"><div class="linha-flex"><span class="nome">${esc(m.nome)}</span>
    ${pr.atingida?`<span class="badge">Meta atingida ✓</span>`:`<span class="badge">${barra}%</span>`}</div>
    <div class="sub">Chegar a ${fmtNum(g.alvo)}${m.unidade?' '+esc(m.unidade):''}${g.prazo?' até '+fmtData(g.prazo):''}${pr.semDados?' · sem registros ainda':' · hoje: '+fmtNum(pr.atual)+(m.unidade?' '+esc(m.unidade):'')+' · faltam '+fmtNum(pr.falta)+(m.unidade?' '+esc(m.unidade):'')}</div>
    <div class="progresso"><i style="width:${barra}%"></i></div></div>`;
  }).join('') : `<div class="card vazio">Nenhuma meta para ${esc(paciente(evoPacienteId).nome)} ainda.</div>`;
  box.querySelectorAll('[data-meta]').forEach(el=>el.addEventListener('click',()=>abrirMeta(el.dataset.meta)));
}
function preencherSelectsMeta(){
  $('#mtPaciente').innerHTML=db.people.map(p=>`<option value="${p.id}">${esc(p.nome)}</option>`).join('');
  $('#mtMetrica').innerHTML=db.metrics.map(m=>`<option value="${m.id}">${esc(m.nome)}${m.unidade?' ('+esc(m.unidade)+')':''}</option>`).join('');
}
function abrirMeta(id){
  if(!db.people.length){ toast('Cadastre um paciente primeiro.'); return; }
  if(!db.metrics.length){ toast('Cadastre uma métrica nos Ajustes primeiro.'); return; }
  preencherSelectsMeta();
  const g=(db.goals||[]).find(x=>x.id===id);
  $('#dlgMetaTitulo').textContent=g?'Editar meta':'Nova meta';
  $('#mtId').value=g?g.id:'';
  if(g){ $('#mtPaciente').value=g.personId; $('#mtMetrica').value=g.metricId; $('#mtAlvo').value=g.alvo; $('#mtPrazo').value=g.prazo||''; }
  else { if(evoPacienteId) $('#mtPaciente').value=evoPacienteId; if(evoMetricaId) $('#mtMetrica').value=evoMetricaId; $('#mtAlvo').value=''; $('#mtPrazo').value=''; }
  $('#btnExcluirMeta').hidden=!g;
  $('#dlgMeta').showModal();
}

/* ------- Registros ------- */
function preencherFiltros(){
  const fp=$('#filtroPaciente'), fm=$('#filtroMetrica');
  const vp=fp.value, vm=fm.value;
  fp.innerHTML=`<option value="">Todos os pacientes</option>`+db.people.map(p=>`<option value="${p.id}">${esc(p.nome)}</option>`).join('');
  fm.innerHTML=`<option value="">Todas as métricas</option>`+db.metrics.map(m=>`<option value="${m.id}">${esc(m.nome)}</option>`).join('');
  if(db.people.some(p=>p.id===vp)) fp.value=vp;
  if(db.metrics.some(m=>m.id===vm)) fm.value=vm;
}
function renderRegistros(){
  preencherFiltros();
  const box=$('#listaRegistros');
  const lista=registrosDe($('#filtroPaciente').value||null,$('#filtroMetrica').value||null)
    .slice().sort((a,b)=> b.data.localeCompare(a.data) || b.id.localeCompare(a.id));
  box.innerHTML= lista.length? lista.map(r=>{
    const m=metrica(r.metricId);
    return `<div class="card clicavel" data-rg="${r.id}"><div class="linha-flex"><div><div class="nome">${esc(paciente(r.personId).nome)}</div>
    <div class="sub">${esc(m.nome)} · ${fmtData(r.data)}${r.obs?' · '+esc(r.obs):''}</div></div>
    <span class="valor">${fmtNum(r.valor)}${m.unidade?' '+esc(m.unidade):''}</span></div></div>`;
  }).join('') : `<div class="card vazio">Nenhum registro encontrado.</div>`;
  box.querySelectorAll('[data-rg]').forEach(el=>el.addEventListener('click',()=>abrirRegistro(el.dataset.rg)));
}

/* ------- Evolução ------- */
let evoPacienteId='', evoMetricaId='';
function preencherEvolucao(){
  const ep=$('#evoPaciente'), em=$('#evoMetrica');
  ep.innerHTML=db.people.map(p=>`<option value="${p.id}">${esc(p.nome)}</option>`).join('');
  em.innerHTML=db.metrics.map(m=>`<option value="${m.id}">${esc(m.nome)}</option>`).join('');
  if(db.people.some(p=>p.id===evoPacienteId)) ep.value=evoPacienteId; else evoPacienteId=ep.value;
  if(db.metrics.some(m=>m.id===evoMetricaId)) em.value=evoMetricaId; else evoMetricaId=em.value;
}
function graficoSVG(pontos,unidade){
  if(pontos.length<2) return `<div class="vazio">São necessários pelo menos 2 registros para desenhar o gráfico.</div>`;
  const W=320,H=190,PL=44,PR=12,PT=14,PB=26;
  const valores=pontos.map(p=>Number(p.valor));
  let min=Math.min(...valores), max=Math.max(...valores);
  if(min===max){ min-=1; max+=1; }
  const folga=(max-min)*0.15; min-=folga; max+=folga;
  const x=i=> PL + (W-PL-PR)*(pontos.length===1?0.5:i/(pontos.length-1));
  const y=v=> PT + (H-PT-PB)*(1-(v-min)/(max-min));
  const coords=pontos.map((p,i)=>x(i).toFixed(1)+','+y(Number(p.valor)).toFixed(1)).join(' ');
  const circulos=pontos.map((p,i)=>`<circle class="graf-ponto" cx="${x(i).toFixed(1)}" cy="${y(Number(p.valor)).toFixed(1)}" r="4.5"><title>${fmtData(p.data)}: ${fmtNum(p.valor)} ${esc(unidade)}</title></circle>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de evolução">
    <line class="graf-eixo" x1="${PL}" y1="${PT}" x2="${PL}" y2="${H-PB}" stroke-width="1"/>
    <line class="graf-eixo" x1="${PL}" y1="${H-PB}" x2="${W-PR}" y2="${H-PB}" stroke-width="1"/>
    <text x="${PL-6}" y="${y(max-folga)+4}" text-anchor="end" font-size="11" class="graf-txt">${fmtNum(max-folga)}</text>
    <text x="${PL-6}" y="${y(min+folga)+4}" text-anchor="end" font-size="11" class="graf-txt">${fmtNum(min+folga)}</text>
    <text x="${PL}" y="${H-8}" font-size="11" class="graf-txt">${fmtDataCurta(pontos[0].data)}</text>
    <text x="${W-PR}" y="${H-8}" text-anchor="end" font-size="11" class="graf-txt">${fmtDataCurta(pontos[pontos.length-1].data)}</text>
    <polyline class="graf-linha" points="${coords}"/>
    ${circulos}
  </svg>`;
}
function renderEvolucao(){
  preencherEvolucao();
  const boxResumo=$('#evoResumo'), boxGraf=$('#graficoBox'), boxLista=$('#evoLista');
  const m=metrica(evoMetricaId);
  const pontos=registrosDe(evoPacienteId,evoMetricaId).slice().sort((a,b)=>a.data.localeCompare(b.data));
  if(!pontos.length){
    boxResumo.innerHTML=`<div class="vazio">Nenhum registro de ${esc(m.nome)} para ${esc(paciente(evoPacienteId).nome)} ainda.</div>`;
    boxGraf.innerHTML=''; boxLista.innerHTML=''; return;
  }
  const primeiro=pontos[0], ultimo=pontos[pontos.length-1];
  const delta=Number(ultimo.valor)-Number(primeiro.valor);
  const pct= Number(primeiro.valor)!==0 ? (delta/Math.abs(Number(primeiro.valor)))*100 : 0;
  const cls= delta>0?'delta-pos':delta<0?'delta-neg':'delta-zero';
  boxResumo.innerHTML=`<div class="resumo-grid">
    <div><div class="rot">Primeiro</div><div class="num">${fmtNum(primeiro.valor)}${m.unidade?' '+esc(m.unidade):''}</div><div class="sub">${fmtData(primeiro.data)}</div></div>
    <div><div class="rot">Último</div><div class="num">${fmtNum(ultimo.valor)}${m.unidade?' '+esc(m.unidade):''}</div><div class="sub">${fmtData(ultimo.data)}</div></div>
    <div><div class="rot">Variação</div><div class="num ${cls}" id="evoDelta">${fmtAssinado(delta)}${m.unidade?' '+esc(m.unidade):''}</div><div class="sub ${cls}" id="evoPct">${fmtAssinado(pct)}%</div></div>
  </div>`;
  boxGraf.innerHTML=graficoSVG(pontos,m.unidade||'');
  boxLista.innerHTML=pontos.slice().reverse().map(r=>`<div class="card linha-flex"><span>${fmtData(r.data)}${r.obs?' · '+esc(r.obs):''}</span><span class="valor">${fmtNum(r.valor)}${m.unidade?' '+esc(m.unidade):''}</span></div>`).join('');
}

/* ------- Métricas (Ajustes) ------- */
function renderMetricas(){
  const box=$('#listaMetricas');
  box.innerHTML= db.metrics.length? db.metrics.map(m=>{
    const total=db.records.filter(r=>r.metricId===m.id).length;
    return `<div class="card linha-flex"><div><strong>${esc(m.nome)}</strong><div class="sub">${m.unidade?'Unidade: '+esc(m.unidade)+' · ':''}${total} registro${total===1?'':'s'}</div></div><button type="button" class="btn perigo mini" data-delmet="${m.id}">Remover</button></div>`;
  }).join('') : `<div class="card vazio">Nenhuma métrica cadastrada.</div>`;
  box.querySelectorAll('[data-delmet]').forEach(b=>b.addEventListener('click',async ()=>{
    if(await confirmarAcao('Remover esta métrica? Os registros dela ficam guardados, sem métrica.', 'Remover')){ db.metrics=db.metrics.filter(m=>m.id!==b.dataset.delmet); save(); renderTudo(); toast('Métrica removida.'); }
  }));
}

function aplicarBiz(){
  document.documentElement.style.setProperty('--cor',db.biz.cor);
  aplicarTema();
  document.querySelector('meta[name=theme-color]').setAttribute('content',db.biz.cor);
  $('#bizName').textContent=db.biz.nome;
  const caixa=$('#logoBox');
  if(db.biz.logoImg){ caixa.innerHTML=`<img src="${db.biz.logoImg}" alt="">`; } else { caixa.textContent=db.biz.logo||db.biz.nome.slice(0,2).toUpperCase(); }
  const prev=$('#logoPreview');
  if(prev){ if(db.biz.logoImg){ prev.innerHTML=`<img src="${db.biz.logoImg}" alt="">`; } else { prev.textContent=db.biz.logo||db.biz.nome.slice(0,2).toUpperCase(); } }
  const btnLogo=$('#btnRemoverLogo'); if(btnLogo) btnLogo.hidden=!db.biz.logoImg;
  $('#bizNomeInput').value=db.biz.nome; $('#bizLogoInput').value=db.biz.logo||''; $('#bizCorInput').value=db.biz.cor;
  const da=$('#diasAlertaInput'); if(da) da.value=db.config.diasAlerta;
  document.title=db.biz.nome+' — Acompanhamento';
}
function renderTudo(){ aplicarBiz(); renderAtrasadas(); renderPacientes(); renderRegistros(); renderEvolucao(); renderMetas(); renderMetricas(); }

/* ------- Paciente ------- */
let fotoTemp='';
function mostrarFotoPaciente(){
  const img=$('#peFotoPreview'), av=$('#peFotoAvatar');
  if(fotoTemp){ img.src=fotoTemp; img.hidden=false; av.hidden=true; }
  else { img.hidden=true; av.hidden=false; const n=$('#peNome').value.trim(); av.textContent=n?n.split(/\s+/).map(x=>x[0]).slice(0,2).join('').toUpperCase():'?'; }
  $('#btnRemoverFoto').hidden=!fotoTemp;
}
function abrirPaciente(id){
  const p=db.people.find(x=>x.id===id);
  $('#dlgPacienteTitulo').textContent=p?'Editar paciente':'Novo paciente';
  $('#peId').value=p?p.id:''; $('#peNome').value=p?p.nome:''; $('#peFone').value=p?(p.fone||''):''; $('#peCodigo').value=p?(p.codigo||''):''; $('#peObjetivo').value=p?(p.objetivo||''):''; $('#peInicio').value=p?(p.inicio||''):hoje(); $('#pePlano').value=p?(p.plano||''):''; $('#peObs').value=p?(p.obs||''):'';
  fotoTemp=p?(p.foto||''):'';
  mostrarFotoPaciente();
  $('#btnExcluirPaciente').hidden=!p;
  $('#dlgPaciente').showModal();
}
$('#peNome').addEventListener('input',()=>{ if(!fotoTemp) mostrarFotoPaciente(); });
$('#fileFotoPaciente').addEventListener('change',e=>{
  const f=e.target.files[0]; if(!f) return;
  if(!(window.LojaDB&&LojaDB.reduzirImagem)){ toast('Não foi possível ler a imagem.'); return; }
  LojaDB.reduzirImagem(f,800,url=>{ if(url){ fotoTemp=url; mostrarFotoPaciente(); } else toast('Não foi possível ler a imagem.'); });
  e.target.value='';
});
$('#btnRemoverFoto').addEventListener('click',()=>{ fotoTemp=''; mostrarFotoPaciente(); });
$('#formPaciente').addEventListener('submit',e=>{
  e.preventDefault();
  const id=$('#peId').value;
  let codigo=$('#peCodigo').value.replace(/\D/g,'');
  if(codigo&&codigo.length!==4){ toast('O código de acesso precisa ter 4 dígitos.'); return; }
  if(!codigo) codigo=String(Math.floor(1000+Math.random()*9000));
  const dados={nome:$('#peNome').value.trim(),fone:$('#peFone').value.replace(/\D/g,''),codigo,objetivo:$('#peObjetivo').value.trim(),inicio:$('#peInicio').value,plano:$('#pePlano').value.trim(),obs:$('#peObs').value.trim(),foto:fotoTemp};
  if(!dados.nome){ toast('Informe o nome.'); return; }
  if(id) Object.assign(db.people.find(p=>p.id===id),dados); else db.people.push({id:uid(),...dados});
  save(); $('#dlgPaciente').close(); renderTudo(); toast('Paciente salva. Código do paciente: '+codigo);
});
$('#btnExcluirPaciente').addEventListener('click',async ()=>{
  const id=$('#peId').value;
  if(!await confirmarAcao('Excluir este paciente e todos os registros dele?', 'Excluir')) return;
  db.people=db.people.filter(p=>p.id!==id); db.records=db.records.filter(r=>r.personId!==id); db.goals=(db.goals||[]).filter(g=>g.personId!==id);
  save(); $('#dlgPaciente').close(); renderTudo(); toast('Paciente excluído.');
});

/* ------- Meta ------- */
$('#btnNovaMeta').addEventListener('click',()=>abrirMeta(null));
$('#formMeta').addEventListener('submit',e=>{
  e.preventDefault();
  const id=$('#mtId').value;
  const dados={personId:$('#mtPaciente').value,metricId:$('#mtMetrica').value,alvo:Number($('#mtAlvo').value),prazo:$('#mtPrazo').value||''};
  if(!dados.personId||!dados.metricId||!isFinite(dados.alvo)){ toast('Preencha paciente, métrica e valor alvo.'); return; }
  if(!Array.isArray(db.goals)) db.goals=[];
  if(id) Object.assign(db.goals.find(g=>g.id===id),dados); else db.goals.push({id:uid(),...dados});
  save(); $('#dlgMeta').close(); renderTudo(); toast('Meta salva.');
});
$('#btnExcluirMeta').addEventListener('click',async ()=>{ if(!await confirmarAcao('Excluir esta meta?', 'Excluir')) return;
  db.goals=(db.goals||[]).filter(g=>g.id!==$('#mtId').value);
  save(); $('#dlgMeta').close(); renderTudo(); toast('Meta excluída.');
});

/* ------- Relatório imprimível da paciente (na tela de Evolução) ------- */
$('#btnRelatorio').addEventListener('click',()=>{
  if(!(window.LojaDB&&LojaDB.montarRelatorio)){ toast('Relatório indisponível.'); return; }
  if(!evoPacienteId){ toast('Selecione um paciente.'); return; }
  $('#relatorioPrint').innerHTML=LojaDB.montarRelatorio(db,evoPacienteId);
  window.print();
});

/* ------- Registro ------- */
function preencherSelectsRegistro(){
  $('#rgPaciente').innerHTML=db.people.map(p=>`<option value="${p.id}">${esc(p.nome)}</option>`).join('');
  $('#rgMetrica').innerHTML=db.metrics.map(m=>`<option value="${m.id}">${esc(m.nome)}${m.unidade?' ('+esc(m.unidade)+')':''}</option>`).join('');
}
function abrirRegistro(id){
  if(!db.people.length){ toast('Cadastre um paciente primeiro.'); return; }
  if(!db.metrics.length){ toast('Cadastre uma métrica nos Ajustes primeiro.'); return; }
  preencherSelectsRegistro();
  const r=db.records.find(x=>x.id===id);
  $('#dlgRegistroTitulo').textContent=r?'Editar registro':'Novo registro';
  $('#rgId').value=r?r.id:'';
  if(r){ $('#rgPaciente').value=r.personId; $('#rgMetrica').value=r.metricId; $('#rgValor').value=r.valor; $('#rgData').value=r.data; $('#rgObs').value=r.obs||''; }
  else {
    if($('#filtroPaciente').value) $('#rgPaciente').value=$('#filtroPaciente').value;
    if($('#filtroMetrica').value) $('#rgMetrica').value=$('#filtroMetrica').value;
    $('#rgValor').value=''; $('#rgData').value=hoje(); $('#rgObs').value='';
  }
  $('#btnExcluirRegistro').hidden=!r;
  $('#dlgRegistro').showModal();
}
$('#formRegistro').addEventListener('submit',e=>{
  e.preventDefault();
  const id=$('#rgId').value;
  const dados={personId:$('#rgPaciente').value,metricId:$('#rgMetrica').value,valor:Number($('#rgValor').value),data:$('#rgData').value,obs:$('#rgObs').value.trim()};
  if(!dados.personId||!dados.metricId||!dados.data||!isFinite(dados.valor)){ toast('Preencha paciente, métrica, valor e data.'); return; }
  if(id) Object.assign(db.records.find(r=>r.id===id),dados); else db.records.push({id:uid(),...dados});
  save(); $('#dlgRegistro').close(); renderTudo(); toast('Registro salvo.');
});
$('#btnExcluirRegistro').addEventListener('click',async ()=>{ if(!await confirmarAcao('Excluir este registro?', 'Excluir')) return;
  db.records=db.records.filter(r=>r.id!==$('#rgId').value);
  save(); $('#dlgRegistro').close(); renderTudo(); toast('Registro excluído.');
});

/* ------- Navegação e controles ------- */
document.querySelectorAll('.tabbar button').forEach(b=>b.addEventListener('click',()=>{
  document.querySelectorAll('.tabbar button').forEach(x=>x.classList.toggle('ativa',x===b));
  document.querySelectorAll('.view').forEach(v=>v.classList.toggle('ativa',v.id==='view-'+b.dataset.view));
  window.scrollTo({top:0});
}));
$('#btnNovoTopo').addEventListener('click',()=>abrirRegistro(null));
/* ------- Menu superior (☰): gaveta lateral com Guia e Ajustes ------- */
const menuTopoEl=$('#menuTopo'),menuOverlayEl=$('#menuOverlay'),btnMenuEl=$('#btnMenuTopo'),btnFecharMenuEl=$('#btnFecharMenu');
let menuTimer;
function abrirMenu(){ clearTimeout(menuTimer); menuOverlayEl.hidden=false; menuTopoEl.hidden=false; btnMenuEl.setAttribute('aria-expanded','true'); document.body.classList.add('menu-aberto'); requestAnimationFrame(()=>requestAnimationFrame(()=>{ menuOverlayEl.classList.add('aberto'); menuTopoEl.classList.add('aberto'); })); }
function fecharMenu(){ if(menuTopoEl.hidden) return; menuOverlayEl.classList.remove('aberto'); menuTopoEl.classList.remove('aberto'); btnMenuEl.setAttribute('aria-expanded','false'); document.body.classList.remove('menu-aberto'); clearTimeout(menuTimer); menuTimer=setTimeout(()=>{ menuOverlayEl.hidden=true; menuTopoEl.hidden=true; },260); }
function ativarView(nome){ document.querySelectorAll('.tabbar button').forEach(x=>x.classList.toggle('ativa',x.dataset.view===nome)); document.querySelectorAll('.view').forEach(v=>v.classList.toggle('ativa',v.id==='view-'+nome)); window.scrollTo({top:0}); }
let viewAnterior='pacientes';
function abrirGuia(){ const atual=document.querySelector('.view.ativa'); if(atual&&atual.id!=='view-guia') viewAnterior=atual.id.replace('view-',''); ativarView('guia'); }
btnMenuEl.addEventListener('click',e=>{ e.stopPropagation(); if(menuTopoEl.classList.contains('aberto')) fecharMenu(); else abrirMenu(); });
menuOverlayEl.addEventListener('click',fecharMenu);
btnFecharMenuEl.addEventListener('click',fecharMenu);
document.addEventListener('keydown',e=>{ if(e.key==='Escape') fecharMenu(); });
$('#menuGuia').addEventListener('click',()=>{ fecharMenu(); abrirGuia(); });
$('#menuAjustes').addEventListener('click',()=>{ fecharMenu(); ativarView('ajustes'); });
$('#btnVoltarGuia').addEventListener('click',()=>ativarView(viewAnterior));
$('#btnNovaPaciente').addEventListener('click',()=>abrirPaciente(null));
$('#btnNovoRegistro').addEventListener('click',()=>abrirRegistro(null));
$('#buscaPaciente').addEventListener('input',renderPacientes);
$('#filtroPaciente').addEventListener('change',renderRegistros);
$('#filtroMetrica').addEventListener('change',renderRegistros);
$('#evoPaciente').addEventListener('change',e=>{ evoPacienteId=e.target.value; renderEvolucao(); });
$('#evoMetrica').addEventListener('change',e=>{ evoMetricaId=e.target.value; renderEvolucao(); });
document.querySelectorAll('[data-fechar]').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));

/* ------- Personalização, métricas e dados ------- */
const CORES=['#0f766e','#059669','#0ea5e9','#7c3aed','#db2777','#111827','#b45309','#0f766e'];
$('#swatches').innerHTML=CORES.map(c=>`<button type="button" style="background:${c}" data-cor="${c}" aria-label="Cor ${c}"></button>`).join('');
$('#swatches').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{ $('#bizCorInput').value=b.dataset.cor; }));
$('#formBiz').addEventListener('submit',e=>{
  e.preventDefault();
  db.biz.nome=$('#bizNomeInput').value.trim()||db.biz.nome;
  db.biz.logo=($('#bizLogoInput').value.trim()||db.biz.nome.slice(0,2)).toUpperCase();
  db.biz.cor=$('#bizCorInput').value; save(); aplicarBiz(); toast('Personalização salva.');
});
$('#fileLogo').addEventListener('change',e=>{
  const f=e.target.files[0]; if(!f) return;
  if(!(window.LojaDB&&LojaDB.reduzirImagem)){ toast('Não foi possível ler a imagem.'); return; }
  LojaDB.reduzirImagem(f,800,url=>{ if(url){ db.biz.logoImg=url; save(); aplicarBiz(); toast('Logomarca salva.'); } else toast('Não foi possível ler a imagem.'); });
  e.target.value='';
});
$('#btnRemoverLogo').addEventListener('click',()=>{ db.biz.logoImg=''; save(); aplicarBiz(); toast('Logomarca removida.'); });
$('#formAlerta').addEventListener('submit',e=>{
  e.preventDefault();
  const n=Number($('#diasAlertaInput').value);
  db.config.diasAlerta=(n>0)?Math.round(n):14;
  save(); renderTudo(); toast('Lembrete atualizado.');
});
$('#formMetrica').addEventListener('submit',e=>{
  e.preventDefault();
  const nome=$('#metNome').value.trim(); if(!nome) return;
  db.metrics.push({id:uid(),nome,unidade:$('#metUnidade').value.trim()});
  $('#metNome').value=''; $('#metUnidade').value='';
  save(); renderTudo(); toast('Métrica adicionada.');
});
$('#btnBackup').addEventListener('click',()=>{
  const blob=new Blob([JSON.stringify(db,null,2)],{type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='acompanhamento-backup.json'; a.click(); URL.revokeObjectURL(a.href);
  toast('Backup exportado.');
});
$('#fileRestore').addEventListener('change',e=>{
  const f=e.target.files[0]; if(!f) return;
  f.text().then(t=>{ try{ const novo=JSON.parse(t); if(!novo.biz||!Array.isArray(novo.people)||!Array.isArray(novo.records)||!Array.isArray(novo.metrics)) throw 0; db=novo; normalizarDb(); save(); renderTudo(); toast('Backup restaurado.'); }catch(_){ toast('Arquivo de backup inválido.'); } });
});
$('#btnReset').addEventListener('click',async ()=>{ if(!ArkStorage.isDemo) return; if(await confirmarAcao('Apagar todos os dados e voltar à demonstração?', 'Apagar tudo')){ ArkStorage.local.removeItem(KEY); load(); renderTudo(); toast('Demonstração restaurada.'); } });

/* ------- Início ------- */
load();
renderTudo();
if('serviceWorker' in navigator){ navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>r.update()).catch(()=>{}); }

/* ------- Tema claro/escuro (salvo nas configurações) ------- */
function normalizarTema(){ if(db&&db.biz&&!['auto','claro','escuro'].includes(db.biz.tema)) db.biz.tema='claro'; }
function aplicarTema(){
  normalizarTema(); if(!db||!db.biz) return;
  const mq=window.matchMedia?window.matchMedia('(prefers-color-scheme: dark)'):null;
  const t=db.biz.tema==='escuro'?'escuro':db.biz.tema==='claro'?'claro':db.biz.tema==='auto'?(mq&&mq.matches?'escuro':'claro'):'claro';
  document.documentElement.setAttribute('data-tema',t);
  document.querySelectorAll('#segTema button').forEach(b=>b.classList.toggle('ativa',b.dataset.tema===db.biz.tema));
}
if(window.matchMedia){ const mqT=window.matchMedia('(prefers-color-scheme: dark)'); if(mqT.addEventListener) mqT.addEventListener('change',()=>{ if(db&&db.biz&&(db.biz.tema||'auto')==='auto') aplicarTema(); }); }
document.querySelectorAll('#segTema button').forEach(b=>b.addEventListener('click',()=>{ db.biz.tema=b.dataset.tema; save(); aplicarTema(); toast('Aparência atualizada.'); }));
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
