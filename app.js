"use strict";
/* ===================== Utilidades ===================== */
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const pad=n=>String(n).padStart(2,'0');
const isoOf=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const todayISO=()=>isoOf(new Date());
const curMonth=()=>todayISO().slice(0,7);
const addMonthsKey=(k,n)=>{let [y,m]=k.split('-').map(Number);m+=n;y+=Math.floor((m-1)/12);m=((m-1)%12+12)%12+1;return `${y}-${pad(m)}`};
const daysIn=k=>{const [y,m]=k.split('-').map(Number);return new Date(y,m,0).getDate()};
const dateIn=(k,day)=>`${k}-${pad(Math.min(Math.max(1,day),daysIn(k)))}`;
const addMonthsISO=(iso,n)=>dateIn(addMonthsKey(iso.slice(0,7),n),+iso.slice(8,10));
const addDays=(iso,n)=>{const [y,m,d]=iso.split('-').map(Number);return isoOf(new Date(y,m-1,d+n))};
const diffDays=(a,b)=>{const p=s=>{const [y,m,d]=s.split('-').map(Number);return Date.UTC(y,m-1,d)};return Math.round((p(b)-p(a))/864e5)};
const fmtDate=iso=>iso?`${iso.slice(8,10)}/${iso.slice(5,7)}/${iso.slice(0,4)}`:'';
const parseBRDate=s=>{const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(s||'').trim());if(!m)return null;const d=+m[1],mo=+m[2],y=+m[3];if(mo<1||mo>12||y<1900||y>2200)return null;const k=`${y}-${pad(mo)}`;if(d<1||d>daysIn(k))return null;return `${k}-${pad(d)}`};
const parseBRMonth=s=>{const m=/^(\d{2})\/(\d{4})$/.exec(String(s||'').trim());if(!m||+m[1]<1||+m[1]>12)return null;return `${m[2]}-${m[1]}`};
const fmtMonthIn=k=>k?`${k.slice(5)}/${k.slice(0,4)}`:'';
const MONTHS=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const monthLabel=k=>`${MONTHS[+k.slice(5)-1]} ${k.slice(0,4)}`;
const monthShort=k=>`${MONTHS[+k.slice(5)-1].slice(0,3)}/${k.slice(2,4)}`;
const BRL=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const BRLc=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL',notation:'compact',maximumFractionDigits:1});
const fmt=c=>BRL.format((c||0)/100);
const money=(c,cls='')=>`<span class="money ${cls}">${fmt(c)}</span>`;
const signed=(c,kind)=>kind==='receita'?money(c,'inc').replace('>R$','>+ R$'):kind==='despesa'?money(c,'exp').replace('>R$','>− R$').replace('>-R$','>− R$'):money(c);
const moneyInputVal=c=>(c/100).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
const parseMoneyInput=s=>{const d=String(s||'').replace(/\D/g,'');return d?parseInt(d.slice(-13),10):0};
const pct=(a,b)=>b?a/b*100:0;
const fmtPct=v=>`${v.toLocaleString('pt-BR',{maximumFractionDigits:1})}%`;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,9);
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim().replace(/\s+/g,' ');
const clone=o=>JSON.parse(JSON.stringify(o));
const icon=(n,cls='')=>`<svg class="i ${cls}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const withTimeout=(p,ms)=>Promise.race([p,sleep(ms).then(()=>null)]);

/* ===================== Constantes ===================== */
const METHODS={pix:'Pix',dinheiro:'Dinheiro',debito:'Cartão de débito',credito:'Cartão de crédito',boleto:'Boleto',transferencia:'Transferência',automatico:'Débito automático'};
const KINDS={receita:'Receita',despesa:'Despesa',transferencia:'Transferência',fatura:'Pagamento de fatura'};
const ACC_TYPES={corrente:'Conta corrente',poupanca:'Poupança',carteira:'Carteira',investimento:'Investimento'};
const PALETTE=['#2C4BD3','#0C8158','#C8432A','#A86B12','#7B4FC9','#1F8FB0','#C2417A','#5E8A1E','#D0782A','#4A5568','#0E9C8A','#9C5B2E'];
const DEFAULT_CATS=[
 ['Salário','receita','#0C8158'],['Freelance','receita','#0E9C8A'],['Rendimentos','receita','#1F8FB0'],['Outras receitas','receita','#5E8A1E'],
 ['Moradia','despesa','#2C4BD3'],['Alimentação','despesa','#D0782A'],['Transporte','despesa','#1F8FB0'],['Saúde','despesa','#C2417A'],
 ['Educação','despesa','#7B4FC9'],['Lazer','despesa','#A86B12'],['Assinaturas','despesa','#9C5B2E'],['Compras','despesa','#C8432A'],
 ['Contas da casa','despesa','#0E9C8A'],['Impostos e taxas','despesa','#4A5568'],['Outras despesas','despesa','#7A8597']];
function defaultSettings(){return{version:1,createdAt:Date.now(),pwd:null,lockMinutes:5,
  accounts:[],cards:[],categories:DEFAULT_CATS.map(([name,kind,color])=>({id:uid(),name,kind,color})),
  budgets:{total:0,cats:{}},goals:[],recurring:[]}}

/* ===================== Estado ===================== */
const S={settings:null,months:{},unlocked:false,
 ui:{route:'painel',month:curMonth(),
  f:{period:'month',from:'',to:'',kind:'',cat:'',status:'',method:'',acc:'',q:'',limit:150},
  movTab:'lista',planTab:'limites',repTab:'mensal',repA:curMonth(),repB:addMonthsKey(curMonth(),-1),repYear:+curMonth().slice(0,4)}};
let _all=null;
const dirty=()=>{_all=null};
const allTx=()=>_all||(_all=Object.values(S.months).flat().sort((a,b)=>b.date.localeCompare(a.date)||(b.createdAt||0)-(a.createdAt||0)));
const monthTx=k=>S.months[k]||[];
const findTx=id=>allTx().find(t=>t.id===id);
const catOf=id=>S.settings.categories.find(c=>c.id===id);
const accOf=id=>S.settings.accounts.find(a=>a.id===id);
const cardOf=id=>S.settings.cards.find(c=>c.id===id);
const catsOf=kind=>S.settings.categories.filter(c=>c.kind===kind);

/* ===================== Cálculos ===================== */
const effDate=t=>t.paidDate||t.date;
function deltaFor(t,accId){
  if(t.status!=='pago')return 0;
  switch(t.kind){
    case 'receita':return t.accountId===accId?t.amount:0;
    case 'despesa':return (t.method!=='credito'&&t.accountId===accId)?-t.amount:0;
    case 'transferencia':return (t.accountId===accId?-t.amount:0)+(t.toAccountId===accId?t.amount:0);
    case 'fatura':return t.accountId===accId?-t.amount:0;
  }return 0}
function accBalance(a,until){let b=a.initial||0;for(const t of allTx()){if(until&&effDate(t)>until)continue;b+=deltaFor(t,a.id)}return b}
function totalBalance(until){return S.settings.accounts.reduce((s,a)=>s+accBalance(a,until),0)}
function totals(list){let inc=0,incP=0,exp=0,expP=0;
  for(const t of list){if(t.kind==='receita'){inc+=t.amount;if(t.status==='pago')incP+=t.amount}
    else if(t.kind==='despesa'){exp+=t.amount;if(t.status==='pago')expP+=t.amount}}
  return{inc,incP,exp,expP,net:inc-exp}}
function byCategory(list,kind){const m={};for(const t of list)if(t.kind===kind)m[t.categoryId]=(m[t.categoryId]||0)+t.amount;return m}
/* Cartões: a fatura recebe o nome do mês de vencimento */
function invoiceKeyFor(card,iso){let close=iso.slice(0,7);if(+iso.slice(8,10)>=card.closeDay)close=addMonthsKey(close,1);return card.dueDay>card.closeDay?close:addMonthsKey(close,1)}
const invoiceDue=(card,k)=>dateIn(k,card.dueDay);
const invoiceClose=(card,k)=>card.dueDay>card.closeDay?dateIn(k,card.closeDay):dateIn(addMonthsKey(k,-1),card.closeDay);
function invoices(card){const m={};const get=k=>m[k]||(m[k]={key:k,total:0,paid:0,items:[]});
  for(const t of allTx()){
    if(t.kind==='despesa'&&t.method==='credito'&&t.cardId===card.id){const inv=get(invoiceKeyFor(card,t.date));inv.total+=t.amount;inv.items.push(t)}
    else if(t.kind==='fatura'&&t.cardId===card.id&&t.status==='pago'){get(t.invoice).paid+=t.amount}}
  return Object.values(m).sort((a,b)=>a.key.localeCompare(b.key))}
function invoiceState(card,inv){const t0=todayISO();const rem=inv.total-inv.paid;
  if(inv.total>0&&rem<=0)return{label:'Paga',cls:'ok'};
  if(t0>invoiceDue(card,inv.key))return{label:'Atrasada',cls:'crit'};
  if(t0>=invoiceClose(card,inv.key))return{label:'Fechada',cls:'warn'};
  return{label:'Aberta',cls:'acc'}}
function cardUsed(card){return invoices(card).reduce((s,i)=>s+Math.max(0,i.total-i.paid),0)}
/* Contas a pagar: despesas pendentes (fora do crédito) + faturas em aberto */
function bills({days=30,includeAll=false}={}){const t0=todayISO(),lim=addDays(t0,days),out=[];
  for(const t of allTx())if(t.kind==='despesa'&&t.status==='pendente'&&t.method!=='credito'&&(includeAll||t.date<=lim))
    out.push({type:'tx',date:t.date,desc:t.desc,amount:t.amount,t,overdue:t.date<t0,cat:catOf(t.categoryId)});
  for(const c of S.settings.cards)for(const inv of invoices(c)){const rem=inv.total-inv.paid;const due=invoiceDue(c,inv.key);
    if(rem>0&&(includeAll||due<=addDays(t0,Math.max(days,40))))out.push({type:'inv',date:due,desc:`Fatura ${c.name} · ${monthLabel(inv.key)}`,amount:rem,card:c,inv,overdue:due<t0})}
  return out.sort((a,b)=>a.date.localeCompare(b.date))}
function dueChip(date){const d=diffDays(todayISO(),date);
  if(d<0)return `<span class="chip crit">Atrasada ${-d}d</span>`;if(d===0)return `<span class="chip warn">Vence hoje</span>`;
  if(d<=3)return `<span class="chip warn">Em ${d} dia${d>1?'s':''}</span>`;return `<span class="chip">${fmtDate(date)}</span>`}
function installmentGroups(){const g={};for(const t of allTx())if(t.installment){(g[t.installment.group]||(g[t.installment.group]=[])).push(t)}
  return Object.values(g).map(items=>{items.sort((a,b)=>a.installment.n-b.installment.n);const f=items[0];
    const isPaid=t=>{if(t.method!=='credito')return t.status==='pago';const c=cardOf(t.cardId);if(!c)return t.date<=todayISO();const inv=invoices(c).find(i=>i.key===invoiceKeyFor(c,t.date));return inv?inv.paid>=inv.total:false};
    const paid=items.filter(isPaid);const total=items.reduce((s,t)=>s+t.amount,0);const paidAmt=paid.reduce((s,t)=>s+t.amount,0);
    const next=items.find(t=>!isPaid(t));
    return{group:f.installment.group,desc:f.desc,n:f.installment.total,count:items.length,paid:paid.length,total,paidAmt,remaining:total-paidAmt,next,first:f,last:items[items.length-1],items,method:f.method,cardId:f.cardId}})
   .sort((a,b)=>(a.remaining>0?0:1)-(b.remaining>0?0:1)||b.first.date.localeCompare(a.first.date))}
/* Projeção dos próximos meses: pendências + faturas + recorrências ainda não lançadas */
function variableAvg(){const cm=curMonth();let sum=0;for(let i=1;i<=3;i++)sum+=monthTx(addMonthsKey(cm,-i)).filter(t=>t.kind==='despesa'&&!t.recurringId&&!t.installment).reduce((s,t)=>s+t.amount,0);return Math.round(sum/3)}
function projection(nMonths=6){const start=curMonth();const out=[];let bal=totalBalance();const avg=variableAvg();
  const spentNow=monthTx(start).filter(t=>t.kind==='despesa'&&!t.recurringId&&!t.installment).reduce((s,t)=>s+t.amount,0);
  for(let i=0;i<nMonths;i++){const k=addMonthsKey(start,i);let inn=0,outp=0;const items=[];
    for(const t of monthTx(k)){if(t.status!=='pendente')continue;
      if(t.kind==='receita'){inn+=t.amount;items.push({date:t.date,desc:t.desc,amount:t.amount,kind:'receita'})}
      else if(t.kind==='despesa'&&t.method!=='credito'){outp+=t.amount;items.push({date:t.date,desc:t.desc,amount:t.amount,kind:'despesa'})}}
    for(const c of S.settings.cards)for(const inv of invoices(c))if(inv.key===k&&inv.total>inv.paid){outp+=inv.total-inv.paid;items.push({date:invoiceDue(c,k),desc:`Fatura ${c.name}`,amount:inv.total-inv.paid,kind:'despesa'})}
    for(const r of S.settings.recurring){if(!r.active||k<r.nextMonth||(r.end&&k>r.end)||k<r.start)continue;
      if(r.kind==='receita'){inn+=r.amount}else{outp+=r.amount}items.push({date:dateIn(k,r.day),desc:`${r.desc} (previsto)`,amount:r.amount,kind:r.kind})}
    const v=i===0?Math.max(0,avg-spentNow):avg;if(v>0){outp+=v;items.push({date:dateIn(k,28),desc:'Gastos do dia a dia (média dos últimos 3 meses)',amount:v,kind:'despesa'})}
    bal+=inn-outp;items.sort((a,b)=>a.date.localeCompare(b.date));out.push({key:k,inn,out:outp,bal,items})}
  return out}
function findDuplicate(t,excludeId){const n=norm(t.desc);
  return allTx().find(x=>x.id!==excludeId&&x.kind===t.kind&&x.amount===t.amount&&x.date===t.date&&norm(x.desc)===n&&!(x.installment&&t.installment&&x.installment.group===t.installment.group))}
/* ===================== Banco de dados (Supabase) ===================== */
const CFG=window.CAIXA_CONFIG||{};
const configured=!!(CFG.SUPABASE_URL&&CFG.SUPABASE_ANON_KEY&&!/COLE_AQUI/.test(CFG.SUPABASE_URL+CFG.SUPABASE_ANON_KEY)&&window.supabase);
const sb=configured?window.supabase.createClient(CFG.SUPABASE_URL,CFG.SUPABASE_ANON_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}}):null;
const Store={mode:'cloud',uid:null,email:null,queue:Promise.resolve(),pending:0,loadedAt:0,
  async load(){
    const [p,m]=await Promise.all([
      sb.from('profiles').select('settings').eq('user_id',this.uid).maybeSingle(),
      sb.from('months').select('month,tx').eq('user_id',this.uid).limit(5000)]);
    if(p.error)throw p.error;if(m.error)throw m.error;
    S.settings=p.data?.settings||null;S.months={};
    for(const r of m.data||[])if(Array.isArray(r.tx)&&r.tx.length)S.months[r.month]=r.tx;
    dirty();this.loadedAt=Date.now()},
  /* Grava configurações e/ou meses alterados, uma escrita por vez, na ordem */
  commit({settings=false,months=[]}={}){
    dirty();if(!this.uid)return Promise.resolve();
    const uid=this.uid;const now=()=>new Date().toISOString();const jobs=[];
    if(settings){const snap=clone(S.settings);jobs.push(()=>sb.from('profiles').upsert({user_id:uid,settings:snap,updated_at:now()}))}
    for(const k of new Set(months)){const tx=S.months[k]?clone(S.months[k]):null;
      jobs.push(()=>tx&&tx.length?sb.from('months').upsert({user_id:uid,month:k,tx,updated_at:now()}):sb.from('months').delete().eq('user_id',uid).eq('month',k))}
    this.pending+=jobs.length;updateStoreState();
    for(const job of jobs){this.queue=this.queue.then(async()=>{
      try{let r=await job();if(r.error&&/fetch|network|timeout/i.test(r.error.message||'')){await sleep(800);r=await job()}if(r.error)this.fail(r.error)}
      catch(e){this.fail(e)}finally{this.pending--;updateStoreState()}})}
    return this.queue},
  fail(e){console.error(e);const msg=String(e?.message||'');
    if(/JWT|session|auth/i.test(msg)){toast('Sua sessão expirou. Entre de novo para continuar salvando.');showLock()}
    else toast('Não foi possível salvar a última alteração. Verifique a internet e tente de novo.')},
  async wipe(){if(!this.uid)return;await this.queue;
    await sb.from('months').delete().eq('user_id',this.uid);await sb.from('profiles').delete().eq('user_id',this.uid);
    S.months={};S.settings=null;dirty()}
};
function updateStoreState(){const el=$('#store-state');if(!el)return;
  el.innerHTML=`<span class="dot on"></span><span>${Store.pending?'Salvando…':`Conectado como <b>${esc(Store.email||'')}</b>. Seus dados são privados: só você acessa.`}</span>`}
/* Ao voltar para a aba, recarrega para trazer o que foi feito em outro aparelho */
document.addEventListener('visibilitychange',async()=>{
  if(document.visibilityState!=='visible'||!S.unlocked||Store.pending||Date.now()-Store.loadedAt<30000)return;
  try{await Store.load();if(S.settings){S.settings={...defaultSettings(),...S.settings};render()}}catch(e){}});

/* ===================== Mutações de movimentações ===================== */
function putTx(t){const k=t.date.slice(0,7);(S.months[k]||(S.months[k]=[])).push(t);dirty();return k}
function removeTx(id){for(const k in S.months){const i=S.months[k].findIndex(t=>t.id===id);if(i>=0){S.months[k].splice(i,1);if(!S.months[k].length)delete S.months[k];dirty();return k}}return null}
function replaceTx(t){const keys=[];const old=removeTx(t.id);if(old)keys.push(old);keys.push(putTx(t));return keys}

/* Recorrências: gera lançamentos até 2 meses à frente, uma única vez por mês */
function ensureRecurring({commit=true}={}){const horizon=addMonthsKey(curMonth(),2);const keys=[];let changed=false;
  for(const r of S.settings.recurring){if(!r.active)continue;
    let k=r.nextMonth||r.start;let ran=false;
    while(k<=horizon&&(!r.end||k<=r.end)){ran=true;
      const exists=allTx().some(t=>t.recurringId===r.id&&t.recurMonth===k);
      if(!exists){const t={id:uid(),createdAt:Date.now(),desc:r.desc,amount:r.amount,date:dateIn(k,r.day),kind:r.kind,categoryId:r.categoryId,method:r.method,
          accountId:r.method==='credito'?null:r.accountId,cardId:r.method==='credito'?r.cardId:null,status:r.method==='credito'?'pago':'pendente',
          notes:r.notes||'',recurringId:r.id,recurMonth:k};
        if(r.sample)t.sample=true;keys.push(putTx(t))}
      k=addMonthsKey(k,1)}
    if(ran){r.nextMonth=k;changed=true}}
  if(commit&&(changed||keys.length))Store.commit({settings:true,months:keys});
  return keys}

/* ===================== Inatividade ===================== */
let lastActive=Date.now();
['pointerdown','keydown','wheel','touchstart'].forEach(ev=>addEventListener(ev,()=>{lastActive=Date.now()},{passive:true}));
setInterval(()=>{const m=S.settings?.lockMinutes;if(S.unlocked&&m>0&&Date.now()-lastActive>m*60000)lockApp()},15000);

/* ===================== Dados de exemplo ===================== */
function buildSample(){const s=S.settings;const cm=curMonth();const start=addMonthsKey(cm,-4);const t0=todayISO();
  let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646};
  const C=n=>s.categories.find(c=>c.name===n)?.id||s.categories.find(c=>c.kind==='despesa').id;
  const a1={id:uid(),name:'Conta corrente',type:'corrente',initial:240000,color:'#2C4BD3',sample:true};
  const a2={id:uid(),name:'Poupança',type:'poupanca',initial:800000,color:'#0C8158',sample:true};
  const card={id:uid(),name:'Cartão principal',limit:600000,closeDay:3,dueDay:10,accountId:a1.id,sample:true};
  s.accounts.push(a1,a2);s.cards.push(card);
  const rule=(desc,amount,kind,cat,method,day)=>({id:uid(),desc,amount,kind,categoryId:C(cat),method,accountId:method==='credito'?null:a1.id,cardId:method==='credito'?card.id:null,day,start,end:null,nextMonth:start,active:true,notes:'',sample:true});
  s.recurring.push(rule('Salário',580000,'receita','Salário','transferencia',5),rule('Aluguel',165000,'despesa','Moradia','boleto',10),
    rule('Internet fibra',11990,'despesa','Contas da casa','automatico',15),rule('Streaming de vídeo',5590,'despesa','Assinaturas','credito',8),
    rule('Academia',11900,'despesa','Saúde','debito',6));
  ensureRecurring({commit:false});
  for(const t of allTx())if(t.sample&&t.status==='pendente'&&t.date<=t0){t.status='pago';t.paidDate=t.date}
  const add=(desc,amount,date,kind,cat,method,extra={})=>{if(date>t0&&!extra.future)return;delete extra.future;
    const t={id:uid(),createdAt:Date.now(),desc,amount,date,kind,categoryId:kind==='transferencia'?null:C(cat),method,accountId:method==='credito'?null:a1.id,cardId:method==='credito'?card.id:null,
      status:method==='credito'?'pago':(date<=t0?'pago':'pendente'),notes:'',sample:true,...extra};if(t.status==='pago'&&method!=='credito')t.paidDate=date;putTx(t)};
  for(let i=0;i<5;i++){const k=addMonthsKey(start,i);const r=(a,b)=>Math.round((a+rnd()*(b-a))/10)*10;
    add('Conta de energia',r(16500,24000),dateIn(k,20),'despesa','Contas da casa','boleto',{future:true});
    add('Conta de água',r(7000,9800),dateIn(k,22),'despesa','Contas da casa','boleto',{future:true});
    [3,11,18,26].forEach((d,j)=>add('Supermercado',r(18000,41000),dateIn(k,d),'despesa','Alimentação',j%2?'credito':'debito'));
    add('Combustível',r(15000,22000),dateIn(k,9),'despesa','Transporte','credito');
    add('Aplicativo de transporte',r(3500,7800),dateIn(k,16),'despesa','Transporte','pix');
    add('Restaurante',r(9000,18000),dateIn(k,13),'despesa','Lazer','credito');
    add('Farmácia',r(4000,12000),dateIn(k,21),'despesa','Saúde','debito');
    add('Guardar na poupança',50000,dateIn(k,7),'transferencia',null,'transferencia',{toAccountId:a2.id});
    if(i===2)add('Projeto freelance de design',120000,dateIn(k,24),'receita','Freelance','pix');
    if(i===3)add('Tênis de corrida',38990,dateIn(k,12),'despesa','Compras','credito');}
  const g=uid();const nb=addMonthsKey(cm,-2);const tot=359940,n=6,base=Math.floor(tot/n);
  for(let i=0;i<n;i++)putTx({id:uid(),createdAt:Date.now(),desc:'Notebook',amount:base+(i===0?tot-base*n:0),date:addMonthsISO(dateIn(nb,14),i),kind:'despesa',categoryId:C('Compras'),method:'credito',accountId:null,cardId:card.id,status:'pago',notes:'Compra parcelada em 6x sem juros',installment:{group:g,n:i+1,total:n},sample:true});
  for(const inv of invoices(card)){const due=invoiceDue(card,inv.key);if(due<t0&&inv.total>inv.paid)
    putTx({id:uid(),createdAt:Date.now(),desc:`Fatura ${card.name} · ${monthLabel(inv.key)}`,amount:inv.total-inv.paid,date:due,paidDate:due,kind:'fatura',categoryId:null,method:'transferencia',accountId:a1.id,cardId:card.id,invoice:inv.key,status:'pago',notes:'',sample:true})}
  const aportes=(n,v)=>Array.from({length:n},(_,i)=>({id:uid(),date:dateIn(addMonthsKey(cm,-n+i),7),amount:v}));
  s.goals.push({id:uid(),name:'Reserva de emergência',target:2000000,deadline:dateIn(addMonthsKey(cm,12),28),color:'#0C8158',contributions:aportes(5,50000),sample:true},
              {id:uid(),name:'Viagem de férias',target:600000,deadline:dateIn(addMonthsKey(cm,7),15),color:'#2C4BD3',contributions:aportes(2,40000),sample:true});
  s.budgets={total:450000,cats:{[C('Alimentação')]:140000,[C('Lazer')]:40000,[C('Transporte')]:50000,[C('Compras')]:60000}};
  s.hasSample=true;dirty()}
function removeSample(){const s=S.settings;const keys=[];
  for(const k in S.months){const before=S.months[k].length;S.months[k]=S.months[k].filter(t=>!t.sample);if(S.months[k].length!==before)keys.push(k);if(!S.months[k].length)delete S.months[k]}
  dirty();const used=new Set(allTx().flatMap(t=>[t.accountId,t.toAccountId,t.cardId]));
  s.accounts=s.accounts.filter(a=>!a.sample||used.has(a.id)).map(a=>{delete a.sample;return a});
  s.cards=s.cards.filter(c=>!c.sample||used.has(c.id)).map(c=>{delete c.sample;return c});
  s.recurring=s.recurring.filter(r=>!r.sample);s.goals=s.goals.filter(g=>!g.sample);s.budgets={total:0,cats:{}};s.hasSample=false;
  Store.commit({settings:true,months:keys})}
/* ===================== Interface base ===================== */
const ROUTES=[['painel','Painel','home'],['movimentacoes','Movimentações','list'],['planejamento','Planejamento','target'],['contas','Contas e cartões','card'],['relatorios','Relatórios','chart'],['ajustes','Ajustes','gear']];
const SHORT={painel:'Painel',movimentacoes:'Movim.',planejamento:'Planejar',contas:'Contas',relatorios:'Relatórios',ajustes:'Ajustes'};
let toastTimer=null;
function toast(msg){const el=$('#toast');el.textContent=msg;el.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{el.hidden=true},3200)}
let renderQueued=false;
function scheduleRender(){if(renderQueued)return;renderQueued=true;requestAnimationFrame(()=>{renderQueued=false;if(S.unlocked&&S.settings)render()})}

/* Tema: segue o sistema até a pessoa escolher */
const hostTheme=document.documentElement.getAttribute('data-theme');
function getThemePref(){try{return localStorage.getItem('caixa-theme')||'system'}catch(e){return 'system'}}
function applyTheme(p){const r=document.documentElement;if(p==='system'){hostTheme?r.setAttribute('data-theme',hostTheme):r.removeAttribute('data-theme')}else r.setAttribute('data-theme',p);
  try{localStorage.setItem('caixa-theme',p)}catch(e){}
  const btn=$('#theme-btn');if(btn)btn.innerHTML=isDark()?`${icon('sun')}Modo claro`:`${icon('moon')}Modo escuro`}
function isDark(){const a=document.documentElement.getAttribute('data-theme');if(a)return a==='dark';return matchMedia('(prefers-color-scheme: dark)').matches}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{applyTheme(getThemePref());scheduleRender()});

/* Modal e confirmação */
let modalClose=null;
function openModal(title,html,onMount,onClose){$('#modal-title').textContent=title;$('#modal-body').innerHTML=html;$('#modal').hidden=false;modalClose=onClose||null;
  onMount&&onMount($('#modal-body'));setTimeout(()=>{const f=$('#modal-body [autofocus]')||$('#modal-body input,#modal-body select');f&&f.focus()},30)}
function closeModal(){$('#modal').hidden=true;$('#modal-body').innerHTML='';const c=modalClose;modalClose=null;c&&c()}
function confirmBox(msg,{ok='Confirmar',danger=false,extra=''}={}){return new Promise(res=>{let answered=false;
  openModal('Confirme',`<div class="form"><p style="margin:0">${msg}</p>${extra}<div class="dialog-f"><button class="btn" data-x="no">Cancelar</button><button class="btn ${danger?'danger solid':'primary'}" data-x="yes">${esc(ok)}</button></div></div>`,
    b=>{b.addEventListener('click',e=>{const x=e.target.closest('[data-x]');if(!x)return;answered=true;const extraVal=$('#confirm-extra',b)?.value;closeModal();res(x.dataset.x==='yes'?(extraVal??true):false)})},
    ()=>{if(!answered)res(false)})})}
$('#modal').addEventListener('click',e=>{if(e.target.id==='modal')closeModal()});
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#modal').hidden)closeModal()});

/* Máscaras de entrada */
document.addEventListener('input',e=>{const el=e.target;
  if(el.classList.contains('money-in')){el.value=moneyInputVal(parseMoneyInput(el.value))}
  else if(el.classList.contains('date-in')){const d=el.value.replace(/\D/g,'').slice(0,8);el.value=d.length>4?`${d.slice(0,2)}/${d.slice(2,4)}/${d.slice(4)}`:d.length>2?`${d.slice(0,2)}/${d.slice(2)}`:d}
  else if(el.classList.contains('month-in')){const d=el.value.replace(/\D/g,'').slice(0,6);el.value=d.length>2?`${d.slice(0,2)}/${d.slice(2)}`:d}});
const moneyField=(id,label,val=0,extra='')=>`<label class="field"><span>${label}</span><input class="input money-in" id="${id}" inputmode="numeric" autocomplete="off" value="${moneyInputVal(val)}" ${extra}></label>`;
const dateField=(id,label,iso)=>`<label class="field"><span>${label} <span class="faint">(DD/MM/AAAA)</span></span><input class="input date-in" id="${id}" inputmode="numeric" placeholder="DD/MM/AAAA" maxlength="10" autocomplete="off" value="${fmtDate(iso)}"></label>`;
const opts=(list,sel)=>list.map(([v,l])=>`<option value="${esc(v)}" ${v===sel?'selected':''}>${esc(l)}</option>`).join('');

/* Gráficos */
const charts={};
function tok(n){return getComputedStyle(document.documentElement).getPropertyValue(n).trim()}
function chart(id,cfg){const el=document.getElementById(id);if(!el)return;
  if(!window.Chart){el.parentElement.innerHTML='<p class="muted small">Não foi possível carregar os gráficos agora.</p>';return}
  charts[id]?.destroy();
  const fg=tok('--muted'),grid=tok('--line');
  Chart.defaults.font.family=tok('--f-ui')||'system-ui';Chart.defaults.color=fg;
  cfg.options=Object.assign({responsive:true,maintainAspectRatio:false,interaction:{mode:'index',intersect:false},
    plugins:{legend:{labels:{boxWidth:10,boxHeight:10,usePointStyle:true,pointStyle:'rectRounded',color:fg}},
      tooltip:{callbacks:{label:c=>`${c.dataset.label}: ${BRL.format(c.parsed.y??c.parsed.x??c.parsed)}`}}},
    scales:cfg.type==='doughnut'?undefined:{x:{grid:{display:false},ticks:{color:fg}},y:{grid:{color:grid},border:{display:false},ticks:{color:fg,callback:v=>BRLc.format(v)}}}},cfg.options||{});
  charts[id]=new Chart(el,cfg)}
function destroyCharts(){for(const k in charts){charts[k].destroy();delete charts[k]}}

/* Moldura: navegação + cabeçalho */
function renderNav(){const r=S.ui.route;
  $('#nav').innerHTML=ROUTES.map(([id,l,ic])=>`<a href="#${id}" ${id===r?'aria-current="page"':''}>${icon(ic)}${l}</a>`).join('');
  $('#tabbar').innerHTML=ROUTES.map(([id,l,ic])=>`<a href="#${id}" ${id===r?'aria-current="page"':''}>${icon(ic)}<span>${SHORT[id]}</span></a>`).join('')}
function monthNav(){return `<div class="monthnav"><button class="btn ghost icon" data-act="month" data-d="-1" aria-label="Mês anterior">${icon('left')}</button><span>${monthLabel(S.ui.month)}</span><button class="btn ghost icon" data-act="month" data-d="1" aria-label="Próximo mês">${icon('right')}</button></div>`}
function renderTop(){const r=S.ui.route;const title=ROUTES.find(x=>x[0]===r)[1];const hid=document.body.classList.contains('hide-values');
  const showMonth=r==='painel'||(r==='movimentacoes'&&S.ui.movTab==='lista'&&S.ui.f.period==='month')||(r==='planejamento'&&S.ui.planTab==='limites');
  $('#top').innerHTML=`<h1>${title}</h1>${showMonth?monthNav():''}
   <button class="btn ghost icon" data-act="toggle-hide" aria-label="${hid?'Mostrar valores':'Ocultar valores'}" title="${hid?'Mostrar valores':'Ocultar valores'}">${icon(hid?'eyeoff':'eye')}</button>
   <button class="btn primary hide-sm" data-act="new-tx">${icon('plus')}Nova movimentação</button>`}
function render(){if(!S.settings)return;const r=S.ui.route;destroyCharts();renderNav();renderTop();updateStoreState();applyTheme(getThemePref());
  const v=$('#view');
  ({painel:viewPainel,movimentacoes:viewMov,planejamento:viewPlan,contas:viewContas,relatorios:viewRel,ajustes:viewAjustes})[r](v)}
function route(){const h=location.hash.slice(1);S.ui.route=ROUTES.some(x=>x[0]===h)?h:'painel';if(S.unlocked){render();scrollTo(0,0)}}
addEventListener('hashchange',route);

/* ===================== Painel ===================== */
function viewPainel(v){const k=S.ui.month;const T=totals(monthTx(k));const bal=totalBalance();const ratio=T.inc?pct(T.exp,T.inc):(T.exp?100:0);
  const mcls=ratio>=90?'crit':ratio>=70?'warn':'ok';
  const noAcc=!S.settings.accounts.length;
  const recent=allTx().filter(t=>t.date<=todayISO()).slice(0,6);
  const up=bills({days:30}).slice(0,6);
  const cats=byCategory(monthTx(k),'despesa');const catRows=Object.entries(cats).sort((a,b)=>b[1]-a[1]).slice(0,6);
  v.innerHTML=`
  ${S.settings.hasSample?`<div class="note warn" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span style="flex:1;min-width:200px">Você está vendo <b>dados de exemplo</b>. Quando quiser usar com seus números, remova-os.</span><button class="btn sm" data-act="remove-sample">Remover dados de exemplo</button></div>`:''}
  ${noAcc?`<div class="note">Cadastre sua primeira conta em <a href="#contas">Contas e cartões</a> para começar a lançar movimentações.</div>`:''}
  <section class="tiles">
    <div class="tile lead"><span class="eyebrow">Saldo atual em contas</span><span class="val">${money(bal)}</span><span class="sub">${S.settings.accounts.length} conta${S.settings.accounts.length===1?'':'s'} · hoje, ${fmtDate(todayISO())}</span></div>
    <div class="tile"><span class="eyebrow">Receitas do mês</span><span class="val inc">${money(T.inc)}</span><span class="sub">${money(T.incP)} recebido</span></div>
    <div class="tile"><span class="eyebrow">Despesas do mês</span><span class="val exp">${money(T.exp)}</span><span class="sub">${money(T.expP)} pago ou no cartão</span></div>
    <div class="tile"><span class="eyebrow">Saldo após despesas</span><span class="val ${T.net<0?'exp':''}">${money(T.net)}</span><span class="sub">receitas − despesas do mês</span></div>
    <div class="tile"><span class="eyebrow">Renda comprometida</span><span class="val">${T.inc||T.exp?fmtPct(ratio):'—'}</span><div class="meter ${mcls}"><i style="width:${Math.min(100,ratio)}%"></i></div><span class="sub">${ratio>=90?'Acima do recomendado':ratio>=70?'Atenção ao ritmo de gastos':'Dentro de uma faixa saudável'}</span></div>
  </section>
  <section class="grid2">
    <div class="panel"><div class="panel-h"><h2>Receitas x despesas</h2><span class="muted small">últimos 6 meses</span></div><div class="chart-box"><canvas id="ch-ie" aria-label="Gráfico de receitas e despesas"></canvas></div></div>
    <div class="panel"><div class="panel-h"><h2>Evolução do saldo</h2><span class="muted small">fim de cada mês</span></div><div class="chart-box"><canvas id="ch-evo" aria-label="Gráfico da evolução do saldo"></canvas></div></div>
  </section>
  <section class="grid3">
    <div class="panel"><div class="panel-h"><h2>Próximas contas</h2><a class="small" href="#planejamento" data-act="plan-tab" data-tab="pendentes">Ver todas</a></div>
      ${up.length?`<div class="rows">${up.map(billRow).join('')}</div>`:`<div class="empty">Nenhuma conta a vencer nos próximos 30 dias.</div>`}</div>
    <div class="panel"><div class="panel-h"><h2>Gastos por categoria</h2><span class="muted small">${monthLabel(k)}</span></div>
      ${catRows.length?`<div class="bar-list">${catRows.map(([cid,val])=>{const c=catOf(cid);const lim=S.settings.budgets.cats[cid];const p=lim?pct(val,lim):pct(val,T.exp);const cl=lim?(p>=100?'crit':p>=80?'warn':'ok'):'';
        return `<div class="bar-item"><div class="kv"><b>${esc(c?.name||'Sem categoria')}</b><span>${money(val)}${lim?` <span class="faint">/ ${fmt(lim)}</span>`:''}</span></div><div class="meter ${cl}"><i style="width:${Math.min(100,p)}%;${cl?'':`background:${esc(c?.color||'var(--accent)')}`}"></i></div></div>`}).join('')}</div>`:`<div class="empty">Sem despesas em ${monthLabel(k)}.</div>`}</div>
    <div class="panel"><div class="panel-h"><h2>Últimas movimentações</h2><a class="small" href="#movimentacoes">Ver todas</a></div>
      ${recent.length?`<div class="rows">${recent.map(t=>txRow(t,{compact:true})).join('')}</div>`:`<div class="empty">Nada lançado ainda.<button class="btn primary sm" data-act="new-tx">${icon('plus')}Lançar a primeira</button></div>`}</div>
  </section>`;
  const keys=Array.from({length:6},(_,i)=>addMonthsKey(k,i-5));const ts=keys.map(x=>totals(monthTx(x)));
  chart('ch-ie',{type:'bar',data:{labels:keys.map(monthShort),datasets:[
    {label:'Receitas',data:ts.map(t=>t.inc/100),backgroundColor:tok('--inc'),borderRadius:5,maxBarThickness:26},
    {label:'Despesas',data:ts.map(t=>t.exp/100),backgroundColor:tok('--exp'),borderRadius:5,maxBarThickness:26}]}});
  const cm=curMonth();const ek=Array.from({length:12},(_,i)=>addMonthsKey(k>cm?cm:k,i-11));
  chart('ch-evo',{type:'line',data:{labels:ek.map(monthShort),datasets:[{label:'Saldo',data:ek.map(x=>totalBalance(x===cm?todayISO():dateIn(x,31))/100),
    borderColor:tok('--accent'),backgroundColor:tok('--accent-soft'),fill:true,tension:.3,pointRadius:ek.map((_,i)=>i===11?4:0),pointBackgroundColor:tok('--accent')}]},
    options:{plugins:{legend:{display:false}}}})}
function billRow(b){const meta=b.type==='inv'?`<span class="chip acc">Cartão</span>`:`<span>${esc(b.cat?.name||'')}</span>`;
  return `<div class="row"><div class="main-t"><div class="t1">${esc(b.desc)}</div><div class="t2">${dueChip(b.date)}${meta}</div></div><div class="amt">${money(b.amount)}</div>
  <div class="acts">${b.type==='inv'?`<button class="btn sm" data-act="pay-invoice" data-card="${b.card.id}" data-inv="${b.inv.key}">Pagar</button>`:`<button class="btn sm" data-act="pay" data-id="${b.t.id}">Pagar</button>`}</div></div>`}
function txMeta(t){const p=[];
  if(t.kind==='transferencia')p.push(`${esc(accOf(t.accountId)?.name||'?')} → ${esc(accOf(t.toAccountId)?.name||'?')}`);
  else if(t.kind==='fatura')p.push(`${esc(cardOf(t.cardId)?.name||'Cartão')} · pago de ${esc(accOf(t.accountId)?.name||'?')}`);
  else{p.push(esc(catOf(t.categoryId)?.name||'Sem categoria'));p.push(esc(METHODS[t.method]||''));
    const w=t.method==='credito'?cardOf(t.cardId)?.name:accOf(t.accountId)?.name;if(w)p.push(esc(w))}
  return p.join(' · ')}
function txRow(t,{compact=false}={}){const c=catOf(t.categoryId);
  const color=t.kind==='transferencia'||t.kind==='fatura'?'var(--faint)':(c?.color||'var(--faint)');
  const chips=[];if(t.status==='pendente')chips.push(`<span class="chip warn">${t.kind==='receita'?'A receber':'Pendente'}</span>`);
  if(t.installment)chips.push(`<span class="chip">${t.installment.n}/${t.installment.total}</span>`);
  if(!compact&&t.recurringId)chips.push(`<span class="chip" title="Recorrente">${icon('repeat')}</span>`);
  if(!compact&&t.sample)chips.push(`<span class="chip">Exemplo</span>`);
  return `<div class="row"><span class="sw" style="background:${esc(color)}"></span><div class="main-t"><div class="t1">${esc(t.desc)}</div>
   <div class="t2">${compact?`<span>${fmtDate(t.date)}</span>`:''}<span>${txMeta(t)}</span>${chips.join('')}</div></div>
   <div class="amt">${signed(t.amount,t.kind)}</div>
   ${compact?'':`<div class="acts">${t.status==='pendente'?`<button class="btn sm" data-act="pay" data-id="${t.id}" title="Marcar como ${t.kind==='receita'?'recebido':'pago'}">${icon('check')}<span class="hide-xs">${t.kind==='receita'?'Receber':'Pagar'}</span></button>`:''}
   ${t.kind==='fatura'?'':`<button class="btn ghost icon" data-act="edit-tx" data-id="${t.id}" aria-label="Editar">${icon('edit')}</button>`}
   <button class="btn ghost icon" data-act="del-tx" data-id="${t.id}" aria-label="Excluir">${icon('trash')}</button></div>`}</div>`}
/* ===================== Movimentações ===================== */
function filteredTx(){const f=S.ui.f;let from,to;
  if(f.period==='month'){from=`${S.ui.month}-01`;to=dateIn(S.ui.month,31)}
  else if(f.period==='year'){from=`${S.ui.month.slice(0,4)}-01-01`;to=`${S.ui.month.slice(0,4)}-12-31`}
  else{from=parseBRDate(f.from)||'0000-01-01';to=parseBRDate(f.to)||'9999-12-31'}
  const q=norm(f.q);
  return allTx().filter(t=>t.date>=from&&t.date<=to&&(!f.kind||t.kind===f.kind)&&(!f.cat||t.categoryId===f.cat)&&(!f.status||t.status===f.status)
    &&(!f.method||t.method===f.method)&&(!f.acc||t.accountId===f.acc||t.toAccountId===f.acc||t.cardId===f.acc)
    &&(!q||norm(t.desc+' '+(t.notes||'')).includes(q)))}
function viewMov(v){const tab=S.ui.movTab;
  v.innerHTML=`<div class="tabs" role="tablist">${[['lista','Lançamentos'],['recorrentes','Recorrentes']].map(([id,l])=>`<button role="tab" aria-selected="${tab===id}" data-act="mov-tab" data-tab="${id}">${l}</button>`).join('')}</div><div id="mov-body" style="display:flex;flex-direction:column;gap:16px"></div>`;
  tab==='lista'?movList($('#mov-body')):movRecur($('#mov-body'))}
function movList(b){const f=S.ui.f;const s=S.settings;
  const accOpts=[['','Todas as contas e cartões'],...s.accounts.map(a=>[a.id,a.name]),...s.cards.map(c=>[c.id,`${c.name} (cartão)`])];
  b.innerHTML=`<div class="panel"><div class="filters">
    <label class="field"><span>Período</span><select class="input" data-f="period">${opts([['month','Mês selecionado'],['year','Ano do mês selecionado'],['custom','Intervalo personalizado']],f.period)}</select></label>
    ${f.period==='custom'?`<label class="field"><span>De</span><input class="input date-in" data-f="from" placeholder="DD/MM/AAAA" value="${esc(f.from)}" inputmode="numeric" maxlength="10"></label><label class="field"><span>Até</span><input class="input date-in" data-f="to" placeholder="DD/MM/AAAA" value="${esc(f.to)}" inputmode="numeric" maxlength="10"></label>`:''}
    <label class="field"><span>Tipo</span><select class="input" data-f="kind">${opts([['','Todos'],...Object.entries(KINDS)],f.kind)}</select></label>
    <label class="field"><span>Categoria</span><select class="input" data-f="cat"><option value="">Todas</option>${['receita','despesa'].map(k=>`<optgroup label="${k==='receita'?'Receitas':'Despesas'}">${opts(catsOf(k).map(c=>[c.id,c.name]),f.cat)}</optgroup>`).join('')}</select></label>
    <label class="field"><span>Situação</span><select class="input" data-f="status">${opts([['','Todas'],['pago','Pago / recebido'],['pendente','Pendente']],f.status)}</select></label>
    <label class="field"><span>Forma de pagamento</span><select class="input" data-f="method">${opts([['','Todas'],...Object.entries(METHODS)],f.method)}</select></label>
    <label class="field"><span>Conta ou cartão</span><select class="input" data-f="acc">${opts(accOpts,f.acc)}</select></label>
    <label class="field"><span>Buscar</span><input class="input" data-f="q" placeholder="Descrição ou observação" value="${esc(f.q)}"></label>
  </div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" data-act="clear-filters">Limpar filtros</button><button class="btn sm" data-act="export-csv">${icon('down')}Exportar CSV</button></div></div>
  <div class="panel" id="mov-results"></div>`;
  b.querySelectorAll('[data-f]').forEach(el=>{const ev=el.tagName==='SELECT'?'change':'input';let tm;
    el.addEventListener(ev,()=>{clearTimeout(tm);tm=setTimeout(()=>{S.ui.f[el.dataset.f]=el.value;S.ui.f.limit=150;
      if(el.dataset.f==='period'){render();return}
      if((el.dataset.f==='from'||el.dataset.f==='to')&&el.value&&!parseBRDate(el.value))return;movResults()},el.tagName==='SELECT'?0:250)})});
  movResults()}
function movResults(){const box=$('#mov-results');if(!box)return;const list=filteredTx();const T=totals(list);const f=S.ui.f;
  const shown=list.slice(0,f.limit);const groups=[];let cur=null;
  for(const t of shown){if(!cur||cur.date!==t.date){cur={date:t.date,items:[]};groups.push(cur)}cur.items.push(t)}
  const wd=iso=>{const [y,m,d]=iso.split('-').map(Number);return ['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'][new Date(y,m-1,d).getDay()]};
  box.innerHTML=`<div class="panel-h"><div class="sumbar"><span>Receitas <b class="inc">${money(T.inc)}</b></span><span>Despesas <b class="exp">${money(T.exp)}</b></span><span>Resultado <b>${money(T.net)}</b></span></div><span class="muted small">${list.length} lançamento${list.length===1?'':'s'}</span></div>
   ${list.length?`<div class="rows">${groups.map(g=>`<div class="day-h"><span>${wd(g.date)}, ${fmtDate(g.date)}</span></div>${g.items.map(t=>txRow(t)).join('')}`).join('')}</div>
   ${list.length>shown.length?`<button class="btn" data-act="more">Mostrar mais (${list.length-shown.length} restantes)</button>`:''}`
   :`<div class="empty">Nenhuma movimentação encontrada com esses filtros.<button class="btn primary sm" data-act="new-tx">${icon('plus')}Nova movimentação</button></div>`}`}
function movRecur(b){const rs=S.settings.recurring;
  b.innerHTML=`<div class="panel"><div class="panel-h"><div><h2>Receitas e despesas recorrentes</h2><p class="muted small" style="margin:4px 0 0">Lançadas automaticamente todo mês, até 2 meses à frente, como pendentes para você confirmar.</p></div><button class="btn primary" data-act="new-rule">${icon('plus')}Nova recorrência</button></div>
  ${rs.length?`<div class="rows">${rs.map(r=>{const c=catOf(r.categoryId);return `<div class="row"><span class="sw" style="background:${esc(c?.color||'var(--faint)')}"></span><div class="main-t"><div class="t1">${esc(r.desc)}</div>
   <div class="t2"><span>Todo dia ${r.day}</span><span>· ${esc(c?.name||'')}</span><span>· ${esc(METHODS[r.method]||'')}</span><span>· desde ${fmtMonthIn(r.start)}${r.end?` até ${fmtMonthIn(r.end)}`:''}</span>${r.active?'<span class="chip ok">Ativa</span>':'<span class="chip">Pausada</span>'}</div></div>
   <div class="amt">${signed(r.amount,r.kind)}</div><div class="acts"><button class="btn ghost icon" data-act="toggle-rule" data-id="${r.id}" aria-label="${r.active?'Pausar':'Retomar'}" title="${r.active?'Pausar':'Retomar'}">${icon(r.active?'pause':'play')}</button>
   <button class="btn ghost icon" data-act="edit-rule" data-id="${r.id}" aria-label="Editar">${icon('edit')}</button><button class="btn ghost icon" data-act="del-rule" data-id="${r.id}" aria-label="Excluir">${icon('trash')}</button></div></div>`}).join('')}</div>`
   :`<div class="empty">Nenhuma recorrência cadastrada. Salário, aluguel e assinaturas são bons exemplos.</div>`}</div>`}

/* ---------- Formulário de movimentação ---------- */
function openTxForm(t=null,preset={}){const s=S.settings;
  if(!s.accounts.length){toast('Cadastre uma conta antes de lançar movimentações.');location.hash='contas';return}
  const isNew=!t;const d=t?clone(t):{kind:preset.kind||'despesa',desc:'',amount:0,date:todayISO(),categoryId:'',method:'pix',accountId:s.accounts[0].id,cardId:s.cards[0]?.id||'',toAccountId:s.accounts[1]?.id||'',status:'pago',notes:''};
  let confirmedDup=false;
  const descs=[...new Set(allTx().map(x=>x.desc))].slice(0,200);
  openModal(isNew?'Nova movimentação':'Editar movimentação',`<form class="form" id="txf" novalidate>
    <div class="seg kind" role="group" aria-label="Tipo de movimentação">${['despesa','receita','transferencia'].map(k=>`<button type="button" data-v="${k}" aria-pressed="${d.kind===k}">${KINDS[k]}</button>`).join('')}</div>
    <label class="field"><span>Descrição</span><input class="input" id="tx-desc" maxlength="120" list="tx-descs" value="${esc(d.desc)}" placeholder="Ex.: Supermercado, Salário, Conta de luz" autofocus><datalist id="tx-descs">${descs.map(x=>`<option value="${esc(x)}">`).join('')}</datalist></label>
    <div class="frow">${moneyField('tx-amount',d.installment&&!isNew?'Valor da parcela (R$)':'Valor (R$)',d.amount)}${dateField('tx-date','Data',d.date)}</div>
    <div class="frow" id="tx-cat-row"><label class="field"><span>Categoria</span><select class="input" id="tx-cat"></select></label>
      <label class="field" id="tx-method-f"><span>Forma de pagamento</span><select class="input" id="tx-method"></select></label></div>
    <div class="frow"><label class="field" id="tx-acc-f"><span id="tx-acc-l">Conta</span><select class="input" id="tx-acc">${opts(s.accounts.map(a=>[a.id,a.name]),d.accountId)}</select></label>
      <label class="field" id="tx-card-f"><span>Cartão</span><select class="input" id="tx-card">${s.cards.length?opts(s.cards.map(c=>[c.id,c.name]),d.cardId):'<option value="">Nenhum cartão cadastrado</option>'}</select></label>
      <label class="field" id="tx-to-f"><span>Conta de destino</span><select class="input" id="tx-to">${opts(s.accounts.map(a=>[a.id,a.name]),d.toAccountId)}</select></label></div>
    <label class="check" id="tx-status-f"><input type="checkbox" id="tx-status" ${d.status==='pago'?'checked':''}><span id="tx-status-l">Já foi pago</span></label>
    ${isNew?`<div class="frow" id="tx-extra"><label class="field" id="tx-inst-f"><span>Parcelamento</span><select class="input" id="tx-inst">${opts([['1','À vista'],...Array.from({length:47},(_,i)=>[String(i+2),`${i+2}x (valor informado é o total)`])],'1')}</select></label>
      <label class="check" id="tx-rec-f" style="align-self:end;min-height:40px"><input type="checkbox" id="tx-rec"><span>Repetir todo mês</span></label></div>`
      :(d.installment?`<div class="note">Parcela ${d.installment.n} de ${d.installment.total}. A edição altera só esta parcela.</div>`:d.recurringId?`<div class="note">Lançamento de uma recorrência. Para mudar os próximos meses, edite a recorrência.</div>`:'')}
    <label class="field"><span>Observações (opcional)</span><textarea class="input" id="tx-notes" maxlength="500">${esc(d.notes||'')}</textarea></label>
    <div id="tx-msg"></div>
    <div class="dialog-f"><button type="button" class="btn" data-act="close-modal">Cancelar</button><button class="btn primary" id="tx-save">${isNew?'Salvar':'Salvar alterações'}</button></div></form>`,
  b=>{const kindBtns=$$('.seg.kind button',b);
    const sync=()=>{const k=d.kind;kindBtns.forEach(x=>x.setAttribute('aria-pressed',x.dataset.v===k));
      const isT=k==='transferencia';$('#tx-cat-row',b).hidden=isT;$('#tx-to-f',b).hidden=!isT;
      const cs=catsOf(k==='receita'?'receita':'despesa');const cat=$('#tx-cat',b);const prev=cat.value||d.categoryId;
      cat.innerHTML=opts(cs.map(c=>[c.id,c.name]),cs.some(c=>c.id===prev)?prev:cs[0]?.id);
      const ms=Object.entries(METHODS).filter(([m])=>k==='despesa'||m!=='credito');const mEl=$('#tx-method',b);const pm=mEl.value||d.method;
      mEl.innerHTML=opts(ms,ms.some(x=>x[0]===pm)?pm:'pix');
      const credit=k==='despesa'&&mEl.value==='credito';
      $('#tx-acc-f',b).hidden=credit;$('#tx-card-f',b).hidden=!credit;$('#tx-acc-l',b).textContent=isT?'Conta de origem':k==='receita'?'Conta que recebe':'Conta de saída';
      $('#tx-status-f',b).hidden=credit||isT;$('#tx-status-l',b).textContent=k==='receita'?'Já foi recebido':'Já foi pago';
      if($('#tx-extra',b)){$('#tx-inst-f',b).hidden=k!=='despesa';$('#tx-rec-f',b).hidden=isT;if(k!=='despesa')$('#tx-inst',b).value='1'}};
    kindBtns.forEach(x=>x.addEventListener('click',()=>{d.kind=x.dataset.v;sync()}));
    $('#tx-method',b).addEventListener('change',sync);
    $('#tx-date',b).addEventListener('change',()=>{const iso=parseBRDate($('#tx-date',b).value);if(isNew&&iso)$('#tx-status',b).checked=iso<=todayISO()});
    if($('#tx-rec',b)){$('#tx-rec',b).addEventListener('change',()=>{if($('#tx-rec',b).checked)$('#tx-inst',b).value='1'});$('#tx-inst',b).addEventListener('change',()=>{if($('#tx-inst',b).value!=='1')$('#tx-rec',b).checked=false})}
    ['tx-desc','tx-amount','tx-date'].forEach(id=>$('#'+id,b).addEventListener('input',()=>{confirmedDup=false;$('#tx-save',b).textContent=isNew?'Salvar':'Salvar alterações'}));
    sync();
    $('#txf',b).addEventListener('submit',e=>{e.preventDefault();const btn=$('#tx-save',b);if(btn.disabled)return;
      const msg=$('#tx-msg',b);msg.innerHTML='';$$('.input.err',b).forEach(x=>x.classList.remove('err'));
      const k=d.kind;const desc=$('#tx-desc',b).value.trim();const amount=parseMoneyInput($('#tx-amount',b).value);const date=parseBRDate($('#tx-date',b).value);
      const method=k==='transferencia'?'transferencia':$('#tx-method',b).value;const credit=k==='despesa'&&method==='credito';
      const errs=[];const bad=(id,m)=>{$('#'+id,b).classList.add('err');errs.push(m)};
      if(!desc)bad('tx-desc','Informe uma descrição.');if(amount<=0)bad('tx-amount','O valor precisa ser maior que zero.');if(!date)bad('tx-date','Data inválida. Use DD/MM/AAAA.');
      if(credit&&!$('#tx-card',b).value)bad('tx-card','Cadastre um cartão em Contas e cartões.');
      if(k==='transferencia'&&$('#tx-acc',b).value===$('#tx-to',b).value)bad('tx-to','Escolha contas diferentes para a transferência.');
      if(errs.length){msg.innerHTML=`<div class="form-err">${errs.map(esc).join('<br>')}</div>`;return}
      const base={desc,amount,date,kind:k,method,categoryId:k==='transferencia'?null:$('#tx-cat',b).value,
        accountId:credit?null:$('#tx-acc',b).value,cardId:credit?$('#tx-card',b).value:null,toAccountId:k==='transferencia'?$('#tx-to',b).value:null,
        status:(credit||k==='transferencia')?'pago':($('#tx-status',b).checked?'pago':'pendente'),notes:$('#tx-notes',b).value.trim()};
      const dup=findDuplicate(base,t?.id);
      if(dup&&!confirmedDup){confirmedDup=true;msg.innerHTML=`<div class="note warn">Já existe <b>${esc(dup.desc)}</b> de <b>${fmt(dup.amount)}</b> em ${fmtDate(dup.date)}. Se não for repetida, clique de novo para salvar.</div>`;btn.textContent='Salvar mesmo assim';return}
      btn.disabled=true;
      if(isNew){const n=+($('#tx-inst',b)?.value||1);const rec=$('#tx-rec',b)?.checked&&!$('#tx-rec-f',b).hidden;const keys=[];
        if(n>1){const g=uid();const per=Math.floor(amount/n);
          for(let i=0;i<n;i++){const tt={...base,id:uid(),createdAt:Date.now()+i,amount:per+(i===0?amount-per*n:0),date:addMonthsISO(date,i),installment:{group:g,n:i+1,total:n}};
            if(!credit&&i>0)tt.status='pendente';if(tt.status==='pago'&&!credit)tt.paidDate=tt.date<=todayISO()?tt.date:todayISO();keys.push(putTx(tt))}}
        else{const tt={...base,id:uid(),createdAt:Date.now()};if(tt.status==='pago')tt.paidDate=date<=todayISO()?date:todayISO();
          if(rec){const r={id:uid(),desc,amount,kind:k,categoryId:base.categoryId,method,accountId:base.accountId,cardId:base.cardId,day:+date.slice(8,10),start:date.slice(0,7),end:null,nextMonth:addMonthsKey(date.slice(0,7),1),active:true,notes:base.notes};
            s.recurring.push(r);tt.recurringId=r.id;tt.recurMonth=r.start}
          keys.push(putTx(tt))}
        Store.commit({settings:rec,months:keys});if(rec)ensureRecurring();
        closeModal();toast(n>1?`Compra lançada em ${n} parcelas.`:'Movimentação salva.')}
      else{const nt={...t,...base};if(nt.status==='pago'&&t.status!=='pago')nt.paidDate=todayISO();if(nt.status!=='pago')delete nt.paidDate;
        Store.commit({months:replaceTx(nt)});closeModal();toast('Alterações salvas.')}
      render()})})}
async function deleteTx(id){const t=findTx(id);if(!t)return;
  if(t.installment){const rest=allTx().filter(x=>x.installment?.group===t.installment.group&&x.installment.n>=t.installment.n);
    const ans=await confirmBox(`Excluir <b>${esc(t.desc)}</b> (parcela ${t.installment.n}/${t.installment.total})?`,{ok:'Excluir',danger:true,
      extra:`<label class="field"><span>O que excluir</span><select class="input" id="confirm-extra"><option value="one">Só esta parcela</option><option value="rest">Esta e as próximas (${rest.length} parcelas)</option></select></label>`});
    if(!ans)return;const ids=ans==='rest'?rest.map(x=>x.id):[id];const keys=ids.map(removeTx).filter(Boolean);Store.commit({months:keys});toast(ids.length>1?`${ids.length} parcelas excluídas.`:'Parcela excluída.');render();return}
  if(!await confirmBox(`Excluir <b>${esc(t.desc)}</b> de ${fmt(t.amount)} em ${fmtDate(t.date)}?${t.kind==='fatura'?' A fatura volta a constar como em aberto.':''}`,{ok:'Excluir',danger:true}))return;
  Store.commit({months:[removeTx(id)]});toast('Movimentação excluída.');render()}
function markPaid(id){const t=findTx(id);if(!t)return;t.status='pago';t.paidDate=todayISO();Store.commit({months:[t.date.slice(0,7)]});dirty();toast(t.kind==='receita'?'Marcado como recebido.':'Marcado como pago.');render()}

/* ---------- Recorrências ---------- */
function openRuleForm(r=null){const s=S.settings;if(!s.accounts.length){toast('Cadastre uma conta primeiro.');return}
  const d=r?clone(r):{desc:'',amount:0,kind:'despesa',categoryId:'',method:'boleto',accountId:s.accounts[0].id,cardId:s.cards[0]?.id||'',day:+todayISO().slice(8,10),start:curMonth(),end:null,notes:''};
  openModal(r?'Editar recorrência':'Nova recorrência',`<form class="form" id="rf" novalidate>
   <div class="seg kind">${['despesa','receita'].map(k=>`<button type="button" data-v="${k}" aria-pressed="${d.kind===k}">${KINDS[k]}</button>`).join('')}</div>
   <label class="field"><span>Descrição</span><input class="input" id="r-desc" maxlength="120" value="${esc(d.desc)}" placeholder="Ex.: Aluguel, Salário" autofocus></label>
   <div class="frow">${moneyField('r-amount','Valor mensal (R$)',d.amount)}<label class="field"><span>Dia do mês</span><input class="input" id="r-day" type="number" min="1" max="31" value="${d.day}"></label></div>
   <div class="frow"><label class="field"><span>Categoria</span><select class="input" id="r-cat"></select></label><label class="field"><span>Forma de pagamento</span><select class="input" id="r-method"></select></label></div>
   <div class="frow"><label class="field" id="r-acc-f"><span>Conta</span><select class="input" id="r-acc">${opts(s.accounts.map(a=>[a.id,a.name]),d.accountId)}</select></label>
     <label class="field" id="r-card-f"><span>Cartão</span><select class="input" id="r-card">${opts(s.cards.map(c=>[c.id,c.name]),d.cardId)}</select></label></div>
   <div class="frow"><label class="field"><span>Começa em (MM/AAAA)</span><input class="input month-in" id="r-start" inputmode="numeric" maxlength="7" value="${fmtMonthIn(d.start)}" ${r?'disabled':''}></label>
     <label class="field"><span>Termina em (opcional)</span><input class="input month-in" id="r-end" inputmode="numeric" maxlength="7" placeholder="MM/AAAA" value="${fmtMonthIn(d.end)}"></label></div>
   ${r?'<div class="note">Mudanças de valor, categoria e forma de pagamento também valem para os lançamentos futuros ainda pendentes.</div>':''}
   <div id="r-msg"></div><div class="dialog-f"><button type="button" class="btn" data-act="close-modal">Cancelar</button><button class="btn primary">Salvar</button></div></form>`,
  b=>{const sync=()=>{$$('.seg.kind button',b).forEach(x=>x.setAttribute('aria-pressed',x.dataset.v===d.kind));
      const cs=catsOf(d.kind);const cat=$('#r-cat',b);const pv=cat.value||d.categoryId;cat.innerHTML=opts(cs.map(c=>[c.id,c.name]),cs.some(c=>c.id===pv)?pv:cs[0]?.id);
      const ms=Object.entries(METHODS).filter(([m])=>d.kind==='despesa'||m!=='credito');const me=$('#r-method',b);const pm=me.value||d.method;me.innerHTML=opts(ms,ms.some(x=>x[0]===pm)?pm:'pix');
      const cr=me.value==='credito';$('#r-acc-f',b).hidden=cr;$('#r-card-f',b).hidden=!cr};
    $$('.seg.kind button',b).forEach(x=>x.addEventListener('click',()=>{d.kind=x.dataset.v;sync()}));$('#r-method',b).addEventListener('change',sync);sync();
    $('#rf',b).addEventListener('submit',e=>{e.preventDefault();const msg=$('#r-msg',b);
      const desc=$('#r-desc',b).value.trim(),amount=parseMoneyInput($('#r-amount',b).value),day=+$('#r-day',b).value,start=r?r.start:parseBRMonth($('#r-start',b).value);
      const endRaw=$('#r-end',b).value.trim();const end=endRaw?parseBRMonth(endRaw):null;const method=$('#r-method',b).value;const cr=method==='credito';
      const errs=[];if(!desc)errs.push('Informe uma descrição.');if(amount<=0)errs.push('Informe o valor.');if(!(day>=1&&day<=31))errs.push('O dia deve estar entre 1 e 31.');
      if(!start)errs.push('Mês de início inválido.');if(endRaw&&!end)errs.push('Mês final inválido.');if(end&&start&&end<start)errs.push('O mês final vem antes do início.');if(cr&&!$('#r-card',b).value)errs.push('Cadastre um cartão primeiro.');
      if(errs.length){msg.innerHTML=`<div class="form-err">${errs.join('<br>')}</div>`;return}
      const fields={desc,amount,kind:d.kind,day,end,categoryId:$('#r-cat',b).value,method,accountId:cr?null:$('#r-acc',b).value,cardId:cr?$('#r-card',b).value:null};
      const keys=[];
      if(r){const rr=s.recurring.find(x=>x.id===r.id);Object.assign(rr,fields);
        for(const t of allTx())if(t.recurringId===rr.id&&t.date>todayISO()&&(t.status==='pendente'||t.method==='credito')){
          if(rr.end&&t.recurMonth>rr.end){keys.push(removeTx(t.id));continue}
          Object.assign(t,{desc,amount,kind:rr.kind,categoryId:rr.categoryId,method,accountId:rr.accountId,cardId:rr.cardId,status:cr?'pago':'pendente'});const nd=dateIn(t.recurMonth,day);if(nd!==t.date){t.date=nd}keys.push(...replaceTx(t))}}
      else s.recurring.push({id:uid(),...fields,start,nextMonth:start,active:true,notes:''});
      Store.commit({settings:true,months:keys});ensureRecurring();closeModal();toast('Recorrência salva.');render()})})}
async function deleteRule(id){const s=S.settings;const r=s.recurring.find(x=>x.id===id);if(!r)return;
  const fut=allTx().filter(t=>t.recurringId===id&&t.status==='pendente');
  const ans=await confirmBox(`Excluir a recorrência <b>${esc(r.desc)}</b>? Lançamentos já pagos continuam no histórico.`,{ok:'Excluir',danger:true,
    extra:fut.length?`<label class="field"><span>Lançamentos pendentes (${fut.length})</span><select class="input" id="confirm-extra"><option value="del">Excluir também</option><option value="keep">Manter</option></select></label>`:''});
  if(!ans)return;s.recurring=s.recurring.filter(x=>x.id!==id);const keys=ans==='del'?fut.map(t=>removeTx(t.id)):[];
  Store.commit({settings:true,months:keys});toast('Recorrência excluída.');render()}
function exportCSV(){const list=filteredTx();if(!list.length){toast('Não há movimentações para exportar.');return}
  const q=v=>`"${String(v??'').replace(/"/g,'""')}"`;
  const rows=[['Data','Descrição','Tipo','Categoria','Forma de pagamento','Conta/Cartão','Situação','Valor','Parcela','Observações'].map(q).join(';'),
   ...list.map(t=>[fmtDate(t.date),t.desc,KINDS[t.kind],catOf(t.categoryId)?.name||'',METHODS[t.method]||'',t.method==='credito'?cardOf(t.cardId)?.name:accOf(t.accountId)?.name,t.status==='pago'?'Pago':'Pendente',
     (t.kind==='receita'?'':'-')+moneyInputVal(t.amount),t.installment?`${t.installment.n}/${t.installment.total}`:'',t.notes||''].map(q).join(';'))];
  saveFile(`movimentacoes-${todayISO()}.csv`,'﻿'+rows.join('\r\n'))}
