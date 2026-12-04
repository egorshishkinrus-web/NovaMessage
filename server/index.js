import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFile, mkdir } from 'node:fs/promises';
import crypto from 'node:crypto';
import multer from 'multer';
import { OAuth2Client } from 'google-auth-library';
import appleSignin from 'apple-signin-auth';
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pg from 'pg';
import { Server as SocketServer } from 'socket.io';

const { Pool } = pg;
const app = express();
const httpServer = http.createServer(app);
const allowedOrigins = (process.env.CORS_ORIGIN || process.env.APP_URL || 'http://localhost:5173').split(',').map(s=>s.trim());
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : undefined });
const io = new SocketServer(httpServer, { cors: { origin: allowedOrigins, credentials: true } });
const PORT = Number(process.env.PORT || 3000);
const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || './uploads');
await mkdir(UPLOAD_DIR,{recursive:true});
const upload = multer({storage:multer.diskStorage({destination:(_req,_file,cb)=>cb(null,UPLOAD_DIR),filename:(_req,file,cb)=>cb(null,crypto.randomUUID()+path.extname(file.originalname).toLowerCase())}),limits:{fileSize:25*1024*1024,files:1},fileFilter:(_req,file,cb)=>{const allowed=/^(image\/(jpeg|png|gif|webp)|audio\/(mpeg|mp4|ogg|webm|wav|x-wav)|video\/(mp4|webm|quicktime)|application\/(pdf|zip|vnd.openxmlformats-officedocument\..+)|text\/plain)$/.test(file.mimetype);cb(allowed?null:new Error('Этот тип файла пока не поддерживается'),allowed);}});
const JWT_SECRET = process.env.JWT_SECRET;
const googleClient = new OAuth2Client();
let firebaseMessaging=null;
if(process.env.FIREBASE_SERVICE_ACCOUNT_JSON){const serviceAccount=JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);if(!getApps().length)initializeApp({credential:cert(serviceAccount)});firebaseMessaging=getMessaging();}
const TURN_URLS=(process.env.TURN_URLS||'').split(',').map(url=>url.trim()).filter(Boolean);
if (!process.env.DATABASE_URL || !JWT_SECRET || JWT_SECRET.length < 32) {
  console.error('DATABASE_URL and a JWT_SECRET of at least 32 characters are required.');
  process.exit(1);
}
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false }));

const schema = await readFile(new URL('./schema.sql', import.meta.url), 'utf8');
await pool.query(schema);

const sign = user => jwt.sign({ sub: user.id }, JWT_SECRET, { expiresIn: '14d', issuer: 'novamessage' });
const publicUser = u => ({ id: u.id, username: u.username, displayName: u.display_name, avatarUrl: u.avatar_url || null, createdAt: u.created_at });
async function auth(req,res,next) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i,'');
  try {
    if (!token) throw new Error('missing');
    const payload = jwt.verify(token, JWT_SECRET, { issuer: 'novamessage' });
    const { rows } = await pool.query('SELECT id, username, display_name, avatar_url, created_at FROM users WHERE id=$1',[payload.sub]);
    if (!rows[0]) return res.status(401).json({ error:'Аккаунт не найден' });
    req.user = rows[0]; next();
  } catch { return res.status(401).json({ error:'Требуется войти в аккаунт' }); }
}
const asyncRoute = fn => (req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);

