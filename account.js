'use strict';
const cfg=window.iiConfig||{},db=cfg.url&&cfg.key?supabaseJS.createClient(cfg.url,cfg.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}}):null;
let me=null,isAdmin=false,syncGeneration=0,initDone=false,loginIssue='';
const userKey=()=> 'iidealno-v2-'+(me?.id||'guest');
const siteAddress=()=>location.origin+location.pathname;
function message(e){
 const s=String(e?.message||e||'Не удалось выполнить запрос');
 if(/invalid login credentials/i.test(s))return 'Проверь почту и пароль.';
 if(/email not confirmed/i.test(s))return 'Сначала подтверди почту по ссылке из письма.';
 if(/rate limit|too many requests/i.test(s))return 'Слишком много попыток. Попробуй позже.';
 if(/failed to fetch|network|load failed/i.test(s))return 'Сервис аккаунтов недоступен. Проверь подключение и повтори попытку.';
 if(/duplicate key/i.test(s))return 'Этот ID уже занят. Обнови список материалов.';
 if(/password should be|weak.password/i.test(s))return 'Задай более длинный уникальный пароль.';
 if(/signup is disabled/i.test(s))return 'Регистрация сейчас отключена.';
 if(/sending confirmation|sending recovery/i.test(s))return 'Сервис не отправил письмо. Проверь настройки SMTP.';
 return s.slice(0,320)
}
async function cloud(op){
 const {data,error}=await op;
 if(error)throw error;
 return data
}
function onlyAdmin(){
 if(!db||!me||!isAdmin)throw Error('Публикация доступна только администратору.')
}
function profileControl(){
 return me?`<button class="myAvatar" onclick="page('stats')" title="Профиль" aria-label="Профиль">${esc(me.email?.slice(0,1).toUpperCase()||'Я')}</button>`:button('log-in','Войти','login()','primary sm')
}
function login(type='enter'){
 const create=type==='signup',reset=type==='reset',recovery=type==='recover';
 const title=create?'Регистрация':reset?'Сброс пароля':recovery?'Новый пароль':'Вход в ИИдеально';
 popup(title,`<div class="authIntro row"><img src="brand.svg" alt="" width="44"><div><strong>ИИдеально</strong><small>Тренажёр для олимпиад по ИИ</small></div></div>
 ${!db?'<div class="tip">В этой копии доступен гостевой режим. Для регистрации владелец сайта должен подключить Supabase. Уроки и Python уже работают.</div>':''}
 <form method="post" class="compose flow" id="authForm" onsubmit="event.preventDefault();authorize(\u0027${type}\u0027)">
 ${recovery?'':`<label>Электронная почта<input type="email" required autocomplete="email" maxlength="254" id="emailInput"></label>`}
 ${reset?'':`<label>Пароль<input type="password" id="passwordInput" autocomplete="${create||recovery?'new-password':'current-password'}" minlength="${create||recovery?8:1}" required>${create||recovery?'<small>Минимум 8 символов. Рекомендуем уникальный пароль от 12 символов.</small>':''}</label>`}
 <div id="authMsg" role="status"></div>
 <button class="btn primary" style="width:100%" ${db?'':'disabled'}>${create?'Зарегистрироваться':reset?'Отправить ссылку':recovery?'Сохранить пароль':'Войти'}</button>
 </form>
 <div class="between wrap authLinks"><button class="ghost" onclick="login('${create||reset?'enter':'signup'}')">${create||reset?'Уже есть аккаунт':'Создать аккаунт'}</button>
 ${type==='enter'?'<button class="ghost" onclick="login(\'reset\')">Забыл пароль</button>':''}</div>`)
}
async function authorize(type){
 if(!db)return;
 const form=$('authForm'),action=form.querySelector('button'),notice=$('authMsg');
 const email=$('emailInput')?.value.trim(),pwd=$('passwordInput')?.value;
 action.disabled=true;notice.textContent='Подключение…';
 try{
  if(type==='reset'){
   await cloud(db.auth.resetPasswordForEmail(email,{redirectTo:siteAddress()}));
   notice.textContent='Если адрес зарегистрирован, проверь письмо со ссылкой.';return
  }
  if(type==='recover'){
   await cloud(db.auth.updateUser({password:pwd}));form.reset();$('dialog').close();toast('Пароль изменён');return
  }
  const session=await cloud(type==='signup'?db.auth.signUp({email,password:pwd,options:{emailRedirectTo:siteAddress()}}):db.auth.signInWithPassword({email,password:pwd}));
  form.reset();
  if(!session.session){notice.textContent='Проверь почту, подтверди адрес и войди.';return}
  $('dialog').close();await switchUser(session.user);toast('Добро пожаловать в ИИдеально')
 }catch(e){notice.textContent=message(e);notice.className='err'}finally{action.disabled=false}
}
async function leave(){
 if(!db)return;
 try{await cloud(db.auth.signOut({scope:'local'}));await switchUser(null)}
 catch(e){toast(message(e))}
}
async function loadCollection(){
 let start=0,bulk=[];
 for(;;){
  const block=await cloud(db.from('ii_materials').select('body').order('seq').range(start,start+29));
  bulk.push(...block.map(e=>e.body));if(block.length<30)break;start+=30
 }
 return bulk
}
function loadContest(x){
 // В открытой записи находятся лишь разрешённые для участников файлы.
 const mi=modNames.indexOf(x.module);
 insist(mi>=0&&kinds.includes(x.metric)&&Number.isFinite(x.goal)&&Number.isInteger(x.testSize),'Некорректная запись соревнования');
 const files={'sample_submission.csv':x.sample};
 if(x.train)files[x.publicName==='public_train.csv'?'public_train.csv':'train.csv']=x.train;if(x.test)files['test.csv']=x.test;
 const preview=parseCSV(x.train||x.test||x.sample).slice(0,5);
 return {uid:x.id,title:x.title,desc:x.text,level:[0,1,2].includes(x.level)?x.level:1,m:[mi],kind:x.metric,goal:x.goal,
  classes:Number(x.classes)||0,idCol:x.idColumn,yCol:x.targetColumn,files,preview,n:Number(x.trainSize)||0,t:x.testSize,external:true,
  icon:'trophy',base:x.code,tip:x.hint,fields:x.fields}
}
function installOpen(items){
 const prepared=items.map(x=>x.type==='contest'?loadContest(x):prepare(x));
 mount(items,prepared)
}
async function updateResults(gen=syncGeneration){
 if(!me)return;
 const [res,read]=await Promise.all([cloud(db.rpc('ii_progress')),cloud(db.from('ii_read').select('lesson_id'))]);
 if(gen!==syncGeneration)return;
 st.solved={};st.scores={};st.read={};
 for(let a of res){
  if(a.metric_name==='tests'){
   let i=tasks.findIndex(t=>'code:'+t.uid===a.task_id);
   if(i!==-1&&a.passed_any)st.solved[i]=true
  }else{
   let i=competitions.findIndex(c=>c.uid===a.task_id);
   if(i!==-1)st.scores[i]=Number(a.best)
  }
 }
 for(const r of read){let i=lessons.findIndex(x=>x.uid===r.lesson_id);if(i!==-1)st.read[i]=true}
 save()
}
function clearPrivate(){
 if(worker)worker.terminate();
 worker=null;queued=null;running=null;ready=false;pyState='Python';labText=null;labName='';outputs={};editors={};
 $('dialog').close();$('dialog').innerHTML='';$('main').innerHTML='';$('side').innerHTML='';$('head').innerHTML='';
}
async function switchUser(user,force=false){
 if(initDone&&!force&&(user?.id||null)===(me?.id||null))return;
 const gen=++syncGeneration;initDone=true;clearPrivate();
 me=user||null;isAdmin=false;loginIssue='';st=initial();
 try{Object.assign(st,JSON.parse(localStorage.getItem(userKey())||'{}'))}catch{persist=false}
 m=modules[st.last]?st.last:0;tab=0;mode='module';detail=-1;filter='all';allComp=false;
 if(me){
  $('main').innerHTML='<div class="solo"><h2>Открываю профиль…</h2></div>';
  try{
   const admin=await cloud(db.rpc('ii_admin'));
   if(gen!==syncGeneration)return;
   isAdmin=admin===true;
   try{const items=await loadCollection();if(gen!==syncGeneration)return;installOpen(items)}
   catch(e){if(gen!==syncGeneration)return;loginIssue=message(e);installOpen([])}
   try{await updateResults(gen)}catch(e){if(gen!==syncGeneration)return;loginIssue=message(e)}
  }catch(e){
   if(gen!==syncGeneration)return;
   isAdmin=false;loginIssue=message(e);installOpen([])
  }
 }else installOpen([]);
 if(gen!==syncGeneration)return;
 navigate();
 if(loginIssue)toast('Не удалось обновить профиль. Обнови данные в профиле.')
}
async function startSite(){
 if(!db){await switchUser(null);return}
 let recovery=false;
 db.auth.onAuthStateChange((event,session)=>{
  if(event==='PASSWORD_RECOVERY')recovery=true;
  if(['SIGNED_OUT','SIGNED_IN','PASSWORD_RECOVERY','USER_UPDATED'].includes(event)){
   setTimeout(async()=>{
    await switchUser(session?.user,event==='USER_UPDATED');
    if(recovery&&me){recovery=false;login('recover')}
   },0)
  }
 });
 try{
  const {session}=await cloud(db.auth.getSession());
  await switchUser(session?.user);
  if(recovery&&me){recovery=false;login('recover')}
 }catch(e){await switchUser(null);toast(message(e))}
}
async function practiceAttempt(key,r){
 if(!me||key[0]!=='t'||!r.tests?.length)return;
 const t=tasks[+key.slice(1)];
 try{await cloud(db.rpc('ii_practice',{task_id:'code:'+t.uid,task_title:t.title,ok:r.tests.filter(v=>v.ok).length,total:t.cases.length}))}
 catch(e){toast('Попытка не синхронизирована. '+message(e))}
}
async function markRead(i){
 if(!me)return;
 const record={owner_id:me.id,lesson_id:lessons[i].uid};
 try{await cloud(st.read[i]?db.from('ii_read').insert(record):db.from('ii_read').delete().match(record))}
 catch(e){if(e.code!=='23505')toast('Отметка только на этом устройстве. '+message(e))}
}
function profileSummary(){
 return `<section class="panel between wrap"><div class="row"><img src="brand.svg" width="44" alt=""><div><h3>${me?esc(me.email):'Гостевой режим'}</h3><small>${me?(isAdmin?'Администратор':'Участник'):'Войди для сохранения попыток в профиле'}</small></div></div>
 <div class="buttons">${me?button('refresh-cw','Обновить','refreshAccount()','sm')+button('log-out','Выйти','leave()','sm'):button('log-in','Войти','login()','primary sm')}</div></section>
 ${loginIssue?`<p class="err">${esc(loginIssue)}</p>`:''}`
}
async function refreshAccount(){
 if(!me)return;
 await switchUser(me,true);page('stats')
}
async function historyView(n=0){
 const el=$('myHistory');if(!el||!me)return;
 el.innerHTML='<small>Загрузка…</small>';const size=15;
 try{
  const attempts=await cloud(db.from('ii_attempts').select('title,metric,score,passed,created_at,tests_ok,tests_total').order('seq',{ascending:false}).range(n*size,n*size+size));
  el.innerHTML=attempts.length?`<div class="scroll"><table><thead><tr><th>Отправлено</th><th>Задача</th><th>Результат</th><th>Зачёт</th></tr></thead><tbody>${attempts.slice(0,size).map(a=>`<tr><td>${new Date(a.created_at).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'})}</td><td>${esc(a.title)}</td><td>${a.metric==='tests'?Number(a.tests_ok)+' / '+Number(a.tests_total)+' тестов':esc(a.metric)+' · '+fmt(a.score)}</td><td class="${a.passed?'pass':'warn'}">${a.passed?'Да':'Нет'}</td></tr>`).join('')}</tbody></table></div><div class="between first">${n?button('arrow-left','Назад','historyView('+(n-1)+')','sm'):''}<small>Страница ${n+1}</small>${attempts.length>size?button('arrow-right','Дальше','historyView('+(n+1)+')','sm'):''}</div>`:'<small>Пока нет отправленных решений.</small>'
 }catch(e){el.textContent=message(e)}
}
function payload(c,src){
 const rows=parseCSV(src),head=rows.shift()||[],ii=head.indexOf(c.idCol||'id'),ti=head.indexOf(c.yCol||'target');
 insist(head.length===2&&ii>=0&&ti>=0,'Заголовок не совпадает с шаблоном.');
 const tmp=parseCSV(c.files['sample_submission.csv']),col=tmp.shift().indexOf(c.idCol||'id');
 const ids=new Set(tmp.map(r=>r[col]));
 const p=Object.create(null);
 for(let [i,r] of rows.entries()){
  let id=r[ii],x=r[ti],v=Number(x);
  insist(r.length===2&&id&&ids.delete(id),'Неизвестный или повторный ID в строке '+(i+2));
  insist(/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(x)&&Number.isFinite(v),'Ожидается числовой прогноз в строке '+(i+2));
  if(c.kind==='ARI')insist(Number.isSafeInteger(v),'Для ARI нужны целые номера кластеров.');
  p[id]=v
 }
 insist(!ids.size,'Не хватает строк с прогнозами. Осталось '+ids.size+'.');return p
}
async function judge(i,src){
 if(!me){login();return}
 let node=$('verdict'),c=competitions[i],gen=syncGeneration;
 if(!node||node.dataset.busy)return;
 node.dataset.busy='1';node.textContent='Проверяю на сервере…';
 try{
  const {score,passed:ok}=await cloud(db.rpc('ii_submit',{contest_id:c.uid,predictions:payload(c,src)}));
  if(gen!==syncGeneration)return;
  if(st.scores[i]==null||(lower(c)?score<st.scores[i]:score>st.scores[i]))st.scores[i]=score;
  save();$('progress').innerHTML=progress();if($('best')&&detail===i)$('best').innerHTML=best(i);
  node.innerHTML=`<div class="flow"><h3 class="${ok?'pass':'warn'}">${ok?'Зачёт':'Порог пока не достигнут'}</h3><div>${esc(c.kind)} · <strong>${fmt(score)}</strong></div><small>Проверено ${c.t} строк. ${lower(c)?'Меньше':'Больше'} — лучше. Попытка в профиле.</small></div>`
 }catch(e){node.innerHTML='<div class="err">'+esc(message(e))+'</div>'}
 finally{delete node.dataset.busy;node.scrollIntoView({block:'nearest',behavior:'smooth'})}
}
