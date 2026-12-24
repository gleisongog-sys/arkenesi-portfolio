'use strict';
const KEY='arkenesi_igreja_v1';
const $=s=>document.querySelector(s);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const hoje=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const somaDias=(iso,n)=>{const d=new Date(iso+'T12:00:00');d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const somaMeses=(iso,k)=>{const [a,m,d]=iso.split('-').map(Number);const total=(a*12+(m-1))+k;const na=Math.floor(total/12), nm=(total%12)+1;const ultimo=new Date(na,nm,0).getDate();return na+'-'+String(nm).padStart(2,'0')+'-'+String(Math.min(d,ultimo)).padStart(2,'0')};
const stepData=(iso,freq)=>freq==='semanal'?somaDias(iso,7):somaMeses(iso,1);
const mesDe=iso=>String(iso||'').slice(0,7);
const mesAtual=()=>hoje().slice(0,7);
const isoNoMes=(ym,dia)=>{const [a,m]=ym.split('-').map(Number);const ultimo=new Date(a,m,0).getDate();return ym+'-'+String(Math.min(dia,ultimo)).padStart(2,'0')};
const fmtData=iso=>{const d=new Date(iso+'T12:00:00');return d.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric'})};
const fmtMes=ym=>{const d=new Date(ym+'-15T12:00:00');return d.toLocaleDateString('pt-BR',{month:'long',year:'numeric'})};
const fmtMesCurto=ym=>{const d=new Date(ym+'-15T12:00:00');return d.toLocaleDateString('pt-BR',{month:'short',year:'2-digit'})};
const fmtBRL=v=>'R$ '+Number(v||0).toFixed(2).replace('.',',').replace(/\B(?=(\d{3})+(?!\d))/g,'.');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const diffDias=(a,b)=>Math.round((new Date(a+'T12:00:00')-new Date(b+'T12:00:00'))/86400000);
const semAcento=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const freqRotulo=f=>f==='semanal'?'toda semana':'todo mês';

const CATS_RECEITA=['Dízimos','Ofertas','Contribuições','Campanhas','Outros'];
const CATS_DESPESA=['Estrutura','Contas','Manutenção','Ministérios','Ação social','Transporte','Outros'];

function seed(){
    if (!ArkStorage.isDemo) {
      return {biz:{nome:'Meu negócio',logo:'MN',logoImg:null,cor:'#b45309',tema:'claro'},lancamentos:[],contas:[],metas:[],orcamentos:[]};
    }
  const ym=mesAtual(), h=hoje();
  const lancamentos=[];
  // Meses anteriores (para o comparativo de 6 meses ter histórico real)
  for(let i=5;i>=1;i--){
    const ymp=deslocarMes(ym,-i);
    lancamentos.push({id:uid(),tipo:'receita',descricao:'Dízimos do mês',categoria:'Dízimos',valor:4200,data:isoNoMes(ymp,5),pago:true,frequencia:null,serieId:null,recorrenciaId:null});
    lancamentos.push({id:uid(),tipo:'receita',descricao:'Ofertas dos cultos',categoria:'Ofertas',valor:1180+((5-i)*40),data:isoNoMes(ymp,12),pago:true,frequencia:null,serieId:null,recorrenciaId:null});
    lancamentos.push({id:uid(),tipo:'despesa',descricao:'Aluguel do templo',categoria:'Estrutura',valor:1800,data:isoNoMes(ymp,10),pago:true,frequencia:null,serieId:null,recorrenciaId:null});
    lancamentos.push({id:uid(),tipo:'despesa',descricao:'Energia elétrica e água do templo',categoria:'Contas',valor:560+((5-i)*30),data:isoNoMes(ymp,8),pago:true,frequencia:null,serieId:null,recorrenciaId:null});
    lancamentos.push({id:uid(),tipo:'despesa',descricao:'Material de limpeza e copa',categoria:'Manutenção',valor:240+((5-i)*10),data:isoNoMes(ymp,15),pago:true,frequencia:null,serieId:null,recorrenciaId:null});
  }
  const salId=uid(), ctInt=uid(), ctEne=uid();
  lancamentos.push(
    {id:salId,tipo:'receita',descricao:'Dízimos do mês',categoria:'Dízimos',valor:4200,data:isoNoMes(ym,5),pago:true,frequencia:'mensal',serieId:salId,recorrenciaId:null},
    {id:uid(),tipo:'receita',descricao:'Ofertas dos cultos',categoria:'Ofertas',valor:1340,data:isoNoMes(ym,12),pago:true,frequencia:null,serieId:null,recorrenciaId:null},
    {id:uid(),tipo:'receita',descricao:'Campanha da reforma do telhado',categoria:'Campanhas',valor:800,data:isoNoMes(ym,14),pago:true,frequencia:null,serieId:null,recorrenciaId:null},
    {id:uid(),tipo:'receita',descricao:'Contribuições de membros',categoria:'Contribuições',valor:450,data:isoNoMes(ym,20),pago:false,frequencia:null,serieId:null,recorrenciaId:null},
    {id:uid(),tipo:'despesa',descricao:'Aluguel do templo',categoria:'Estrutura',valor:1800,data:isoNoMes(ym,10),pago:true,frequencia:null,serieId:null,recorrenciaId:null},
    {id:uid(),tipo:'despesa',descricao:'Energia elétrica e água do templo',categoria:'Contas',valor:642,data:isoNoMes(ym,8),pago:true,frequencia:null,serieId:null,recorrenciaId:null},
    {id:uid(),tipo:'despesa',descricao:'Material de limpeza e copa',categoria:'Manutenção',valor:315,data:isoNoMes(ym,15),pago:true,frequencia:null,serieId:null,recorrenciaId:null},
    {id:uid(),tipo:'despesa',descricao:'Cestas básicas da ação social',categoria:'Ação social',valor:480,data:isoNoMes(ym,16),pago:true,frequencia:null,serieId:null,recorrenciaId:null},
    {id:uid(),tipo:'despesa',descricao:'Manutenção do som e dos instrumentos',categoria:'Manutenção',valor:450,data:isoNoMes(ym,18),pago:false,frequencia:null,serieId:null,recorrenciaId:null}
  );
  return {
    biz:{nome:'Tesouraria da Comunidade',logo:'TC',logoImg:null,cor:'#b45309',tema:'claro'},
    lancamentos,
    contas:[
      {id:ctInt,tipo:'pagar',descricao:'Internet do templo',valor:119.9,data:somaDias(h,-3),recorrente:true,frequencia:'mensal',serieId:ctInt,paga:false,lancamentoId:null},
      {id:ctEne,tipo:'pagar',descricao:'Conta de energia do templo',valor:386.4,data:somaDias(h,2),recorrente:true,frequencia:'mensal',serieId:ctEne,paga:false,lancamentoId:null},
      {id:uid(),tipo:'pagar',descricao:'Conta de água do templo',valor:152.7,data:somaDias(h,6),recorrente:false,frequencia:null,serieId:null,paga:false,lancamentoId:null}
    ],
    metas:[
      {id:uid(),nome:'Reforma do telhado',alvo:5000,guardado:1500},
      {id:uid(),nome:'Fundo social e missões',alvo:10000,guardado:3200}
    ],
    orcamentos:[
      {id:uid(),categoria:'Manutenção',limite:750},
      {id:uid(),categoria:'Ação social',limite:600}
    ]
  };
}
let db;
function normalizarDb(){
  if(!db||typeof db!=='object') return;
  if(!db.biz) db.biz={nome:'Tesouraria da Comunidade',logo:'TC',logoImg:null,cor:'#b45309',tema:'claro'};
  if(db.biz.logoImg===undefined) db.biz.logoImg=null;
  if(!Array.isArray(db.lancamentos)) db.lancamentos=[];
  if(!Array.isArray(db.contas)) db.contas=[];
  if(!Array.isArray(db.metas)) db.metas=[];
  if(!Array.isArray(db.orcamentos)) db.orcamentos=[];
  db.contas.forEach(c=>{
    if(!c.frequencia) c.frequencia=c.recorrente?'mensal':null;
    c.recorrente=!!c.frequencia;
    if(c.frequencia&&!c.serieId) c.serieId=c.id;
    if(c.serieId===undefined) c.serieId=null;
  });
  db.lancamentos.forEach(l=>{
    if(l.frequencia===undefined) l.frequencia=null;
    if(l.frequencia&&!l.serieId) l.serieId=l.id;
    if(l.serieId===undefined) l.serieId=null;
    if(l.recorrenciaId===undefined) l.recorrenciaId=null;
  });
}
function load(){ try{ db=JSON.parse(ArkStorage.local.getItem(KEY))||null; }catch(e){ db=null; } if(!db||!db.biz||!Array.isArray(db.lancamentos)){ ArkStorage.assertFresh(KEY); db=seed(); } normalizarDb(); save(); }
function save(){ ArkStorage.local.setItem(KEY,JSON.stringify(db)); }
function toast(msg){ const t=$('#toast'); t.textContent=msg; t.classList.add('show'); setTimeout(()=>t.classList.remove('show'),2200); }

/* ------- Cálculos base (usados pelo resumo e pelos testes) ------- */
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
  const lanc={id:uid(),tipo:c.tipo==='pagar'?'despesa':'receita',descricao:c.descricao,categoria:'Contas',valor:Number(c.valor||0),data:hoje(),pago:true,contaId:c.id,frequencia:null,serieId:null,recorrenciaId:null};
  db.lancamentos.push(lanc); c.lancamentoId=lanc.id;
  // Recorrência: gera a próxima ocorrência da série (sem duplicar)
  if(c.frequencia){
    const sid=c.serieId||c.id, prox=stepData(c.data,c.frequencia);
    if(!db.contas.some(x=>(x.serieId||x.id)===sid&&x.data===prox)){
      db.contas.push({id:uid(),tipo:c.tipo,descricao:c.descricao,valor:Number(c.valor||0),data:prox,recorrente:true,frequencia:c.frequencia,serieId:sid,paga:false,lancamentoId:null});
    }
  }
  save(); return lanc;
}
function adicionarAporte(id,valor){
  const m=db.metas.find(x=>x.id===id); if(!m) return null;
  m.guardado=Number(m.guardado||0)+Number(valor||0); save(); return m;
}
function adicionarLancamento(dados){
  const l={id:uid(),tipo:dados.tipo,descricao:dados.descricao,categoria:dados.categoria,valor:Number(dados.valor||0),data:dados.data,pago:!!dados.pago,frequencia:dados.frequencia||null,serieId:null,recorrenciaId:null};
  if(l.frequencia) l.serieId=l.id;
  db.lancamentos.push(l); save(); return l;
}
function adicionarConta(dados){
  const c={id:uid(),tipo:dados.tipo,descricao:dados.descricao,valor:Number(dados.valor||0),data:dados.data,recorrente:!!dados.frequencia,frequencia:dados.frequencia||null,serieId:null,paga:false,lancamentoId:null};
  if(c.frequencia) c.serieId=c.id;
  db.contas.push(c); save(); return c;
}

/* ------- Recorrências de lançamentos ------- */
function ocorrenciasAte(t,ate){
  const datas=[]; let k=0;
  while(k<120){
    const d=t.frequencia==='semanal'?somaDias(t.data,7*k):somaMeses(t.data,k);
    if(d>ate) break;
    datas.push(d); k++;
  }
  return datas;
}
function ocorrenciaJaLancada(templateId,data){ return db.lancamentos.some(x=>x.recorrenciaId===templateId&&x.data===data); }
function ocorrenciasPendentes(){
  const h=hoje(), out=[];
  db.lancamentos.filter(l=>l.frequencia).forEach(t=>{
    ocorrenciasAte(t,h).forEach(d=>{
      if(d===t.data) return;
      if(ocorrenciaJaLancada(t.id,d)) return;
      out.push({templateId:t.id,data:d,tipo:t.tipo,descricao:t.descricao,categoria:t.categoria,valor:Number(t.valor||0)});
    });
  });
  return out.sort((a,b)=>a.data.localeCompare(b.data)).slice(-12);
}
function lancarOcorrencia(templateId,data){
  const t=db.lancamentos.find(x=>x.id===templateId);
  if(!t||!t.frequencia) return null;
  if(ocorrenciaJaLancada(templateId,data)) return null;
  const l={id:uid(),tipo:t.tipo,descricao:t.descricao,categoria:t.categoria,valor:Number(t.valor||0),data,pago:!!t.pago,frequencia:null,serieId:null,recorrenciaId:templateId};
  db.lancamentos.push(l); save(); return l;
}

/* ------- Fluxo projetado ------- */
function seriesDeContas(){
  const mapa={};
  db.contas.filter(c=>c.frequencia).forEach(c=>{
    const sid=c.serieId||c.id;
    if(!mapa[sid]||c.data>mapa[sid].ultimaData) mapa[sid]={frequencia:c.frequencia,tipo:c.tipo,descricao:c.descricao,valor:Number(c.valor||0),ultimaData:c.data};
  });
  return Object.values(mapa);
}
function fluxoProjetado(dias){
  dias=dias||30;
  const h=hoje(), fim=somaDias(h,dias);
  let saldoAtual=0;
  db.lancamentos.forEach(l=>{ if(l.pago&&l.data<=h) saldoAtual+=(l.tipo==='receita'?1:-1)*Number(l.valor||0); });
  const itens=[];
  const push=(data,descricao,valor)=>itens.push({data,descricao,valor});
  // Contas em aberto com vencimento até o fim da janela (inclui vencidas)
  db.contas.filter(c=>!c.paga&&c.data<=fim).forEach(c=>push(c.data,c.descricao,(c.tipo==='receber'?1:-1)*Number(c.valor||0)));
  // Próximos passos das séries recorrentes de contas (após a última conta da série)
  seriesDeContas().forEach(s=>{
    let d=stepData(s.ultimaData,s.frequencia), guard=0;
    while(d<=fim&&guard++<40){ push(d,s.descricao,(s.tipo==='receber'?1:-1)*s.valor); d=stepData(d,s.frequencia); }
  });
  // Lançamentos pendentes até o fim da janela
  db.lancamentos.filter(l=>!l.pago&&l.data<=fim).forEach(l=>push(l.data,l.descricao,(l.tipo==='receita'?1:-1)*Number(l.valor||0)));
  // Ocorrências de lançamentos recorrentes (vencidas a lançar + futuras), sem duplicar
  db.lancamentos.filter(l=>l.frequencia).forEach(t=>{
    ocorrenciasAte(t,fim).forEach(d=>{
      if(d===t.data) return;
      if(ocorrenciaJaLancada(t.id,d)) return;
      push(d,t.descricao+' (recorrência)',(t.tipo==='receita'?1:-1)*Number(t.valor||0));
    });
  });
  itens.sort((a,b)=>a.data.localeCompare(b.data));
  const receber=itens.filter(i=>i.valor>0).reduce((s,i)=>s+i.valor,0);
  const pagar=itens.filter(i=>i.valor<0).reduce((s,i)=>s-i.valor,0);
  const saldoProjetado=saldoAtual+receber-pagar;
  return {saldoAtual,receber,pagar,saldoProjetado,negativo:saldoProjetado<0,itens,fim};
}

/* ------- Orçamento por categoria ------- */
function usoOrcamento(categoria,ym){
  return db.lancamentos.filter(l=>l.tipo==='despesa'&&l.categoria===categoria&&mesDe(l.data)===(ym||mesAtual())).reduce((s,l)=>s+Number(l.valor||0),0);
}
function statusOrcamento(o,ym){
  const usado=usoOrcamento(o.categoria,ym), limite=Number(o.limite||0);
  const pct=limite>0?(usado/limite)*100:0;
  return {usado,limite,pct,estado:pct>=100?'estourado':pct>=85?'perto':'ok'};
}
function definirOrcamento(categoria,limite){
  let o=db.orcamentos.find(x=>x.categoria===categoria);
  if(o){ o.limite=Number(limite||0); }
  else { o={id:uid(),categoria,limite:Number(limite||0)}; db.orcamentos.push(o); }
  save(); return o;
}

/* ------- Relatórios ------- */
function comparativoMeses(n){
  n=n||6;
  const arr=[], ym=mesAtual();
  for(let i=n-1;i>=0;i--){
    const m=deslocarMes(ym,-i), t=totaisDoMes(m);
    arr.push({ym:m,receitas:t.receitas,despesas:t.despesas,saldo:t.saldo});
  }
  return arr;
}
function csvEsc(v){ const s=String(v??''); return /[";\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s; }
function gerarCSV(lista){
  const linhas=[['Data','Tipo','Descrição','Categoria','Valor','Status']];
  [...lista].sort((a,b)=>a.data.localeCompare(b.data)).forEach(l=>{
    linhas.push([fmtData(l.data),l.tipo==='receita'?'Receita':'Despesa',l.descricao,l.categoria,Number(l.valor||0).toFixed(2).replace('.',','),l.pago?(l.tipo==='receita'?'Recebido':'Pago'):'Pendente']);
  });
  return '\uFEFF'+linhas.map(r=>r.map(csvEsc).join(';')).join('\r\n');
}
function baixarArquivo(nome,conteudo,tipo){
  const blob=new Blob([conteudo],{type:tipo});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=nome; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),600);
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
  renderFluxo();
  renderRecorrenciasPendentes();
  const cats=despesasPorCategoria(mesResumo);
  const max=cats.length?cats[0].valor:0;
  $('#graficoCategorias').innerHTML= cats.length? cats.map(c=>`<div class="barra-row"><div class="barra-top"><span>${esc(c.categoria)}</span><strong>${fmtBRL(c.valor)}${t.despesas?` · ${Math.round(c.valor/t.despesas*100)}%`:''}</strong></div><div class="barra-fundo"><div class="barra-fill" style="width:${max?Math.round(c.valor/max*100):0}%"></div></div></div>`).join('') : '<div class="vazio">Sem despesas neste mês.</div>';
  renderOrcamentos();
  renderComparativo();
  const venc=contasVencidas();
  $('#resumoVencidas').innerHTML= venc.length? `<div class="alerta-vencidas"><h4>⚠️ Contas vencidas (${venc.length})</h4>${venc.map(c=>`<div class="item"><span>${esc(c.descricao)} — venceu ${fmtData(c.data)}</span><strong>${fmtBRL(c.valor)}</strong></div>`).join('')}</div>` : '';
  const prox=proximosVencimentos(7);
  $('#resumoProximos').innerHTML= prox.length? prox.map(c=>`<div class="card linha-flex"><div><strong>${esc(c.descricao)}</strong><div class="muted">${c.tipo==='pagar'?'A pagar':'A receber'} · vence ${fmtData(c.data)}</div></div><strong>${fmtBRL(c.valor)}</strong></div>`).join('') : '<div class="card vazio">Nenhum vencimento nos próximos 7 dias.</div>';
}
function renderFluxo(){
  const f=fluxoProjetado(30);
  $('#fluxoSaldoAtual').textContent=fmtBRL(f.saldoAtual);
  $('#fluxoSaldoAtual').style.color=f.saldoAtual<0?'var(--neg)':'inherit';
  const sp=$('#fluxoProjetado');
  sp.textContent=fmtBRL(f.saldoProjetado);
  sp.style.color=f.negativo?'var(--neg)':'var(--pos)';
  $('#fluxoReceber').textContent=fmtBRL(f.receber);
  $('#fluxoPagar').textContent=fmtBRL(f.pagar);
  $('#fluxoAlerta').innerHTML= f.negativo? `<div class="alerta-neg">⚠️ <strong>Saldo projetado negativo</strong> em 30 dias (${fmtBRL(f.saldoProjetado)}). Revise os gastos ou antecipe receitas.</div>` : '';
  const vis=f.itens.slice(0,10);
  $('#fluxoItens').innerHTML= f.itens.length? vis.map(i=>`<div class="fluxo-item"><span>${fmtData(i.data)} · ${esc(i.descricao)}</span><strong style="color:${i.valor>=0?'var(--pos)':'var(--neg)'}">${i.valor>=0?'+':'−'} ${fmtBRL(Math.abs(i.valor))}</strong></div>`).join('')+(f.itens.length>vis.length?`<div class="muted" style="margin-top:6px">+ ${f.itens.length-vis.length} outros movimentos previstos</div>`:'') : '<div class="muted" style="margin-top:8px">Nada previsto para os próximos 30 dias.</div>';
}
function renderRecorrenciasPendentes(){
  const pend=ocorrenciasPendentes();
  $('#resumoRecorrencias').innerHTML= pend.length? `<h2 class="titulo-view">Recorrências a lançar</h2><div class="lista">${pend.map(o=>`<div class="card"><div class="linha-flex"><div><strong>${esc(o.descricao)}</strong><div class="muted">${esc(o.categoria)} · ${diffDias(o.data,hoje())===0?'vence hoje':'venceu '+fmtData(o.data)}</div></div><div style="text-align:right"><div class="lanc-valor ${o.tipo}">${o.tipo==='receita'?'+':'−'} ${fmtBRL(o.valor)}</div><button class="btn mini" data-lancar-oc="${o.templateId}|${o.data}" style="margin-top:6px">Lançar</button></div></div></div>`).join('')}</div>` : '';
  $('#resumoRecorrencias').querySelectorAll('[data-lancar-oc]').forEach(b=>b.addEventListener('click',()=>{
    const [tid,data]=b.dataset.lancarOc.split('|');
    if(lancarOcorrencia(tid,data)){ renderTudo(); toast('Ocorrência lançada.'); }
  }));
}
function renderOrcamentos(){
  const el=$('#orcamentoLista');
  if(!db.orcamentos.length){ el.innerHTML='<div class="card vazio">Nenhum limite definido. Toque em "+ Definir limite" para acompanhar uma categoria.</div>'; return; }
  el.innerHTML= db.orcamentos.map(o=>{
    const s=statusOrcamento(o,mesResumo);
    const cls=s.estado==='estourado'?'estourado':s.estado==='perto'?'perto':'';
    const badge=s.estado==='estourado'?'<span class="badge b-vencida">estourado</span>':s.estado==='perto'?'<span class="badge b-vencendo">perto do limite</span>':'<span class="badge b-pago">dentro do limite</span>';
    return `<div class="card clicavel" data-orc="${o.id}"><div class="barra-top"><span><strong>${esc(o.categoria)}</strong> ${badge}</span><strong>${fmtBRL(s.usado)} de ${fmtBRL(s.limite)} · ${Math.round(s.pct)}%</strong></div><div class="barra-fundo"><div class="barra-fill ${cls}" style="width:${Math.min(100,Math.round(s.pct))}%"></div></div></div>`;
  }).join('');
  el.querySelectorAll('[data-orc]').forEach(c=>c.addEventListener('click',()=>abrirOrcamento(c.dataset.orc)));
}
function renderComparativo(){
  const lista=comparativoMeses(6);
  const max=Math.max(1,...lista.flatMap(m=>[m.receitas,m.despesas]));
  $('#comparativoLista').innerHTML= lista.map(m=>`<div class="comp-mes"><div class="linha-flex"><strong style="text-transform:capitalize">${esc(fmtMesCurto(m.ym))}</strong><span class="muted">Saldo <strong style="color:${m.saldo<0?'var(--neg)':'var(--pos)'}">${fmtBRL(m.saldo)}</strong></span></div><div class="barra-row" style="margin-top:8px"><div class="barra-top"><span class="muted">Receitas</span><span>${fmtBRL(m.receitas)}</span></div><div class="barra-fundo mini"><div class="barra-fill pos" style="width:${Math.round(m.receitas/max*100)}%"></div></div></div><div class="barra-row"><div class="barra-top"><span class="muted">Despesas</span><span>${fmtBRL(m.despesas)}</span></div><div class="barra-fundo mini"><div class="barra-fill neg" style="width:${Math.round(m.despesas/max*100)}%"></div></div></div></div>`).join('');
}

/* ------- Lançamentos ------- */
function lancamentosFiltrados(){
  const ym=$('#filtroMes').value||mesAtual(), tipo=$('#filtroTipo').value, cat=$('#filtroCategoria').value||'todas', busca=semAcento(($('#filtroBusca').value||'').trim());
  return db.lancamentos.filter(l=>{
    if(mesDe(l.data)!==ym) return false;
    if(tipo!=='todos'&&l.tipo!==tipo) return false;
    if(cat!=='todas'&&l.categoria!==cat) return false;
    if(busca&&!semAcento(l.descricao).includes(busca)) return false;
    return true;
  }).sort((a,b)=>b.data.localeCompare(a.data));
}
function preencherFiltroCategorias(){
  const sel=$('#filtroCategoria'), atual=sel.value||'todas';
  const cats=[...new Set([...CATS_RECEITA,...CATS_DESPESA,...db.lancamentos.map(l=>l.categoria)])];
  sel.innerHTML='<option value="todas">Categorias</option>'+cats.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join('');
  sel.value=cats.includes(atual)?atual:'todas';
}
function renderLancamentos(){
  const lista=lancamentosFiltrados();
  const rec=lista.filter(l=>l.tipo==='receita').reduce((s,l)=>s+Number(l.valor||0),0);
  const des=lista.filter(l=>l.tipo==='despesa').reduce((s,l)=>s+Number(l.valor||0),0);
  $('#totaisFiltro').innerHTML=`<div class="linha-flex"><span class="muted">Receitas</span><span class="valor-pos">${fmtBRL(rec)}</span></div><div class="linha-flex" style="margin-top:6px"><span class="muted">Despesas</span><span class="valor-neg">${fmtBRL(des)}</span></div><div class="linha-flex" style="margin-top:6px"><span class="muted">Saldo do filtro</span><strong>${fmtBRL(rec-des)}</strong></div>`;
  $('#listaLancamentos').innerHTML= lista.length? lista.map(l=>`<div class="card clicavel" data-lc="${l.id}"><div class="linha-flex"><div><strong>${esc(l.descricao)}</strong><div class="muted">${esc(l.categoria)} · ${fmtData(l.data)}</div><span class="badge ${l.pago?'b-pago':'b-pendente'}">${l.pago?(l.tipo==='receita'?'recebido':'pago'):'pendente'}</span> ${l.frequencia?`<span class="badge b-recorrente">${freqRotulo(l.frequencia)}</span>`:l.recorrenciaId?'<span class="badge b-recorrente">recorrência</span>':''}</div><span class="lanc-valor ${l.tipo}">${l.tipo==='receita'?'+':'−'} ${fmtBRL(l.valor)}</span></div></div>`).join('') : '<div class="card vazio">Nenhum lançamento neste filtro.</div>';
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
  $('#listaContas').innerHTML= lista.length? lista.map(c=>`<div class="card"><div class="linha-flex"><div data-ct="${c.id}" style="flex:1;cursor:pointer"><strong>${esc(c.descricao)}</strong><div class="muted">${c.tipo==='pagar'?'A pagar':'A receber'} · vence ${fmtData(c.data)}${c.frequencia?' · recorrente':''}</div>${badgeConta(c)} ${c.frequencia?`<span class="badge b-recorrente">${freqRotulo(c.frequencia)}</span>`:''}</div><div style="text-align:right"><div class="lanc-valor ${c.tipo==='pagar'?'despesa':'receita'}">${fmtBRL(c.valor)}</div>${!c.paga?`<button class="btn mini" data-pagar="${c.id}" style="margin-top:6px">Marcar paga</button>`:''}</div></div></div>`).join('') : '<div class="card vazio">Nenhuma conta cadastrada.</div>';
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
  $('#bizName').textContent=db.biz.nome;
  const lb=$('#logoBox');
  if(db.biz.logoImg){ lb.innerHTML='<img src="'+db.biz.logoImg+'" alt="">'; lb.classList.add('com-foto'); }
  else { lb.innerHTML=''; lb.textContent=db.biz.logo||db.biz.nome.slice(0,2).toUpperCase(); lb.classList.remove('com-foto'); }
  const pv=$('#logoPreview');
  if(db.biz.logoImg){ pv.innerHTML='<img src="'+db.biz.logoImg+'" alt="">'; pv.classList.add('com-foto'); }
  else { pv.innerHTML=''; pv.textContent=db.biz.logo||db.biz.nome.slice(0,2).toUpperCase(); pv.classList.remove('com-foto'); }
  $('#btnRemoverLogo').hidden=!db.biz.logoImg;
  $('#bizNomeInput').value=db.biz.nome; $('#bizLogoInput').value=db.biz.logo||''; $('#bizCorInput').value=db.biz.cor;
  document.title=db.biz.nome+' — Financeiro';
}
function renderTudo(){ aplicarBiz(); preencherFiltroCategorias(); renderResumo(); renderLancamentos(); renderContas(); renderMetas(); }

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
  $('#lcRecorrencia').value=l&&l.frequencia?l.frequencia:'nao';
  $('#btnExcluirLc').hidden=!l; $('#dlgLancamento').showModal();
}
$('#lcTipo').addEventListener('change',()=>preencherCategorias($('#lcTipo').value,null));
$('#formLancamento').addEventListener('submit',e=>{
  e.preventDefault();
  const id=$('#lcId').value;
  const dados={tipo:$('#lcTipo').value,descricao:$('#lcDescricao').value.trim(),categoria:$('#lcCategoria').value,valor:Number($('#lcValor').value)||0,data:$('#lcData').value,pago:$('#lcPago').value==='true',frequencia:$('#lcRecorrencia').value==='nao'?null:$('#lcRecorrencia').value};
  if(!dados.descricao||!dados.data) return;
  if(id){ const rec=db.lancamentos.find(l=>l.id===id); Object.assign(rec,dados); if(rec.frequencia&&!rec.serieId) rec.serieId=rec.id; if(!rec.frequencia) rec.serieId=rec.recorrenciaId?rec.serieId:null; save(); }
  else adicionarLancamento(dados);
  $('#dlgLancamento').close();
  mesResumo=mesDe(dados.data); $('#filtroMes').value=mesDe(dados.data);
  renderResumo(); renderLancamentos(); preencherFiltroCategorias(); toast('Lançamento salvo.');
});
$('#btnExcluirLc').addEventListener('click',async ()=>{ if(!await confirmarAcao('Excluir este lançamento?', 'Excluir')) return; db.lancamentos=db.lancamentos.filter(l=>l.id!==$('#lcId').value); save(); $('#dlgLancamento').close(); renderResumo(); renderLancamentos(); preencherFiltroCategorias(); toast('Lançamento excluído.'); });