/* ===================== Planejamento ===================== */
const PLAN_TABS=[['limites','Limites de gastos'],['metas','Metas de economia'],['pendentes','Contas pendentes'],['parcelas','Parcelamentos'],['futuro','Compromissos futuros']];
function viewPlan(v){const tab=S.ui.planTab;
  v.innerHTML=`<div class="tabs" role="tablist">${PLAN_TABS.map(([id,l])=>`<button role="tab" aria-selected="${tab===id}" data-act="plan-tab" data-tab="${id}">${l}</button>`).join('')}</div><div id="plan-body" style="display:flex;flex-direction:column;gap:16px"></div>`;
  ({limites:planLimits,metas:planGoals,pendentes:planPending,parcelas:planInst,futuro:planFuture})[tab]($('#plan-body'))}
function limitClass(p){return p>=100?'crit':p>=80?'warn':'ok'}
function planLimits(b){const s=S.settings;const k=S.ui.month;const spent=byCategory(monthTx(k),'despesa');const T=totals(monthTx(k));const tl=s.budgets.total||0;const tp=tl?pct(T.exp,tl):0;
  b.innerHTML=`<div class="panel"><div class="panel-h"><div><h2>Limite total do mês</h2><p class="muted small" style="margin:4px 0 0">Gastos de ${monthLabel(k)}, incluindo compras no cartão.</p></div>${tl?`<span class="chip ${limitClass(tp)}">${tp>=100?'Estourado':tp>=80?'Perto do limite':'Dentro do limite'}</span>`:''}</div>
    ${tl?`<div class="kv"><span>${money(T.exp)} gastos de ${money(tl)}</span><b>${tl-T.exp>=0?`Restam ${money(tl-T.exp)}`:`<span class="exp">Excedeu ${money(T.exp-tl)}</span>`}</b></div><div class="meter ${limitClass(tp)}"><i style="width:${Math.min(100,tp)}%"></i></div>`:'<p class="muted small" style="margin:0">Nenhum limite total definido.</p>'}</div>
  <form class="panel" id="lim-f"><div class="panel-h"><h2>Limites por categoria</h2><button class="btn primary">Salvar limites</button></div>
    <div class="frow">${moneyField('lim-total','Limite total mensal (R$)',tl)}</div>
    <div class="rows">${catsOf('despesa').map(c=>{const lim=s.budgets.cats[c.id]||0;const sp=spent[c.id]||0;const p=lim?pct(sp,lim):0;
      return `<div class="row" style="flex-wrap:wrap"><span class="sw" style="background:${esc(c.color)}"></span><div class="main-t" style="min-width:160px"><div class="t1">${esc(c.name)}</div>
       <div class="t2"><span>Gasto: ${money(sp)}</span>${lim?`<span class="chip ${limitClass(p)}">${fmtPct(p)}</span>`:''}</div>${lim?`<div class="meter ${limitClass(p)}" style="margin-top:6px"><i style="width:${Math.min(100,p)}%"></i></div>`:''}</div>
       <input class="input money-in" style="max-width:150px" data-cat="${c.id}" inputmode="numeric" value="${moneyInputVal(lim)}" aria-label="Limite para ${esc(c.name)}"></div>`}).join('')}</div>
    <p class="muted small" style="margin:0">Deixe R$ 0,00 para não limitar a categoria.</p></form>`;
  $('#lim-f').addEventListener('submit',e=>{e.preventDefault();const cats={};$$('[data-cat]',b).forEach(i=>{const v=parseMoneyInput(i.value);if(v>0)cats[i.dataset.cat]=v});
    s.budgets={total:parseMoneyInput($('#lim-total').value),cats};Store.commit({settings:true});toast('Limites salvos.');render()})}