app.get('/api/health', asyncRoute(async(_req,res)=>{
  await pool.query('SELECT 1');
  res.json({ ok:true, service:'NovaMessage API' });
}));
app.get('/api/config',(req,res)=>res.json({googleClientId:process.env.GOOGLE_CLIENT_ID||'',appleClientId:process.env.APPLE_CLIENT_ID||'',appleRedirectUri:process.env.APPLE_REDIRECT_URI||''}));
app.get('/api/rtc-config',auth,(req,res)=>{
  const iceServers=[{urls:'stun:stun.l.google.com:19302'}];
  if(TURN_URLS.length&&process.env.TURN_SHARED_SECRET){
    const username=`${Math.floor(Date.now()/1000)+3600}:${req.user.id}`;
    const credential=crypto.createHmac('sha1',process.env.TURN_SHARED_SECRET).update(username).digest('base64');
    iceServers.push({urls:TURN_URLS,username,credential});
  }
  res.json({iceServers});
});
async function providerUser(provider,subject,email,name){
  const found=await pool.query('SELECT id,username,display_name,avatar_url,created_at FROM users WHERE auth_provider=$1 AND provider_subject=$2',[provider,subject]);
  if(found.rows[0])return found.rows[0];
  const username=(provider==='google'?'g_':'a_')+crypto.randomUUID().replace(/-/g,'').slice(0,16);
  const displayName=String(name||email?.split('@')[0]||'Nova user').trim().slice(0,40)||'Nova user';
  const {rows}=await pool.query('INSERT INTO users(username,display_name,password_hash,email,auth_provider,provider_subject) VALUES($1,$2,NULL,$3,$4,$5) RETURNING id,username,display_name,avatar_url,created_at',[username,displayName,email||null,provider,subject]);
  return rows[0];
}
app.post('/api/auth/google',asyncRoute(async(req,res)=>{
  if(!process.env.GOOGLE_CLIENT_ID)return res.status(503).json({error:'Google Sign-In пока не настроен на сервере'});
  const credential=String(req.body.credential||'');
  if(!credential)return res.status(400).json({error:'Нет Google credential'});
  const ticket=await googleClient.verifyIdToken({idToken:credential,audience:process.env.GOOGLE_CLIENT_ID});
  const p=ticket.getPayload();
  if(!p?.sub||!p.email_verified)return res.status(401).json({error:'Google account email is not verified'});
  const user=await providerUser('google',p.sub,p.email,p.name);
  res.json({token:sign(user),user:publicUser(user)});
}));
app.post('/api/auth/apple',asyncRoute(async(req,res)=>{
  if(!process.env.APPLE_CLIENT_ID)return res.status(503).json({error:'Apple Sign-In пока не настроен на сервере'});
  const authorizationCode=String(req.body.authorizationCode||'');
  const nonce=String(req.body.nonce||'');
  if(!authorizationCode||!nonce)return res.status(400).json({error:'Нет Apple authorization code или nonce'});
  if(!process.env.APPLE_TEAM_ID||!process.env.APPLE_KEY_ID||!process.env.APPLE_PRIVATE_KEY||!process.env.APPLE_REDIRECT_URI)return res.status(503).json({error:'Apple server credentials are not configured'});
  const privateKey=process.env.APPLE_PRIVATE_KEY.replace(/\\n/g,'\n');
  const clientSecret=appleSignin.getClientSecret({clientID:process.env.APPLE_CLIENT_ID,teamID:process.env.APPLE_TEAM_ID,keyIdentifier:process.env.APPLE_KEY_ID,privateKey,expAfter:300});
  const tokenResponse=await appleSignin.getAuthorizationToken(authorizationCode,{clientID:process.env.APPLE_CLIENT_ID,redirectUri:process.env.APPLE_REDIRECT_URI,clientSecret});
  const p=await appleSignin.verifyIdToken(tokenResponse.id_token,{audience:process.env.APPLE_CLIENT_ID,nonce,ignoreExpiration:false});
  if(!p?.sub)return res.status(401).json({error:'Недействительный Apple identity token'});
  const user=await providerUser('apple',p.sub,p.email,req.body.name||p.email?.split('@')[0]);
  res.json({token:sign(user),user:publicUser(user)});
}));
app.post('/api/auth/register', asyncRoute(async(req,res)=>{
  const username = String(req.body.username || '').trim().toLowerCase();
  const displayName = String(req.body.displayName || '').trim();
  const password = String(req.body.password || '');
  if (!/^[a-z0-9_]{3,24}$/.test(username)) return res.status(400).json({error:'Никнейм: 3–24 символа, латиница, цифры и _'});
  if (displayName.length < 2 || displayName.length > 40) return res.status(400).json({error:'Имя должно содержать от 2 до 40 символов'});
  if (password.length < 10 || password.length > 72) return res.status(400).json({error:'Пароль должен содержать от 10 до 72 символов'});
  const hash = await bcrypt.hash(password, 12);
  try {
    const { rows } = await pool.query('INSERT INTO users(username,display_name,password_hash) VALUES($1,$2,$3) RETURNING id,username,display_name,avatar_url,created_at',[username,displayName,hash]);
    const user = rows[0]; res.status(201).json({ token:sign(user), user:publicUser(user) });
  } catch(e) { if(e.code==='23505') return res.status(409).json({error:'Этот никнейм уже занят'}); throw e; }
}));
app.post('/api/auth/login', asyncRoute(async(req,res)=>{
  const username = String(req.body.username || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const { rows } = await pool.query('SELECT * FROM users WHERE username=$1',[username]);
  const user = rows[0];
  if (!user || !user.password_hash || !(await bcrypt.compare(password,user.password_hash))) return res.status(401).json({error:'Неверный никнейм или пароль'});
  res.json({ token:sign(user), user:publicUser(user) });
}));
app.post('/api/calls/:id/reject',auth,asyncRoute(async(req,res)=>{
  const {rows}=await pool.query(`SELECT c.id,c.conversation_id,c.caller_id FROM calls c JOIN conversation_members cm ON cm.conversation_id=c.conversation_id AND cm.user_id=$2 WHERE c.id=$1 AND c.status='ringing' AND c.caller_id<>$2`,[req.params.id,req.user.id]);
  if(!rows[0])return res.status(404).json({error:'Входящий звонок не найден'});
  await pool.query("UPDATE calls SET status='rejected' WHERE id=$1",[req.params.id]);
  io.to('user:'+rows[0].caller_id).emit('call:reject',{callId:rows[0].id,conversationId:rows[0].conversation_id,from:{id:req.user.id,displayName:req.user.display_name}});
  res.status(204).end();
}));
app.get('/api/calls/incoming',auth,asyncRoute(async(req,res)=>{
  const {rows}=await pool.query(`SELECT c.id,c.conversation_id,c.call_type,c.offer,c.created_at,u.id AS caller_id,u.display_name AS caller_name
    FROM calls c JOIN conversation_members cm ON cm.conversation_id=c.conversation_id AND cm.user_id=$1
    JOIN users u ON u.id=c.caller_id
    WHERE c.status='ringing' AND c.expires_at>NOW() AND c.caller_id<>$1
    ORDER BY c.created_at DESC LIMIT 3`,[req.user.id]);
  res.json({calls:rows.map(c=>({callId:c.id,conversationId:c.conversation_id,callType:c.call_type,offer:c.offer,createdAt:c.created_at,from:{id:c.caller_id,displayName:c.caller_name}}))});
}));
app.post('/api/devices/push-token',auth,asyncRoute(async(req,res)=>{
  const token=String(req.body.token||'').trim();
  const platform=String(req.body.platform||'');
  if(token.length<20||token.length>4096||platform!=='android')return res.status(400).json({error:'Некорректный push token или платформа'});
  await pool.query('INSERT INTO device_tokens(user_id,token,platform) VALUES($1,$2,$3) ON CONFLICT(token) DO UPDATE SET user_id=EXCLUDED.user_id,platform=EXCLUDED.platform,updated_at=NOW()',[req.user.id,token,platform]);
  res.status(204).end();
}));
app.delete('/api/devices/push-token',auth,asyncRoute(async(req,res)=>{
  await pool.query('DELETE FROM device_tokens WHERE user_id=$1 AND token=$2',[req.user.id,String(req.body.token||'')]);
  res.status(204).end();
}));
app.get('/api/me',auth,(req,res)=>res.json({user:publicUser(req.user)}));
app.get('/api/users',auth,asyncRoute(async(req,res)=>{
  const q = String(req.query.q || '').trim().toLowerCase();
  if(q.length<2) return res.json({users:[]});
  const { rows } = await pool.query(`SELECT id,username,display_name,avatar_url,created_at FROM users WHERE id<>$1 AND (username ILIKE $2 OR display_name ILIKE $2) ORDER BY display_name LIMIT 20`,[req.user.id,`%${q.replace(/[\\%_]/g,'\\$&')}%`]);
  res.json({users:rows.map(publicUser)});
}));
app.get('/api/conversations',auth,asyncRoute(async(req,res)=>{
  const { rows } = await pool.query(`
    SELECT c.id,c.created_at,
      (SELECT json_build_object('id',u.id,'username',u.username,'displayName',u.display_name,'avatarUrl',u.avatar_url)
       FROM conversation_members cm2 JOIN users u ON u.id=cm2.user_id
       WHERE cm2.conversation_id=c.id AND u.id<>$1 LIMIT 1) AS peer,
      (SELECT json_build_object('id',m.id,'senderId',m.sender_id,'body',m.body,'createdAt',m.created_at)
       FROM messages m WHERE m.conversation_id=c.id ORDER BY m.created_at DESC LIMIT 1) AS last_message,
      (SELECT COUNT(*)::int FROM messages m JOIN conversation_members cm3 ON cm3.conversation_id=m.conversation_id
       WHERE m.conversation_id=c.id AND cm3.user_id=$1 AND m.sender_id<>$1 AND m.read_at IS NULL) AS unread
    FROM conversations c JOIN conversation_members cm ON cm.conversation_id=c.id
    WHERE cm.user_id=$1 ORDER BY COALESCE((SELECT MAX(created_at) FROM messages WHERE conversation_id=c.id),c.created_at) DESC
  `,[req.user.id]);
  res.json({conversations:rows});
}));
app.post('/api/conversations/direct',auth,asyncRoute(async(req,res)=>{
  const peerId = String(req.body.userId || '');
  if(!peerId || peerId===req.user.id) return res.status(400).json({error:'Выберите другого пользователя'});
  const { rows:peerRows } = await pool.query('SELECT id FROM users WHERE id=$1',[peerId]);
  if(!peerRows[0]) return res.status(404).json({error:'Пользователь не найден'});
  const client=await pool.connect();
  try {
    await client.query('BEGIN');
    const existing=await client.query(`SELECT c.id FROM conversations c JOIN conversation_members a ON a.conversation_id=c.id AND a.user_id=$1 JOIN conversation_members b ON b.conversation_id=c.id AND b.user_id=$2 WHERE c.kind='direct' LIMIT 1`,[req.user.id,peerId]);
    let conversationId=existing.rows[0]?.id;
    if(!conversationId){
      const c=await client.query("INSERT INTO conversations(kind) VALUES('direct') RETURNING id");
      conversationId=c.rows[0].id;
      await client.query('INSERT INTO conversation_members(conversation_id,user_id) VALUES($1,$2),($1,$3)',[conversationId,req.user.id,peerId]);
    }
    await client.query('COMMIT');
    res.status(201).json({conversationId});
  } catch(e){await client.query('ROLLBACK');throw e} finally{client.release()}
}));
app.post('/api/conversations/:id/files',auth,asyncRoute(async(req,res,next)=>{
  const {rowCount}=await pool.query('SELECT 1 FROM conversation_members WHERE conversation_id=$1 AND user_id=$2',[req.params.id,req.user.id]);
  if(!rowCount)return res.status(404).json({error:'Чат не найден'});
  next();
}),(req,res,next)=>upload.single('file')(req,res,err=>{if(err)return res.status(400).json({error:err.code==='LIMIT_FILE_SIZE'?'Максимальный размер файла — 25 МБ':err.message});next()}),asyncRoute(async(req,res)=>{
  const conversationId=req.params.id;
  if(!req.file)return res.status(400).json({error:'Файл не получен'});
  const originalName=path.basename(req.file.originalname).slice(0,180);
  const {rows}=await pool.query('INSERT INTO attachments(conversation_id,sender_id,storage_name,original_name,mime_type,size_bytes) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,original_name,mime_type,size_bytes,created_at',[conversationId,req.user.id,req.file.filename,originalName,req.file.mimetype,req.file.size]);
  res.status(201).json({attachment:rows[0]});
}));
app.get('/api/files/:id',auth,asyncRoute(async(req,res)=>{
  const {rows}=await pool.query('SELECT a.* FROM attachments a JOIN conversation_members cm ON cm.conversation_id=a.conversation_id WHERE a.id=$1 AND cm.user_id=$2',[req.params.id,req.user.id]);
  if(!rows[0])return res.status(404).json({error:'Файл не найден'});
  res.setHeader('Content-Type',rows[0].mime_type);
  res.setHeader('Content-Disposition',`inline; filename*=UTF-8''${encodeURIComponent(rows[0].original_name)}`);
  res.setHeader('X-Content-Type-Options','nosniff');
  res.sendFile(path.join(UPLOAD_DIR,rows[0].storage_name));
}));
app.get('/api/conversations/:id/messages',auth,asyncRoute(async(req,res)=>{
  const id=req.params.id;
  const member=await pool.query('SELECT 1 FROM conversation_members WHERE conversation_id=$1 AND user_id=$2',[id,req.user.id]);
  if(!member.rowCount) return res.status(404).json({error:'Чат не найден'});
  const before=req.query.before?new Date(req.query.before):null;
  const params=before?[id,before]:[id];
  const { rows }=await pool.query(`SELECT m.id,m.conversation_id,m.sender_id,m.body,m.created_at,m.attachment_id,a.mime_type AS attachment_mime,u.username,u.display_name
    FROM messages m JOIN users u ON u.id=m.sender_id LEFT JOIN attachments a ON a.id=m.attachment_id
    WHERE m.conversation_id=$1 ${before?'AND m.created_at < $2':''}
    ORDER BY m.created_at DESC LIMIT 50`,params);
  await pool.query('UPDATE messages SET read_at=NOW() WHERE conversation_id=$1 AND sender_id<>$2 AND read_at IS NULL',[id,req.user.id]);
  res.json({messages:rows.reverse().map(m=>({id:m.id,conversationId:m.conversation_id,senderId:m.sender_id,body:m.body,attachmentId:m.attachment_id,attachmentMime:m.attachment_mime,createdAt:m.created_at,sender:{username:m.username,displayName:m.display_name}}))});
}));

io.use(async(socket,next)=>{
  try {
    const token=socket.handshake.auth?.token;
    const payload=jwt.verify(token,JWT_SECRET,{issuer:'novamessage'});
    const {rows}=await pool.query('SELECT id,username,display_name FROM users WHERE id=$1',[payload.sub]);
    if(!rows[0]) return next(new Error('Unauthorized'));
    socket.user=rows[0]; next();
  } catch { next(new Error('Unauthorized')); }
});
io.on('connection',socket=>{
  socket.join('user:'+socket.user.id);
  socket.on('conversation:join',async({conversationId}={})=>{
    if(!conversationId) return;
    const {rowCount}=await pool.query('SELECT 1 FROM conversation_members WHERE conversation_id=$1 AND user_id=$2',[conversationId,socket.user.id]);
    if(!rowCount) return;
    if(socket.data.currentConversation) socket.leave(`conversation:${socket.data.currentConversation}`);
    socket.data.currentConversation=conversationId;
    socket.join(`conversation:${conversationId}`);
  });
  socket.on('message:send',async({conversationId,body,attachmentId,clientId}={})=>{
    try {
      const text=String(body||'').trim();
      if(!conversationId||(!text&&!attachmentId)||text.length>4000) return socket.emit('message:error',{clientId,error:'Сообщение пустое или слишком длинное'});
      const now=Date.now();
      socket.data.messageTimes=(socket.data.messageTimes||[]).filter(t=>now-t<10000);
      if(socket.data.messageTimes.length>=30) return socket.emit('message:error',{clientId,error:'Слишком часто. Подожди немного.'});
      socket.data.messageTimes.push(now);
      const {rowCount}=await pool.query('SELECT 1 FROM conversation_members WHERE conversation_id=$1 AND user_id=$2',[conversationId,socket.user.id]);
      if(!rowCount) return socket.emit('message:error',{clientId,error:'Нет доступа к этому чату'});
      if(attachmentId){const a=await pool.query('SELECT id FROM attachments WHERE id=$1 AND conversation_id=$2 AND sender_id=$3',[attachmentId,conversationId,socket.user.id]);if(!a.rowCount)return socket.emit('message:error',{clientId,error:'Файл не найден'});}
      const {rows}=await pool.query('INSERT INTO messages(conversation_id,sender_id,body,attachment_id) VALUES($1,$2,$3,$4) RETURNING id,conversation_id,sender_id,body,attachment_id,created_at',[conversationId,socket.user.id,text,attachmentId||null]);
      const m=rows[0];
      const message={id:m.id,conversationId:m.conversation_id,senderId:m.sender_id,body:m.body,attachmentId:m.attachment_id,createdAt:m.created_at,sender:{username:socket.user.username,displayName:socket.user.display_name},clientId};
      io.to(`conversation:${conversationId}`).emit('message:new',message);
    } catch(e){ console.error('message:send',e); socket.emit('message:error',{clientId,error:'Не удалось отправить сообщение'}); }
  });
  socket.on('call:start',async({conversationId,callType,offer,callId}={})=>{
    try {
    if(!conversationId||!['audio','video'].includes(callType)||offer?.type!=='offer'||typeof offer?.sdp!=='string'||offer.sdp.length>30000)return socket.emit('call:error',{error:'Некорректное предложение звонка'});
    const {rowCount}=await pool.query('SELECT 1 FROM conversation_members WHERE conversation_id=$1 AND user_id=$2',[conversationId,socket.user.id]);
    if(!rowCount)return;
    const peers=await pool.query('SELECT user_id FROM conversation_members WHERE conversation_id=$1 AND user_id<>$2',[conversationId,socket.user.id]);
    if(!peers.rowCount)return socket.emit('call:error',{error:'В чате нет собеседника'});
    const id=typeof callId==='string'&&/^[0-9a-f-]{36}$/i.test(callId)?callId:crypto.randomUUID();
    await pool.query("INSERT INTO calls(id,conversation_id,caller_id,call_type,offer,status,expires_at) VALUES($1,$2,$3,$4,$5::jsonb,'ringing',NOW()+INTERVAL '60 seconds') ON CONFLICT(id) DO NOTHING",[id,conversationId,socket.user.id,callType,JSON.stringify(offer)]);
    socket.data.activeCall=conversationId;
    if(firebaseMessaging){
      const tokens=await pool.query('SELECT user_id,token FROM device_tokens WHERE user_id=ANY($1::uuid[])', [peers.rows.map(p=>p.user_id)]);
      for(const peer of peers.rows){
        const peerTokens=tokens.rows.filter(t=>t.user_id===peer.user_id).map(t=>t.token);
        if(peerTokens.length)firebaseMessaging.sendEachForMulticast({tokens:peerTokens,data:{type:'incoming_call',callId:id,conversationId,callType,callerName:socket.user.display_name},android:{priority:'high',ttl:45000}}).catch(err=>console.error('FCM call notification failed',err));
      }
    }
    for(const peer of peers.rows)io.to('user:'+peer.user_id).emit('call:incoming',{callId:id,conversationId,callType,from:{id:socket.user.id,displayName:socket.user.display_name},offer});
    } catch(e){console.error('call:start',e);socket.emit('call:error',{error:'Не удалось начать звонок'});}
  });
  for(const event of ['call:offer','call:answer','call:ice','call:end','call:reject']){
    socket.on(event,async(payload={})=>{
      try {
      const conversationId=payload.conversationId;
      if(!conversationId)return;
      const membership=await pool.query('SELECT 1 FROM conversation_members WHERE conversation_id=$1 AND user_id=$2',[conversationId,socket.user.id]);
      if(!membership.rowCount)return;
      const peers=await pool.query('SELECT user_id FROM conversation_members WHERE conversation_id=$1 AND user_id<>$2',[conversationId,socket.user.id]);
      if(!peers.rowCount)return;
      if(payload.callId&&event==='call:answer')await pool.query("UPDATE calls SET status='accepted' WHERE id=$1 AND conversation_id=$2 AND caller_id<>$3 AND status='ringing'",[payload.callId,conversationId,socket.user.id]);
      if(payload.callId&&event==='call:reject')await pool.query("UPDATE calls SET status='rejected' WHERE id=$1 AND conversation_id=$2 AND caller_id<>$3 AND status='ringing'",[payload.callId,conversationId,socket.user.id]);
      if(payload.callId&&event==='call:end')await pool.query("UPDATE calls SET status='ended' WHERE id=$1 AND conversation_id=$2 AND status IN ('ringing','accepted')",[payload.callId,conversationId]);
      for(const peer of peers.rows)io.to('user:'+peer.user_id).emit(event,{...payload,from:{id:socket.user.id,displayName:socket.user.display_name}});
      } catch(e){console.error(event,e);}
    });
  }
  socket.on('typing:set',async({conversationId,typing}={})=>{
    if(!conversationId)return;
    const {rowCount}=await pool.query('SELECT 1 FROM conversation_members WHERE conversation_id=$1 AND user_id=$2',[conversationId,socket.user.id]);
    if(rowCount) socket.to(`conversation:${conversationId}`).emit('typing:update',{conversationId,userId:socket.user.id,displayName:socket.user.display_name,typing:!!typing});
  });
});

const __dirname=path.dirname(fileURLToPath(import.meta.url));
if(process.env.NODE_ENV==='production'){
  const dist=path.resolve(__dirname,'../dist');
  app.use(express.static(dist));
  app.get('*',(req,res)=>res.sendFile(path.join(dist,'index.html')));
}
app.use((err,_req,res,_next)=>{console.error(err);res.status(500).json({error:'Внутренняя ошибка сервера'});});
httpServer.listen(PORT,()=>console.log(`NovaMessage API listening on :${PORT}`));
