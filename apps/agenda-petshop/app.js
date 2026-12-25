'use strict';
const KEY='arkenesi_petshop_v1';
const $=s=>document.querySelector(s);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const hoje=()=>{const d=new Date();return d.toISOString().slice(0,10)};
const somaDias=(iso,n)=>{const d=new Date(iso+'T12:00:00');d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)};
const fmtData=iso=>{const d=new Date(iso+'T12:00:00');return d.toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit',month:'2-digit'})};
const fmtBRL=v=>'R$ '+Number(v||0).toFixed(2).replace('.',',');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function seed(){
  const h=hoje();
  return {
    biz:{nome:'Patas & Pelos',logo:'PP',cor:'#059669',tema:'claro',logoImg:''},
    services:[
      {id:uid(),nome:'Banho',dur:50,preco:50},
      {id:uid(),nome:'Banho e tosa',dur:90,preco:95},
      {id:uid(),nome:'Corte de unhas',dur:15,preco:20},
      {id:uid(),nome:'Hidratação de pelagem',dur:40,preco:45},
      {id:uid(),nome:'Pacote mensal de banhos',dur:30,preco:160}
    ],
    pros:[{id:uid(),nome:'Marina'},{id:uid(),nome:'Carla'}],
    clients:[
      {id:uid(),nome:'Ana Paula Souza',fone:'5588999991001',niver:'',obs:'Pet: Mel, golden, adora banho.'},
      {id:uid(),nome:'Juliana Mendes',fone:'5588999991002',niver:'',obs:'Pet: Thor, pug, pele sensível.'},
      {id:uid(),nome:'Fernanda Lima',fone:'5588999991003',niver:'',obs:''},
      {id:uid(),nome:'Patrícia Rocha',fone:'5588999991004',niver:'',obs:'Cliente desde 2023. Pet: Luna, persa.'},
      {id:uid(),nome:'Camila Duarte',fone:'5588999991005',niver:'',obs:''},
      {id:uid(),nome:'Beatriz Santos',fone:'5588999991006',niver:'',obs:'Pet: Bob, vira-lata, banho a cada 15 dias.'}
    ],
    appointments:[]
  };
}
function montarSeedAgendamentos(db){
  const [s0,s1,s2,s3,s4]=db.services, [p0,p1]=db.pros, [c0,c1,c2,c3,c4,c5]=db.clients, h=hoje();
  db.appointments=[
    {id:uid(),clientId:c0.id,serviceId:s0.id,proId:p0.id,data:h,hora:'09:00',status:'confirmado'},
    {id:uid(),clientId:c1.id,serviceId:s1.id,proId:p0.id,data:h,hora:'10:30',status:'confirmado'},
    {id:uid(),clientId:c2.id,serviceId:s2.id,proId:p1.id,data:h,hora:'14:00',status:'pendente'},
    {id:uid(),clientId:c3.id,serviceId:s3.id,proId:p1.id,data:somaDias(h,1),hora:'09:30',status:'confirmado'},
    {id:uid(),clientId:c4.id,serviceId:s4.id,proId:p0.id,data:somaDias(h,2),hora:'11:00',status:'confirmado'},
    {id:uid(),clientId:c5.id,serviceId:s1.id,proId:p0.id,data:somaDias(h,-32),hora:'10:00',status:'concluido'}
  ];
  /* Caixa da demonstração: atendimento concluído antigo já recebido
     (entrada vinculada) + uma saída de material de hoje. */
  const agConc=db.appointments[5];
  const lancConc={id:uid(),tipo:'entrada',valor:s1.preco,forma:'pix',descricao:s1.nome+' — '+c5.nome,data:agConc.data,hora:'11:30',agendamentoId:agConc.id,criadoEm:new Date().toISOString()};
  agConc.pagamento={valor:lancConc.valor,forma:'pix',lancId:lancConc.id,em:lancConc.criadoEm};
  db.caixa=[lancConc,{id:uid(),tipo:'saida',valor:45,forma:'dinheiro',descricao:'Material — shampoo e produtos pet',data:h,hora:'08:15',agendamentoId:null,criadoEm:new Date().toISOString()}];
  db.fechamentos=[];
  return db;
}
let db;
function load(){ try{ db=JSON.parse(ArkStorage.local.getItem(KEY))||null; }catch(e){ db=null; } if(!db||!db.biz){ if(!ArkStorage.isDemo){ db=LojaDB.getAdminDb(); } else { db=montarSeedAgendamentos(seed()); save(); } } normalizarCaixa(); }
function save(){ ArkStorage.local.setItem(KEY,JSON.stringify(db)); }
/* Caixa: garante as coleções em bases antigas (pré-módulo) e, só nesse
   caso legado, lança no caixa os atendimentos já concluídos sem registro
   de pagamento, para o histórico não nascer furado. */
function normalizarCaixa(){
  if(!db) return;
  const legado=!Array.isArray(db.caixa);
  if(legado) db.caixa=[];
  if(!Array.isArray(db.fechamentos)) db.fechamentos=[];
  if(legado){
    let mudou=false;
    db.appointments.forEach(a=>{
      if(a.status==='concluido'&&!a.pagamento){
        const lanc={id:uid(),tipo:'entrada',valor:Number(servico(a.serviceId).preco)||0,forma:'pix',descricao:servico(a.serviceId).nome+' — '+cliente(a.clientId).nome,data:a.data,hora:a.hora,agendamentoId:a.id,criadoEm:new Date().toISOString()};
        db.caixa.push(lanc);
        a.pagamento={valor:lanc.valor,forma:lanc.forma,lancId:lanc.id,em:lanc.criadoEm};
        mudou=true;
      }
    });
    if(mudou) save();
  }
}
function toast(msg){ const t=$('#toast'); t.textContent=msg; t.classList.add('show'); setTimeout(()=>t.classList.remove('show'),2200); }

const cliente=id=>db.clients.find(c=>c.id===id)||{nome:'(removido)'};
const servico=id=>db.services.find(s=>s.id===id)||{nome:'(removido)',dur:0,preco:0};
const pro=id=>db.pros.find(p=>p.id===id)||{nome:'—'};
const FORMAS={dinheiro:'Dinheiro',pix:'Pix',cartao:'Cartão',outro:'Outro'};
const horaAgora=()=>{const d=new Date();return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')};

let modoSemana=false;
function renderAgenda(){
  const box=$('#listaAgenda'); const dataSel=$('#dataAgenda').value||hoje();
  const dias = modoSemana ? Array.from({length:7},(_,i)=>somaDias(dataSel,i)) : [dataSel];
  let html='';
  for(const d of dias){
    const ags=db.appointments.filter(a=>a.data===d).sort((a,b)=>a.hora.localeCompare(b.hora));
    if(modoSemana) html+=`<div class="dia-titulo">${fmtData(d)}${d===hoje()?' · hoje':''}</div>`;
    if(!ags.length){ html+=`<div class="card vazio">Nenhum agendamento ${modoSemana?'neste dia':'nesta data'}.</div>`; continue; }
    for(const a of ags){
      const fim=(()=>{const [H,M]=a.hora.split(':').map(Number);const t=new Date(0,0,0,H,M+ (servico(a.serviceId).dur||0));return String(t.getHours()).padStart(2,'0')+':'+String(t.getMinutes()).padStart(2,'0')})();
      const infoPago=a.pagamento?`<div class="det pago-info">✓ Pago ${fmtBRL(a.pagamento.valor)} · ${FORMAS[a.pagamento.forma]||a.pagamento.forma}</div>`:'';
      const acaoReceber=(!a.pagamento&&a.status!=='cancelado')?`<button type="button" class="btn btn-receber" data-receber="${a.id}">💰 ${a.status==='concluido'?'Registrar recebimento':'Concluir e receber'}</button>`:'';
      html+=`<div class="card ag" data-ag="${a.id}"><div class="hora">${a.hora}<div style="font-size:11px;color:var(--muted);font-weight:600">até ${fim}</div></div>
      <div style="flex:1"><div class="quem">${esc(cliente(a.clientId).nome)}</div>
      <div class="det">${esc(servico(a.serviceId).nome)} · ${esc(pro(a.proId).nome)} · ${fmtBRL(servico(a.serviceId).preco)}</div>
      <span class="badge b-${a.status}">${a.status}</span>${infoPago}${acaoReceber}</div></div>`;
    }
  }
  box.innerHTML=html;
  box.querySelectorAll('[data-ag]').forEach(el=>el.addEventListener('click',()=>abrirAgendamento(el.dataset.ag)));
  box.querySelectorAll('[data-receber]').forEach(b=>b.addEventListener('click',e=>{ e.stopPropagation(); abrirReceber(b.dataset.receber); }));
  renderRetornos();
}
function renderRetornos(){
  const box=$('#retornosBox'); const limite=somaDias(hoje(),-21);
  const ultimo={};
  db.appointments.filter(a=>a.status==='concluido'||a.data<hoje()).forEach(a=>{ if(!ultimo[a.clientId]||a.data>ultimo[a.clientId]) ultimo[a.clientId]=a.data; });
  const futuros=new Set(db.appointments.filter(a=>a.data>=hoje()&&a.status!=='cancelado').map(a=>a.clientId));
  const ret=db.clients.filter(c=>ultimo[c.id]&&ultimo[c.id]<=limite&&!futuros.has(c.id));
  if(!ret.length){ box.innerHTML=''; return; }
  box.innerHTML=`<div class="retorno"><h4>🔔 Retornos sugeridos — clientes sem visita há 21+ dias</h4>`+
    ret.map(c=>`<div class="item"><span>${esc(c.nome)} <span class="muted">(última: ${fmtData(ultimo[c.id])})</span></span>${c.fone?`<a href="https://wa.me/${esc(c.fone)}" target="_blank" rel="noopener">Chamar no WhatsApp</a>`:''}</div>`).join('')+`</div>`;
}
function renderClientes(){
  const q=($('#buscaCliente').value||'').toLowerCase();
  const box=$('#listaClientes');
  const ult={}; db.appointments.forEach(a=>{ if(!ult[a.clientId]||a.data>ult[a.clientId]) ult[a.clientId]=a.data; });
  const lista=db.clients.filter(c=>c.nome.toLowerCase().includes(q)).sort((a,b)=>a.nome.localeCompare(b.nome));
  box.innerHTML= lista.length? lista.map(c=>`<div class="card cliente-card" data-cl="${c.id}"><div class="linha-flex"><span class="nome">${esc(c.nome)}</span>${c.fone?`<a href="https://wa.me/${esc(c.fone)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">💬</a>`:''}</div><div class="sub">${ult[c.id]?'Último atendimento: '+fmtData(ult[c.id]):'Sem atendimentos ainda'}${c.obs?' · '+esc(c.obs):''}</div></div>`).join('') : `<div class="card vazio">Nenhum cliente encontrado.</div>`;
  box.querySelectorAll('[data-cl]').forEach(el=>el.addEventListener('click',()=>abrirCliente(el.dataset.cl)));
}
function renderServicos(){
  $('#listaServicos').innerHTML= db.services.length? db.services.map(s=>`<div class="card linha-flex" data-sv="${s.id}"><div><strong>${esc(s.nome)}</strong><div class="muted">${s.dur} min</div></div><span class="preco">${fmtBRL(s.preco)}</span></div>`).join('') : `<div class="card vazio">Nenhum serviço.</div>`;
  $('#listaServicos').querySelectorAll('[data-sv]').forEach(el=>el.addEventListener('click',()=>abrirSimples('servico',el.dataset.sv)));
  $('#listaPros').innerHTML= db.pros.length? db.pros.map(p=>`<div class="card" data-pr="${p.id}"><strong>${esc(p.nome)}</strong></div>`).join('') : `<div class="card vazio">Nenhum profissional.</div>`;
  $('#listaPros').querySelectorAll('[data-pr]').forEach(el=>el.addEventListener('click',()=>abrirSimples('pro',el.dataset.pr)));
}
/* Pinta a identidade no cabeçalho/preview: com logomarca, a imagem;
   sem logomarca, as iniciais como sempre foi. */
function pintarLogo(el,logoImg,iniciais){
  if(!el) return;
  if(logoImg){
    el.classList.add('tem-img'); el.textContent='';
    const img=document.createElement('img'); img.className='logo-img'; img.alt=''; img.src=logoImg;
    el.appendChild(img);
  } else {
    el.classList.remove('tem-img'); el.textContent=iniciais;
  }
}
function aplicarBiz(){
  document.documentElement.style.setProperty('--cor',db.biz.cor);
  aplicarTema();
  document.querySelector('meta[name=theme-color]').setAttribute('content',db.biz.cor);
  $('#bizName').textContent=db.biz.nome;
  pintarLogo($('#logoBox'),db.biz.logoImg,db.biz.logo||db.biz.nome.slice(0,2).toUpperCase());
  $('#bizNomeInput').value=db.biz.nome; $('#bizLogoInput').value=db.biz.logo||''; $('#bizCorInput').value=db.biz.cor;
  renderEditorLogo();
  document.title=db.biz.nome+' — Agenda & Clientes';
}
function renderTudo(){ aplicarBiz(); renderAgenda(); renderClientes(); renderServicos(); renderPedidos(); renderDisponibilidade(); renderCaixa(); }

/* ------- Solicitações da agenda pública (LojaDB) ------- */
const ROTULO_SOL={pendente:'em solicitação',confirmada:'confirmada',recusada:'recusada'};
function atualizarBadgePedidos(){
  const n=LojaDB.pendentes().length;
  const badge=$('#badgePedidos');
  badge.hidden=n===0; badge.textContent=n;
}
function irParaPedidos(){ document.querySelector('.tabbar button[data-view="pedidos"]').click(); }
function renderPedidos(){
  atualizarBadgePedidos();
  /* banner na agenda */
  const n=LojaDB.pendentes().length;
  $('#pedidosBox').innerHTML= n? `<button type="button" class="alerta-pedidos" id="bannerPedidos">🔔 Você tem ${n} ${n===1?'nova solicitação':'novas solicitações'} da agenda pública — toque para decidir</button>` : '';
  const banner=$('#bannerPedidos'); if(banner) banner.addEventListener('click',irParaPedidos);
  /* lista */
  const loja=LojaDB.getLoja();
  const ordem={pendente:0,confirmada:1,recusada:2};
  const lista=[...loja.solicitacoes].sort((a,b)=> (ordem[a.status]-ordem[b.status]) || (a.data+a.hora).localeCompare(b.data+b.hora));
  const box=$('#listaPedidos');
  if(!lista.length){ box.innerHTML=`<div class="card vazio">Nenhuma solicitação ainda. Compartilhe sua agenda pública para começar a receber pedidos.</div>`; return; }
  box.innerHTML=lista.map(r=>{
    const svc=servico(r.serviceId), pr=pro(r.proId);
    const acoes = r.status==='pendente'
      ? `<div class="acoes-pedido"><button class="btn" data-acao="confirmar" data-id="${r.id}">Confirmar</button><button class="btn perigo" data-acao="recusar" data-id="${r.id}">Recusar</button></div>`
      : `<a class="btn bloco ghost" href="${LojaDB.linkWhatsApp(r, r.status==='confirmada'?'confirmacao':'recusa')}" target="_blank" rel="noopener">${r.status==='confirmada'?'Enviar confirmação no WhatsApp':'Enviar aviso no WhatsApp'}</a>`;
    return `<div class="card pedido-card ${r.status==='pendente'?'pendente':''}">
      <div class="linha-flex"><span class="quem">${esc(r.nome)}</span><span class="badge b-${r.status==='pendente'?'pendente':r.status==='confirmada'?'confirmado':'cancelado'}">${ROTULO_SOL[r.status]}</span></div>
      <div class="det">${esc(svc.nome)} · ${esc(pr.nome)} · ${fmtBRL(svc.preco)}</div>
      <div class="det">📅 ${fmtData(r.data)} às <strong>${r.hora}</strong> · 📱 ${esc(r.fone)}</div>
      ${acoes}</div>`;
  }).join('');
  box.querySelectorAll('[data-acao]').forEach(b=>b.addEventListener('click',()=>{
    const id=b.dataset.id;
    if(b.dataset.acao==='confirmar'){
      const r=LojaDB.confirmar(id);
      if(!r.ok){ toast('⚠️ '+r.erro); return; }
      load(); renderTudo();
      toast('Confirmado! Toque em "Enviar confirmação no WhatsApp" no cartão para avisar o cliente.');
    } else {
      const r=LojaDB.recusar(id);
      if(!r.ok){ toast('⚠️ '+r.erro); return; }
      renderPedidos();
      toast('Recusado — horário liberado. Avise o cliente pelo botão do WhatsApp no cartão.');
    }
  }));
}

/* ------- Disponibilidade da agenda pública ------- */
function renderDisponibilidade(){
  const disp=LojaDB.getDisponibilidade();
  document.querySelectorAll('#dispDias button').forEach(b=>b.classList.toggle('ativa',disp.dias.includes(Number(b.dataset.dow))));
  $('#dispInicio').value=disp.inicio; $('#dispFim').value=disp.fim; $('#dispIntervalo').value=String(disp.intervalo);
}
document.querySelectorAll('#dispDias button').forEach(b=>b.addEventListener('click',()=>b.classList.toggle('ativa')));
$('#btnSalvarDisp').addEventListener('click',()=>{
  const dias=[...document.querySelectorAll('#dispDias button.ativa')].map(b=>Number(b.dataset.dow));
  if(!dias.length){ toast('Escolha pelo menos um dia de atendimento.'); return; }
  LojaDB.setDisponibilidade({dias,inicio:$('#dispInicio').value||'08:00',fim:$('#dispFim').value||'18:00',intervalo:Number($('#dispIntervalo').value)||30});
  toast('Disponibilidade salva — a agenda pública já usa a nova grade.');
});

/* Atualiza sozinho quando a página pública grava uma solicitação em outra aba */
window.addEventListener('storage',e=>{
  if(e.key===ArkStorage.key(LojaDB.LOJA_KEY)){ renderPedidos(); toast('🔔 Nova solicitação na agenda pública.'); }
  if(e.key===ArkStorage.key(LojaDB.ADMIN_KEY)){ load(); renderTudo(); }
});

/* ------- Agendamento ------- */
function preencherSelects(){
  $('#agCliente').innerHTML=db.clients.map(c=>`<option value="${c.id}">${esc(c.nome)}</option>`).join('');
  $('#agServico').innerHTML=db.services.map(s=>`<option value="${s.id}">${esc(s.nome)} (${s.dur} min)</option>`).join('');
  $('#agPro').innerHTML=db.pros.map(p=>`<option value="${p.id}">${esc(p.nome)}</option>`).join('');
}
function abrirAgendamento(id){
  preencherSelects();
  const a=db.appointments.find(x=>x.id===id);
  $('#dlgAgTitulo').textContent=a?'Editar agendamento':'Novo agendamento';
  $('#agId').value=a?a.id:''; if(a){ $('#agCliente').value=a.clientId; $('#agServico').value=a.serviceId; $('#agPro').value=a.proId; $('#agData').value=a.data; $('#agHora').value=a.hora; $('#agStatus').value=a.status; }
  else { $('#agData').value=$('#dataAgenda').value||hoje(); $('#agHora').value='09:00'; $('#agStatus').value='confirmado'; }
  $('#btnExcluirAg').hidden=!a;
  $('#btnReceberDlg').hidden=!(a&&!a.pagamento&&a.status!=='cancelado');
  $('#dlgAgendamento').showModal();
}
$('#formAgendamento').addEventListener('submit',e=>{
  e.preventDefault();
  const id=$('#agId').value;
  const dados={clientId:$('#agCliente').value,serviceId:$('#agServico').value,proId:$('#agPro').value,data:$('#agData').value,hora:$('#agHora').value,status:$('#agStatus').value};
  const iniSol=(()=>{const[H,M]=dados.hora.split(':').map(Number);return H*60+M})();
  const durSol=servico(dados.serviceId).dur||30;
  const conflito=db.appointments.find(a=>{ if(a.id===id||a.proId!==dados.proId||a.data!==dados.data||a.status==='cancelado') return false; const[H,M]=a.hora.split(':').map(Number); const ai=H*60+M; const ad=servico(a.serviceId).dur||30; return iniSol<ai+ad&&ai<iniSol+durSol; });
  if(conflito){ toast('⚠️ '+pro(dados.proId).nome+' já tem um agendamento às '+conflito.hora+' que ocupa este horário. Escolha outro horário.'); return; }
  const solPendente=LojaDB.pendentes().find(r=>r.proId===dados.proId&&r.data===dados.data&&(()=>{const[H,M]=r.hora.split(':').map(Number);const ri=H*60+M;const rd=servico(r.serviceId).dur||30;return iniSol<ri+rd&&ri<iniSol+durSol})());
  if(solPendente){ toast('⚠️ Há uma solicitação da agenda pública neste horário — resolva em Pedidos antes de agendar por cima.'); return; }
  if(id){ Object.assign(db.appointments.find(a=>a.id===id),dados); } else { db.appointments.push({id:uid(),...dados}); }
  save(); $('#dlgAgendamento').close(); $('#dataAgenda').value=dados.data; renderAgenda(); toast('Agendamento salvo.');
});
$('#btnExcluirAg').addEventListener('click',async ()=>{ if(!await confirmarAcao('Excluir este agendamento?', 'Excluir')) return; db.appointments=db.appointments.filter(a=>a.id!==$('#agId').value); save(); $('#dlgAgendamento').close(); renderAgenda(); toast('Agendamento excluído.'); });
$('#btnReceberDlg').addEventListener('click',()=>{ const id=$('#agId').value; $('#dlgAgendamento').close(); abrirReceber(id); });

/* ------- Recebimento: concluir o atendimento e lançar no caixa ------- */
function abrirReceber(agId){
  const a=db.appointments.find(x=>x.id===agId);
  if(!a||a.pagamento) return;
  $('#rcAgId').value=a.id;
  $('#rcResumo').innerHTML=`<strong>${esc(cliente(a.clientId).nome)}</strong> · ${esc(servico(a.serviceId).nome)} com ${esc(pro(a.proId).nome)}<br>${fmtData(a.data)} às ${a.hora}`;
  $('#rcValor').value=Number(servico(a.serviceId).preco||0).toFixed(2);
  $('#rcForma').value='pix';
  $('#dlgReceber').showModal();
}
function receberPagamento(agId,valor,forma){
  const a=db.appointments.find(x=>x.id===agId);
  if(!a||a.pagamento) return null;
  const v=Math.round(Number(valor)*100)/100;
  const lanc={id:uid(),tipo:'entrada',valor:v,forma:FORMAS[forma]?forma:'outro',descricao:servico(a.serviceId).nome+' — '+cliente(a.clientId).nome,data:a.data,hora:horaAgora(),agendamentoId:a.id,criadoEm:new Date().toISOString()};
  db.caixa.push(lanc);
  a.status='concluido';
  a.pagamento={valor:v,forma:lanc.forma,lancId:lanc.id,em:lanc.criadoEm};
  save();
  return lanc;
}
$('#formReceber').addEventListener('submit',e=>{
  e.preventDefault();
  const valor=Number($('#rcValor').value);
  if(!(valor>=0)){ toast('Informe o valor recebido.'); return; }
  const lanc=receberPagamento($('#rcAgId').value,valor,$('#rcForma').value);
  if(!lanc){ toast('Este atendimento já foi recebido.'); return; }
  $('#dlgReceber').close(); renderAgenda(); renderCaixa();
  toast('Recebido: '+fmtBRL(lanc.valor)+' no '+FORMAS[lanc.forma]+' — lançado no caixa.');
});

/* ------- Caixa: fluxo de dinheiro do dia e do mês ------- */
let caixaModoMes=false, caixaData=hoje();
function lancamentosDoPeriodo(){
  if(caixaModoMes){ const prefixo=caixaData.slice(0,7); return db.caixa.filter(l=>l.data.startsWith(prefixo)); }
  return db.caixa.filter(l=>l.data===caixaData);
}
function totaisCaixa(lista){
  const t={entradas:0,saidas:0,saldo:0,porForma:{dinheiro:0,pix:0,cartao:0,outro:0},n:lista.length};
  lista.forEach(l=>{ if(l.tipo==='entrada'){ t.entradas+=l.valor; t.porForma[l.forma]=(t.porForma[l.forma]||0)+l.valor; } else { t.saidas+=l.valor; } });
  t.saldo=t.entradas-t.saidas;
  return t;
}
function renderCaixa(){
  const lista=lancamentosDoPeriodo();
  const t=totaisCaixa(lista);
  const rotuloPeriodo=caixaModoMes?'do mês':'do dia';
  $('#caixaResumo').innerHTML=`<div class="card caixa-resumo">
    <div class="cx-topo"><span>Saldo ${rotuloPeriodo}</span><strong class="cx-saldo">${fmtBRL(t.saldo)}</strong></div>
    <div class="cx-grid">
      <div class="cx-item"><span>Entradas</span><strong class="valor-pos">+ ${fmtBRL(t.entradas)}</strong></div>
      <div class="cx-item"><span>Saídas</span><strong class="valor-neg">− ${fmtBRL(t.saidas)}</strong></div>
    </div>
    <div class="cx-formas">
      ${Object.keys(FORMAS).map(f=>`<div class="linha"><span>${FORMAS[f]}</span><strong>${fmtBRL(t.porForma[f]||0)}</strong></div>`).join('')}
    </div>
    <p class="muted" style="margin-top:10px;font-size:12.5px">Totais por forma consideram as entradas (recebimentos).</p>
  </div>`;
  /* fechamento salvo do dia selecionado */
  const fcBox=$('#fechamentoBox');
  const fc=db.fechamentos.find(f=>f.data===caixaData);
  if(fc&&!caixaModoMes){
    fcBox.innerHTML=`<div class="card fechamento-salvo"><div class="linha-flex"><strong>✓ Caixa fechado — ${fmtData(fc.data)}</strong><button type="button" class="btn ghost btn-mini" id="btnVerFechamento">Ver resumo</button></div>
    <div class="det muted" style="margin-top:4px">Entradas ${fmtBRL(fc.entradas)} · Saídas ${fmtBRL(fc.saidas)} · Saldo <strong>${fmtBRL(fc.saldo)}</strong> · salvo às ${fc.criadoEm.slice(11,16)}</div></div>`;
    $('#btnVerFechamento').addEventListener('click',()=>mostrarFechamento(fc));
  } else { fcBox.innerHTML=''; }
  /* lançamentos */
  const ordenados=[...lista].sort((a,b)=>(b.data+b.hora).localeCompare(a.data+a.hora));
  $('#listaCaixa').innerHTML= ordenados.length? ordenados.map(l=>`<div class="card linha-flex lanc">
    <div style="flex:1;min-width:0"><strong>${esc(l.descricao)}</strong>
    <div class="muted" style="font-size:12.5px">${caixaModoMes?fmtData(l.data)+' · ':''}${l.hora} · ${FORMAS[l.forma]||l.forma}${l.agendamentoId?' · atendimento':''}</div></div>
    <span class="lanc-valor ${l.tipo==='entrada'?'valor-pos':'valor-neg'}">${l.tipo==='entrada'?'+':'−'} ${fmtBRL(l.valor)}</span></div>`).join('')
    : `<div class="card vazio">Nenhum lançamento ${caixaModoMes?'neste mês':'neste dia'}.</div>`;
}
function mostrarFechamento(fc){
  $('#fcTitulo').textContent='Fechamento — '+fmtData(fc.data);
  $('#fcCorpo').innerHTML=`
    <div class="cx-grid" style="margin-top:0">
      <div class="cx-item"><span>Entradas</span><strong class="valor-pos">+ ${fmtBRL(fc.entradas)}</strong></div>
      <div class="cx-item"><span>Saídas</span><strong class="valor-neg">− ${fmtBRL(fc.saidas)}</strong></div>
    </div>
    <div class="cx-topo" style="margin-top:12px"><span>Saldo do dia</span><strong class="cx-saldo">${fmtBRL(fc.saldo)}</strong></div>
    <div class="cx-formas">${Object.keys(FORMAS).map(f=>`<div class="linha"><span>${FORMAS[f]}</span><strong>${fmtBRL(fc.porForma[f]||0)}</strong></div>`).join('')}</div>
    <p class="muted" style="margin-top:10px">${fc.lancamentos} ${fc.lancamentos===1?'lançamento':'lançamentos'} · resumo salvo às ${fc.criadoEm.slice(11,16)} de ${fmtData(fc.data)}. O fechamento é um relatório: os lançamentos continuam editáveis.</p>`;
  $('#dlgFechamento').showModal();
}
function fecharCaixaDoDia(){
  const lista=db.caixa.filter(l=>l.data===caixaData);
  const t=totaisCaixa(lista);
  const existente=db.fechamentos.find(f=>f.data===caixaData);
  const fc={id:existente?existente.id:uid(),data:caixaData,entradas:t.entradas,saidas:t.saidas,saldo:t.saldo,porForma:t.porForma,lancamentos:t.n,criadoEm:new Date().toISOString()};
  if(existente) Object.assign(existente,fc); else db.fechamentos.push(fc);
  save(); renderCaixa(); mostrarFechamento(fc);
  toast('Fechamento de '+fmtData(caixaData)+' salvo.');
}
$('#dataCaixa').addEventListener('change',()=>{ caixaData=$('#dataCaixa').value||hoje(); renderCaixa(); });
$('#btnCaixaDia').addEventListener('click',()=>{ caixaModoMes=false; $('#btnCaixaDia').classList.add('ativa'); $('#btnCaixaMes').classList.remove('ativa'); renderCaixa(); });
$('#btnCaixaMes').addEventListener('click',()=>{ caixaModoMes=true; $('#btnCaixaMes').classList.add('ativa'); $('#btnCaixaDia').classList.remove('ativa'); renderCaixa(); });
$('#btnFecharCaixa').addEventListener('click',fecharCaixaDoDia);
$('#btnNovoLanc').addEventListener('click',()=>{
  $('#lcTipo').value='entrada'; $('#lcDescricao').value=''; $('#lcValor').value=''; $('#lcForma').value='pix'; $('#lcData').value=caixaData;
  $('#dlgLancamento').showModal();
});
$('#formLancamento').addEventListener('submit',e=>{
  e.preventDefault();
  const valor=Math.round(Number($('#lcValor').value)*100)/100;
  const desc=$('#lcDescricao').value.trim();
  if(!(valor>0)){ toast('Informe um valor maior que zero.'); return; }
  if(!desc){ toast('Descreva o lançamento.'); return; }
  const data=$('#lcData').value||hoje();
  db.caixa.push({id:uid(),tipo:$('#lcTipo').value==='saida'?'saida':'entrada',valor,forma:FORMAS[$('#lcForma').value]?$('#lcForma').value:'outro',descricao:desc,data,hora:horaAgora(),agendamentoId:null,criadoEm:new Date().toISOString()});
  save(); $('#dlgLancamento').close();
  caixaData=data; $('#dataCaixa').value=data; renderCaixa();
  toast('Lançamento salvo no caixa.');
});

/* ------- Cliente ------- */
function abrirCliente(id){
  const c=db.clients.find(x=>x.id===id);
  $('#clId').value=c?c.id:''; $('#clNome').value=c?c.nome:''; $('#clFone').value=c?c.fone:''; $('#clNiver').value=c?(c.niver||''):''; $('#clObs').value=c?c.obs:'';
  $('#btnExcluirCl').hidden=!c; $('#dlgCliente').showModal();
}
$('#formCliente').addEventListener('submit',e=>{
  e.preventDefault();
  const id=$('#clId').value, dados={nome:$('#clNome').value.trim(),fone:$('#clFone').value.replace(/\D/g,''),niver:$('#clNiver').value,obs:$('#clObs').value.trim()};
  if(id) Object.assign(db.clients.find(c=>c.id===id),dados); else db.clients.push({id:uid(),...dados});
  save(); $('#dlgCliente').close(); renderClientes(); renderAgenda(); toast('Cliente salvo.');
});
$('#btnExcluirCl').addEventListener('click',async ()=>{ if(!await confirmarAcao('Excluir este cliente?', 'Excluir')) return; db.clients=db.clients.filter(c=>c.id!==$('#clId').value); save(); $('#dlgCliente').close(); renderClientes(); toast('Cliente excluído.'); });

/* ------- Serviço / Profissional ------- */
function abrirSimples(tipo,id){
  const item= tipo==='servico'? db.services.find(s=>s.id===id) : db.pros.find(p=>p.id===id);
  $('#smTipo').value=tipo; $('#smId').value=item?item.id:'';
  $('#simplesTitulo').textContent=(item?'Editar ':'Novo ')+(tipo==='servico'?'serviço':'profissional');
  $('#smNome').value=item?item.nome:''; $('#smExtras').style.display= tipo==='servico'?'grid':'none';
  if(tipo==='servico'&&item){ $('#smDur').value=item.dur; $('#smPreco').value=item.preco; }
  $('#btnExcluirSm').hidden=!item; $('#dlgSimples').showModal();
}
$('#formSimples').addEventListener('submit',e=>{
  e.preventDefault(); const tipo=$('#smTipo').value, id=$('#smId').value;
  if(tipo==='servico'){ const dados={nome:$('#smNome').value.trim(),dur:Number($('#smDur').value)||30,preco:Number($('#smPreco').value)||0};
    if(id) Object.assign(db.services.find(s=>s.id===id),dados); else db.services.push({id:uid(),...dados});
  } else { const dados={nome:$('#smNome').value.trim()};
    if(id) Object.assign(db.pros.find(p=>p.id===id),dados); else db.pros.push({id:uid(),...dados}); }
  save(); $('#dlgSimples').close(); renderServicos(); toast('Salvo.');
});
$('#btnExcluirSm').addEventListener('click',async ()=>{ if(!await confirmarAcao('Excluir este registro?', 'Excluir')) return;
  const tipo=$('#smTipo').value, id=$('#smId').value;
  if(tipo==='servico') db.services=db.services.filter(s=>s.id!==id); else db.pros=db.pros.filter(p=>p.id!==id);
  save(); $('#dlgSimples').close(); renderServicos(); toast('Excluído.');
});

/* ------- Navegação e controles ------- */
document.querySelectorAll('.tabbar button').forEach(b=>b.addEventListener('click',()=>{
  document.querySelectorAll('.tabbar button').forEach(x=>x.classList.toggle('ativa',x===b));
  document.querySelectorAll('.view').forEach(v=>v.classList.toggle('ativa',v.id==='view-'+b.dataset.view));
  window.scrollTo({top:0});
}));
$('#btnNovoTopo').addEventListener('click',()=>abrirAgendamento(null));
/* ------- Menu superior (☰): gaveta lateral com Guia, página pública e Ajustes ------- */
const menuTopoEl=$('#menuTopo'),menuOverlayEl=$('#menuOverlay'),btnMenuEl=$('#btnMenuTopo'),btnFecharMenuEl=$('#btnFecharMenu');
let menuTimer;
function abrirMenu(){ clearTimeout(menuTimer); menuOverlayEl.hidden=false; menuTopoEl.hidden=false; btnMenuEl.setAttribute('aria-expanded','true'); document.body.classList.add('menu-aberto'); requestAnimationFrame(()=>requestAnimationFrame(()=>{ menuOverlayEl.classList.add('aberto'); menuTopoEl.classList.add('aberto'); })); }
function fecharMenu(){ if(menuTopoEl.hidden) return; menuOverlayEl.classList.remove('aberto'); menuTopoEl.classList.remove('aberto'); btnMenuEl.setAttribute('aria-expanded','false'); document.body.classList.remove('menu-aberto'); clearTimeout(menuTimer); menuTimer=setTimeout(()=>{ menuOverlayEl.hidden=true; menuTopoEl.hidden=true; },260); }
function ativarView(nome){ document.querySelectorAll('.tabbar button').forEach(x=>x.classList.toggle('ativa',x.dataset.view===nome)); document.querySelectorAll('.view').forEach(v=>v.classList.toggle('ativa',v.id==='view-'+nome)); window.scrollTo({top:0}); }
let viewAnterior='agenda', viewAnteriorPublica='agenda';
function abrirGuia(){ const atual=document.querySelector('.view.ativa'); if(atual&&atual.id!=='view-guia') viewAnterior=atual.id.replace('view-',''); ativarView('guia'); }
btnMenuEl.addEventListener('click',e=>{ e.stopPropagation(); if(menuTopoEl.classList.contains('aberto')) fecharMenu(); else abrirMenu(); });
menuOverlayEl.addEventListener('click',fecharMenu);
btnFecharMenuEl.addEventListener('click',fecharMenu);
document.addEventListener('keydown',e=>{ if(e.key==='Escape') fecharMenu(); });
$('#menuGuia').addEventListener('click',()=>{ fecharMenu(); abrirGuia(); });
$('#menuPublica').addEventListener('click',()=>{ fecharMenu(); const atual=document.querySelector('.view.ativa'); if(atual&&atual.id!=='view-publica'&&!(atual.id==='view-guia'&&viewAnterior==='publica')) viewAnteriorPublica=atual.id.replace('view-',''); ativarView('publica'); });
$('#menuAjustes').addEventListener('click',()=>{ fecharMenu(); ativarView('ajustes'); });
$('#btnVoltarPublica').addEventListener('click',()=>ativarView(viewAnteriorPublica));
$('#btnVoltarGuia').addEventListener('click',()=>ativarView(viewAnterior));
$('#btnNovoCliente').addEventListener('click',()=>abrirCliente(null));
$('#btnNovoServico').addEventListener('click',()=>abrirSimples('servico',null));
$('#btnNovoPro').addEventListener('click',()=>abrirSimples('pro',null));
$('#dataAgenda').addEventListener('change',renderAgenda);
$('#btnDia').addEventListener('click',()=>{modoSemana=false;$('#btnDia').classList.add('ativa');$('#btnSemana').classList.remove('ativa');renderAgenda();});
$('#btnSemana').addEventListener('click',()=>{modoSemana=true;$('#btnSemana').classList.add('ativa');$('#btnDia').classList.remove('ativa');renderAgenda();});
$('#buscaCliente').addEventListener('input',renderClientes);
document.querySelectorAll('[data-fechar]').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));