function goalCalc(g){const saved=g.contributions.reduce((s,c)=>s+c.amount,0);const rem=Math.max(0,g.target-saved);
  let monthly=null,monthsLeft=null;if(g.deadline&&rem>0){monthsLeft=Math.max(1,(+g.deadline.slice(0,4)-+todayISO().slice(0,4))*12+(+g.deadline.slice(5,7)-+todayISO().slice(5,7)));monthly=Math.ceil(rem/monthsLeft)}
  return{saved,rem,p:pct(saved,g.target),monthly,monthsLeft,late:g.deadline&&g.deadline<todayISO()&&rem>0}}
function planGoals(b){const gs=S.settings.goals;
  b.innerHTML=`<div class="panel-h"><p class="muted" style="margin:0">Registre aportes para acompanhar quanto falta e quanto guardar por mês.</p><button class="btn primary" data-act="new-goal">${icon('plus')}Nova meta</button></div>
  ${gs.length?`<div class="cards">${gs.map(g=>{const c=goalCalc(g);return `<div class="goal-card"><div class="panel-h"><h3>${esc(g.name)}</h3>${c.rem<=0?'<span class="chip ok">Concluída</span>':c.late?'<span class="chip crit">Prazo vencido</span>':`<span class="chip acc">${fmtPct(c.p)}</span>`}</div>
    <div class="acc-card" style="padding:0;border:0"><span class="val">${money(c.saved)}</span><span class="muted small">de ${money(g.target)}</span></div>
    <div class="meter ${c.rem<=0?'ok':''}"><i style="width:${Math.min(100,c.p)}%;${c.rem>0?`background:${esc(g.color||'var(--accent)')}`:''}"></i></div>
    ${c.rem>0?`<div class="kv"><span>Faltam</span><b>${money(c.rem)}</b></div>`:''}
    ${g.deadline?`<div class="kv"><span>Prazo</span><b>${fmtDate(g.deadline)}</b></div>`:''}
    ${c.monthly?`<div class="kv"><span>Guardar por mês</span><b>${money(c.monthly)}</b></div>`:''}
    <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn sm primary" data-act="goal-add" data-id="${g.id}">Aportar</button><button class="btn sm" data-act="goal-sub" data-id="${g.id}">Retirar</button>
    <button class="btn ghost icon" data-act="edit-goal" data-id="${g.id}" aria-label="Editar">${icon('edit')}</button><button class="btn ghost icon" data-act="del-goal" data-id="${g.id}" aria-label="Excluir">${icon('trash')}</button></div>
    ${g.contributions.length?`<details><summary class="small muted" style="cursor:pointer">Histórico (${g.contributions.length})</summary><div class="rows">${[...g.contributions].sort((a,b)=>b.date.localeCompare(a.date)).map(x=>`<div class="row"><div class="main-t t2">${fmtDate(x.date)}</div><div class="amt">${x.amount<0?money(-x.amount,'exp'):money(x.amount,'inc')}</div><button class="btn ghost icon" data-act="del-contrib" data-goal="${g.id}" data-id="${x.id}" aria-label="Remover aporte">${icon('x')}</button></div>`).join('')}</div></details>`:''}</div>`}).join('')}</div>`
  :`<div class="panel"><div class="empty">Nenhuma meta ainda. Uma reserva de emergência costuma ser o primeiro passo.<button class="btn primary sm" data-act="new-goal">${icon('plus')}Criar meta</button></div></div>`}`}