/* ------- Conta: abrir/salvar/excluir ------- */
function abrirConta(id){
  const c=db.contas.find(x=>x.id===id);
  $('#dlgContaTitulo').textContent=c?'Editar conta':'Nova conta';
  $('#ctId').value=c?c.id:''; $('#ctTipo').value=c?c.tipo:'pagar'; $('#ctDescricao').value=c?c.descricao:'';
  $('#ctValor').value=c?c.valor:''; $('#ctData').value=c?c.data:hoje(); $('#ctRecorrente').value=c&&c.frequencia?c.frequencia:'nao';
  $('#btnExcluirCt').hidden=!c; $('#dlgConta').showModal();
}
$('#formConta').addEventListener('submit',e=>{
  e.preventDefault();
  const id=$('#ctId').value;
  const freq=$('#ctRecorrente').value==='nao'?null:$('#ctRecorrente').value;
  const dados={tipo:$('#ctTipo').value,descricao:$('#ctDescricao').value.trim(),valor:Number($('#ctValor').value)||0,data:$('#ctData').value,frequencia:freq,recorrente:!!freq};
  if(!dados.descricao||!dados.data) return;
  if(id){ const rec=db.contas.find(c=>c.id===id); Object.assign(rec,dados); if(rec.frequencia&&!rec.serieId) rec.serieId=rec.id; save(); }
  else adicionarConta(dados);
  $('#dlgConta').close(); renderContas(); renderResumo(); toast('Conta salva.');
});
$('#btnExcluirCt').addEventListener('click',async ()=>{ if(!await confirmarAcao('Excluir esta conta?', 'Excluir')) return; db.contas=db.contas.filter(c=>c.id!==$('#ctId').value); save(); $('#dlgConta').close(); renderContas(); renderResumo(); toast('Conta excluída.'); });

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
$('#btnExcluirMt').addEventListener('click',async ()=>{ if(!await confirmarAcao('Excluir esta meta?', 'Excluir')) return; db.metas=db.metas.filter(m=>m.id!==$('#mtId').value); save(); $('#dlgMeta').close(); renderMetas(); toast('Meta excluída.'); });

