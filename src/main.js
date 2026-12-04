import './styles.css';
import { io } from 'socket.io-client';

const API = import.meta.env.VITE_API_URL || '';
const TOKEN_KEY = 'nova_access_token';
let token = localStorage.getItem(TOKEN_KEY);
let me = null, socket = null, conversations = [], activeId = null, messages = [], authMode = 'login';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function api(path, options={}) {
  const res = await fetch(API + path, { ...options, headers: { 'Content-Type':'application/json', ...(token?{Authorization:'Bearer '+token}:{}), ...(options.headers||{}) } });
  const data = await res.json().catch(()=>({}));
  if(!res.ok) throw new Error(data.error || 'Ошибка запроса');
  return data;
}
function toast(message){let el=$('#toast');if(!el){el=document.createElement('div');el.id='toast';el.className='toast';document.body.append(el)}el.textContent=message;el.style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.style.display='none',2800)}
function authScreen(error=''){
 document.querySelector('#app').innerHTML=`<main class="auth-shell"><section class="auth-card"><div class="brand-mark auth-logo">✦</div><div class="auth-brand">nova<span>message</span></div><h1>${authMode==='login'?'С возвращением':'Создать аккаунт'}</h1><p class="auth-subtitle">Настоящие разговоры. Без границ.</p><div class="auth-tabs"><button data-mode="login" class="${authMode==='login'?'selected':''}">Войти</button><button data-mode="register" class="${authMode==='register'?'selected':''}">Регистрация</button></div><form id="authForm">${authMode==='register'?'<label>Как тебя зовут<input name="displayName" minlength="2" maxlength="40" required placeholder="Имя"></label>':''}<label>Никнейм<input name="username" minlength="3" maxlength="24" pattern="[A-Za-z0-9_]+" required autocomplete="username" placeholder="например, alex_24"></label><label>Пароль<input name="password" type="password" minlength="10" maxlength="72" required autocomplete="${authMode==='login'?'current-password':'new-password'}" placeholder="Минимум 10 символов"></label><div class="auth-error" role="alert">${esc(error)}</div><button class="primary-btn auth-submit">${authMode==='login'?'Войти':'Создать аккаунт'}</button></form><p class="auth-foot">Пароль хранится в виде криптографического хеша. Никнейм виден другим пользователям.</p></section></main>`;
 document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{authMode=b.dataset.mode;authScreen()});
 $('#authForm').onsubmit=async e=>{e.preventDefault();const fd=new FormData(e.currentTarget);const payload=Object.fromEntries(fd.entries());const submit=e.currentTarget.querySelector('button');submit.disabled=true;submit.textContent='Подождите…';try{const data=await api('/api/auth/'+(authMode==='register'?'register':'login'),{method:'POST',body:JSON.stringify(payload)});token=data.token;localStorage.setItem(TOKEN_KEY,token);await boot()}catch(err){authScreen(err.message)}};
}
function shell(){
 $('#app').innerHTML=`<aside class="sidebar"><div class="brand"><div class="brand-mark">✦</div><span>nova<span class="brand-light">message</span></span><button class="icon-btn mobile-menu" id="logout" title="Выйти">⇥</button></div><div class="profile"><div class="avatar me-avatar">${esc((me.displayName||me.username).slice(0,1).toUpperCase())}</div><div class="profile-copy"><b>${esc(me.displayName)}</b><span>@${esc(me.username)}</span></div><button class="icon-btn" id="logout2" title="Выйти">⇥</button></div><div class="search"><span>⌕</span><input id="chatSearch" placeholder="Поиск чатов"><kbd>⌘ K</kbd></div><div class="list-head"><span>СООБЩЕНИЯ</span><button class="tiny-btn" id="newChat" title="Новый чат">＋</button></div><div class="chat-list" id="chatList"></div><div class="sidebar-bottom"><button class="nav-link" id="profileSettings"><span>⚙</span> Настройки аккаунта</button><div class="version">NOVA MESSAGE <span>LIVE CHAT</span></div></div></aside><main class="conversation"><header class="topbar"><div class="chat-person"><div class="avatar small violet" id="peerAvatar">N</div><div><b id="peerName">Выберите чат</b><span id="peerStatus">Сообщения в реальном времени</span></div></div><div class="top-actions"><button class="icon-btn" id="voiceCall" title="Голосовой звонок">☎</button><button class="icon-btn" id="videoCall" title="Видеозвонок">▣</button></div></header><section class="messages" id="messages"><div class="empty">Найди пользователя и начни переписку.</div></section><form class="composer" id="composer"><button type="button" class="icon-btn" id="attach" title="Фото и файлы">⌁</button><button type="button" class="icon-btn" id="recordVoice" title="Записать голосовое">◉</button><input type="file" id="fileInput" hidden accept="image/*,audio/*,video/*,.pdf,.zip,.txt"><input id="messageInput" autocomplete="off" maxlength="4000" placeholder="Написать сообщение…" disabled><button class="send-btn" id="sendBtn" disabled>➤</button></form><div class="composer-hint">Enter — отправить <span>•</span> Сообщения синхронизируются между устройствами</div></main><aside class="right-panel"><div class="panel-top"><span>ВАШ АККАУНТ</span></div><div class="contact-card"><div class="big-avatar violet">${esc((me.displayName||me.username).slice(0,1).toUpperCase())}</div><h2>${esc(me.displayName)}</h2><p>@${esc(me.username)}</p></div><div class="panel-section"><div class="section-title">СТАТУС</div><div class="info-row"><span>Аккаунт</span><b class="enabled">● Активен</b></div><div class="info-row"><span>Подключение</span><b id="connectionStatus">Подключаемся…</b></div></div><div class="secure-note"><span>♢</span><div><b>Личные сообщения</b><p>Сообщения хранятся на сервере и доступны после входа с другого устройства.</p></div></div></aside><div class="modal-backdrop" id="modal" hidden><div class="modal"><button class="modal-close" id="closeModal">×</button><div class="modal-icon">✦</div><h2 id="modalTitle">Новый чат</h2><p id="modalText">Найди человека по никнейму или имени.</p><input id="userSearch" class="modal-input" placeholder="Начни вводить имя или никнейм"><div id="userResults"></div></div></div>`;
 $('#logout').onclick=$('#logout2').onclick=logout;
 $('#profileSettings').onclick=()=>toast('Аккаунт: @'+me.username);
 $('#newChat').onclick=openNewChat;
 $('#chatSearch').oninput=e=>renderConversations(e.target.value);
 $('#closeModal').onclick=()=>$('#modal').hidden=true;
 $('#modal').onclick=e=>{if(e.target.id==='modal')$('#modal').hidden=true};
 $('#userSearch').oninput=searchUsers;
 $('#composer').onsubmit=sendMessage;
 $('#attach').onclick=()=>$('#fileInput').click();
  $('#fileInput').onchange=async e=>{const file=e.target.files[0];if(file)await uploadAttachment(file);e.target.value=''};
  $('#recordVoice').onclick=toggleVoiceRecording;
 $('#voiceCall').onclick=$('#videoCall').onclick=()=>toast('Звонки пока не подключены: сначала завершаем надёжный обмен сообщениями');
}
function renderConversations(query=''){
 const list=$('#chatList');if(!list)return;
 const q=query.toLowerCase();
 const filtered=conversations.filter(c=>(c.peer?.displayName+' '+c.peer?.username).toLowerCase().includes(q));
 list.innerHTML=filtered.map(c=>`<button class="chat-item ${c.id===activeId?'active':''}" data-id="${esc(c.id)}"><div class="avatar violet">${esc((c.peer?.displayName||c.peer?.username||'?').slice(0,1).toUpperCase())}</div><div class="chat-copy"><div class="chat-title"><b>${esc(c.peer?.displayName||c.peer?.username||'Чат')}</b><time>${c.last_message?new Date(c.last_message.createdAt).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}):''}</time></div><div class="chat-preview">${esc(c.last_message?.body||'Начните переписку')}</div></div></button>`).join('')||'<div class="empty">Чатов пока нет</div>';
 list.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>openConversation(b.dataset.id));
}
async function loadConversations(){const data=await api('/api/conversations');conversations=data.conversations.map(c=>({...c,id:c.id}));renderConversations($('#chatSearch')?.value||'')}
async function openConversation(id){
 activeId=id;const c=conversations.find(x=>x.id===id);if(!c)return;
 $('#peerName').textContent=c.peer?.displayName||c.peer?.username||'Чат';$('#peerStatus').textContent='Личный чат';$('#peerAvatar').textContent=(c.peer?.displayName||c.peer?.username||'?').slice(0,1).toUpperCase();
 $('#messageInput').disabled=false;$('#sendBtn').disabled=false;
 const data=await api('/api/conversations/'+encodeURIComponent(id)+'/messages');messages=data.messages;renderMessages();renderConversations($('#chatSearch')?.value||'');
 if(socket){socket.emit('conversation:join',{conversationId:id})}
}
function renderMessages(){const el=$('#messages');if(!el)return;el.innerHTML='<div class="date-pill">ИСТОРИЯ СООБЩЕНИЙ</div>'+messages.map(m=>`<div class="message-row ${m.senderId===me.id?'mine':''}"><div class="bubble">${esc(m.body)}<span class="message-time">${new Date(m.createdAt).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})}${m.senderId===me.id?' <i>✓✓</i>':''}</span></div></div>`).join('');el.scrollTop=el.scrollHeight}
function sendMessage(e){e.preventDefault();const input=$('#messageInput'),body=input.value.trim();if(!body||!activeId||!socket?.connected)return;if(body.length>4000)return toast('Максимум 4000 символов');socket.emit('message:send',{conversationId:activeId,body});input.value=''}
function connectSocket(){if(socket)socket.disconnect();socket=io(API||undefined,{auth:{token}});socket.on('connect',()=>{$('#connectionStatus').textContent='● В сети';$('#connectionStatus').className='enabled';if(activeId)socket.emit('conversation:join',{conversationId:activeId})});socket.on('disconnect',()=>{$('#connectionStatus').textContent='Нет соединения';$('#connectionStatus').className=''});socket.on('connect_error',()=>{$('#connectionStatus').textContent='Переподключение…'});socket.on('message:new',m=>{if(m.conversationId===activeId){if(!messages.some(x=>x.id===m.id)){messages.push(m);renderMessages()}}loadConversations().catch(()=>{})});socket.on('message:error',d=>toast(d.error))}
function openNewChat(){$('#modal').hidden=false;$('#userSearch').value='';$('#userResults').innerHTML='';$('#userSearch').focus()}
let searchTimer;
function searchUsers(){clearTimeout(searchTimer);const q=$('#userSearch').value.trim();if(q.length<2){$('#userResults').innerHTML='<p class="muted">Введите минимум 2 символа.</p>';return}searchTimer=setTimeout(async()=>{try{const data=await api('/api/users?q='+encodeURIComponent(q));$('#userResults').innerHTML=data.users.map(u=>`<button class="user-result" data-user="${esc(u.id)}"><span class="avatar violet">${esc(u.displayName.slice(0,1).toUpperCase())}</span><span><b>${esc(u.displayName)}</b><small>@${esc(u.username)}</small></span><strong>＋</strong></button>`).join('')||'<p class="muted">Пользователи не найдены.</p>';$('#userResults').querySelectorAll('[data-user]').forEach(b=>b.onclick=()=>createDirect(b.dataset.user))}catch(e){toast(e.message)}},250)}
async function createDirect(userId){try{const data=await api('/api/conversations/direct',{method:'POST',body:JSON.stringify({userId})});$('#modal').hidden=true;await loadConversations();await openConversation(data.conversationId)}catch(e){toast(e.message)}}
async function logout(){token=null;me=null;localStorage.removeItem(TOKEN_KEY);if(socket)socket.disconnect();authMode='login';authScreen()}
async function boot(){try{const data=await api('/api/me');me=data.user;shell();await loadConversations();connectSocket();}catch{localStorage.removeItem(TOKEN_KEY);token=null;authScreen()}}
if(token)boot();else authScreen();