function openGoalForm(g=null){const d=g?clone(g):{name:'',target:0,deadline:null,color:PALETTE[S.settings.goals.length%PALETTE.length]};
  openModal(g?'Editar meta':'Nova meta',`<form class="form" id="gf" novalidate><label class="field"><span>Nome da meta</span><input class="input" id="g-name" maxlength="80" value="${esc(d.name)}" placeholder="Ex.: Reserva de emergência" autofocus></label>
   <div class="frow">${moneyField('g-target','Valor objetivo (R$)',d.target)}${dateField('g-deadline','Prazo (opcional)',d.deadline)}</div>
   <label class="field"><span>Cor</span><input type="color" class="swatch-in" id="g-color" value="${esc(d.color)}"></label>
   <div id="g-msg"></div><div class="dialog-f"><button type="button" class="btn" data-act="close-modal">Cancelar</button><button class="btn primary">Salvar</button></div></form>`,
  b=>$('#gf',b).addEventListener('submit',e=>{e.preventDefault();const name=$('#g-name',b).value.trim(),target=parseMoneyInput($('#g-target',b).value);const dl=$('#g-deadline',b).value.trim();const deadline=dl?parseBRDate(dl):null;
    const errs=[];if(!name)errs.push('Dê um nome à meta.');if(target<=0)errs.push('Informe o valor objetivo.');if(dl&&!deadline)errs.push('Prazo inválido. Use DD/MM/AAAA.');
    if(errs.length){$('#g-msg',b).innerHTML=`<div class="form-err">${errs.join('<br>')}</div>`;return}
    if(g)Object.assign(S.settings.goals.find(x=>x.id===g.id),{name,target,deadline,color:$('#g-color',b).value});
    else S.settings.goals.push({id:uid(),name,target,deadline,color:$('#g-color',b).value,contributions:[]});
    Store.commit({settings:true});closeModal();toast('Meta salva.');render()}))}