/* ------- Orçamento: abrir/salvar/excluir ------- */
function abrirOrcamento(id){
  const o=db.orcamentos.find(x=>x.id===id);
  $('#dlgOrcTitulo').textContent=o?'Editar limite':'Definir limite';
  $('#orcId').value=o?o.id:'';
  $('#orcCategoria').innerHTML=CATS_DESPESA.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join('');
  if(o) $('#orcCategoria').value=o.categoria;
  $('#orcLimite').value=o?o.limite:'';
  $('#btnExcluirOrc').hidden=!o; $('#dlgOrcamento').showModal();
}
$('#formOrcamento').addEventListener('submit',e=>{
  e.preventDefault();
  const id=$('#orcId').value, cat=$('#orcCategoria').value, limite=Number($('#orcLimite').value)||0;
  if(id){ const rec=db.orcamentos.find(x=>x.id===id); const outro=db.orcamentos.find(x=>x.categoria===cat&&x.id!==id); if(outro) db.orcamentos=db.orcamentos.filter(x=>x.id!==outro.id); Object.assign(rec,{categoria:cat,limite}); save(); }
  else definirOrcamento(cat,limite);
  $('#dlgOrcamento').close(); renderOrcamentos(); toast('Limite salvo.');
});
$('#btnExcluirOrc').addEventListener('click',async ()=>{ if(!await confirmarAcao('Excluir este limite?', 'Excluir')) return; db.orcamentos=db.orcamentos.filter(x=>x.id!==$('#orcId').value); save(); $('#dlgOrcamento').close(); renderOrcamentos(); toast('Limite excluído.'); });

