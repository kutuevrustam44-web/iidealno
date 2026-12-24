'use strict';
let communityTab=0,communityContest='',communityPage=0,awardMine=false;
const awardKinds={gold:['Золото','🥇'],silver:['Серебро','🥈'],bronze:['Бронза','🥉'],special:['Особая награда','🏆']};
const htmlError=e=>'<div class="err">'+esc(message(e))+'</div>'+(/schema cache|ii_board|ii_awards_list|ii_community_me|PGRST202/i.test(String(e?.message||e))?'<p class="subtle first">Администратор: выполни новый SQL-файл <a href="https://github.com/kutuevrustam44-web/iidealno/blob/main/supabase/02-community.sql" target="_blank" rel="noopener">02-community.sql</a> в Supabase.</p>':'');
function communityOpen(t=0,index=''){
 communityTab=t;communityContest=index===''?'':String(index);communityPage=0;awardMine=false;page('community')
}
function communityChoose(t){communityTab=t;communityPage=0;render()}
function boardFor(i){communityOpen(1,i)}
function communityCards(){
 return '<div class="cards">'+competitions.map((c,i)=>`<article class="card communityCard flow"><div class="between"><div class="cardIcon">${icon(c.icon)}</div>${level(c.level)}</div><h3>${esc(c.title)}</h3><p>${esc(c.desc)}</p><span class="tag">${esc(c.kind)} ${lower(c)?'≤':'≥'} ${fmt(c.goal)}</span><div class="buttons">${button('arrow-right','Решать','openContest('+i+')','primary sm')}${button('trophy','Лидеры','boardFor('+i+')','sm')}</div></article>`).join('')+'</div>'
}
function communityView(){
 return `<div class="communityHero"><div><div class="kicker lime">ИИдеально · соревнования</div><h1>Арена</h1><p>Решай ML-задачи, сравнивай результаты и получай достижения.</p></div><div class="arenaSymbol">${icon('trophy')}</div></div>
 <nav class="tabs communityTabs">${['Соревнования','Таблица лидеров','Достижения'].map((name,i)=>`<button class="${communityTab===i?'sel':''}" onclick="communityChoose(${i})">${icon(['trophy','chart-pie','circle-check'][i])}${name}</button>`).join('')}</nav>
 ${communityTab===0?`<div class="between wrap filter"><h2 class="smalltitle">Все соревнования · ${competitions.length}</h2>${isAdmin?button('plus','Создать соревнование','createMaterial(1)','sm'):''}</div>${communityCards()}`:!me?`<div class="panel flow"><h3>Войди в аккаунт</h3><p>Таблица лидеров и достижения доступны зарегистрированным участникам.</p><div>${button('log-in','Войти','login()','primary')}</div></div>`:communityTab===1?`<section class="flow"><div class="panel between wrap"><div><h3>Место среди участников</h3><small id="arenaNick">Загрузка ника…</small></div><div class="buttons">${button('refresh-cw','Обновить','communityLoad()','sm')}${button('user-round','Изменить ник','nickDialog()','sm')}</div></div><div class="between wrap"><label class="row"><span>Рейтинг</span><select aria-label="Выбор соревнования" onchange="communityContest=this.value;communityPage=0;render()"><option value="">Общий рейтинг</option>${competitions.map((c,i)=>`<option value="${i}" ${communityContest===String(i)?'selected':''}>${esc(c.title)}</option>`).join('')}</select></label></div><p class="subtle">${communityContest===''?'Сначала количество зачтённых соревнований, затем количество соревнований с отправками. Одинаковый результат — одинаковое место.':`Лучший результат по метрике ${esc(competitions[Number(communityContest)]?.kind||'')}. ${competitions[Number(communityContest)]&&lower(competitions[Number(communityContest)])?'Меньше — лучше.':'Больше — лучше.'} Одинаковый балл — одинаковое место.`}</p><div class="panel flow" id="arenaData"></div></section>`:`<section class="flow"><div class="between wrap"><h2 class="smalltitle">Зал достижений</h2><div class="buttons"><button class="btn sm" onclick="awardMine=!awardMine;communityPage=0;render()">${awardMine?'Все достижения':'Только мои'}</button>${isAdmin?button('plus','Выдать достижение','awardDialog()','primary sm'):''}</div></div><p class="subtle">Награды выдаются администраторами. Публично видны только ники участников.</p><div id="arenaData" class="flow"></div></section>`}`
}
function pageControls(count,change,n=communityPage){
 return `<div class="between wrap"><div>${n?button('arrow-left','Назад',change+'(-1)','sm'):''}</div><small>Страница ${n+1}</small><div>${count===50?button('arrow-right','Дальше',change+'(1)','sm'):''}</div></div>`
}
function arenaPage(delta){communityPage=Math.max(0,communityPage+delta);communityLoad()}
function awardCard(a,admin=false){
 const kind=awardKinds[a.kind]||awardKinds.special;
 return `<article class="panel awardCard"><div class="awardIcon ${esc(a.kind)}" aria-label="${kind[0]}">${kind[1]}</div><div class="grow"><small>${kind[0]} · ${new Date(a.awarded_at).toLocaleDateString('ru-RU')}</small><h3>${esc(a.title)}</h3>${a.description?`<p>${esc(a.description)}</p>`:''}<span class="subtle">${esc(a.nickname)}${a.is_me?' · Ты':''}</span></div>${admin?button('trash-2','Отозвать','revokeAward('+Number(a.award_id)+')','sm'):''}</article>`
}
async function communityLoad(){
 if(!me||!communityTab)return;
 const el=$('arenaData'),nick=$('arenaNick'),gen=syncGeneration,t=communityTab,index=communityContest,n=communityPage,own=awardMine;
 if(!el)return;
 const current=()=>gen===syncGeneration&&$('arenaData')===el&&communityTab===t&&communityContest===index&&communityPage===n&&awardMine===own;
 el.innerHTML='<small class="subtle">Загрузка…</small>';
 if(nick)cloud(db.rpc('ii_community_me')).then(s=>{if($('arenaNick')===nick&&gen===syncGeneration)nick.textContent='Твой ник: '+s}).catch(()=>{if($('arenaNick')===nick)nick.textContent='Ник пока недоступен'});
 try{
  if(t===1){
   const c=index===''?null:competitions[Number(index)];if(index!==''&&!c)throw Error('Соревнование недоступно');
   const data=await cloud(db.rpc('ii_board',{contest_id:c?.uid??null,page_offset:n*50}));
   if(!current())return;
   el.innerHTML=(data.length?`<div class="scroll"><table class="leaderboard"><thead><tr><th>Место</th><th>Участник</th><th>${c?esc(c.kind):'Зачтено'}</th><th>${c?'Попытки':'Участвовал'}</th><th>Награды</th></tr></thead><tbody>${data.map(a=>`<tr class="${a.is_me?'myRank':''}"><td><span class="rank rank${Number(a.place)}">${Number(a.place)}</span></td><td><strong>${esc(a.nickname)}</strong>${a.is_me?' <span class="tag">Ты</span>':''}</td><td><b>${c?fmt(a.best_score):Number(a.passed_count)}</b></td><td>${Number(c?a.attempt_count:a.played_count)}</td><td>${Number(a.award_count)}</td></tr>`).join('')}</tbody></table></div>`:'<div class="panel">Пока нет результатов. Отправь первое решение!</div>')+pageControls(data.length,'arenaPage',n);
  }else{
   const data=await cloud(db.rpc('ii_awards_list',{own_only:own,page_offset:n*50}));
   if(!current())return;
   el.innerHTML=(data.length?data.map(a=>awardCard(a,isAdmin)).join(''):'<div class="panel">Пока нет достижений.</div>')+pageControls(data.length,'arenaPage',n)
  }
 }catch(e){if(current())el.innerHTML=htmlError(e)}
}
function nickDialog(){
 if(!me)return;
 popup('Ник в таблице лидеров',`<form class="compose flow" onsubmit="saveNick(event)"><p>Другие участники видят ник, а не адрес почты. Оставь поле пустым, чтобы вернуть анонимный ник.</p><label>Ник<input id="nicknameInput" maxlength="32" autocomplete="off" placeholder="Например, DataFox"></label><div id="communityFormError" role="status"></div><button class="btn primary" type="submit">Сохранить</button></form>`)
}
async function saveNick(e){
 e.preventDefault();const node=$('communityFormError'),gen=syncGeneration;const form=e.currentTarget,submit=form.querySelector('button[type=submit]');submit.disabled=true;
 try{await cloud(db.rpc('ii_set_nickname',{name_value:$('nicknameInput').value}));if(gen===syncGeneration){$('dialog').close();toast('Ник сохранён');if(mode==='community')communityLoad();else if(mode==='stats')profileAwards()}}
 catch(err){if($('communityFormError')===node)node.innerHTML=htmlError(err)}finally{submit.disabled=false}
}
function awardDialog(){
 if(!isAdmin)return;
 popup('Выдать достижение',`<form class="compose flow" onsubmit="giveAward(event)"><label>Email участника<input id="awardEmail" type="email" required maxlength="254" autocomplete="off" placeholder="email участника"></label><label>Название<input id="awardTitle" maxlength="80" required placeholder="Например, Победитель CV-тура"></label><label>Описание<textarea id="awardDescription" rows="3" maxlength="500" placeholder="За что выдана награда"></textarea></label><label>Тип награды<select id="awardKind">${Object.entries(awardKinds).map(([k,a])=>`<option value="${k}">${a.join(' ')}</option>`).join('')}</select></label><p class="subtle">Награда появится в профиле участника и зале достижений. Email не публикуется.</p><div id="communityFormError" role="status"></div><button class="btn primary" type="submit">Выдать награду</button></form>`)
}
async function giveAward(e){
 e.preventDefault();if(!isAdmin)return;const node=$('communityFormError'),gen=syncGeneration,submit=e.currentTarget.querySelector('button[type=submit]');submit.disabled=true;
 try{await cloud(db.rpc('ii_award_grant',{recipient_email:$('awardEmail').value,award_title:$('awardTitle').value,award_description:$('awardDescription').value,award_kind:$('awardKind').value}));if(gen===syncGeneration){$('dialog').close();toast('Достижение выдано');communityOpen(2)}}
 catch(err){if($('communityFormError')===node)node.innerHTML=htmlError(err)}finally{submit.disabled=false}
}
async function revokeAward(id){
 if(!isAdmin||!confirm('Отозвать это достижение?'))return;
 try{await cloud(db.rpc('ii_award_revoke',{award_id:id}));toast('Награда отозвана');communityLoad()}catch(e){toast(message(e))}
}
async function profileAwards(n=0){
 const el=$('profileAwards'),gen=syncGeneration;if(!me||!el)return;el.innerHTML='<small>Загрузка достижений…</small>';
 try{
  const [name,data]=await Promise.all([cloud(db.rpc('ii_community_me')),cloud(db.rpc('ii_awards_list',{own_only:true,page_offset:n*50}))]);
  if($('profileAwards')!==el||gen!==syncGeneration)return;
  el.innerHTML=`<div class="panel between wrap"><div><h3>${esc(name)}</h3><small>Ник для рейтинга</small></div>${button('user-round','Изменить ник','nickDialog()','sm')}</div>`+(data.length?data.map(a=>awardCard(a)).join(''):'<div class="panel subtle">Пока нет достижений.</div>')+`<div class="buttons">${n?button('arrow-left','Назад','profileAwards('+(n-1)+')','sm'):''}${data.length===50?button('arrow-right','Дальше','profileAwards('+(n+1)+')','sm'):''}${button('trophy','К рейтингу','communityOpen(1)','sm')}</div>`
 }catch(e){if($('profileAwards')===el)el.innerHTML=htmlError(e)}
}