function openContrib(id,sign){const g=S.settings.goals.find(x=>x.id===id);if(!g)return;
  openModal(sign>0?`Aportar em ${g.name}`:`Retirar de ${g.name}`,`<form class="form" id="cf" novalidate><div class="frow">${moneyField('c-amount','Valor (R$)',0,'autofocus')}${dateField('c-date','Data',todayISO())}</div>
   <div id="c-msg"></div><div class="dialog-f"><button type="button" class="btn" data-act="close-modal">Cancelar</button><button class="btn primary">${sign>0?'Registrar aporte':'Registrar retirada'}</button></div></form>`,
  b=>$('#cf',b).addEventListener('submit',e=>{e.preventDefault();const amount=parseMoneyInput($('#c-amount',b).value),date=parseBRDate($('#c-date',b).value);
    if(amount<=0||!date){$('#c-msg',b).innerHTML='<div class="form-err">Informe valor e data válidos.</div>';return}
    if(sign<0&&amount>goalCalc(g).saved){$('#c-msg',b).innerHTML='<div class="form-err">A retirada é maior que o valor guardado.</div>';return}
    g.contributions.push({id:uid(),date,amount:amount*sign});Store.commit({settings:true});closeModal();toast(sign>0?'Aporte registrado.':'Retirada registrada.');render()}))}
function planPending(b){const all=bills({includeAll:true});const t0=todayISO();
  const groups=[['Atrasadas',all.filter(x=>x.date<t0)],['Próximos 7 dias',all.filter(x=>x.date>=t0&&x.date<=addDays(t0,7))],['Mais adiante',all.filter(x=>x.date>addDays(t0,7))]];
  const rec=allTx().filter(t=>t.kind==='receita'&&t.status==='pendente').sort((a,b)=>a.date.localeCompare(b.date));
  const sum=l=>l.reduce((s,x)=>s+x.amount,0);
  b.innerHTML=`<section class="tiles" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))">${groups.map(([l,list],i)=>`<div class="tile"><span class="eyebrow">${l}</span><span class="val ${i===0&&list.length?'exp':''}">${money(sum(list))}</span><span class="sub">${list.length} conta${list.length===1?'':'s'}</span></div>`).join('')}<div class="tile"><span class="eyebrow">A receber</span><span class="val inc">${money(sum(rec))}</span><span class="sub">${rec.length} lançamento${rec.length===1?'':'s'}</span></div></section>
  ${groups.map(([l,list])=>list.length?`<div class="panel"><h2>${l}</h2><div class="rows">${list.map(billRow).join('')}</div></div>`:'').join('')}
  ${!all.length?'<div class="panel"><div class="empty">Nenhuma conta pendente. Tudo em dia.</div></div>':''}
  ${rec.length?`<div class="panel"><h2>Receitas a receber</h2><div class="rows">${rec.map(t=>txRow(t)).join('')}</div></div>`:''}`}
function planInst(b){const gs=installmentGroups();const active=gs.filter(g=>g.remaining>0);
  b.innerHTML=`<section class="tiles" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))"><div class="tile"><span class="eyebrow">Parcelamentos ativos</span><span class="val">${active.length}</span></div>
   <div class="tile"><span class="eyebrow">Saldo devedor</span><span class="val exp">${money(active.reduce((s,g)=>s+g.remaining,0))}</span></div>
   <div class="tile"><span class="eyebrow">Parcelas deste mês</span><span class="val">${money(monthTx(curMonth()).filter(t=>t.installment).reduce((s,t)=>s+t.amount,0))}</span></div></section>
  <div class="panel"><h2>Compras parceladas</h2>${gs.length?`<div class="rows">${gs.map(g=>`<div class="row" style="flex-wrap:wrap"><div class="main-t" style="min-width:200px"><div class="t1">${esc(g.desc)}</div>
   <div class="t2"><span>${g.paid}/${g.n} pagas</span><span>· ${g.method==='credito'?esc(cardOf(g.cardId)?.name||'Cartão'):esc(METHODS[g.method])}</span><span>· ${fmtDate(g.first.date)} a ${fmtDate(g.last.date)}</span>${g.remaining<=0?'<span class="chip ok">Quitado</span>':g.next?`<span class="chip">Próxima ${fmtDate(g.next.date)}</span>`:''}</div>
   <div class="meter ${g.remaining<=0?'ok':''}" style="margin-top:6px"><i style="width:${pct(g.paid,g.n)}%"></i></div></div>
   <div style="text-align:right"><div class="amt">${money(g.total)}</div><div class="small muted">${g.remaining>0?`Restam ${money(g.remaining)}`:'Pago'}</div></div></div>`).join('')}</div>`
   :`<div class="empty">Nenhuma compra parcelada. Ao lançar uma despesa, escolha o número de parcelas.</div>`}</div>`}
function planFuture(b){const pr=projection(6);
  b.innerHTML=`<div class="panel"><div class="panel-h"><div><h2>Próximos 6 meses</h2><p class="muted small" style="margin:4px 0 0">Partindo do saldo atual de ${money(totalBalance())}, com pendências, faturas, recorrências e a média dos seus gastos do dia a dia.</p></div></div>
   <div class="chart-box"><canvas id="ch-fut" aria-label="Projeção dos próximos meses"></canvas></div>
   <div class="table-wrap"><table><thead><tr><th>Mês</th><th class="r">Entradas previstas</th><th class="r">Saídas previstas</th><th class="r">Saldo projetado</th></tr></thead>
   <tbody>${pr.map(m=>`<tr><td>${monthLabel(m.key)}</td><td class="r inc">${money(m.inn)}</td><td class="r exp">${money(m.out)}</td><td class="r ${m.bal<0?'exp':''}"><b>${money(m.bal)}</b></td></tr>`).join('')}</tbody></table></div></div>
   ${pr.map(m=>m.items.length?`<details class="panel"><summary style="cursor:pointer;font-weight:700">${monthLabel(m.key)} · ${m.items.length} compromisso${m.items.length===1?'':'s'}</summary><div class="rows">${m.items.map(i=>`<div class="row"><div class="main-t"><div class="t1">${esc(i.desc)}</div><div class="t2">${fmtDate(i.date)}</div></div><div class="amt">${signed(i.amount,i.kind)}</div></div>`).join('')}</div></details>`:'').join('')}`;
  chart('ch-fut',{type:'bar',data:{labels:pr.map(m=>monthShort(m.key)),datasets:[
    {type:'line',label:'Saldo projetado',data:pr.map(m=>m.bal/100),borderColor:tok('--accent'),backgroundColor:tok('--accent'),tension:.3,pointRadius:3},
    {label:'Entradas',data:pr.map(m=>m.inn/100),backgroundColor:tok('--inc'),borderRadius:5,maxBarThickness:24},
    {label:'Saídas',data:pr.map(m=>m.out/100),backgroundColor:tok('--exp'),borderRadius:5,maxBarThickness:24}]}})}