/* ------- Navegação e controles ------- */
document.querySelectorAll('.tabbar button').forEach(b=>b.addEventListener('click',()=>{
  document.querySelectorAll('.tabbar button').forEach(x=>x.classList.toggle('ativa',x===b));
  document.querySelectorAll('.view').forEach(v=>v.classList.toggle('ativa',v.id==='view-'+b.dataset.view));
  window.scrollTo({top:0});
}));
/* ------- Menu (☰): gaveta lateral esquerda com Guia e Ajustes ------- */
const menuTopoEl=$('#menuTopo'),gavetaFundoEl=$('#gavetaFundo'),btnMenuEl=$('#btnMenuTopo');
function menuAberto(){ return menuTopoEl.classList.contains('aberta'); }
function abrirMenu(){ menuTopoEl.classList.add('aberta'); gavetaFundoEl.classList.add('aberta'); btnMenuEl.setAttribute('aria-expanded','true'); }
function fecharMenu(){ menuTopoEl.classList.remove('aberta'); gavetaFundoEl.classList.remove('aberta'); btnMenuEl.setAttribute('aria-expanded','false'); }
function ativarView(nome){ document.querySelectorAll('.tabbar button').forEach(x=>x.classList.toggle('ativa',x.dataset.view===nome)); document.querySelectorAll('.view').forEach(v=>v.classList.toggle('ativa',v.id==='view-'+nome)); window.scrollTo({top:0}); }
btnMenuEl.addEventListener('click',e=>{ e.stopPropagation(); menuAberto()?fecharMenu():abrirMenu(); });
gavetaFundoEl.addEventListener('click',fecharMenu);
$('#btnFecharMenu').addEventListener('click',fecharMenu);
$('#menuGuia').addEventListener('click',()=>{ fecharMenu(); abrirAjuda(); });
$('#menuAjustes').addEventListener('click',()=>{ fecharMenu(); ativarView('ajustes'); });
/* ------- Como usar (guia de introdução) ------- */
let viewAnterior='resumo';
function abrirAjuda(){
  const atual=document.querySelector('.view.ativa');
  if(atual&&atual.id!=='view-ajuda') viewAnterior=atual.id.replace('view-','');
  document.querySelectorAll('.view').forEach(v=>v.classList.toggle('ativa',v.id==='view-ajuda'));
  window.scrollTo({top:0});
}
function fecharAjuda(){
  document.querySelectorAll('.view').forEach(v=>v.classList.toggle('ativa',v.id==='view-'+viewAnterior));
  window.scrollTo({top:0});
}
$('#btnAjudaResumo').addEventListener('click',abrirAjuda);
$('#btnVoltarAjuda').addEventListener('click',fecharAjuda);