/* ------- Personalização e dados ------- */
const CORES=['#059669','#db2777','#0ea5e9','#059669','#ea580c','#111827','#b45309','#0f766e'];
$('#swatches').innerHTML=CORES.map(c=>`<button type="button" style="background:${c}" data-cor="${c}" aria-label="Cor ${c}"></button>`).join('');
$('#swatches').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{ $('#bizCorInput').value=b.dataset.cor; }));
/* ------- Logomarca do estabelecimento -------
   A imagem vem SEMPRE dos arquivos do aparelho (nunca URL — padrão da
   plataforma). Ao escolher, ela é reduzida no próprio aparelho (máx.
   800px; PNG quando tem transparência, senão JPEG) e fica em edição
   até tocar em "Salvar personalização" — aí entra em db.biz.logoImg,
   viajando junto no backup e voltando na restauração. */
let logoTemp; // undefined = nada em edição; '' = remover; dataURL = nova logomarca
function logoEfetiva(){ return logoTemp!==undefined ? logoTemp : (db.biz.logoImg||''); }
function renderEditorLogo(){
  const prev=$('#logoPreview'); if(!prev||!db||!db.biz) return;
  const atual=logoEfetiva();
  pintarLogo(prev,atual,db.biz.logo||db.biz.nome.slice(0,2).toUpperCase());
  $('#btnRemoverLogo').hidden=!atual;
  $('#logoFileTxt').textContent=atual?'Trocar logomarca':'Adicionar logomarca';
}
function processarLogoArquivo(file,pronto){
  if(!file) return;
  if(!/^image\//.test(file.type||'')){ toast('Escolha um arquivo de imagem.'); return; }
  const url=URL.createObjectURL(file);
  const img=new Image();
  img.onload=()=>{
    URL.revokeObjectURL(url);
    const max=800, maior=Math.max(img.width||0,img.height||0);
    const escala=maior>max?max/maior:1;
    const w=Math.max(1,Math.round((img.width||1)*escala)), h=Math.max(1,Math.round((img.height||1)*escala));
    const cv=document.createElement('canvas'); cv.width=w; cv.height=h;
    const ctx=cv.getContext('2d'); ctx.drawImage(img,0,0,w,h);
    let temAlfa=false;
    try{
      const px=ctx.getImageData(0,0,w,h).data;
      for(let i=3;i<px.length;i+=404){ if(px[i]<250){ temAlfa=true; break; } }
    }catch(_){ temAlfa=(file.type==='image/png'||file.type==='image/webp'); }
    pronto(cv.toDataURL(temAlfa?'image/png':'image/jpeg',0.85));
  };
  img.onerror=()=>{ URL.revokeObjectURL(url); toast('Não consegui ler essa imagem. Tente outra.'); };
  img.src=url;
}
$('#bizLogoFile').addEventListener('change',e=>{
  const f=e.target.files&&e.target.files[0];
  e.target.value='';
  if(!f) return;
  processarLogoArquivo(f,dataUrl=>{
    logoTemp=dataUrl; renderEditorLogo();
    toast('Logomarca pronta — toque em "Salvar personalização" para aplicar.');
  });
});
$('#btnRemoverLogo').addEventListener('click',()=>{ logoTemp=''; renderEditorLogo(); toast('Logomarca removida — salve para aplicar.'); });

$('#formBiz').addEventListener('submit',e=>{
  e.preventDefault();
  db.biz.nome=$('#bizNomeInput').value.trim()||db.biz.nome;
  db.biz.logo=($('#bizLogoInput').value.trim()||db.biz.nome.slice(0,2)).toUpperCase();
  db.biz.cor=$('#bizCorInput').value;
  if(logoTemp!==undefined){ db.biz.logoImg=logoTemp; logoTemp=undefined; }
  save(); aplicarBiz(); toast('Personalização salva.');
});
$('#btnBackup').addEventListener('click',()=>{
  const blob=new Blob([JSON.stringify({agenda:db,loja:LojaDB.getLoja()},null,2)],{type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='agenda-clientes-backup.json'; a.click(); URL.revokeObjectURL(a.href); toast('Backup exportado.');
});
$('#fileRestore').addEventListener('change',e=>{
  const f=e.target.files[0]; if(!f) return;
  f.text().then(t=>{ try{ const bruto=JSON.parse(t); const novo=bruto.agenda||bruto; if(!novo.biz||!Array.isArray(novo.clients)) throw 0; db=novo; normalizarCaixa(); save(); if(bruto.loja&&bruto.loja.disponibilidade) LojaDB.saveLoja(bruto.loja); renderTudo(); toast('Backup restaurado.'); }catch(_){ toast('Arquivo de backup inválido.'); } });
});
$('#btnReset').addEventListener('click',async ()=>{ if(!ArkStorage.isDemo) return; if(await confirmarAcao('Apagar todos os dados e voltar à demonstração?', 'Apagar tudo')){ logoTemp=undefined; ArkStorage.local.removeItem(KEY); LojaDB.resetLoja(); load(); $('#dataAgenda').value=hoje(); renderTudo(); toast('Demonstração restaurada.'); } });

/* ------- Início ------- */
load();
$('#dataAgenda').value=hoje();
$('#dataCaixa').value=caixaData;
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