/* ===================== Contas e cartões ===================== */
function viewContas(v){const s=S.settings;const tb=totalBalance();
  v.innerHTML=`<div class="panel"><div class="panel-h"><div><h2>Contas</h2><p class="muted small" style="margin:4px 0 0">Saldo total: <b>${money(tb)}</b></p></div><div style="display:flex;gap:8px;flex-wrap:wrap">${s.accounts.length>1?`<button class="btn" data-act="new-transfer">${icon('swap')}Transferir</button>`:''}<button class="btn primary" data-act="new-acc">${icon('plus')}Nova conta</button></div></div>
   ${s.accounts.length?`<div class="cards">${s.accounts.map(a=>{const bal=accBalance(a);const pend=allTx().filter(t=>t.status==='pendente'&&t.accountId===a.id&&t.method!=='credito').reduce((x,t)=>x+(t.kind==='receita'?t.amount:-t.amount),0);
     return `<div class="acc-card"><div class="panel-h"><div style="display:flex;gap:8px;align-items:center"><span class="sw" style="width:10px;height:10px;border-radius:3px;background:${esc(a.color||'var(--accent)')}"></span><h3>${esc(a.name)}</h3></div><span class="chip">${ACC_TYPES[a.type]||''}</span></div>
     <span class="val ${bal<0?'exp':''}">${money(bal)}</span>${pend?`<div class="kv"><span>Após pendências</span><b>${money(bal+pend)}</b></div>`:''}<div class="kv"><span>Saldo inicial</span><span>${money(a.initial)}</span></div>
     <div style="display:flex;gap:4px"><button class="btn sm" data-act="filter-acc" data-id="${a.id}">Ver extrato</button><button class="btn ghost icon" data-act="edit-acc" data-id="${a.id}" aria-label="Editar">${icon('edit')}</button><button class="btn ghost icon" data-act="del-acc" data-id="${a.id}" aria-label="Excluir">${icon('trash')}</button></div></div>`}).join('')}</div>`
   :`<div class="empty">Cadastre a conta onde seu dinheiro fica, com o saldo de hoje.<button class="btn primary sm" data-act="new-acc">${icon('plus')}Cadastrar conta</button></div>`}</div>
  <div class="panel"><div class="panel-h"><h2>Cartões de crédito</h2><button class="btn primary" data-act="new-card">${icon('plus')}Novo cartão</button></div>
   ${s.cards.length?`<div class="cards">${s.cards.map(c=>{const used=cardUsed(c);const p=pct(used,c.limit);const invs=invoices(c);const curK=invoiceKeyFor(c,todayISO());
     const open=invs.find(i=>i.key===curK)||{key:curK,total:0,paid:0,items:[]};const unpaid=invs.filter(i=>i.total>i.paid&&i.key<curK);
     return `<div class="acc-card"><div class="panel-h"><h3>${esc(c.name)}</h3><span class="chip">Fecha dia ${c.closeDay} · vence dia ${c.dueDay}</span></div>
      <div class="kv"><span>Fatura atual (${monthShort(curK)})</span><b>${money(open.total-open.paid)}</b></div>
      <div class="kv"><span>Limite usado</span><span>${money(used)} de ${money(c.limit)}</span></div><div class="meter ${limitClass(p)}"><i style="width:${Math.min(100,p)}%"></i></div>
      <div class="kv"><span>Disponível</span><b>${money(c.limit-used)}</b></div>
      ${unpaid.map(i=>{const st=invoiceState(c,i);return `<div class="kv"><span>Fatura ${monthShort(i.key)} <span class="chip ${st.cls}">${st.label}</span></span><b>${money(i.total-i.paid)}</b></div>`}).join('')}
      <div style="display:flex;gap:4px;flex-wrap:wrap"><button class="btn sm" data-act="card-invoices" data-id="${c.id}">Faturas</button><button class="btn sm" data-act="pay-invoice" data-card="${c.id}" data-inv="${(unpaid[0]||open).key}">Pagar fatura</button>
      <button class="btn ghost icon" data-act="edit-card" data-id="${c.id}" aria-label="Editar">${icon('edit')}</button><button class="btn ghost icon" data-act="del-card" data-id="${c.id}" aria-label="Excluir">${icon('trash')}</button></div></div>`}).join('')}</div>`
   :`<div class="empty">Cadastre seus cartões para controlar faturas, limite e compras parceladas.</div>`}</div>`}
function openAccForm(a=null){const d=a?clone(a):{name:'',type:'corrente',initial:0,color:PALETTE[S.settings.accounts.length%PALETTE.length]};
  openModal(a?'Editar conta':'Nova conta',`<form class="form" id="af" novalidate><label class="field"><span>Nome</span><input class="input" id="a-name" maxlength="60" value="${esc(d.name)}" placeholder="Ex.: Nubank, Carteira" autofocus></label>
   <div class="frow"><label class="field"><span>Tipo</span><select class="input" id="a-type">${opts(Object.entries(ACC_TYPES),d.type)}</select></label>${moneyField('a-init','Saldo inicial (R$)',Math.abs(d.initial))}</div>
   <label class="check"><input type="checkbox" id="a-neg" ${d.initial<0?'checked':''}><span>Saldo inicial negativo (conta no cheque especial)</span></label>
   <label class="field"><span>Cor</span><input type="color" class="swatch-in" id="a-color" value="${esc(d.color||'#2C4BD3')}"></label>
   <div id="a-msg"></div><div class="dialog-f"><button type="button" class="btn" data-act="close-modal">Cancelar</button><button class="btn primary">Salvar</button></div></form>`,
  b=>$('#af',b).addEventListener('submit',e=>{e.preventDefault();const name=$('#a-name',b).value.trim();if(!name){$('#a-msg',b).innerHTML='<div class="form-err">Informe o nome da conta.</div>';return}
    if(S.settings.accounts.some(x=>x.id!==a?.id&&norm(x.name)===norm(name))){$('#a-msg',b).innerHTML='<div class="form-err">Já existe uma conta com esse nome.</div>';return}
    const f={name,type:$('#a-type',b).value,initial:parseMoneyInput($('#a-init',b).value)*($('#a-neg',b).checked?-1:1),color:$('#a-color',b).value};
    if(a)Object.assign(S.settings.accounts.find(x=>x.id===a.id),f);else S.settings.accounts.push({id:uid(),...f});
    Store.commit({settings:true});closeModal();toast('Conta salva.');render()}))}
function openCardForm(c=null){const s=S.settings;if(!s.accounts.length){toast('Cadastre uma conta primeiro.');return}
  const d=c?clone(c):{name:'',limit:0,closeDay:1,dueDay:10,accountId:s.accounts[0].id};
  openModal(c?'Editar cartão':'Novo cartão',`<form class="form" id="cdf" novalidate><label class="field"><span>Nome</span><input class="input" id="cd-name" maxlength="60" value="${esc(d.name)}" placeholder="Ex.: Visa Platinum" autofocus></label>
   <div class="frow">${moneyField('cd-limit','Limite (R$)',d.limit)}<label class="field"><span>Dia de fechamento</span><input class="input" type="number" min="1" max="31" id="cd-close" value="${d.closeDay}"></label><label class="field"><span>Dia de vencimento</span><input class="input" type="number" min="1" max="31" id="cd-due" value="${d.dueDay}"></label></div>
   <label class="field"><span>Conta que paga a fatura</span><select class="input" id="cd-acc">${opts(s.accounts.map(a=>[a.id,a.name]),d.accountId)}</select></label>
   <div id="cd-msg"></div><div class="dialog-f"><button type="button" class="btn" data-act="close-modal">Cancelar</button><button class="btn primary">Salvar</button></div></form>`,
  b=>$('#cdf',b).addEventListener('submit',e=>{e.preventDefault();const name=$('#cd-name',b).value.trim(),limit=parseMoneyInput($('#cd-limit',b).value),cl=+$('#cd-close',b).value,du=+$('#cd-due',b).value;
    const errs=[];if(!name)errs.push('Informe o nome.');if(limit<=0)errs.push('Informe o limite.');if(!(cl>=1&&cl<=31&&du>=1&&du<=31))errs.push('Os dias devem estar entre 1 e 31.');if(cl===du)errs.push('Fechamento e vencimento precisam ser em dias diferentes.');
    if(errs.length){$('#cd-msg',b).innerHTML=`<div class="form-err">${errs.join('<br>')}</div>`;return}
    const f={name,limit,closeDay:cl,dueDay:du,accountId:$('#cd-acc',b).value};
    if(c)Object.assign(s.cards.find(x=>x.id===c.id),f);else s.cards.push({id:uid(),...f});Store.commit({settings:true});closeModal();toast('Cartão salvo.');render()}))}
function openInvoices(id){const c=cardOf(id);const invs=invoices(c).reverse();
  openModal(`Faturas · ${c.name}`,invs.length?`<div class="rows">${invs.map(i=>{const st=invoiceState(c,i);return `<details class="row" style="display:block"><summary style="display:flex;gap:10px;align-items:center;cursor:pointer"><div class="main-t"><div class="t1">${monthLabel(i.key)}</div><div class="t2"><span>Vence ${fmtDate(invoiceDue(c,i.key))}</span><span class="chip ${st.cls}">${st.label}</span></div></div><div class="amt">${money(i.total)}</div>${i.total>i.paid?`<button class="btn sm" data-act="pay-invoice" data-card="${c.id}" data-inv="${i.key}">Pagar</button>`:''}</summary>
   <div class="rows" style="padding-left:8px">${i.items.map(t=>`<div class="row"><div class="main-t"><div class="t1">${esc(t.desc)}${t.installment?` <span class="chip">${t.installment.n}/${t.installment.total}</span>`:''}</div><div class="t2">${fmtDate(t.date)} · ${esc(catOf(t.categoryId)?.name||'')}</div></div><div class="amt">${money(t.amount)}</div></div>`).join('')}${i.paid?`<div class="kv"><span>Pago</span><b class="inc">${money(i.paid)}</b></div>`:''}</div></details>`}).join('')}</div>`
   :'<div class="empty">Nenhuma compra neste cartão ainda.</div>')}
function openPayInvoice(cardId,key){const c=cardOf(cardId);const inv=invoices(c).find(i=>i.key===key)||{key,total:0,paid:0};const rem=Math.max(0,inv.total-inv.paid);
  if(rem<=0){toast('Esta fatura não tem valor em aberto.');return}
  openModal(`Pagar fatura · ${c.name}`,`<form class="form" id="pf" novalidate><div class="note">Fatura de ${monthLabel(key)}, vencimento ${fmtDate(invoiceDue(c,key))}. Em aberto: <b>${fmt(rem)}</b>. O pagamento sai da conta escolhida e não conta como nova despesa, pois as compras já foram registradas.</div>
   <div class="frow">${moneyField('p-amount','Valor pago (R$)',rem)}${dateField('p-date','Data do pagamento',todayISO())}</div>
   <label class="field"><span>Pagar com</span><select class="input" id="p-acc">${opts(S.settings.accounts.map(a=>[a.id,`${a.name} (${fmt(accBalance(a))})`]),c.accountId)}</select></label>
   <div id="p-msg"></div><div class="dialog-f"><button type="button" class="btn" data-act="close-modal">Cancelar</button><button class="btn primary">Confirmar pagamento</button></div></form>`,
  b=>$('#pf',b).addEventListener('submit',e=>{e.preventDefault();const amount=parseMoneyInput($('#p-amount',b).value),date=parseBRDate($('#p-date',b).value);
    if(amount<=0||!date){$('#p-msg',b).innerHTML='<div class="form-err">Informe valor e data válidos.</div>';return}
    if(amount>rem){$('#p-msg',b).innerHTML=`<div class="form-err">O valor passa do que está em aberto (${fmt(rem)}).</div>`;return}
    const k=putTx({id:uid(),createdAt:Date.now(),desc:`Fatura ${c.name} · ${monthLabel(key)}`,amount,date,paidDate:date,kind:'fatura',categoryId:null,method:'transferencia',accountId:$('#p-acc',b).value,cardId:c.id,invoice:key,status:'pago',notes:''});
    Store.commit({months:[k]});closeModal();toast('Pagamento da fatura registrado.');render()}))}
/* ===================== Relatórios ===================== */
function delta(a,b){if(!b)return a?'<span class="chip">novo</span>':'<span class="faint">—</span>';const d=pct(a-b,Math.abs(b));return `<span class="chip ${d>0?'up':'down'}">${d>0?'+':''}${fmtPct(d)}</span>`}
function viewRel(v){const tab=S.ui.repTab;
  v.innerHTML=`<div class="tabs" role="tablist">${[['mensal','Mensal'],['anual','Anual']].map(([id,l])=>`<button role="tab" aria-selected="${tab===id}" data-act="rep-tab" data-tab="${id}">${l}</button>`).join('')}</div><div id="rep-body" style="display:flex;flex-direction:column;gap:16px"></div>`;
  tab==='mensal'?repMonth($('#rep-body')):repYear($('#rep-body'))}
function monthOptions(sel){const keys=new Set(Object.keys(S.months));keys.add(curMonth());for(let i=1;i<24;i++)keys.add(addMonthsKey(curMonth(),-i));
  return [...keys].sort().reverse().map(k=>`<option value="${k}" ${k===sel?'selected':''}>${monthLabel(k)}</option>`).join('')}
function repMonth(b){const A=S.ui.repA,B=S.ui.repB;const tA=totals(monthTx(A)),tB=totals(monthTx(B));
  const cA=byCategory(monthTx(A),'despesa'),cB=byCategory(monthTx(B),'despesa');
  const ids=[...new Set([...Object.keys(cA),...Object.keys(cB)])].sort((x,y)=>(cA[y]||0)-(cA[x]||0));
  const rate=t=>t.inc?pct(t.net,t.inc):0;
  const top=monthTx(A).filter(t=>t.kind==='despesa').sort((x,y)=>y.amount-x.amount).slice(0,5);
  b.innerHTML=`<div class="panel"><div class="frow"><label class="field"><span>Mês analisado</span><select class="input" id="rep-a">${monthOptions(A)}</select></label><label class="field"><span>Comparar com</span><select class="input" id="rep-b">${monthOptions(B)}</select></label></div></div>
  <div class="panel"><h2>${monthLabel(A)} x ${monthLabel(B)}</h2><div class="table-wrap"><table><thead><tr><th>Indicador</th><th class="r">${monthShort(A)}</th><th class="r">${monthShort(B)}</th><th class="r">Variação</th></tr></thead><tbody>
   <tr><td>Receitas</td><td class="r inc">${money(tA.inc)}</td><td class="r">${money(tB.inc)}</td><td class="r">${delta(tA.inc,tB.inc)}</td></tr>
   <tr><td>Despesas</td><td class="r exp">${money(tA.exp)}</td><td class="r">${money(tB.exp)}</td><td class="r">${delta(tA.exp,tB.exp)}</td></tr>
   <tr><td>Resultado</td><td class="r"><b>${money(tA.net)}</b></td><td class="r">${money(tB.net)}</td><td class="r">${delta(tA.net,tB.net)}</td></tr>
   <tr><td>Taxa de economia</td><td class="r">${fmtPct(rate(tA))}</td><td class="r">${fmtPct(rate(tB))}</td><td class="r faint">${(rate(tA)-rate(tB)).toLocaleString('pt-BR',{maximumFractionDigits:1})} p.p.</td></tr>
  </tbody></table></div></div>
  <section class="grid2"><div class="panel"><h2>Despesas por categoria</h2><div class="chart-box" style="height:${Math.max(220,ids.length*34+60)}px"><canvas id="ch-cat"></canvas></div></div>
   <div class="panel"><h2>Maiores despesas de ${monthLabel(A)}</h2>${top.length?`<div class="rows">${top.map(t=>txRow(t,{compact:true})).join('')}</div>`:'<div class="empty">Sem despesas no mês.</div>'}</div></section>
  <div class="panel"><h2>Detalhe por categoria</h2><div class="table-wrap"><table><thead><tr><th>Categoria</th><th class="r">${monthShort(A)}</th><th class="r">% do mês</th><th class="r">${monthShort(B)}</th><th class="r">Variação</th></tr></thead><tbody>
   ${ids.map(id=>`<tr><td>${esc(catOf(id)?.name||'Sem categoria')}</td><td class="r">${money(cA[id]||0)}</td><td class="r">${fmtPct(pct(cA[id]||0,tA.exp))}</td><td class="r">${money(cB[id]||0)}</td><td class="r">${delta(cA[id]||0,cB[id]||0)}</td></tr>`).join('')||'<tr><td colspan="5" class="muted">Sem despesas nos meses escolhidos.</td></tr>'}
  </tbody><tfoot><tr><td>Total</td><td class="r">${money(tA.exp)}</td><td class="r">100%</td><td class="r">${money(tB.exp)}</td><td class="r">${delta(tA.exp,tB.exp)}</td></tr></tfoot></table></div></div>`;
  $('#rep-a').onchange=e=>{S.ui.repA=e.target.value;render()};$('#rep-b').onchange=e=>{S.ui.repB=e.target.value;render()};
  chart('ch-cat',{type:'bar',data:{labels:ids.map(id=>catOf(id)?.name||'Sem categoria'),datasets:[
    {label:monthShort(A),data:ids.map(id=>(cA[id]||0)/100),backgroundColor:tok('--accent'),borderRadius:4,maxBarThickness:14},
    {label:monthShort(B),data:ids.map(id=>(cB[id]||0)/100),backgroundColor:tok('--line-strong'),borderRadius:4,maxBarThickness:14}]},
    options:{indexAxis:'y',plugins:{tooltip:{callbacks:{label:c=>`${c.dataset.label}: ${BRL.format(c.parsed.x)}`}}},
      scales:{x:{grid:{color:tok('--line')},ticks:{color:tok('--muted'),callback:v=>BRLc.format(v)}},y:{grid:{display:false},ticks:{color:tok('--muted')}}}}})}
