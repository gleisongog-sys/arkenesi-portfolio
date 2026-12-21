'use strict';
const KEY='arkenesi_financeiro_v1';
const $=s=>document.querySelector(s);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const hoje=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const somaDias=(iso,n)=>{const d=new Date(iso+'T12:00:00');d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const mesDe=iso=>String(iso||'').slice(0,7);
const mesAtual=()=>hoje().slice(0,7);
const isoNoMes=(ym,dia)=>{const [a,m]=ym.split('-').map(Number);const ultimo=new Date(a,m,0).getDate();return ym+'-'+String(Math.min(dia,ultimo)).padStart(2,'0')};
const fmtData=iso=>{const d=new Date(iso+'T12:00:00');return d.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric'})};
const fmtMes=ym=>{const d=new Date(ym+'-15T12:00:00');return d.toLocaleDateString('pt-BR',{month:'long',year:'numeric'})};
const fmtBRL=v=>'R$ '+Number(v||0).toFixed(2).replace('.',',').replace(/\B(?=(\d{3})+(?!\d))/g,'.');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const diffDias=(a,b)=>Math.round((new Date(a+'T12:00:00')-new Date(b+'T12:00:00'))/86400000);

const CATS_RECEITA=['Salário','Freelance','Vendas','Investimentos','Outros'];
const CATS_DESPESA=['Moradia','Mercado','Transporte','Lazer','Saúde','Contas','Educação','Outros'];

function seed(){
  const ym=mesAtual(), h=hoje();
  return {
    biz:{nome:'Minhas Finanças',logo:'MF',cor:'#059669',tema:'auto'},
    lancamentos:[
      {id:uid(),tipo:'receita',descricao:'Salário mensal',categoria:'Salário',valor:5000,data:isoNoMes(ym,5),pago:true},
      {id:uid(),tipo:'receita',descricao:'Freela — projeto site',categoria:'Freelance',valor:800,data:isoNoMes(ym,12),pago:true},
      {id:uid(),tipo:'receita',descricao:'Freela — consultoria MEI',categoria:'Freelance',valor:450,data:isoNoMes(ym,20),pago:false},
      {id:uid(),tipo:'despesa',descricao:'Aluguel + condomínio',categoria:'Moradia',valor:1500,data:isoNoMes(ym,10),pago:true},
      {id:uid(),tipo:'despesa',descricao:'Supermercado do mês',categoria:'Mercado',valor:680,data:isoNoMes(ym,8),pago:true},
      {id:uid(),tipo:'despesa',descricao:'Combustível e transporte',categoria:'Transporte',valor:290,data:isoNoMes(ym,15),pago:true},
      {id:uid(),tipo:'despesa',descricao:'Streaming e lazer',categoria:'Lazer',valor:119.9,data:isoNoMes(ym,18),pago:false}
    ],
    contas:[
      {id:uid(),tipo:'pagar',descricao:'Internet banda larga',valor:119.9,data:somaDias(h,-3),recorrente:true,paga:false,lancamentoId:null},
      {id:uid(),tipo:'pagar',descricao:'Conta de energia',valor:186.4,data:somaDias(h,2),recorrente:true,paga:false,lancamentoId:null},
      {id:uid(),tipo:'pagar',descricao:'Fatura do cartão',valor:452.7,data:somaDias(h,6),recorrente:false,paga:false,lancamentoId:null}
    ],
    metas:[
      {id:uid(),nome:'Viagem de férias',alvo:5000,guardado:1500},
      {id:uid(),nome:'Reserva de emergência',alvo:10000,guardado:3200}
    ]
  };
}
let db;
function load(){ try{ db=JSON.parse(localStorage.getItem(KEY))||null; }catch(e){ db=null; } if(!db||!db.biz||!Array.isArray(db.lancamentos)){ db=seed(); save(); } }
function save(){ localStorage.setItem(KEY,JSON.stringify(db)); }
function toast(msg){ const t=$('#toast'); t.textContent=msg; t.classList.add('show'); setTimeout(()=>t.classList.remove('show'),2200); }

/* ------- Cálculos (usados pelo resumo e pelos testes) ------- */
function totaisDoMes(ym){
  const lista=db.lancamentos.filter(l=>mesDe(l.data)===ym);
  const receitas=lista.filter(l=>l.tipo==='receita').reduce((s,l)=>s+Number(l.valor||0),0);
  const despesas=lista.filter(l=>l.tipo==='despesa').reduce((s,l)=>s+Number(l.valor||0),0);
  return {receitas,despesas,saldo:receitas-despesas,lista};
}
function despesasPorCategoria(ym){
  const mapa={};
  db.lancamentos.filter(l=>l.tipo==='despesa'&&mesDe(l.data)===ym).forEach(l=>{ mapa[l.categoria]=(mapa[l.categoria]||0)+Number(l.valor||0); });
  return Object.entries(mapa).map(([categoria,valor])=>({categoria,valor})).sort((a,b)=>b.valor-a.valor);
}
function contasVencidas(){ return db.contas.filter(c=>!c.paga&&c.data<hoje()); }
function proximosVencimentos(dias){
  const h=hoje(), limite=somaDias(h,dias);
  return db.contas.filter(c=>!c.paga&&c.data>=h&&c.data<=limite).sort((a,b)=>a.data.localeCompare(b.data));
}
function progressoMeta(m){ return m.alvo>0?Math.min(100,Math.round((Number(m.guardado||0)/Number(m.alvo))*100)):0; }
function marcarContaPaga(id){
  const c=db.contas.find(x=>x.id===id); if(!c||c.paga) return null;
  c.paga=true;
  const lanc={id:uid(),tipo:c.tipo==='pagar'?'despesa':'receita',descricao:c.descricao,categoria:'Contas',valor:Number(c.valor||0),data:hoje(),pago:true,contaId:c.id};
  db.lancamentos.push(lanc); c.lancamentoId=lanc.id;
  save(); return lanc;
}
function adicionarAporte(id,valor){
  const m=db.metas.find(x=>x.id===id); if(!m) return null;
  m.guardado=Number(m.guardado||0)+Number(valor||0); save(); return m;
}
function adicionarLancamento(dados){
  const l={id:uid(),tipo:dados.tipo,descricao:dados.descricao,categoria:dados.categoria,valor:Number(dados.valor||0),data:dados.data,pago:!!dados.pago};
  db.lancamentos.push(l); save(); return l;
}

/* ------- Resumo ------- */
let mesResumo=mesAtual();
function deslocarMes(ym,delta){ const d=new Date(ym+'-15T12:00:00'); d.setMonth(d.getMonth()+delta); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'); }
function renderResumo(){
  $('#mesLabel').textContent=fmtMes(mesResumo);
  const t=totaisDoMes(mesResumo);
  $('#resumoSaldo').textContent=fmtBRL(t.saldo);
  $('#resumoSaldo').style.color=t.saldo<0?'var(--neg)':'inherit';
  $('#resumoReceitas').textContent=fmtBRL(t.receitas);
  $('#resumoDespesas').textContent=fmtBRL(t.despesas);
  const cats=despesasPorCategoria(mesResumo);
  const max=cats.length?cats[0].valor:0;
  $('#graficoCategorias').innerHTML= cats.length? cats.map(c=>`<div class="barra-row"><div class="barra-top"><span>${esc(c.categoria)}</span><strong>${fmtBRL(c.valor)}</strong></div><div class="barra-fundo"><div class="barra-fill" style="width:${max?Math.round(c.valor/max*100):0}%"></div></div></div>`).join('') : '<div class="vazio">Sem despesas neste mês.</div>';
  const venc=contasVencidas();
  $('#resumoVencidas').innerHTML= venc.length? `<div class="alerta-vencidas"><h4>⚠️ Contas vencidas (${venc.length})</h4>${venc.map(c=>`<div class="item"><span>${esc(c.descricao)} — venceu ${fmtData(c.data)}</span><strong>${fmtBRL(c.valor)}</strong></div>`).join('')}</div>` : '';
  const prox=proximosVencimentos(7);
  $('#resumoProximos').innerHTML= prox.length? prox.map(c=>`<div class="card linha-flex"><div><strong>${esc(c.descricao)}</strong><div class="muted">${c.tipo==='pagar'?'A pagar':'A receber'} · vence ${fmtData(c.data)}</div></div><strong>${fmtBRL(c.valor)}</strong></div>`).join('') : '<div class="card vazio">Nenhum vencimento nos próximos 7 dias.</div>';
}

/* ------- Lançamentos ------- */
function lancamentosFiltrados(){
  const ym=$('#filtroMes').value||mesAtual(), tipo=$('#filtroTipo').value;
  return db.lancamentos.filter(l=>mesDe(l.data)===ym&&(tipo==='todos'||l.tipo===tipo)).sort((a,b)=>b.data.localeCompare(a.data));
}
function renderLancamentos(){
  const lista=lancamentosFiltrados();
  const rec=lista.filter(l=>l.tipo==='receita').reduce((s,l)=>s+Number(l.valor||0),0);
  const des=lista.filter(l=>l.tipo==='despesa').reduce((s,l)=>s+Number(l.valor||0),0);
  $('#totaisFiltro').innerHTML=`<div class="linha-flex"><span class="muted">Receitas</span><span class="valor-pos">${fmtBRL(rec)}</span></div><div class="linha-flex" style="margin-top:6px"><span class="muted">Despesas</span><span class="valor-neg">${fmtBRL(des)}</span></div><div class="linha-flex" style="margin-top:6px"><span class="muted">Saldo do filtro</span><strong>${fmtBRL(rec-des)}</strong></div>`;
  $('#listaLancamentos').innerHTML= lista.length? lista.map(l=>`<div class="card clicavel" data-lc="${l.id}"><div class="linha-flex"><div><strong>${esc(l.descricao)}</strong><div class="muted">${esc(l.categoria)} · ${fmtData(l.data)}</div><span class="badge ${l.pago?'b-pago':'b-pendente'}">${l.pago?(l.tipo==='receita'?'recebido':'pago'):'pendente'}</span></div><span class="lanc-valor ${l.tipo}">${l.tipo==='receita'?'+':'−'} ${fmtBRL(l.valor)}</span></div></div>`).join('') : '<div class="card vazio">Nenhum lançamento neste filtro.</div>';
  $('#listaLancamentos').querySelectorAll('[data-lc]').forEach(el=>el.addEventListener('click',()=>abrirLancamento(el.dataset.lc)));
}

/* ------- Contas ------- */
function badgeConta(c){
  if(c.paga) return '<span class="badge b-pago">paga</span>';
  const d=diffDias(c.data,hoje());
  if(d<0) return '<span class="badge b-vencida">vencida</span>';
  if(d<=3) return '<span class="badge b-vencendo">vence em '+d+(d===1?' dia':' dias')+'</span>';
  return '<span class="badge b-pendente">pendente</span>';
}
function renderContas(){
  const lista=[...db.contas].sort((a,b)=>(a.paga-b.paga)||a.data.localeCompare(b.data));
  $('#listaContas').innerHTML= lista.length? lista.map(c=>`<div class="card"><div class="linha-flex"><div data-ct="${c.id}" style="flex:1;cursor:pointer"><strong>${esc(c.descricao)}</strong><div class="muted">${c.tipo==='pagar'?'A pagar':'A receber'} · vence ${fmtData(c.data)}${c.recorrente?' · recorrente':''}</div>${badgeConta(c)}${c.recorrente?'<span class="badge b-recorrente">todo mês</span>':''}</div><div style="text-align:right"><div class="lanc-valor ${c.tipo==='pagar'?'despesa':'receita'}">${fmtBRL(c.valor)}</div>${!c.paga?`<button class="btn mini" data-pagar="${c.id}" style="margin-top:6px">Marcar paga</button>`:''}</div></div></div>`).join('') : '<div class="card vazio">Nenhuma conta cadastrada.</div>';
  $('#listaContas').querySelectorAll('[data-ct]').forEach(el=>el.addEventListener('click',()=>abrirConta(el.dataset.ct)));
  $('#listaContas').querySelectorAll('[data-pagar]').forEach(el=>el.addEventListener('click',()=>{ marcarContaPaga(el.dataset.pagar); renderTudo(); toast('Conta marcada como paga.'); }));
}

/* ------- Metas ------- */
function renderMetas(){
  $('#listaMetas').innerHTML= db.metas.length? db.metas.map(m=>{ const p=progressoMeta(m); return `<div class="card"><div data-mt="${m.id}" style="cursor:pointer"><div class="linha-flex"><strong>${esc(m.nome)}</strong><span>${p}%</span></div><div class="progresso-fundo"><div class="progresso-fill" style="width:${p}%"></div></div><div class="muted">${fmtBRL(m.guardado)} de ${fmtBRL(m.alvo)}${Number(m.guardado)>=Number(m.alvo)?' · 🎉 meta atingida!':''}</div></div><div class="aporte-row"><input type="number" min="0" step="0.01" placeholder="Valor do aporte" data-aporte-valor="${m.id}" inputmode="decimal"><button class="btn" data-aporte-btn="${m.id}">+ Aporte</button></div></div>`; }).join('') : '<div class="card vazio">Nenhuma meta cadastrada.</div>';
  $('#listaMetas').querySelectorAll('[data-mt]').forEach(el=>el.addEventListener('click',()=>abrirMeta(el.dataset.mt)));
  $('#listaMetas').querySelectorAll('[data-aporte-btn]').forEach(el=>el.addEventListener('click',()=>{
    const input=document.querySelector('[data-aporte-valor="'+el.dataset.aporteBtn+'"]');
    const v=Number(input.value||0);
    if(!(v>0)){ toast('Informe um valor de aporte válido.'); return; }
    adicionarAporte(el.dataset.aporteBtn,v); renderMetas(); toast('Aporte adicionado.');
  }));
}

/* ------- Personalização ------- */
function aplicarBiz(){
  document.documentElement.style.setProperty('--cor',db.biz.cor);
  aplicarTema();
  document.querySelector('meta[name=theme-color]').setAttribute('content',db.biz.cor);
  $('#bizName').textContent=db.biz.nome; $('#logoBox').textContent=db.biz.logo||db.biz.nome.slice(0,2).toUpperCase();
  $('#bizNomeInput').value=db.biz.nome; $('#bizLogoInput').value=db.biz.logo||''; $('#bizCorInput').value=db.biz.cor;
  document.title=db.biz.nome+' — Financeiro';
}
function renderTudo(){ aplicarBiz(); renderResumo(); renderLancamentos(); renderContas(); renderMetas(); }

/* ------- Lançamento: abrir/salvar/excluir ------- */
function preencherCategorias(tipo,sel){
  const cats=tipo==='receita'?CATS_RECEITA:CATS_DESPESA;
  $('#lcCategoria').innerHTML=cats.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join('');
  if(sel&&cats.includes(sel)) $('#lcCategoria').value=sel;
}
function abrirLancamento(id){
  const l=db.lancamentos.find(x=>x.id===id);
  $('#dlgLancTitulo').textContent=l?'Editar lançamento':'Novo lançamento';
  $('#lcId').value=l?l.id:''; $('#lcTipo').value=l?l.tipo:'despesa';
  preencherCategorias($('#lcTipo').value,l?l.categoria:null);
  $('#lcDescricao').value=l?l.descricao:''; $('#lcValor').value=l?l.valor:''; $('#lcData').value=l?l.data:hoje(); $('#lcPago').value=l?String(!!l.pago):'true';
  $('#btnExcluirLc').hidden=!l; $('#dlgLancamento').showModal();
}
$('#lcTipo').addEventListener('change',()=>preencherCategorias($('#lcTipo').value,null));
$('#formLancamento').addEventListener('submit',e=>{
  e.preventDefault();
  const id=$('#lcId').value;
  const dados={tipo:$('#lcTipo').value,descricao:$('#lcDescricao').value.trim(),categoria:$('#lcCategoria').value,valor:Number($('#lcValor').value)||0,data:$('#lcData').value,pago:$('#lcPago').value==='true'};
  if(!dados.descricao||!dados.data) return;
  if(id) Object.assign(db.lancamentos.find(l=>l.id===id),dados); else adicionarLancamento(dados);
  save(); $('#dlgLancamento').close();
  mesResumo=mesDe(dados.data); $('#filtroMes').value=mesDe(dados.data);
  renderResumo(); renderLancamentos(); toast('Lançamento salvo.');
});
$('#btnExcluirLc').addEventListener('click',()=>{ db.lancamentos=db.lancamentos.filter(l=>l.id!==$('#lcId').value); save(); $('#dlgLancamento').close(); renderResumo(); renderLancamentos(); toast('Lançamento excluído.'); });

/* ------- Conta: abrir/salvar/excluir ------- */
function abrirConta(id){
  const c=db.contas.find(x=>x.id===id);
  $('#dlgContaTitulo').textContent=c?'Editar conta':'Nova conta';
  $('#ctId').value=c?c.id:''; $('#ctTipo').value=c?c.tipo:'pagar'; $('#ctDescricao').value=c?c.descricao:'';
  $('#ctValor').value=c?c.valor:''; $('#ctData').value=c?c.data:hoje(); $('#ctRecorrente').value=c?String(!!c.recorrente):'false';
  $('#btnExcluirCt').hidden=!c; $('#dlgConta').showModal();
}
$('#formConta').addEventListener('submit',e=>{
  e.preventDefault();
  const id=$('#ctId').value;
  const dados={tipo:$('#ctTipo').value,descricao:$('#ctDescricao').value.trim(),valor:Number($('#ctValor').value)||0,data:$('#ctData').value,recorrente:$('#ctRecorrente').value==='true'};
  if(!dados.descricao||!dados.data) return;
  if(id) Object.assign(db.contas.find(c=>c.id===id),dados); else db.contas.push({id:uid(),paga:false,lancamentoId:null,...dados});
  save(); $('#dlgConta').close(); renderContas(); renderResumo(); toast('Conta salva.');
});
$('#btnExcluirCt').addEventListener('click',()=>{ db.contas=db.contas.filter(c=>c.id!==$('#ctId').value); save(); $('#dlgConta').close(); renderContas(); renderResumo(); toast('Conta excluída.'); });

/* ------- Meta: abrir/salvar/excluir ------- */
function abrirMeta(id){
  const m=db.metas.find(x=>x.id===id);
  $('#dlgMetaTitulo').textContent=m?'Editar meta':'Nova meta';
  $('#mtId').value=m?m.id:''; $('#mtNome').value=m?m.nome:''; $('#mtAlvo').value=m?m.alvo:''; $('#mtGuardado').value=m?m.guardado:0;
  $('#btnExcluirMt').hidden=!m; $('#dlgMeta').showModal();
}
$('#formMeta').addEventListener('submit',e=>{
  e.preventDefault();
  const id=$('#mtId').value;
  const dados={nome:$('#mtNome').value.trim(),alvo:Number($('#mtAlvo').value)||0,guardado:Number($('#mtGuardado').value)||0};
  if(!dados.nome) return;
  if(id) Object.assign(db.metas.find(m=>m.id===id),dados); else db.metas.push({id:uid(),...dados});
  save(); $('#dlgMeta').close(); renderMetas(); toast('Meta salva.');
});
$('#btnExcluirMt').addEventListener('click',()=>{ db.metas=db.metas.filter(m=>m.id!==$('#mtId').value); save(); $('#dlgMeta').close(); renderMetas(); toast('Meta excluída.'); });

/* ------- Navegação e controles ------- */
document.querySelectorAll('.tabbar button').forEach(b=>b.addEventListener('click',()=>{
  document.querySelectorAll('.tabbar button').forEach(x=>x.classList.toggle('ativa',x===b));
  document.querySelectorAll('.view').forEach(v=>v.classList.toggle('ativa',v.id==='view-'+b.dataset.view));
  window.scrollTo({top:0});
}));
$('#btnNovoTopo').addEventListener('click',()=>abrirLancamento(null));
$('#btnNovoLanc').addEventListener('click',()=>abrirLancamento(null));
$('#btnNovaConta').addEventListener('click',()=>abrirConta(null));
$('#btnNovaMeta').addEventListener('click',()=>abrirMeta(null));
$('#btnMesAnt').addEventListener('click',()=>{ mesResumo=deslocarMes(mesResumo,-1); renderResumo(); });
$('#btnMesProx').addEventListener('click',()=>{ mesResumo=deslocarMes(mesResumo,1); renderResumo(); });
$('#filtroMes').addEventListener('change',renderLancamentos);
$('#filtroTipo').addEventListener('change',renderLancamentos);
document.querySelectorAll('[data-fechar]').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));

/* ------- Personalização e dados ------- */
const CORES=['#059669','#0ea5e9','#7c3aed','#db2777','#ea580c','#111827','#b45309','#0f766e'];
$('#swatches').innerHTML=CORES.map(c=>`<button type="button" style="background:${c}" data-cor="${c}" aria-label="Cor ${c}"></button>`).join('');
$('#swatches').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{ $('#bizCorInput').value=b.dataset.cor; }));
$('#formBiz').addEventListener('submit',e=>{
  e.preventDefault();
  db.biz.nome=$('#bizNomeInput').value.trim()||db.biz.nome;
  db.biz.logo=($('#bizLogoInput').value.trim()||db.biz.nome.slice(0,2)).toUpperCase();
  db.biz.cor=$('#bizCorInput').value; save(); aplicarBiz(); toast('Personalização salva.');
});
$('#btnBackup').addEventListener('click',()=>{
  const blob=new Blob([JSON.stringify(db,null,2)],{type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='financeiro-backup.json'; a.click(); URL.revokeObjectURL(a.href);
});
$('#fileRestore').addEventListener('change',e=>{
  const f=e.target.files[0]; if(!f) return;
  f.text().then(t=>{ try{ const novo=JSON.parse(t); if(!novo.biz||!Array.isArray(novo.lancamentos)||!Array.isArray(novo.contas)||!Array.isArray(novo.metas)) throw 0; db=novo; save(); mesResumo=mesAtual(); $('#filtroMes').value=mesAtual(); renderTudo(); toast('Backup restaurado.'); }catch(_){ toast('Arquivo de backup inválido.'); } });
});
$('#btnReset').addEventListener('click',()=>{ if(confirm('Apagar todos os dados e voltar à demonstração?')){ localStorage.removeItem(KEY); load(); mesResumo=mesAtual(); $('#filtroMes').value=mesAtual(); renderTudo(); toast('Demonstração restaurada.'); } });

/* ------- API para testes ------- */
window.FinAPI={getDB:()=>db,totaisDoMes,despesasPorCategoria,contasVencidas,proximosVencimentos,progressoMeta,marcarContaPaga,adicionarAporte,adicionarLancamento,KEY};

/* ------- Início ------- */
load();
mesResumo=mesAtual();
$('#filtroMes').value=mesAtual();
renderTudo();
if('serviceWorker' in navigator){ navigator.serviceWorker.register('sw.js').catch(()=>{}); }

/* ------- Tema claro/escuro (salvo nas configurações) ------- */
function normalizarTema(){ if(db&&db.biz&&!['auto','claro','escuro'].includes(db.biz.tema)) db.biz.tema='auto'; }
function aplicarTema(){
  normalizarTema(); if(!db||!db.biz) return;
  const mq=window.matchMedia?window.matchMedia('(prefers-color-scheme: dark)'):null;
  const t=db.biz.tema==='escuro'?'escuro':db.biz.tema==='claro'?'claro':(mq&&mq.matches?'escuro':'claro');
  document.documentElement.setAttribute('data-tema',t);
  document.querySelectorAll('#segTema button').forEach(b=>b.classList.toggle('ativa',b.dataset.tema===db.biz.tema));
}
if(window.matchMedia){ const mqT=window.matchMedia('(prefers-color-scheme: dark)'); if(mqT.addEventListener) mqT.addEventListener('change',()=>{ if(db&&db.biz&&(db.biz.tema||'auto')==='auto') aplicarTema(); }); }
document.querySelectorAll('#segTema button').forEach(b=>b.addEventListener('click',()=>{ db.biz.tema=b.dataset.tema; save(); aplicarTema(); toast('Aparência atualizada.'); }));
aplicarTema();
