import './styles.css';

const chats = [
  { id: 1, name: 'Команда Nova', avatar: '✦', color: 'violet', preview: 'Макет уже выглядит отлично!', time: '12:48', unread: 3, online: true, messages: [{from:'them',text:'Всем привет! Добро пожаловать в NovaMessage 👋',time:'12:41'},{from:'me',text:'Начинаем собирать нашу платформу 🚀',time:'12:44'},{from:'them',text:'Макет уже выглядит отлично!',time:'12:48'}] },
  { id: 2, name: 'Алиса', avatar: 'А', color: 'pink', preview: 'Запишу тебе голосовое', time: '11:32', unread: 1, online: true, messages: [{from:'them',text:'Привет! Как тебе новый дизайн?',time:'11:30'},{from:'them',text:'Запишу тебе голосовое',time:'11:32'}] },
  { id: 3, name: 'Дизайн • идеи', avatar: '🎨', color: 'orange', preview: 'Вы: Отправил варианты', time: 'Вчера', unread: 0, online: false, messages: [{from:'me',text:'Отправил варианты',time:'Вчера'}] },
  { id: 4, name: 'Максим', avatar: 'М', color: 'blue', preview: 'Созвонимся вечером?', time: 'Пн', unread: 0, online: false, messages: [{from:'them',text:'Созвонимся вечером?',time:'Пн'}] }
];
let active = 1;
let filter = 'Все';
let query = '';
const app = document.querySelector('#app');
const icon = (name) => ({search:'⌕',plus:'＋',more:'•••',phone:'☎',video:'▣',paperclip:'⌁',smile:'☺',send:'➤',mic:'🎙',check:'✓',settings:'⚙',users:'♧',wallet:'◇',spark:'✦',menu:'☰',back:'‹'}[name] || '•');
function render() {
 const current = chats.find(c=>c.id===active) || chats[0];
 const visible = chats.filter(c => (filter==='Все' || (filter==='Непрочитанные' && c.unread) || (filter==='Личные' && c.id!==1 && c.id!==3)) && (c.name+' '+c.preview).toLowerCase().includes(query.toLowerCase()));
 app.innerHTML = `
 <aside class="sidebar">
   <div class="brand"><div class="brand-mark">✦</div><span>nova<span class="brand-light">message</span></span><button class="icon-btn mobile-menu" aria-label="Меню">${icon('menu')}</button></div>
   <div class="profile"><div class="avatar me-avatar">Е</div><div class="profile-copy"><b>Егор</b><span>Мой профиль</span></div><button class="icon-btn">${icon('more')}</button></div>
   <div class="search"><span>${icon('search')}</span><input id="search" placeholder="Поиск" value="${query}"><kbd>⌘ K</kbd></div>
   <div class="filters">${['Все','Личные','Непрочитанные'].map(f=>`<button class="filter ${filter===f?'selected':''}" data-filter="${f}">${f}</button>`).join('')}</div>
   <div class="list-head"><span>СООБЩЕНИЯ</span><button class="tiny-btn" id="newChat" title="Новый чат">${icon('plus')}</button></div>
   <div class="chat-list">${visible.map(c=>`<button class="chat-item ${c.id===active?'active':''}" data-chat="${c.id}"><div class="avatar ${c.color}">${c.avatar}${c.online?'<i></i>':''}</div><div class="chat-copy"><div class="chat-title"><b>${c.name}</b><time>${c.time}</time></div><div class="chat-preview">${c.preview}</div></div>${c.unread?`<span class="unread">${c.unread}</span>`:''}</button>`).join('') || '<div class="empty">Ничего не найдено</div>'}</div>
   <div class="sidebar-bottom"><button class="nav-link"><span>◇</span> Nova Wallet <span class="soon">SOON</span></button><button class="nav-link"><span>⚙</span> Настройки</button><div class="version">NOVA MESSAGE <span>PREVIEW 0.1</span></div></div>
 </aside>
 <main class="conversation">
   <header class="topbar"><div class="chat-person"><div class="avatar small ${current.color}">${current.avatar}</div><div><b>${current.name}</b><span>${current.online?'в сети':'был(а) недавно'}</span></div></div><div class="top-actions"><button class="icon-btn" id="voiceCall" title="Голосовой звонок">${icon('phone')}</button><button class="icon-btn" id="videoCall" title="Видеозвонок">${icon('video')}</button><span class="top-divider"></span><button class="icon-btn" title="Поиск">${icon('search')}</button><button class="icon-btn" title="Ещё">${icon('more')}</button></div></header>
   <section class="messages" id="messages"><div class="date-pill">СЕГОДНЯ</div>${current.messages.map(m=>`<div class="message-row ${m.from==='me'?'mine':''}"><div class="bubble">${escapeHtml(m.text)}<span class="message-time">${m.time} ${m.from==='me'?'<i>✓✓</i>':''}</span></div></div>`).join('')}<div class="typing" id="typing" hidden><span></span><span></span><span></span> печатает</div></section>
   <form class="composer" id="composer"><button type="button" class="icon-btn attach" id="attach" title="Прикрепить файл">${icon('paperclip')}</button><input id="messageInput" autocomplete="off" placeholder="Написать сообщение..." aria-label="Сообщение"><button type="button" class="icon-btn emoji" id="emoji" title="Эмодзи">${icon('smile')}</button><button type="button" class="icon-btn mic" id="mic" title="Голосовое сообщение">${icon('mic')}</button><button class="send-btn" aria-label="Отправить">${icon('send')}</button></form>
   <div class="composer-hint">Enter — отправить <span>•</span> Shift + Enter — новая строка</div>
 </main>
 <aside class="right-panel"><div class="panel-top"><span>ПРОФИЛЬ</span><button class="icon-btn">${icon('more')}</button></div><div class="contact-card"><div class="big-avatar ${current.color}">${current.avatar}</div><h2>${current.name}</h2><p>${current.online?'● В сети':'Был(а) недавно'}</p><div class="contact-actions"><button id="profileCall"><span>☎</span> Звонок</button><button id="profileVideo"><span>▣</span> Видео</button></div></div><div class="panel-section"><div class="section-title">ИНФОРМАЦИЯ</div><div class="info-row"><span>Имя пользователя</span><b>@${current.name.toLowerCase().replace(/[^a-zа-я0-9]/gi,'_')}</b></div><div class="info-row"><span>Уведомления</span><b class="enabled">Включены</b></div></div><div class="panel-section"><div class="section-title">ОБЩИЕ МЕДИА</div><div class="media-grid"><div>▧</div><div>▤</div><div>♫</div></div><p class="muted">Фото, файлы и ссылки появятся здесь</p></div><div class="secure-note"><span>♢</span><div><b>Ваше пространство</b><p>NovaMessage только начинается. Скоро здесь будет ещё больше возможностей.</p></div></div></aside>
 <div class="toast" id="toast" role="status"></div>
 <div class="modal-backdrop" id="modal" hidden><div class="modal"><button class="modal-close" id="closeModal">×</button><div class="modal-icon">✦</div><h2 id="modalTitle">Скоро в NovaMessage</h2><p id="modalText">Эта возможность появится в следующих версиях приложения.</p><button class="primary-btn" id="modalOk">Понятно</button></div></div>
 `;
 document.querySelector('#search').addEventListener('input',e=>{query=e.target.value;const p=e.target.selectionStart;render();const el=document.querySelector('#search');el.focus();el.setSelectionRange(p,p)});
 document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.filter;render()});
 document.querySelectorAll('[data-chat]').forEach(b=>b.onclick=()=>{active=Number(b.dataset.chat);const c=chats.find(x=>x.id===active);c.unread=0;render()});
 document.querySelector('#composer').onsubmit=e=>{e.preventDefault();const input=document.querySelector('#messageInput');const value=input.value.trim();if(!value)return;current.messages.push({from:'me',text:value,time:new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})});current.preview=value;current.time='Сейчас';render();document.querySelector('#messages').scrollTop=99999};
 document.querySelector('#newChat').onclick=()=>modal('Новый чат','Создание чатов с реальными пользователями подключим после настройки сервера и авторизации.');
 ['voiceCall','videoCall','profileCall','profileVideo','attach','mic','emoji'].forEach(id=>{const el=document.getElementById(id);if(el)el.onclick=()=>modal(({voiceCall:'Голосовой звонок',videoCall:'Видеозвонок',profileCall:'Голосовой звонок',profileVideo:'Видеозвонок',attach:'Вложения',mic:'Голосовое сообщение',emoji:'Эмодзи'})[id],'Интерфейс подготовлен. Для реальной работы нужны сервер, медиасоединение и разрешения устройства.')});
 document.querySelector('#closeModal').onclick=()=>document.querySelector('#modal').hidden=true;
 document.querySelector('#modalOk').onclick=()=>document.querySelector('#modal').hidden=true;
 document.querySelector('#modal').onclick=e=>{if(e.target.id==='modal')e.currentTarget.hidden=true};
}
function modal(title,text){document.querySelector('#modalTitle').textContent=title;document.querySelector('#modalText').textContent=text;document.querySelector('#modal').hidden=false}
function escapeHtml(s){return s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
render();
if ('serviceWorker' in navigator) window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