function repYear(b){const y=S.ui.repYear;const keys=Array.from({length:12},(_,i)=>`${y}-${pad(i+1)}`);const ts=keys.map(k=>totals(monthTx(k)));
  const sumT=l=>l.reduce((a,t)=>({inc:a.inc+t.inc,exp:a.exp+t.exp,net:a.net+t.net}),{inc:0,exp:0,net:0});
  const T=sumT(ts),P=sumT(Array.from({length:12},(_,i)=>totals(monthTx(`${y-1}-${pad(i+1)}`))));
  const yearTx=keys.flatMap(monthTx);const cats=byCategory(yearTx,'despesa');const ids=Object.keys(cats).sort((a,b)=>cats[b]-cats[a]);
  const years=new Set(Object.keys(S.months).map(k=>+k.slice(0,4)));years.add(+curMonth().slice(0,4));years.add(y);
  const active=ts.filter(t=>t.inc||t.exp).length||1;
  b.innerHTML=`<div class="panel"><div class="frow"><label class="field"><span>Ano</span><select class="input" id="rep-y">${[...years].sort((a,b)=>b-a).map(x=>`<option ${x===y?'selected':''}>${x}</option>`).join('')}</select></label></div></div>
  <section class="tiles" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))">
   <div class="tile"><span class="eyebrow">Receitas ${y}</span><span class="val inc">${money(T.inc)}</span><span class="sub">${delta(T.inc,P.inc)} vs ${y-1}</span></div>
   <div class="tile"><span class="eyebrow">Despesas ${y}</span><span class="val exp">${money(T.exp)}</span><span class="sub">${delta(T.exp,P.exp)} vs ${y-1}</span></div>
   <div class="tile"><span class="eyebrow">Resultado</span><span class="val ${T.net<0?'exp':''}">${money(T.net)}</span><span class="sub">${y-1}: ${money(P.net)}</span></div>
   <div class="tile"><span class="eyebrow">Média mensal de gastos</span><span class="val">${money(Math.round(T.exp/active))}</span><span class="sub">${active} ${active===1?'mês':'meses'} com movimento</span></div></section>
  <div class="panel"><h2>Mês a mês</h2><div class="chart-box" style="height:280px"><canvas id="ch-year"></canvas></div>
   <div class="table-wrap"><table><thead><tr><th>Mês</th><th class="r">Receitas</th><th class="r">Despesas</th><th class="r">Resultado</th><th class="r">Comprometido</th></tr></thead>
   <tbody>${keys.map((k,i)=>`<tr><td>${MONTHS[i]}</td><td class="r inc">${money(ts[i].inc)}</td><td class="r exp">${money(ts[i].exp)}</td><td class="r ${ts[i].net<0?'exp':''}">${money(ts[i].net)}</td><td class="r">${ts[i].inc?fmtPct(pct(ts[i].exp,ts[i].inc)):'—'}</td></tr>`).join('')}</tbody>
   <tfoot><tr><td>Total</td><td class="r">${money(T.inc)}</td><td class="r">${money(T.exp)}</td><td class="r">${money(T.net)}</td><td class="r">${T.inc?fmtPct(pct(T.exp,T.inc)):'—'}</td></tr></tfoot></table></div></div>
  <div class="panel"><h2>Despesas do ano por categoria</h2>${ids.length?`<div class="bar-list">${ids.map(id=>{const c=catOf(id);const p=pct(cats[id],T.exp);return `<div class="bar-item"><div class="kv"><b>${esc(c?.name||'Sem categoria')}</b><span>${money(cats[id])} <span class="faint">· ${fmtPct(p)}</span></span></div><div class="meter"><i style="width:${p}%;background:${esc(c?.color||'var(--accent)')}"></i></div></div>`}).join('')}</div>`:'<div class="empty">Sem despesas neste ano.</div>'}</div>`;
  $('#rep-y').onchange=e=>{S.ui.repYear=+e.target.value;render()};
  chart('ch-year',{type:'bar',data:{labels:keys.map(monthShort),datasets:[
    {type:'line',label:'Resultado',data:ts.map(t=>t.net/100),borderColor:tok('--accent'),backgroundColor:tok('--accent'),tension:.3,pointRadius:2},
    {label:'Receitas',data:ts.map(t=>t.inc/100),backgroundColor:tok('--inc'),borderRadius:4,maxBarThickness:18},
    {label:'Despesas',data:ts.map(t=>t.exp/100),backgroundColor:tok('--exp'),borderRadius:4,maxBarThickness:18}]}})}

/* ===================== Ajustes ===================== */
function viewAjustes(v){const s=S.settings;
  v.innerHTML=`<section class="grid2">
  <div class="panel"><div class="panel-h"><h2>Categorias</h2><button class="btn primary sm" data-act="new-cat">${icon('plus')}Nova categoria</button></div>
   ${['despesa','receita'].map(k=>`<div><div class="day-h"><span>${k==='despesa'?'Despesas':'Receitas'}</span></div><div class="rows">${catsOf(k).map(c=>{const n=allTx().filter(t=>t.categoryId===c.id).length;
     return `<div class="row"><span class="sw" style="background:${esc(c.color)}"></span><div class="main-t"><div class="t1">${esc(c.name)}</div><div class="t2">${n} lançamento${n===1?'':'s'}</div></div><div class="acts"><button class="btn ghost icon" data-act="edit-cat" data-id="${c.id}" aria-label="Editar">${icon('edit')}</button><button class="btn ghost icon" data-act="del-cat" data-id="${c.id}" aria-label="Excluir">${icon('trash')}</button></div></div>`}).join('')}</div></div>`).join('')}</div>
  <div style="display:flex;flex-direction:column;gap:16px">
   <div class="panel"><h2>Segurança</h2>
    <label class="field"><span>Bloquear automaticamente após inatividade</span><select class="input" id="lock-min">${opts([['1','1 minuto'],['5','5 minutos'],['15','15 minutos'],['30','30 minutos'],['0','Nunca']],String(s.lockMinutes))}</select></label>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-act="change-pwd">${icon('lock')}Alterar senha</button><button class="btn" data-act="lock">Bloquear agora</button></div>
    <p class="muted small" style="margin:0">Sua senha é a mesma do login e fica protegida pelo serviço de autenticação. Os dados são separados por conta: as regras do banco impedem que uma pessoa leia ou altere os dados de outra.</p>
    <button class="btn" data-act="logout">Sair da conta</button></div>
   <div class="panel"><h2>Aparência</h2><div class="seg" role="group" aria-label="Tema">${[['system','Automático'],['light','Claro'],['dark','Escuro']].map(([k,l])=>`<button data-act="set-theme" data-v="${k}" aria-pressed="${getThemePref()===k}">${l}</button>`).join('')}</div></div>
   <div class="panel"><h2>Seus dados</h2><div class="store-state" style="background:var(--surface-2)">${$('#store-state').innerHTML}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-act="export-json">${icon('down')}Exportar backup</button><label class="btn">${icon('up')}Importar backup<input type="file" id="import-file" accept=".json,application/json" hidden></label></div>
    ${s.hasSample?'<button class="btn" data-act="remove-sample">Remover dados de exemplo</button>':''}
    <button class="btn danger" data-act="wipe">${icon('trash')}Apagar todos os dados</button></div>
  </div></section>`;
  $('#lock-min').onchange=e=>{s.lockMinutes=+e.target.value;Store.commit({settings:true});toast('Preferência de bloqueio salva.')};
  $('#import-file').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)importBackup(f)}}
function openCatForm(c=null){const d=c?clone(c):{name:'',kind:'despesa',color:PALETTE[S.settings.categories.length%PALETTE.length]};
  openModal(c?'Editar categoria':'Nova categoria',`<form class="form" id="catf" novalidate>${c?'':`<div class="seg kind">${['despesa','receita'].map(k=>`<button type="button" data-v="${k}" aria-pressed="${d.kind===k}">${KINDS[k]}</button>`).join('')}</div>`}
   <div class="frow"><label class="field"><span>Nome</span><input class="input" id="cat-name" maxlength="40" value="${esc(d.name)}" autofocus></label><label class="field" style="flex:0"><span>Cor</span><input type="color" class="swatch-in" id="cat-color" value="${esc(d.color)}"></label></div>
   <div id="cat-msg"></div><div class="dialog-f"><button type="button" class="btn" data-act="close-modal">Cancelar</button><button class="btn primary">Salvar</button></div></form>`,
  b=>{$$('.seg.kind button',b).forEach(x=>x.addEventListener('click',()=>{d.kind=x.dataset.v;$$('.seg.kind button',b).forEach(y=>y.setAttribute('aria-pressed',y===x))}));
   $('#catf',b).addEventListener('submit',e=>{e.preventDefault();const name=$('#cat-name',b).value.trim();
    if(!name){$('#cat-msg',b).innerHTML='<div class="form-err">Informe o nome.</div>';return}
    if(S.settings.categories.some(x=>x.id!==c?.id&&x.kind===d.kind&&norm(x.name)===norm(name))){$('#cat-msg',b).innerHTML='<div class="form-err">Essa categoria já existe.</div>';return}
    if(c)Object.assign(S.settings.categories.find(x=>x.id===c.id),{name,color:$('#cat-color',b).value});else S.settings.categories.push({id:uid(),name,kind:d.kind,color:$('#cat-color',b).value});
    Store.commit({settings:true});closeModal();toast('Categoria salva.');render()})})}
async function deleteCat(id){const s=S.settings;const c=catOf(id);const used=allTx().filter(t=>t.categoryId===id);const others=catsOf(c.kind).filter(x=>x.id!==id);
  if(!others.length){toast('Mantenha ao menos uma categoria de cada tipo.');return}
  const ans=await confirmBox(`Excluir a categoria <b>${esc(c.name)}</b>?${used.length?` Ela tem ${used.length} lançamento${used.length===1?'':'s'}.`:''}`,{ok:'Excluir',danger:true,
    extra:used.length?`<label class="field"><span>Mover os lançamentos para</span><select class="input" id="confirm-extra">${opts(others.map(x=>[x.id,x.name]))}</select></label>`:''});
  if(!ans)return;const keys=new Set();if(used.length){for(const t of used){t.categoryId=ans;keys.add(t.date.slice(0,7))}
    for(const r of s.recurring)if(r.categoryId===id)r.categoryId=ans;if(s.budgets.cats[id]){s.budgets.cats[ans]=(s.budgets.cats[ans]||0)+s.budgets.cats[id]}}
  delete s.budgets.cats[id];s.categories=s.categories.filter(x=>x.id!==id);Store.commit({settings:true,months:[...keys]});toast('Categoria excluída.');render()}
function saveFile(name,data){try{const blob=new Blob([data],{type:name.endsWith('.csv')?'text/csv;charset=utf-8':'application/json'});
  const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);toast('Arquivo baixado.')}
  catch(e){toast('Não foi possível gerar o arquivo.')}}
function exportJSON(){const st=clone(S.settings);delete st.pwd;
  saveFile(`caixa-pessoal-backup-${todayISO()}.json`,JSON.stringify({app:'caixa-pessoal',version:1,exportedAt:new Date().toISOString(),settings:st,transactions:allTx()},null,1))}
async function importBackup(file){let d;try{d=JSON.parse(await file.text())}catch(e){toast('Arquivo inválido: não é um JSON.');return}
  if(d?.app!=='caixa-pessoal'||!d.settings||!Array.isArray(d.transactions)){toast('Este arquivo não é um backup do Caixa Pessoal.');return}
  const okTx=d.transactions.filter(t=>t&&typeof t.id==='string'&&Number.isInteger(t.amount)&&t.amount>0&&/^\d{4}-\d{2}-\d{2}$/.test(t.date)&&KINDS[t.kind]);
  if(!await confirmBox(`Substituir os dados atuais por este backup com <b>${okTx.length}</b> movimentações, ${d.settings.accounts?.length||0} contas e ${d.settings.cards?.length||0} cartões? Sua conta e senha continuam as mesmas.`,{ok:'Importar e substituir',danger:true}))return;
  const old=Object.keys(S.months);
  S.settings={...defaultSettings(),...d.settings};delete S.settings.pwd;S.months={};for(const t of okTx)putTx(t);
  await Store.commit({settings:true,months:[...old,...Object.keys(S.months)]});ensureRecurring();toast('Backup importado.');render()}