$('#btnNovoTopo').addEventListener('click',()=>abrirLancamento(null));
$('#btnNovoLanc').addEventListener('click',()=>abrirLancamento(null));
$('#btnNovaConta').addEventListener('click',()=>abrirConta(null));
$('#btnNovaMeta').addEventListener('click',()=>abrirMeta(null));
$('#btnNovoOrcamento').addEventListener('click',()=>abrirOrcamento(null));
$('#btnMesAnt').addEventListener('click',()=>{ mesResumo=deslocarMes(mesResumo,-1); renderResumo(); });
$('#btnMesProx').addEventListener('click',()=>{ mesResumo=deslocarMes(mesResumo,1); renderResumo(); });
$('#filtroMes').addEventListener('change',renderLancamentos);
$('#filtroTipo').addEventListener('change',renderLancamentos);
$('#filtroCategoria').addEventListener('change',renderLancamentos);
$('#filtroBusca').addEventListener('input',renderLancamentos);
$('#btnExportarCSV').addEventListener('click',()=>{
  const lista=lancamentosFiltrados();
  if(!lista.length){ toast('Nenhum lançamento no período para exportar.'); return; }
  baixarArquivo('lancamentos-'+($('#filtroMes').value||mesAtual())+'.csv',gerarCSV(lista),'text/csv;charset=utf-8');
  toast('CSV exportado com '+lista.length+' lançamentos.');
});
document.querySelectorAll('[data-fechar]').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));

