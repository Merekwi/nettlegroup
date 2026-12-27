const html = String.raw`<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#f5f7f2">
<meta name="description" content="Единая служба поддержки Nettle Group. Выберите проект, задайте вопрос ИИ-помощнику или продолжите обращение с оператором.">
<title>Support — Nettle Group</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'%3E%3Crect width='48' height='48' rx='14' fill='%231f4935'/%3E%3Cpath d='M13 34V14h5v3c1.5-2.2 3.8-3.5 6.7-3.5 5.3 0 8.3 3.3 8.3 9V34h-5V23.3c0-3.5-1.6-5.3-4.6-5.3-3.2 0-5.4 2.2-5.4 5.7V34z' fill='white'/%3E%3C/svg%3E">
<style>
:root{color-scheme:light;--bg:#f5f7f2;--ink:#172a20;--muted:#758278;--line:#e2e9e1;--panel:#fff;--green:#234b35;--green2:#3e7953;--soft:#edf4ed;--shadow:0 18px 54px rgba(30,57,38,.07)}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:radial-gradient(ellipse at 87% 2%,rgba(212,230,212,.55),transparent 30%),var(--bg);color:var(--ink);font:14px/1.5 Inter,Manrope,system-ui,-apple-system,Segoe UI,sans-serif}
a{color:inherit}button,input,textarea,select{font:inherit}.shell{width:min(1180px,calc(100% - 40px));margin:0 auto;padding:24px 0 64px}
header{height:66px;display:flex;align-items:center;justify-content:space-between;gap:18px}
.brand{display:flex;align-items:center;gap:12px;text-decoration:none}.brand-mark{width:42px;height:42px;border-radius:14px;display:grid;place-items:center;background:linear-gradient(145deg,#214b35,#376c49);color:#fff;font-size:23px;font-weight:900;box-shadow:0 8px 18px #244c3520}
.brand strong{display:block;font-size:14px;letter-spacing:.13em;font-weight:900}.brand small{display:block;color:#8b978d;font-size:8px;letter-spacing:.2em;font-weight:800;margin-top:1px}
.header-links{display:flex;align-items:center;gap:18px}.header-links a{font-size:11px;text-decoration:none;color:#66756a;font-weight:750}.header-links a:hover{color:var(--green2)}
.hero{display:flex;align-items:flex-end;justify-content:space-between;gap:30px;margin:46px 0 28px}.eyebrow{font-size:9px;font-weight:900;letter-spacing:.17em;color:#819086;text-transform:uppercase}.hero h1{margin:11px 0 9px;font-size:clamp(34px,5.2vw,56px);line-height:1.04;letter-spacing:-.065em;font-weight:850;max-width:740px}.hero h1 span{color:#4d805a}.hero p{margin:0;max-width:610px;color:#77857a;font-size:13px;line-height:1.8}
.hero-side{min-width:184px;padding:15px 17px;border:1px solid #e0e9df;border-radius:17px;background:#ffffffa8}.hero-side strong{display:block;font-size:11px}.hero-side span{display:block;color:#839086;font-size:9px;margin-top:4px;line-height:1.6}
.login-card{max-width:520px;margin:30px auto;padding:34px;border:1px solid var(--line);border-radius:24px;background:var(--panel);box-shadow:var(--shadow);text-align:center}.login-icon{width:52px;height:52px;margin:0 auto 15px;border-radius:17px;background:var(--soft);display:grid;place-items:center;color:var(--green);font-size:23px}.login-card h2{margin:0;font-size:23px;letter-spacing:-.04em}.login-card p{margin:9px auto 20px;max-width:390px;color:var(--muted);font-size:12px;line-height:1.75}
.button{border:0;display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:12px 17px;border-radius:12px;background:var(--green);color:white;font-size:11px;font-weight:850;text-decoration:none;cursor:pointer;transition:transform .18s,background .18s,box-shadow .18s;box-shadow:0 7px 17px #214b3522}.button:hover{background:#2d6543;transform:translateY(-1px)}.button:disabled{opacity:.55;cursor:not-allowed;transform:none}.button.secondary{background:#f4f7f3;color:#526357;border:1px solid var(--line);box-shadow:none}.button.secondary:hover{background:#eaf1e9}
.workspace{display:grid;grid-template-columns:320px minmax(0,1fr);gap:17px;align-items:stretch}.panel{min-width:0;border:1px solid #e1e9e0;border-radius:22px;background:#fff;box-shadow:var(--shadow)}
.list-panel{padding:21px;min-height:650px;display:flex;flex-direction:column}.panel-top{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}.panel-kicker{display:block;font-size:8px;color:#8b988d;font-weight:900;letter-spacing:.14em}.panel h2{margin:5px 0 0;font-size:21px;letter-spacing:-.045em}.panel-desc{margin:5px 0 0;color:#849087;font-size:10px;line-height:1.55}
.icon-button{width:36px;height:36px;border:1px solid var(--line);border-radius:11px;background:#fbfdfb;color:#57715e;font-size:19px;cursor:pointer}.icon-button:hover{background:var(--soft)}
.new-button{width:100%;margin:18px 0 14px;min-height:45px}
.ticket-list{display:grid;gap:7px;overflow:auto;max-height:490px;padding:2px 3px 4px 0}
.ticket{width:100%;display:block;padding:12px;text-align:left;background:#fff;border:1px solid transparent;border-radius:14px;cursor:pointer;transition:.18s}.ticket:hover{border-color:#e5ece5;background:#fbfdfb}.ticket[aria-pressed=true]{border-color:#d6e5d7;background:#f1f7f1;box-shadow:inset 3px 0 #548866}
.ticket-meta{display:flex;align-items:center;justify-content:space-between;gap:7px}.project-tag{display:inline-flex;align-items:center;max-width:130px;padding:4px 7px;border-radius:999px;background:#edf3ed;color:#47654f;font-size:8px;font-weight:900;letter-spacing:.055em;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ticket-status{font-size:8px;font-weight:850;color:#728076;background:#f2f5f2;padding:4px 7px;border-radius:999px;white-space:nowrap}.ticket strong{display:block;margin-top:8px;color:#25382b;font-size:11px;line-height:1.4}.ticket-preview{display:block;margin-top:4px;color:#89958d;font-size:9px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ticket-date{display:block;margin-top:8px;color:#a0aaa2;font-size:8px}
.list-foot{margin-top:auto;padding-top:16px;border-top:1px solid #edf1ed;color:#849087;font-size:9px;line-height:1.65}
.telegram-tools{display:grid;gap:6px;margin:12px 0 15px;padding:12px;border:1px solid #e6ede6;border-radius:13px;background:#f8fbf8}
.telegram-tools .button{width:100%;padding:9px 12px;font-size:9px}
.telegram-tools small{color:#87938a;font-size:8px;line-height:1.55}
.chat-panel{padding:22px;display:flex;flex-direction:column;min-height:650px;overflow:hidden}
.chat-topline{display:flex;align-items:center;justify-content:space-between;padding-bottom:13px;border-bottom:1px solid #edf1ed;color:#9aa69c;font-size:8px;font-weight:900;letter-spacing:.14em;text-transform:uppercase}
.online{display:inline-flex;align-items:center;gap:7px;letter-spacing:0;text-transform:none;color:#829086;font-size:9px}.online i{width:6px;height:6px;border-radius:50%;background:#79ad83;box-shadow:0 0 0 3px #edf5ed}
.chat-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:17px 0 13px}.chat-heading h2{margin:0;font-size:18px;letter-spacing:-.04em}.chat-heading p{margin:4px 0 0;color:#89958c;font-size:9px}
.mode-pill{border:1px solid #dfeadd;border-radius:999px;background:#f2f7f2;color:#4d7f59;padding:7px 10px;font-size:8px;font-weight:900;white-space:nowrap}.mode-pill.human{border-color:#e1e7f1;background:#f3f6fb;color:#657da5}
.ai-banner{display:flex;align-items:flex-start;gap:10px;padding:11px 13px;margin:0 0 12px;border:1px solid #e3ebe3;border-radius:13px;background:linear-gradient(110deg,#f6faf6,#fcfdfc);color:#768379}.ai-spark{width:24px;height:24px;flex:0 0 auto;display:grid;place-items:center;border-radius:8px;background:#e8f2e8;color:#4b8157}.ai-banner p{margin:0;font-size:9px;line-height:1.7}
.messages{flex:1;min-height:300px;max-height:480px;overflow:auto;padding:6px 3px 13px;display:flex;flex-direction:column;gap:10px;scrollbar-width:thin;scrollbar-color:#dce6dc transparent}
.empty{margin:auto;padding:32px 18px;text-align:center;color:#8a968e}.empty b{display:block;color:#405547;font-size:13px}.empty span{display:block;margin-top:6px;font-size:10px;line-height:1.6}
.bubble{max-width:min(82%,620px);padding:11px 13px;border:1px solid #e8eee8;border-radius:14px 14px 14px 4px;background:#f8faf8;animation:rise .24s ease both}.bubble.user{align-self:flex-end;background:#eaf3eb;border-color:#dcebdd;border-radius:14px 14px 4px 14px}.bubble.admin{background:#f2f5fb;border-color:#e1e7f1}.bubble-meta{display:flex;justify-content:space-between;gap:16px;margin-bottom:5px;color:#8c998f;font-size:8px;font-weight:850}.bubble p{margin:0;color:#2d4033;font-size:11px;line-height:1.7;white-space:pre-wrap;overflow-wrap:anywhere}
.compose{margin-top:4px;padding-top:14px;border-top:1px solid #edf1ed}.form-grid{display:grid;grid-template-columns:1fr 1fr;gap:11px}.field{display:grid;gap:6px;min-width:0}.field label{font-size:9px;font-weight:900;color:#5d6e61}.field input,.field select,.field textarea{width:100%;min-width:0;border:1px solid #e1e9e1;border-radius:11px;background:#fff;color:#203429;padding:11px 12px;font-size:11px;outline:none;transition:border .18s,box-shadow .18s}.field input:focus,.field select:focus,.field textarea:focus{border-color:#8eaf95;box-shadow:0 0 0 3px #5d986414}.field textarea{resize:vertical;min-height:100px;line-height:1.6}.compose-full{margin-top:11px}.compose-bottom{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:11px}.compose-bottom small{color:#95a097;font-size:8px}
.message-form{display:grid;gap:9px}.message-form textarea{width:100%;min-height:62px;resize:vertical;border:1px solid #e1e9e1;border-radius:12px;padding:11px 12px;font-size:11px;outline:none}.message-form textarea:focus{border-color:#8eaf95;box-shadow:0 0 0 3px #5d986414}
.notice{min-height:20px;margin:10px 0 0;color:#66806b;font-size:10px}.notice.error{color:#b24f4f}
.hidden{display:none!important}.login-actions{display:flex;align-items:center;justify-content:center;gap:9px;flex-wrap:wrap}
footer{display:flex;justify-content:space-between;gap:15px;margin-top:24px;color:#9aa49c;font-size:9px}footer a{text-decoration:none}footer a:hover{color:#3f7350}
@keyframes rise{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}
@media(max-width:850px){.hero{align-items:flex-start;flex-direction:column;margin-top:30px}.hero-side{display:none}.workspace{grid-template-columns:1fr}.list-panel{min-height:0}.ticket-list{max-height:250px}.chat-panel{min-height:600px}}
@media(max-width:520px){.shell{width:min(100% - 22px,1180px);padding-top:12px}.brand-mark{width:38px;height:38px}.header-links{gap:10px}.header-links a{font-size:9px}.hero h1{font-size:37px}.panel{border-radius:18px}.list-panel,.chat-panel{padding:16px}.form-grid{grid-template-columns:1fr}.compose-bottom{align-items:flex-start;flex-direction:column}.button{width:100%}.bubble{max-width:94%}footer{flex-direction:column}}
</style>
</head>
<body>
<div class="shell">
<header>
 <a class="brand" href="/">
  <span class="brand-mark">N</span><span><strong>NETTLE GROUP</strong><small>SUPPORT CENTER</small></span>
 </a>
 <nav class="header-links">
  <a href="https://www.nettlegroup.space/account.html" target="_blank" rel="noopener">Nettle Verify</a>
  <a href="https://vpn.nettlegroup.space/admin.html" target="_blank" rel="noopener">Операторская</a>
 </nav>
</header>
<section class="hero">
 <div><div class="eyebrow">ONE SUPPORT SYSTEM · ALL PROJECTS</div><h1>Чем можем <span>помочь?</span></h1><p>Выбери проект и опиши вопрос. Сначала разберётся ИИ-помощник, а если потребуется ручная проверка, он передаст диалог специалисту. Вся переписка останется в одном месте.</p></div>
 <div class="hero-side"><strong>Один аккаунт Nettle Verify</strong><span>История обращений, ответы ИИ и операторов в едином личном кабинете.</span></div>
</section>
<section class="login-card" id="loginCard">
 <div class="login-icon">✦</div><h2>Войди, чтобы написать нам</h2>
 <p>Поддержка использует твой общий аккаунт Nettle Verify. После входа здесь появятся история обращений и защищённый чат.</p>
 <div class="login-actions"><a class="button" href="https://www.nettlegroup.space/account.html" target="_blank" rel="noopener">Открыть Nettle Verify ↗</a><button class="button secondary" type="button" id="checkLogin">Я вошёл · проверить</button></div>
 <div class="notice" id="loginNotice" role="status"></div>
</section>
<section class="workspace hidden" id="workspace">
 <aside class="panel list-panel">
  <div class="panel-top"><div><span class="panel-kicker">ЛИЧНЫЙ КАБИНЕТ</span><h2>Обращения</h2><p class="panel-desc" id="identity">Загружаем профиль…</p></div><button class="icon-button" id="refresh" type="button" title="Обновить">↻</button></div>
  <button class="button new-button" id="newTicket" type="button">＋ Новое обращение</button>
  <div class="ticket-list" id="ticketList"><div class="empty"><b>Загружаем обращения…</b></div></div>
  <div class="telegram-tools hidden" id="telegramTools"><button class="button secondary" id="connectTelegram" type="button">Подключить Telegram</button><small id="telegramStatus">Уведомления о сообщениях NettleVPN.</small></div>
  <div class="list-foot">ИИ-помощник отвечает первым. При необходимости специалист подключится к этому же диалогу.</div>
 </aside>
 <section class="panel chat-panel">
  <div class="chat-topline"><span>NETTLE GROUP · SUPPORT</span><span class="online"><i></i> единая служба поддержки</span></div>
  <div id="newTicketPane">
   <div class="chat-heading"><div><h2>Новое обращение</h2><p>Выбери, по какому проекту нужна помощь.</p></div><span class="mode-pill">ИИ-помощник</span></div>
   <div class="ai-banner"><span class="ai-spark">✦</span><p>ИИ-помощник постарается решить вопрос сразу. Сложные случаи и просьбы о специалисте будут переданы оператору без создания нового обращения.</p></div>
   <form id="newForm" class="compose">
    <div class="form-grid">
     <div class="field"><label for="projectSelect">ПРОЕКТ · ТЕГ ОБРАЩЕНИЯ</label><select id="projectSelect" required>
      <option value="">Выбери проект</option>
      <option value="nettlegroup">Nettle Group</option><option value="nettlevpn">NettleVPN</option><option value="palitra">Palitra</option><option value="springvision">SpringVision</option><option value="znarium">Знариум</option><option value="pokazateli">Показатели</option><option value="presidential-simulator">Presidential Simulator</option><option value="royal-flight">Royal Alliance</option><option value="econscope">EconScope</option><option value="rbc-agency">RBN Agency</option><option value="ubm">UBM</option>
     </select></div>
     <div class="field"><label for="subject">ТЕМА ОБРАЩЕНИЯ</label><input id="subject" maxlength="160" placeholder="Например, не открывается профиль" required></div>
    </div>
    <div class="field compose-full"><label for="firstMessage">ОПИШИ ВОПРОС</label><textarea id="firstMessage" maxlength="4000" placeholder="Что произошло? Что ты уже пробовал сделать?" required></textarea></div>
    <div class="compose-bottom"><small>Не отправляй пароли, коды входа и банковские данные.</small><button class="button" id="createButton" type="submit">Отправить обращение ↗</button></div>
   </form>
  </div>
  <div id="conversationPane" class="hidden">
   <div class="chat-heading" id="chatHeading"></div>
   <div class="ai-banner"><span class="ai-spark">✦</span><p id="aiNote">ИИ-помощник Nettle Group на связи. Если понадобится оператор, он продолжит в этом же чате.</p></div>
   <div class="messages" id="messages"><div class="empty"><b>Диалог начался</b><span>Напиши сообщение ниже.</span></div></div>
   <form id="replyForm" class="message-form"><textarea id="replyText" maxlength="4000" placeholder="Написать сообщение… Shift + Enter — новая строка" required></textarea><div class="compose-bottom"><small id="replyHint">История сохраняется в твоём аккаунте.</small><button class="button" id="replyButton" type="submit">Отправить</button></div></form>
   <div class="notice" id="closedNote"></div>
  </div>
  <div class="notice" id="notice" role="status" aria-live="polite"></div>
 </section>
</section>
<footer><span>© 2026 Nettle Group · Support Center</span><span>Единая служба поддержки для всех проектов</span></footer>
</div>
<script>
(function(){
"use strict";
const API="https://api.nettlegroup.space";
const $=id=>document.getElementById(id);
const projects={
 nettlegroup:"Nettle Group",nettlevpn:"NettleVPN",palitra:"Palitra",springvision:"SpringVision",
 znarium:"Знариум",pokazateli:"Показатели","presidential-simulator":"Presidential Simulator",
 "royal-flight":"Royal Alliance",econscope:"EconScope","rbc-agency":"RBN Agency",ubm:"UBM"
};
const state={user:null,tickets:[],selectedId:null,sending:false};
function node(tag,cls,txt){const el=document.createElement(tag);if(cls)el.className=cls;if(txt!==undefined)el.textContent=txt;return el}
function notice(text,error){$("notice").textContent=text||"";$("notice").classList.toggle("error",!!error)}
function formatDate(value){const d=new Date(value);return Number.isNaN(d.getTime())?"":d.toLocaleString("ru-RU",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"})}
function statusLabel(ticket){if(ticket.status==="closed")return "Закрыто";if(ticket.support_mode==="human")return ticket.status==="waiting_admin"?"Ждёт оператора":"Оператор подключён";return "ИИ-помощник"}
async function api(path,options){
 const response=await fetch(API+path,Object.assign({credentials:"include",cache:"no-store"},options||{}));
 let data={};try{data=await response.json()}catch(_){}
 if(!response.ok){const e=new Error(data.error||("HTTP "+response.status));e.status=response.status;throw e}
 return data;
}
function renderTickets(){
 const root=$("ticketList");root.replaceChildren();
 if(!state.tickets.length){const empty=node("div","empty");empty.append(node("b","","Пока нет обращений"),node("span","","Создай первое обращение, выбрав нужный проект."));root.append(empty);return}
 state.tickets.forEach(ticket=>{
  const button=node("button","ticket");button.type="button";button.setAttribute("aria-pressed",String(Number(ticket.id)===Number(state.selectedId)));
  const meta=node("span","ticket-meta");meta.append(node("span","project-tag",projects[ticket.project_slug]||ticket.project_label||ticket.project_slug),node("span","ticket-status",statusLabel(ticket)));
  button.append(meta,node("strong","",ticket.subject),node("span","ticket-preview",ticket.last_message||"Нет сообщений"),node("span","ticket-date",ticket.ticket_code+" · "+formatDate(ticket.updated_at)));
  button.addEventListener("click",()=>selectTicket(Number(ticket.id)));root.append(button);
 });
}
function showNew(){
 $("newTicketPane").classList.remove("hidden");$("conversationPane").classList.add("hidden");state.selectedId=null;
 $("projectSelect").disabled=false;
 updateTelegramTools();
}
function renderMessages(messages){
 const root=$("messages");root.replaceChildren();
 if(!messages.length){const empty=node("div","empty");empty.append(node("b","","Диалог начался"),node("span","","Напиши сообщение ниже, и мы продолжим здесь."));root.append(empty);return}
 messages.forEach(item=>{
  const role=item.sender_role==="user"?"user":item.sender_role==="admin"?"admin":"assistant";
  const bubble=node("article","bubble "+role);
  const author=role==="user"?"Ты":role==="admin"?"Оператор Nettle Group":"ИИ-помощник Nettle Group";
  bubble.append(node("div","bubble-meta",author+" · "+formatDate(item.created_at)),node("p","",item.body));root.append(bubble);
 });
 root.scrollTop=root.scrollHeight;
}
async function loadMessages(ticket){
 $("newTicketPane").classList.add("hidden");$("conversationPane").classList.remove("hidden");
 await updateTelegramTools();
 const heading=$("chatHeading");heading.replaceChildren();
 const copy=node("div");copy.append(node("h2","",ticket.subject),node("p","",ticket.ticket_code+" · "+(projects[ticket.project_slug]||ticket.project_slug)));
 const pill=node("span","mode-pill"+(ticket.support_mode==="human"?" human":""));pill.textContent=ticket.support_mode==="human"?(ticket.status==="waiting_admin"?"Ждёт оператора":"Оператор подключён"):"ИИ-помощник";
 heading.append(copy,pill);
 $("aiNote").textContent=ticket.support_mode==="human"?"Оператор продолжит переписку здесь. История ИИ-помощника сохранена.":"ИИ-помощник Nettle Group на связи. Если потребуется специалист, он продолжит в этом же чате.";
 const isClosed=ticket.status==="closed";
 $("replyForm").classList.toggle("hidden",isClosed);
 $("closedNote").textContent=isClosed?"Обращение закрыто. Для нового вопроса создай отдельное обращение.":"";
 $("replyText").placeholder=ticket.support_mode==="human"?"Ответить оператору…":"Написать ИИ-помощнику…";
 const data=await api("/api/support/messages?ticketId="+encodeURIComponent(ticket.id));renderMessages(data.messages||[]);
}
async function loadTickets(keep=true){
 const data=await api("/api/support/tickets");state.tickets=Array.isArray(data.tickets)?data.tickets:[];
 if(keep&&state.selectedId&&!state.tickets.some(t=>Number(t.id)===Number(state.selectedId)))state.selectedId=null;
 if(!state.selectedId&&state.tickets.length)state.selectedId=Number(state.tickets[0].id);
 renderTickets();
 if(state.selectedId){const ticket=state.tickets.find(t=>Number(t.id)===Number(state.selectedId));await loadMessages(ticket)}
 else showNew();
}
async function selectTicket(id){state.selectedId=id;renderTickets();try{await loadMessages(state.tickets.find(t=>Number(t.id)===id));notice("")}catch(e){notice("Не удалось загрузить переписку: "+e.message,true)}}
async function updateTelegramTools(){
 const current=state.selectedId?state.tickets.find(t=>Number(t.id)===Number(state.selectedId))?.project_slug:$("projectSelect").value;
 const root=$("telegramTools");
 if(!state.user||current!=="nettlevpn"){root.classList.add("hidden");return}
 root.classList.remove("hidden");
 try{
  const data=await api("/api/support/status");
  if(data.telegramLinked){
   $("telegramStatus").textContent="Telegram подключён"+(data.telegramUsername?" · @"+data.telegramUsername:"")+". Уведомления будут приходить в бот.";
   $("connectTelegram").textContent="Переподключить Telegram";
  }else if(data.telegramBotUsername){
   $("telegramStatus").textContent="Подключи Telegram, чтобы получать уведомления о новых ответах.";
   $("connectTelegram").textContent="Подключить Telegram";
  }else{
   $("telegramStatus").textContent="Telegram-бот NettleVPN пока не настроен.";
   $("connectTelegram").disabled=true;
  }
 }catch(_){$("telegramStatus").textContent="Не удалось проверить Telegram-подключение."}
}
async function checkSession(){
 $("checkLogin").disabled=true;
 try{
  const data=await api("/api/session");
  if(!data.authenticated||!data.user){$("loginCard").classList.remove("hidden");$("workspace").classList.add("hidden");$("loginNotice").textContent="Аккаунт пока не найден. Проверь вход в Nettle Verify.";return}
  state.user=data.user;$("loginCard").classList.add("hidden");$("workspace").classList.remove("hidden");
  $("identity").textContent=(data.user.displayName||"Аккаунт Nettle Verify")+" · общая поддержка";
  await loadTickets(false);
 }catch(e){$("loginNotice").textContent=e.status===401?"Войди через Nettle Verify и проверь ещё раз.":"Не удалось подключиться к поддержке. Попробуй обновить страницу."}
 finally{$("checkLogin").disabled=false}
}
$("newTicket").addEventListener("click",()=>{showNew();notice("");$("subject").focus()});
$("refresh").addEventListener("click",async()=>{try{await loadTickets();notice("Обращения обновлены.")}catch(e){notice("Не удалось обновить обращения: "+e.message,true)}});
$("checkLogin").addEventListener("click",checkSession);
$("projectSelect").addEventListener("change",updateTelegramTools);
$("connectTelegram").addEventListener("click",async()=>{
 const button=$("connectTelegram");button.disabled=true;button.textContent="Создаём ссылку…";
 try{const data=await api("/api/support/telegram-link",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});location.href=data.url}
 catch(e){$("telegramStatus").textContent=e.message==="support_telegram_not_configured"?"Telegram-бот ещё не настроен администратором.":"Не удалось подключить Telegram: "+e.message}
 finally{button.disabled=false;button.textContent="Подключить Telegram"}
});
$("newForm").addEventListener("submit",async e=>{
 e.preventDefault();if(state.sending)return;
 const projectSlug=$("projectSelect").value,subject=$("subject").value.trim(),body=$("firstMessage").value.trim();
 if(!projectSlug||!subject||!body){notice("Выбери проект, укажи тему и опиши вопрос.",true);return}
 state.sending=true;$("createButton").disabled=true;$("createButton").textContent="Отправляем…";
 try{
  const data=await api("/api/support/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({projectSlug,subject,body})});
  state.selectedId=Number(data.ticket.id);$("newForm").reset();$("projectSelect").value=projectSlug;
  await loadTickets();notice(data.assistant&&data.assistant.humanHandoff?"Обращение передано оператору.":data.assistant&&data.assistant.escalated?"ИИ-помощник передал обращение специалисту.":"Обращение создано. ИИ-помощник ответил в чате.");
 }catch(e){notice("Не удалось отправить обращение: "+e.message,true)}
 finally{state.sending=false;$("createButton").disabled=false;$("createButton").textContent="Отправить обращение ↗"}
});
$("replyForm").addEventListener("submit",async e=>{
 e.preventDefault();if(state.sending||!state.selectedId)return;
 const body=$("replyText").value.trim();if(!body)return;
 state.sending=true;$("replyButton").disabled=true;$("replyButton").textContent="Отправляем…";
 try{
  const result=await api("/api/support/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({ticketId:state.selectedId,body})});
  $("replyText").value="";await loadTickets();
  notice(result.assistant&&result.assistant.humanHandoff?"Сообщение передано оператору.":result.assistant&&result.assistant.escalated?"Обращение передано оператору.":"Ответ ИИ получен.");
 }catch(e){notice(e.message==="support_ticket_closed"?"Обращение закрыто. Создай новое.":"Не удалось отправить сообщение: "+e.message,true)}
 finally{state.sending=false;$("replyButton").disabled=false;$("replyButton").textContent="Отправить"}
});
$("replyText").addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();$("replyForm").requestSubmit()}});
const query=new URLSearchParams(location.search),requested=(query.get("project")||"").toLowerCase();
if(projects[requested])$("projectSelect").value=requested;
checkSession();
setInterval(async()=>{if(document.visibilityState!=="visible"||!state.user||state.sending)return;try{await loadTickets()}catch(_){}},20000);
})();
</script>
</body></html>`;
module.exports = html;