/* ===================== Ações ===================== */
const ACT={
  'close-modal':()=>closeModal(),
  'new-tx':()=>openTxForm(),
  'edit-tx':d=>{const t=findTx(d.id);t&&openTxForm(t)},
  'del-tx':d=>deleteTx(d.id),
  'pay':d=>markPaid(d.id),
  'month':d=>{S.ui.month=addMonthsKey(S.ui.month,+d.d);S.ui.f.limit=150;render()},
  'toggle-hide':()=>{document.body.classList.toggle('hide-values');try{sessionStorage.setItem('caixa-hide',document.body.classList.contains('hide-values')?'1':'')}catch(e){}renderTop()},
  'toggle-theme':()=>{applyTheme(isDark()?'light':'dark');render()},
  'set-theme':d=>{applyTheme(d.v);render()},
  'lock':()=>lockApp(),
  'mov-tab':d=>{S.ui.movTab=d.tab;render()},
  'plan-tab':(d,el,e)=>{S.ui.planTab=d.tab;if(S.ui.route!=='planejamento'){e.preventDefault();location.hash='planejamento'}else render()},
  'rep-tab':d=>{S.ui.repTab=d.tab;render()},
  'more':()=>{S.ui.f.limit+=200;movResults()},
  'clear-filters':()=>{S.ui.f={period:'month',from:'',to:'',kind:'',cat:'',status:'',method:'',acc:'',q:'',limit:150};render()},
  'export-csv':()=>exportCSV(),
  'new-rule':()=>openRuleForm(),
  'edit-rule':d=>openRuleForm(S.settings.recurring.find(r=>r.id===d.id)),
  'del-rule':d=>deleteRule(d.id),
  'toggle-rule':d=>{const r=S.settings.recurring.find(x=>x.id===d.id);if(!r)return;r.active=!r.active;
    if(r.active&&r.nextMonth<curMonth())r.nextMonth=curMonth();Store.commit({settings:true});if(r.active)ensureRecurring();toast(r.active?'Recorrência retomada.':'Recorrência pausada. Lançamentos já criados foram mantidos.');render()},
  'new-goal':()=>openGoalForm(),
  'edit-goal':d=>openGoalForm(S.settings.goals.find(g=>g.id===d.id)),
  'del-goal':async d=>{const g=S.settings.goals.find(x=>x.id===d.id);if(g&&await confirmBox(`Excluir a meta <b>${esc(g.name)}</b> e o histórico de aportes?`,{ok:'Excluir',danger:true})){S.settings.goals=S.settings.goals.filter(x=>x.id!==d.id);Store.commit({settings:true});render()}},
  'goal-add':d=>openContrib(d.id,1),'goal-sub':d=>openContrib(d.id,-1),
  'del-contrib':d=>{const g=S.settings.goals.find(x=>x.id===d.goal);if(!g)return;g.contributions=g.contributions.filter(c=>c.id!==d.id);Store.commit({settings:true});render()},
  'new-acc':()=>openAccForm(),
  'edit-acc':d=>openAccForm(accOf(d.id)),
  'del-acc':async d=>{const a=accOf(d.id);const used=allTx().some(t=>t.accountId===a.id||t.toAccountId===a.id)||S.settings.cards.some(c=>c.accountId===a.id)||S.settings.recurring.some(r=>r.accountId===a.id);
    if(used){toast('Esta conta tem movimentações, cartões ou recorrências ligados a ela e não pode ser excluída.');return}
    if(await confirmBox(`Excluir a conta <b>${esc(a.name)}</b>?`,{ok:'Excluir',danger:true})){S.settings.accounts=S.settings.accounts.filter(x=>x.id!==a.id);Store.commit({settings:true});render()}},
  'filter-acc':d=>{S.ui.f={...S.ui.f,acc:d.id,period:'month'};S.ui.movTab='lista';location.hash='movimentacoes'},
  'new-transfer':()=>openTxForm(null,{kind:'transferencia'}),
  'new-card':()=>openCardForm(),
  'edit-card':d=>openCardForm(cardOf(d.id)),
  'del-card':async d=>{const c=cardOf(d.id);if(allTx().some(t=>t.cardId===c.id)||S.settings.recurring.some(r=>r.cardId===c.id)){toast('Este cartão tem compras ou recorrências e não pode ser excluído.');return}
    if(await confirmBox(`Excluir o cartão <b>${esc(c.name)}</b>?`,{ok:'Excluir',danger:true})){S.settings.cards=S.settings.cards.filter(x=>x.id!==c.id);Store.commit({settings:true});render()}},
  'card-invoices':d=>openInvoices(d.id),
  'pay-invoice':(d,el,e)=>{e.preventDefault();openPayInvoice(d.card,d.inv)},
  'new-cat':()=>openCatForm(),'edit-cat':d=>openCatForm(catOf(d.id)),'del-cat':d=>deleteCat(d.id),
  'export-json':()=>exportJSON(),
  'remove-sample':async()=>{if(await confirmBox('Remover todos os dados de exemplo? O que você cadastrou continua.',{ok:'Remover'})){removeSample();toast('Dados de exemplo removidos.');render()}},
  'change-pwd':()=>openPwdForm(),
  'logout':async()=>{if(await confirmBox('Sair da sua conta neste aparelho?',{ok:'Sair'}))logout()},
  'wipe':async()=>{const ans=await confirmBox('Isto apaga <b>todas</b> as suas movimentações, contas, cartões e metas. Sua conta de acesso continua existindo. Não há como desfazer. Digite <b>APAGAR</b> para confirmar.',{ok:'Apagar tudo',danger:true,extra:'<input class="input" id="confirm-extra" autocomplete="off">'});
    if(ans!=='APAGAR'){if(ans!==false)toast('Texto de confirmação diferente de APAGAR. Nada foi apagado.');return}
    await Store.wipe();S.unlocked=false;$('#app').hidden=true;showOnboarding()}
};
document.addEventListener('click',e=>{const el=e.target.closest('[data-act]');if(!el)return;const f=ACT[el.dataset.act];if(!f)return;if(el.tagName==='BUTTON'&&el.type!=='submit')e.preventDefault();f(el.dataset,el,e)});

/* ===================== Autenticação ===================== */
const REDIRECT=location.origin+location.pathname;
function authMsg(e){const m=String(e?.message||e||'');
  if(/Invalid login credentials/i.test(m))return 'E-mail ou senha incorretos.';
  if(/Email not confirmed/i.test(m))return 'Confirme seu e-mail pelo link que enviamos antes de entrar.';
  if(/already registered|already exists/i.test(m))return 'Já existe uma conta com este e-mail. Entre ou recupere a senha.';
  if(/rate limit|too many|seconds/i.test(m))return 'Muitas tentativas seguidas. Aguarde um minuto e tente de novo.';
  if(/Password should be|weak/i.test(m))return 'Senha fraca. Use pelo menos 8 caracteres, misturando letras e números.';
  if(/invalid.*email|Unable to validate email/i.test(m))return 'E-mail inválido.';
  if(/fetch|network/i.test(m))return 'Sem conexão com o servidor. Verifique a internet.';
  return m||'Algo deu errado. Tente de novo.'}
function openPwdForm(){openModal('Alterar senha',`<form class="form" id="pwf" novalidate>
  <label class="field"><span>Nova senha (mínimo 8 caracteres)</span><input class="input" type="password" id="pw-new" autocomplete="new-password" autofocus></label><label class="field"><span>Repita a nova senha</span><input class="input" type="password" id="pw-new2" autocomplete="new-password"></label>
  <div id="pw-msg"></div><div class="dialog-f"><button type="button" class="btn" data-act="close-modal">Cancelar</button><button class="btn primary">Alterar senha</button></div></form>`,
  b=>$('#pwf',b).addEventListener('submit',async e=>{e.preventDefault();const m=$('#pw-msg',b);const n=$('#pw-new',b).value;
    if(n.length<8){m.innerHTML='<div class="form-err">A nova senha precisa ter pelo menos 8 caracteres.</div>';return}
    if(n!==$('#pw-new2',b).value){m.innerHTML='<div class="form-err">As senhas não conferem.</div>';return}
    const {error}=await sb.auth.updateUser({password:n});if(error){m.innerHTML=`<div class="form-err">${esc(authMsg(error))}</div>`;return}
    closeModal();toast('Senha alterada.')}))}
function gate(html){const g=$('#gate');g.hidden=false;g.innerHTML=`<div class="gate-card"><div class="brand"><div class="brand-mark">C$</div><b>Caixa Pessoal</b></div>${html}</div>`;return g}
function gateLoading(t='Carregando seus dados…'){gate(`<div style="display:flex;gap:12px;align-items:center"><div class="spinner"></div><span class="muted">${esc(t)}</span></div>`)}
function bindForm(id,fn){const f=$('#'+id);f.addEventListener('submit',async e=>{e.preventDefault();const btn=f.querySelector('button.primary,button:not([type=button])');const msg=f.querySelector('.msg');
  if(btn?.disabled)return;btn&&(btn.disabled=true);msg&&(msg.innerHTML='');try{await fn(f,msg)}catch(err){msg&&(msg.innerHTML=`<div class="form-err">${esc(authMsg(err))}</div>`)}finally{btn&&(btn.disabled=false)}})}
function showSetup(){$('#app').hidden=true;gate(`<div><h2>Falta configurar o banco de dados</h2><p class="muted" style="margin:6px 0 0">Abra o arquivo <b>config.js</b> e cole a URL e a chave pública (anon) do seu projeto no Supabase. O passo a passo está no arquivo LEIAME.</p></div>`)}
function showLogin(msg=''){$('#app').hidden=true;closeModal();
  gate(`<div><h2>Entrar</h2><p class="muted" style="margin:6px 0 0">Acesse suas finanças com seu e-mail e senha.</p></div>${msg?`<div class="note">${msg}</div>`:''}
   <form class="form" id="lg" novalidate><label class="field"><span>E-mail</span><input class="input" type="email" id="lg-email" autocomplete="email" autofocus></label>
   <label class="field"><span>Senha</span><input class="input" type="password" id="lg-pw" autocomplete="current-password"></label><div class="msg"></div><button class="btn primary">Entrar</button></form>
   <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><button class="btn ghost sm" id="go-signup">Criar uma conta</button><button class="btn ghost sm" id="go-reset">Esqueci a senha</button></div>`);
  $('#lg-email').focus();$('#go-signup').onclick=showSignup;$('#go-reset').onclick=showReset;
  bindForm('lg',async(f,msg)=>{const email=$('#lg-email').value.trim(),password=$('#lg-pw').value;
    if(!email||!password){msg.innerHTML='<div class="form-err">Preencha e-mail e senha.</div>';return}
    const {data,error}=await sb.auth.signInWithPassword({email,password});if(error)throw error;await startSession(data.session,true)})}
function showSignup(){gate(`<div><h2>Criar conta</h2><p class="muted" style="margin:6px 0 0">Cada conta tem seus próprios dados, que só a pessoa dona da conta consegue ver.</p></div>
   <form class="form" id="su" novalidate><label class="field"><span>E-mail</span><input class="input" type="email" id="su-email" autocomplete="email" autofocus></label>
   <label class="field"><span>Senha (mínimo 8 caracteres)</span><input class="input" type="password" id="su-pw" autocomplete="new-password"></label>
   <label class="field"><span>Repita a senha</span><input class="input" type="password" id="su-pw2" autocomplete="new-password"></label><div class="msg"></div><button class="btn primary">Criar conta</button></form>
   <button class="btn ghost sm" id="go-login" style="align-self:flex-start">Já tenho conta</button>`);
  $('#su-email').focus();$('#go-login').onclick=()=>showLogin();
  bindForm('su',async(f,msg)=>{const email=$('#su-email').value.trim(),password=$('#su-pw').value;const errs=[];
    if(!/^\S+@\S+\.\S+$/.test(email))errs.push('Informe um e-mail válido.');if(password.length<8)errs.push('A senha precisa ter pelo menos 8 caracteres.');if(password!==$('#su-pw2').value)errs.push('As senhas não conferem.');
    if(errs.length){msg.innerHTML=`<div class="form-err">${errs.join('<br>')}</div>`;return}
    const {data,error}=await sb.auth.signUp({email,password,options:{emailRedirectTo:REDIRECT}});if(error)throw error;
    if(data.session)await startSession(data.session,true);
    else showLogin(`Conta criada. Enviamos um link de confirmação para <b>${esc(email)}</b>. Abra o e-mail, confirme e depois entre aqui.`)})}
function showReset(){gate(`<div><h2>Recuperar senha</h2><p class="muted" style="margin:6px 0 0">Enviaremos um link para você criar uma nova senha. Seus dados não são apagados.</p></div>
   <form class="form" id="rs" novalidate><label class="field"><span>E-mail da conta</span><input class="input" type="email" id="rs-email" autocomplete="email" autofocus></label><div class="msg"></div><button class="btn primary">Enviar link</button></form>
   <button class="btn ghost sm" id="go-login" style="align-self:flex-start">Voltar</button>`);
  $('#rs-email').focus();$('#go-login').onclick=()=>showLogin();
  bindForm('rs',async(f,msg)=>{const email=$('#rs-email').value.trim();if(!email){msg.innerHTML='<div class="form-err">Informe o e-mail.</div>';return}
    const {error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:REDIRECT});if(error)throw error;
    showLogin(`Se existir uma conta com <b>${esc(email)}</b>, um link para criar nova senha chegará em instantes.`)})}
function showNewPassword(){$('#app').hidden=true;gate(`<div><h2>Criar nova senha</h2></div><form class="form" id="np" novalidate>
   <label class="field"><span>Nova senha (mínimo 8 caracteres)</span><input class="input" type="password" id="np-pw" autocomplete="new-password" autofocus></label>
   <label class="field"><span>Repita a nova senha</span><input class="input" type="password" id="np-pw2" autocomplete="new-password"></label><div class="msg"></div><button class="btn primary">Salvar nova senha</button></form>`);
  bindForm('np',async(f,msg)=>{const p=$('#np-pw').value;if(p.length<8||p!==$('#np-pw2').value){msg.innerHTML='<div class="form-err">Use 8 caracteres ou mais e repita a mesma senha.</div>';return}
    const {data,error}=await sb.auth.updateUser({password:p});if(error)throw error;toast('Senha alterada.');const {data:s}=await sb.auth.getSession();await startSession(s.session,true)})}
function showOnboarding(){S.settings=null;$('#app').hidden=true;
  gate(`<div><h2>Boas-vindas</h2><p class="muted" style="margin:6px 0 0">Como quer começar? Dá para mudar depois.</p></div>
   <form class="form" id="ob2" novalidate><div class="choice" style="cursor:default"><b>Começar do zero</b><span class="muted small">Informe sua conta principal e quanto tem nela hoje.</span>
    <label class="field" style="margin-top:8px"><span>Nome da conta</span><input class="input" id="ob-acc" value="Conta corrente" maxlength="60"></label>
    <div class="frow">${moneyField('ob-bal','Saldo de hoje (R$)',0)}</div><button class="btn primary">Começar</button></div></form>
   <button class="choice" id="ob-sample"><b>Explorar com dados de exemplo</b><span class="muted small">Cinco meses de movimentações fictícias, marcadas como exemplo. Remova com um clique quando quiser.</span></button>`);
  let busy=false;const finish=async sample=>{if(busy)return;busy=true;S.settings=defaultSettings();delete S.settings.pwd;S.months={};dirty();
    if(sample)buildSample();else S.settings.accounts.push({id:uid(),name:$('#ob-acc').value.trim()||'Conta corrente',type:'corrente',initial:parseMoneyInput($('#ob-bal').value),color:PALETTE[0]});
    gateLoading('Salvando…');await Store.commit({settings:true,months:Object.keys(S.months)});unlock()};
  $('#ob2').addEventListener('submit',ev=>{ev.preventDefault();finish(false)});$('#ob-sample').addEventListener('click',()=>finish(true))}
function showLock(){$('#app').hidden=true;closeModal();S.unlocked=false;destroyCharts();$('#view').innerHTML='';
  gate(`<div><h2>Aplicativo bloqueado</h2><p class="muted" style="margin:6px 0 0">Digite a senha de <b>${esc(Store.email||'')}</b> para continuar.</p></div>
   <form class="form" id="lk" novalidate><label class="field"><span>Senha</span><input class="input" type="password" id="lk-pw" autocomplete="current-password" autofocus></label><div class="msg"></div><button class="btn primary">Desbloquear</button></form>
   <button class="btn ghost sm" id="lk-out" style="align-self:flex-start">Entrar com outra conta</button>`);
  $('#lk-pw').focus();$('#lk-out').onclick=()=>logout();
  bindForm('lk',async(f,msg)=>{const {data,error}=await sb.auth.signInWithPassword({email:Store.email,password:$('#lk-pw').value});if(error)throw error;await startSession(data.session,true)})}
function lockApp(){try{sessionStorage.removeItem('caixa-unlocked')}catch(e){}showLock()}
async function logout(){try{sessionStorage.removeItem('caixa-unlocked')}catch(e){}S.unlocked=false;S.settings=null;S.months={};dirty();Store.uid=null;Store.email=null;
  await sb.auth.signOut().catch(()=>{});showLogin()}
function unlock(){S.unlocked=true;lastActive=Date.now();try{sessionStorage.setItem('caixa-unlocked',String(Date.now()))}catch(e){}
  $('#gate').hidden=true;$('#app').hidden=false;ensureRecurring();route()}
setInterval(()=>{if(S.unlocked)try{sessionStorage.setItem('caixa-unlocked',String(lastActive))}catch(e){}},20000);
let starting=false;
async function startSession(session,fresh=false){if(!session||starting)return;starting=true;
  try{const changedUser=Store.uid&&Store.uid!==session.user.id;Store.uid=session.user.id;Store.email=session.user.email;
    if(changedUser){S.settings=null;S.months={};dirty()}
    gateLoading();try{await Store.load()}catch(e){gate(`<div class="note crit">Não foi possível carregar seus dados: ${esc(authMsg(e))}</div><button class="btn primary" onclick="location.reload()">Tentar de novo</button>`);return}
    if(!S.settings){showOnboarding();return}
    S.settings={...defaultSettings(),...S.settings};delete S.settings.pwd;
    let recent=fresh;if(!recent)try{const t=+sessionStorage.getItem('caixa-unlocked');const m=S.settings.lockMinutes;recent=t&&(m===0||Date.now()-t<m*60000)}catch(e){}
    recent?unlock():showLock()}
  finally{starting=false}}

/* ===================== Início ===================== */
(async function boot(){applyTheme(getThemePref());
  try{if(sessionStorage.getItem('caixa-hide'))document.body.classList.add('hide-values')}catch(e){}
  if(!sb){showSetup();return}
  sb.auth.onAuthStateChange((ev,session)=>{if(ev==='PASSWORD_RECOVERY')setTimeout(showNewPassword,0);if(ev==='SIGNED_OUT'&&S.unlocked){S.unlocked=false;showLogin()}});
  if(/type=recovery/.test(location.hash))return;
  const {data}=await sb.auth.getSession();if(data.session)await startSession(data.session);else showLogin()})();