/* ------- Personalização e dados ------- */
const CORES=['#b45309','#0ea5e9','#7c3aed','#db2777','#ea580c','#111827','#b45309','#0f766e'];
$('#swatches').innerHTML=CORES.map(c=>`<button type="button" style="background:${c}" data-cor="${c}" aria-label="Cor ${c}"></button>`).join('');
$('#swatches').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{ $('#bizCorInput').value=b.dataset.cor; }));
$('#formBiz').addEventListener('submit',e=>{
  e.preventDefault();
  db.biz.nome=$('#bizNomeInput').value.trim()||db.biz.nome;
  db.biz.logo=($('#bizLogoInput').value.trim()||db.biz.nome.slice(0,2)).toUpperCase();
  db.biz.cor=$('#bizCorInput').value; save(); aplicarBiz(); toast('Personalização salva.');
});
/* Logomarca: foto do armazenamento do aparelho, reduzida via canvas (máx. 800px, JPEG) */
function reduzirImagem(file){
  return new Promise((resolve,reject)=>{
    let url;
    try{ url=URL.createObjectURL(file); }catch(e){ reject(e); return; }
    const img=new Image();
    img.onload=()=>{
      try{
        const max=800, w0=img.naturalWidth||img.width, h0=img.naturalHeight||img.height;
        const f=Math.min(1,max/Math.max(w0,h0));
        const cv=document.createElement('canvas');
        cv.width=Math.max(1,Math.round(w0*f)); cv.height=Math.max(1,Math.round(h0*f));
        cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);
        URL.revokeObjectURL(url);
        resolve(cv.toDataURL('image/jpeg',0.85));
      }catch(err){ reject(err); }
    };
    img.onerror=()=>{ try{URL.revokeObjectURL(url);}catch(_){} reject(new Error('imagem inválida')); };
    img.src=url;
  });
}
$('#fileLogo').addEventListener('change',e=>{
  const f=e.target.files&&e.target.files[0];
  e.target.value='';
  if(!f) return;
  reduzirImagem(f).then(durl=>{ db.biz.logoImg=durl; save(); aplicarBiz(); toast('Logomarca atualizada.'); }).catch(()=>toast('Não foi possível usar essa imagem.'));
});
$('#btnRemoverLogo').addEventListener('click',()=>{ db.biz.logoImg=null; save(); aplicarBiz(); toast('Logomarca removida.'); });
$('#btnBackup').addEventListener('click',()=>{
  baixarArquivo('financeiro-backup.json',JSON.stringify(db,null,2),'application/json');
  toast('Backup baixado.');
});
$('#fileRestore').addEventListener('change',e=>{
  const f=e.target.files[0]; if(!f) return;
  f.text().then(t=>{ try{ const novo=JSON.parse(t); if(!novo.biz||!Array.isArray(novo.lancamentos)||!Array.isArray(novo.contas)||!Array.isArray(novo.metas)) throw 0; db=novo; normalizarDb(); save(); mesResumo=mesAtual(); $('#filtroMes').value=mesAtual(); renderTudo(); toast('Backup restaurado.'); }catch(_){ toast('Arquivo de backup inválido.'); } });
});
$('#btnReset').addEventListener('click',async ()=>{ if(!ArkStorage.isDemo) return; if(await confirmarAcao('Apagar todos os dados e voltar à demonstração?', 'Apagar tudo')){ ArkStorage.local.removeItem(KEY); load(); mesResumo=mesAtual(); $('#filtroMes').value=mesAtual(); renderTudo(); toast('Demonstração restaurada.'); } });

/* ------- API para testes ------- */
window.FinAPI={getDB:()=>db,salvar:save,renderTudo,abrirAjuda,fecharAjuda,totaisDoMes,despesasPorCategoria,contasVencidas,proximosVencimentos,progressoMeta,marcarContaPaga,adicionarAporte,adicionarLancamento,adicionarConta,fluxoProjetado,ocorrenciasPendentes,lancarOcorrencia,definirOrcamento,usoOrcamento,statusOrcamento,comparativoMeses,gerarCSV,stepData,somaMeses,KEY};

/* ------- Início ------- */
load();
mesResumo=mesAtual();
$('#filtroMes').value=mesAtual();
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
