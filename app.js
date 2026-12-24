const $=id=>document.getElementById(id),esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;"),rich=s=>esc(s).replace(/`([^`]+)`/g,'<code>$1</code>'),prose=s=>s.split('\n\n').map(t=>'<p>'+rich(t)+'</p>').join('');
const modules=['Pandas и таблицы','Визуализация и EDA','Математика для ML','PyTorch и DL','Computer Vision','NLP и тексты','Теория вероятностей'],micons=['table-2','chart-no-axes-combined','sigma','network','scan','message-square-text','dice-5'],tabs=['Теория и гайды','Практика кода','Соревновательные таски'],levels=['Базовая','Средняя','Сложная'];
const icon=k=>'<svg class="i" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+icons[k]+'</svg>',ib=(k,title,call,cl='')=>`<button class="ib ${cl}" title="${title}" aria-label="${title}" onclick="${call}">${icon(k)}</button>`,button=(k,t,call,cls='')=>`<button class="btn ${cls}" onclick="${call}">${k?icon(k):''}${t}</button>`,pad=i=>String(i).padStart(2,'0'),plural=(n,a,b,c)=>n+' '+(n%100>=11&&n%100<=14?c:n%10===1?a:n%10>=2&&n%10<=4?b:c);
const allIdx=(list,m)=>list.map((x,i)=>(Array.isArray(x.m)?x.m.includes(m):x.m===m)?i:-1).filter(i=>i>=0),ls=m=>allIdx(lessons,m).sort((a,b)=>(lessons[a].order??10000+a)-(lessons[b].order??10000+b)),ts=m=>allIdx(tasks,m),cs=m=>allIdx(competitions,m);
const initial=()=>({read:{},solved:{},book:{},draft:{},scores:{},quiz:{},lesson:{},last:0});
let st=initial(),persist=true;
function save(){try{localStorage.setItem(userKey(),JSON.stringify(st))}catch{if(persist)toast('Хранилище недоступно. Сохрани прогресс на другом устройстве.');persist=false}}
let m=st.last,tab=0,mode='module',detail=-1,filter='all',allComp=false,editors={},outputs={},toastTimer,worker,pyState='Python',ready=false,running=null,queued=null;
const fmt=v=>v==null?'—':Number(v).toLocaleString('ru-RU',{maximumFractionDigits:5}),win=i=>st.scores[i]!=null&&pass(competitions[i],st.scores[i]),numSolved=()=>tasks.filter((t,i)=>st.solved[i]).length,numRead=()=>lessons.filter((t,i)=>st.read[i]).length,numWin=()=>competitions.filter((c,i)=>win(i)).length;
function toast(message){$('toast').textContent=message;$('toast').className='visible';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').className='',3000)}
function download(name,data){
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([data],{type:name.endsWith('csv')?'text/csv;charset=utf-8':'application/octet-stream'}));
 a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000)
}
function popup(t,s){$('dialog').innerHTML=`<div class="between"><h3>${t}</h3>${ib('x','Закрыть',"$('dialog').close()")}</div>${s}`;$('dialog').showModal()}
$('dialog').addEventListener('close',()=>{if(!$('dialog').open)$('authForm')?.reset()});
$('dialog').onclick=e=>{if(!e.detail)return;let r=$('dialog').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('dialog').close()};
function toggleSide(){document.body.classList.toggle(matchMedia('(max-width:1030px)').matches?'open':'hiddenSide')}
function progress(){
 const total=lessons.length+tasks.length+competitions.length,done=numSolved()+numRead()+numWin(),pct=Math.round(done/total*100);
 return `<button class="progress" onclick="page('stats')"><div class="between">Мой прогресс<span class="lime">${pct}%</span></div><div class="track"><b style="width:${pct}%"></b></div><small>${done} из ${total} пройдено</small></button>`
}
function sidebar(){
 $('side').innerHTML=`<button class="logo" onclick="openM(0)" aria-label="ИИдеально"><img src="brand.svg" alt="" width="34"><span><span>ИИ</span>деально</span></button>
 <div class="sideTitle">Модули курса</div>${modules.map((x,i)=>`<button class="nav ${mode==='module'&&i===m?'sel':''}" onclick="openM(${i})">${icon(micons[i])}${x}</button>`).join('')}
 <div class="div"></div><div class="sideTitle">Инструменты</div>${[['community','trophy','Арена соревнований'],...(isAdmin?[['materials','shield','Администрирование']]:[]),['lab','square-terminal','Песочница'],['book','bookmark','Закладки'],['stats','chart-pie','Мой профиль']].map(([k,ic,t])=>`<button class="nav ${mode===k?'sel':''}" onclick="page('${k}')">${icon(ic)}${t}</button>`).join('')}
 <div class="bottom" id="progress">${progress()}</div>`;
 $('head').innerHTML=`<div class="crumb">${ib('panel-left','Меню','toggleSide()')}<span class="optional subtle">Тренажёр</span><span class="optional sep">/</span><span>${mode==='module'?'Модуль '+pad(m+1):({community:'Арена',materials:'Администрирование',stats:'Профиль',lab:'Песочница',book:'Закладки'})[mode]}</span></div><button class="search" onclick="search()">${icon('search')}<span>Поиск</span><kbd>Ctrl K</kbd></button><button id="engine" class="engine" onclick="help()"></button>${ib('circle-help','Как пользоваться','help()')}${profileControl()}`;
 statusUI()
}
function help(){
 popup('Как пользоваться',`<div class="flow"><p>Выбери урок и запусти пример. Меняй код прямо в блоке. Для запуска также подойдёт Ctrl + Enter. Каждый запуск получает чистое пространство переменных. Доступны <code>pd</code> и <code>np</code>. Рисунки Matplotlib появятся под кодом.</p><p>«Проверить» вызывает функцию solve на открытом примере и скрытых данных. Сравнение чисел допускает малую погрешность. Тесты практики выполняются в браузере. Вход в профиль сохраняет историю будущих отправок. Баллы за соревнования вычисляет Supabase.</p><p>В соревнованиях скачай CSV или обучи модель здесь. Запиши результат в submission.csv, затем отправь кнопкой под выводом. История лучших баллов доступна в профиле.</p><p>Pyodide 0.27.7, NumPy, Pandas, scikit-learn, SciPy, Pillow, Matplotlib, Seaborn и CodeMirror загружаются с этого сайта. При первом запуске тяжёлой библиотеки подожди несколько секунд. Для PyTorch и Transformers скачай отдельный пример из урока и запусти в обычном Python.</p><p>Запускай только понятный тебе код. Гостевой прогресс, закладки и черновики хранятся в этом браузере. Уроки, баллы, практика и история аккаунта сохраняются в базе.</p>${button('rotate-ccw','Перезапустить Python',"$('dialog').close();stopRun()")}</div>`)
}
function navigate(){document.body.classList.remove('open');$('dialog').close();render();window.scrollTo(0,0)}
function openM(i,t=0,d=-1){m=i;st.last=i;tab=t;detail=d;mode='module';filter='all';allComp=false;save();navigate()}
function page(p){if(p==='materials'&&!isAdmin)return;mode=p;importNotice='';navigate()}
function lessonAt(i){st.lesson[lessons[i].m]=i;openM(lessons[i].m)}
function jump(i){st.lesson[m]=i;save();render();if(innerWidth<=805||scrollY>220)$('bodyMain').scrollIntoView({block:'start'})}
function nextTask(i){
 const indexes=ts(tasks[i].m),a=indexes.indexOf(i);
 if(a+1<indexes.length)return indexes[a+1];
 return tasks[i].m+1<modules.length?ts(tasks[i].m+1)[0]:null
}
function openTask(i){openM(tasks[i].m,1,i)}
function openContest(i){openM(competitions[i].m.includes(m)?m:competitions[i].m[0],2,i)}
function bookBtn(k){return ib('bookmark',st.book[k]?'Убрать из закладок':'В закладки',`mark('${k}',this)`,st.book[k]?'on':'')}
function mark(k,b){st.book[k]=!st.book[k];save();b.classList.toggle('on',st.book[k]);b.title=st.book[k]?'Убрать из закладок':'В закладки';b.setAttribute('aria-label',b.title);toast(st.book[k]?'Добавлено в закладки':'Закладка удалена')}
function hero(){
 return `<div class="hero"><div class="kicker">Модуль ${pad(m+1)} из ${pad(modules.length)}</div><h1>${modules[m]}</h1><div class="meta"><span>${icon('book-open')}${plural(ls(m).length,'урок','урока','уроков')}</span><span>${icon('code-xml')}${plural(ts(m).length,'задача','задачи','задач')}</span><span>${icon('trophy')}${plural(cs(m).length,'соревнование','соревнования','соревнований')}</span></div>${$('art').innerHTML}</div>`
}
function render(){
 editors={};sidebar();
 const menu=`<nav class="tabs">${tabs.map((t,i)=>`<button class="${i===tab?'sel':''}" onclick="openM(m,${i})">${icon(['book-open','code-xml','trophy'][i])}${t}</button>`).join('')}${isAdmin?`<button class="quickAdd" onclick="createMaterial(${[2,0,1][tab]})" title="Добавить в модуль" aria-label="Добавить в модуль">${icon('plus')}<span>Добавить</span></button>`:''}</nav>`
 $('main').innerHTML=mode==='module'?((tab===0||detail<0?hero():'')+menu+`<div id="bodyMain">${tab===0?theory():tab===1?(detail<0?practiceList():practice(detail)):(detail<0?contestList():contest(detail))}</div>`):mode==='community'?communityView():mode==='materials'?manager():mode==='lab'?lab():mode==='stats'?statistics():bookmarks();
 if(mode==='stats'&&me){historyView();profileAwards()}
 if(mode==='community')communityLoad();
 if($('demo'))demo(0);if($('slider'))displayTool(st.lesson[m]??ls(m)[0]);
 if($('cvThumb'))drawImages();if($('shapeThumb'))shapePreview(competitions[detail]);
 for(let [k,obj] of Object.entries(editors))setupEditor(k,obj);
 if(innerWidth<620&&document.querySelector('.tabs .sel'))document.querySelector('.tabs').scrollLeft=Math.max(0,document.querySelector('.tabs .sel').offsetLeft-34);
 statusUI()
}
function demo(view){
 const a=[[10,'Анна',82,'A'],[20,'Марк',95,'B'],[30,'Лиза',78,'A'],[40,'Иван',91,'B']];
 $('demo').innerHTML=`<div class="demohead"><span class="row mono">${icon('table-2')}df</span><div class="segments">${['Таблица','loc','iloc'].map((t,j)=>`<button class="${j===view?'sel':''}" onclick="demo(${j})">${t}</button>`).join('')}</div></div><div class="scroll"><table><thead><tr><th class="idx">index</th><th>name</th><th>score</th><th>team</th></tr></thead><tbody>${a.map((row,i)=>'<tr>'+row.map((v,j)=>`<td class="${!j?'idx':view&&(i===1||i===2)&&j<3?'highlight':''}">${v}</td>`).join('')+'</tr>').join('')}</tbody></table></div><div class="demobot">${view?'<code>'+['','df.loc[20:30, ["name", "score"]]','df.iloc[1:3, :2]'][view]+'</code>':'Выбери loc или iloc, чтобы увидеть срез таблицы.'}</div>`
}
const tip=s=>`<div class="tip">${icon('lightbulb')}<div>${rich(s)}</div></div>`;
function quiz(i){
 const l=lessons[i],v=st.quiz[i];
 return `<div class="kicker lime">Самопроверка</div><h3>${esc(l.q[0])}</h3>${l.q.slice(1).map((a,j)=>`<button class="choice ${v===j?(v===l.a?'good':'bad'):''}" onclick="answer(${i},${j})">${icon(v===j?(v===l.a?'circle-check':'circle-x'):'circle')}${esc(a)}</button>`).join('')}${v!=null?`<p>${v===l.a?'<strong class="lime">Верно. </strong>'+rich(l.why):'Попробуй ещё раз. Сверь ответ с примером выше.'}</p>`:''}`
}
function answer(i,j){st.quiz[i]=j;save();$('quiz').innerHTML=quiz(i)}
function done(i){st.read[i]=!st.read[i];save();markRead(i);$('progress').innerHTML=progress();$('finish').innerHTML=finish(i);$('n'+i).innerHTML=st.read[i]?icon('check'):ls(m).indexOf(i)+1;$('ocount').textContent=ls(m).filter(j=>st.read[j]).length+' / '+ls(m).length;toast(st.read[i]?'Урок пройден':'Отметка снята')}
function finish(i){return button(st.read[i]?'circle-check':'check',st.read[i]?'Пройдено':'Отметить пройденным','done('+i+')',st.read[i]?'':'primary')}
function theory(){
 let ids=ls(m),i=st.lesson[m]??ids[0],l=lessons[i],num=ids.indexOf(i)+1,linked=ts(m).filter(t=>tasks[t].l===i&&(!tasks[t].external||tasks[t].lessonId===l.uid&&l.uid)),dep=l.m===5?'torch transformers':l.m===4?'torch torchvision':l.uid==='torch-foundation-checkpoint'?'torch pandas':'torch';
 return `<div class="split"><article class="lesson"><div class="titlemeta"><span class="tag">Урок ${pad(num)}</span><span class="row">${icon('clock-3')}${Math.max(3,Math.round((l.detail.length+l.code.length+l.extra.length)/230))} мин</span>${bookBtn('l'+i)}</div>
 <h2>${esc(l.title)}</h2>${prose(l.lead)}${i===0?'<div class="demo" id="demo"></div>':''}
 ${widget(i)}<section>${prose(l.detail)}</section>
 ${l.code?(l.m===3?'<section><h3>Пример в браузере</h3><p>Математическая демонстрация на Python/NumPy. Настоящий PyTorch — в скрипте ниже.</p></section>':'')+editor('l'+i,l.code,'example.py'):''}
 ${l.extra?`<section class="flow"><h3>Локальный пример на PyTorch</h3><p>Запусти в обычном Python после установки <code>pip install ${dep}${i===37?' albumentations':''}</code>. ${[29,33,38].includes(i)?'Для загрузки весов в первый раз понадобится интернет.':''}</p><details ${l.m===3?'open':''}><summary>Посмотреть скрипт</summary><pre>${esc(l.extra)}</pre></details>${button('download','Скачать .py',`download('example_${i+1}.py',lessons[${i}].extra)`)}</section>`:''}
 ${l.note?tip(l.note):''}
 ${l.q?`<section class="quiz panel" id="quiz">${quiz(i)}</section>`:''}
 ${linked.length?`<section class="flow"><h3>Практика по теме</h3><div class="list">${linked.map(taskItem).join('')}</div></section>`:`<section>${m===3?button('code-xml','К практике модуля','openM(3,1)'):button('trophy','К соревнованию','openContest('+cs(m)[0]+')')}</section>`}
 <section class="between end wrap"><span id="finish">${finish(i)}</span>${button('arrow-right',num<ids.length?'Следующий урок':m<modules.length-1?'Следующий модуль':'К профилю',num<ids.length?'jump('+ids[num]+')':m<modules.length-1?'openM('+(m+1)+')':"page('stats')")}</section></article>
 <aside class="outline"><button class="outTitle between" style="width:100%" onclick="if(innerWidth<=805)this.parentElement.classList.toggle('expanded');else this.parentElement.querySelector('.sel').scrollIntoView({block:'center',behavior:'smooth'})">Уроки модуля <span class="row"><span id="ocount">${ids.filter(j=>st.read[j]).length} / ${ids.length}</span><b class="mobileArrow">${icon('chevron-down')}</b></span></button>${ids.map((j,a)=>`<button class="step ${i===j?'sel':''}" onclick="jump(${j})"><span class="num ${st.read[j]?'done':''}" id="n${j}">${st.read[j]?icon('check'):a+1}</span>${esc(lessons[j].title)}${i===j?icon('chevron-right'):''}</button>`).join('')}</aside></div>`
}
function level(i){return `<span class="level l${i}">${levels[i]}</span>`}
function taskItem(i){
 const t=tasks[i];return `<button class="item" onclick="openTask(${i})"><span class="num">${st.solved[i]?'<span class="lime">'+icon('circle-check')+'</span>':pad(ts(t.m).indexOf(i)+1)}</span><div class="grow">${esc(t.title)}<small>${t.external?'От преподавателя':esc(lessons[t.l].title)}</small></div>${level(t.level)}${icon('chevron-right')}</button>`
}
function practiceList(){
 const ids=ts(m),shown=ids.filter(i=>filter==='all'||filter==='own'&&tasks[i].external||filter==='new'&&!st.solved[i]||filter===String(tasks[i].level));
 return `<div class="filter between"><h2 class="smalltitle">Задачи модуля <small> &nbsp;${ids.filter(i=>st.solved[i]).length} / ${ids.length}</small></h2><select aria-label="Фильтр задач" onchange="filter=this.value;render()">${[['all','Все задачи'],['new','Нерешённые'],['own','От преподавателя'],...levels.map((l,i)=>[String(i),l])].map(([v,t])=>`<option value="${v}" ${v===filter?'selected':''}>${t}</option>`).join('')}</select></div><div class="list">${shown.map(taskItem).join('')||'<div class="panel">Нет задач с таким фильтром.</div>'}</div>`
}
function practice(i){
 let t=tasks[i],k='t'+i;
 return `<div class="practice"><div class="titlemeta"><button class="ghost" onclick="detail=-1;navigate()">${icon('arrow-left')}Все задачи</button>${level(t.level)}<span class="tinyHide">${plural(t.cases.length,'тест','теста','тестов')}</span>${bookBtn(k)}</div>
 <div class="practicegrid"><div class="flow"><h2>${esc(t.title)}</h2><p>${rich(t.desc)}</p><p>Верни ответ из <code>solve</code>. Имя функции и аргументы оставь как в шаблоне.</p>
 <div class="exbox"><div class="kicker">Входные данные</div><pre class="example">${esc(t.sample[0])}</pre>${t.external?`<span class="protected">${icon('lock-keyhole')}Ответы скрыты</span>${t.data?button('download','data.csv',`download('data.csv',tasks[${i}].data)`,'sm'):''}`:`<div class="kicker">Ожидаемый результат</div><pre class="example">${esc(t.sample[1])}</pre>`}</div>
 ${t.hint?`<details><summary>Подсказка</summary><p>${rich(t.hint)}</p></details>`:''}
 
 <div class="buttons">${button('book-open','К уроку','lessonAt('+t.l+')','sm')}${nextTask(i)!=null?button('arrow-right','Следующая задача','openTask('+nextTask(i)+')','sm'):''}</div></div>
 ${editor(k,t.start,'solution.py')}</div></div>`
}
function contestList(){
 const ids=allComp?competitions.map((_,j)=>j):cs(m);
 return `<div class="between filter"><h2 class="smalltitle">${allComp?'Все соревнования':'Соревнования модуля'}</h2>${button('list-filter',allComp?'В этом модуле':'Все соревнования ('+competitions.length+')','allComp=!allComp;render()','sm')}</div><div class="cards">${ids.map(i=>{
 let c=competitions[i];
 return `<button class="card" onclick="openContest(${i})"><div class="between"><div class="cardIcon">${icon(c.icon)}</div>${level(c.level)}</div><h3>${esc(c.title)}</h3><p>${esc(c.desc)}</p><div class="between foot"><span class="tag">${c.kind} ${lower(c)?'≤':'≥'} ${fmt(c.goal)}</span><span class="row ${win(i)?'lime':'subtle'}">${win(i)?'Зачёт':'Открыть'} ${icon(win(i)?'circle-check':'arrow-right')}</span></div></button>`
 }).join('')}</div><p class="first subtle">Запусти стартовый код в браузере. Для проверки CSV и сохранения балла войди в профиль.</p>`
}
function contest(i){
 const c=competitions[i],k='c'+i;
 return `<div class="practice"><div class="titlemeta"><button class="ghost" onclick="detail=-1;navigate()">${icon('arrow-left')}Соревнования</button>${level(c.level)}${bookBtn(k)}${button('trophy','Таблица лидеров','boardFor('+i+')','sm')}</div>
 <div class="contestgrid"><div class="flow"><h2>${esc(c.title)}</h2><p>${esc(c.desc)}</p><h3>Данные</h3><p>${esc(c.fields)}</p>
 <div class="buttons">${Object.keys(c.files).map(n=>button('download',n,`download('${n}',competitions[${i}].files['${n}'])`,'sm')).join('')}</div>
 ${c.uid==='shapes-post-v1'?'<div class="row wrap" id="shapeThumb"></div>':c.uid==='system-5'?`<div class="row wrap" id="cvThumb"></div>${button('file-code-2','Генератор PNG и CSV', "download('generate_cv.py',cvScript)")}<p class="subtle">Для скрипта требуется Pillow. В браузере данные уже готовы.</p>`:`<div class="demo scroll"><table>${c.preview.map((r,j)=>'<tr>'+r.map(v=>j?'<td>'+esc(v)+'</td>':'<th>'+esc(v)+'</th>').join('')+'</tr>').join('')}</table></div>`}
 ${c.external?`<div class="protected">${icon('lock-keyhole')}Эталон хранится на сервере</div>`:''}<h3>${c.external?'Стартовый код':'Бейзлайн'}</h3><p>Файлы уже доступны в рабочей папке Python. Запусти пример, проверь результат, затем измени модель и сравни баллы.</p>
 ${editor(k,c.base,'baseline.py')}${tip(c.tip)}
 <details><summary>Как считается ${c.kind}</summary><p>${({'ARI':'Сравниваем пары объектов, которые оказались в одной группе или в разных группах, с поправкой на случайные совпадения. Порядок номеров не важен. 1 означает полное совпадение разбиений.', 'ROC-AUC':'Сравниваем все пары из положительного и отрицательного объектов. Правильный порядок даёт 1, ничья даёт 0.5. Делим сумму на число пар.',Accuracy:'Число верных меток делим на число примеров.','F1-macro':'Для каждого класса считаем 2TP / (2TP + FP + FN), затем берём среднее по классам с равными весами.',MAE:'Берём модуль каждой разности между прогнозом и ответом. Считаем среднее значение по тестовой выборке.',RMSE:'Возводим отклонения прогнозов от ответов в квадрат. Берём квадратный корень из среднего значения этих квадратов.'})[c.kind]}</p></details></div>
 <aside class="panel flow"><div class="between"><h3>Проверка CSV</h3>${icon('trophy')}</div><div class="between"><small>Train · ${c.n}</small><small>Test · ${c.t}</small></div><div class="score">${c.kind} ${lower(c)?'≤':'≥'} ${fmt(c.goal)}</div><div id="best" class="subtle">${best(i)}</div><p style="font-size:13px">Нужны столбцы <code>${esc(c.idCol||'id')}</code> и <code>${esc(c.yCol||'target')}</code>. По одному прогнозу на каждый тестовый ID. ${c.classes?'Метка от 0 до '+(c.classes-1)+'.':c.kind==='ROC-AUC'?'Вероятность от 0 до 1.':c.kind==='ARI'?'Целый номер кластера.':'Вещественное число.'}</p>
 ${!me?button('log-in','Войти для отправки','login()','primary'):''}<button class="drop" onclick="$('csvfile').click()" ondragover="event.preventDefault();this.classList.add('drag')" ondragleave="this.classList.remove('drag')" ondrop="event.preventDefault();this.classList.remove('drag');fileGrade(${i},event.dataTransfer.files[0])">${icon('cloud-upload')}Загрузить CSV<small>или перетащи файл сюда</small></button>
 <input id="csvfile" hidden type="file" accept=".csv,text/csv" onchange="fileGrade(${i},this.files[0]);this.value=''"><div id="verdict" aria-live="polite"></div></aside></div></div>`
}
function shapePreview(c){
 const labels=['Рамка','Крест','Диск','Квадрат'],rows=parseCSV(c.files['public_train.csv']||'').slice(1);
 for(let i=0;i<4;i++){
  const row=rows.find(r=>r.length===402&&+r[401]===i);
  if(!row)continue;
  const canvas=document.createElement('canvas'),box=document.createElement('div'),lab=document.createElement('small');
  canvas.width=canvas.height=20;canvas.className='thumb';canvas.title=labels[i];
  const ctx=canvas.getContext('2d');
  row.slice(1,401).forEach((v,j)=>{const a=Math.max(0,Math.min(255,+v));ctx.fillStyle='rgb('+a+','+a+','+a+')';ctx.fillRect(j%20,Math.floor(j/20),1,1)});
  lab.textContent=i+' · '+labels[i];lab.style.display='block';box.append(canvas,lab);$('shapeThumb').append(box)
 }
}
function drawImages(){
 const c=competitions[4];
 for(let k=0;k<3;k++){
 const row=c.files['train.csv'].trim().split('\n').slice(1).map(r=>r.split(',').map(Number)).find(r=>r[257]===k);
 const can=document.createElement('canvas');can.width=can.height=16;can.className='thumb';can.title='Класс '+k;
 const ctx=can.getContext('2d');row.slice(1,257).forEach((v,j)=>{ctx.fillStyle='rgb('+[v,v,v].join(',')+')';ctx.fillRect(j%16,Math.floor(j/16),1,1)});
 const el=document.createElement('div');el.append(can);el.insertAdjacentHTML('beforeend','<small style="display:block">Класс '+k+'</small>');$('cvThumb').append(el)
 }
}
function best(i){return 'Лучший результат · '+fmt(st.scores[i])+(win(i)?' <b class="lime">Зачёт</b>':'')}
async function fileGrade(i,file){
 if(!file)return;
 const node=$('verdict');
 try{
  if(!/\.csv$/i.test(file.name))throw Error('Выбери файл с расширением .csv');
  if(file.size>limit)throw Error('Файл больше 64 МиБ. Проверь число строк и столбцов.');
  const input=await file.text();if($('verdict')===node)judge(i,input)
 }catch(e){node.textContent=e.message}
}
function lab(){
 const code=`import numpy as np
import pandas as pd
import matplotlib.pyplot as plt

rng = np.random.default_rng(42)
df = pd.DataFrame({"попытки": np.arange(1,31)})
df["балл"] = 20 + 2 * df["попытки"] + rng.normal(0,7,len(df))
print(df.describe().round(1))
plt.scatter(df["попытки"], df["балл"], color="#408454")
plt.xlabel("Число попыток")
plt.ylabel("Балл")
plt.show()`;
 return `<div class="solo"><h1>Песочница</h1><p>Пиши и запускай Python. В каждом запуске доступен твой загруженный CSV под именем <code>data.csv</code>. Данные остаются в памяти вкладки.</p></div><div class="flow"><div class="buttons">${button('file-up','Открыть CSV',"$('sandboxFile').click()")}<input type="file" accept=".csv,text/csv" hidden id="sandboxFile" onchange="loadLab(this.files[0])"><span id="labinfo" class="subtle">${esc(labName||'Файл не выбран')}</span></div>${editor('lab',code,'sandbox.py')}${tip('Импорты pandas, numpy, matplotlib, seaborn, scipy, sklearn и PIL работают без интернета. Ctrl + Enter запускает код. Если цикл завис, нажми «Остановить».')}</div>`
}
let labText=null,labName='';
async function loadLab(file){
 if(!file)return;
 if(file.size>20e6){toast('Выбери CSV до 20 МБ');return}
 labText=await file.text();labName=file.name;
 if($('labinfo')){$('labinfo').textContent=labName;let cm=editors.lab.cm;let src=cm.getValue()===editors.lab.code?'':cm.getValue();cm.setValue('import pandas as pd\ndf = pd.read_csv("data.csv")\nprint(df.head())\n\n'+src.replace(/^import pandas as pd\ndf = pd.read_csv\("data.csv"\)\nprint\(df.head\(\)\)\n\n/,''));cm.focus()}
}
function catalog(){
 return [...lessons.map((l,i)=>({k:'l'+i,t:l.title,a:`lessonAt(${i})`,d:modules[l.m]+' · Урок',s:l.detail+' '+l.lead+' '+l.code+' '+l.extra})),...tasks.map((t,i)=>({k:'t'+i,t:t.title,d:modules[t.m]+' · Задача',s:t.desc+' '+lessons[t.l].title,a:`openTask(${i})`})),...competitions.map((c,i)=>({k:'c'+i,t:c.title,d:'Соревнование · '+c.kind,s:c.fields+' '+c.desc,a:`openContest(${i})`}))];
}
function catalogRow(o){return `<button class="item" onclick="${o.a}">${icon(({l:'book-open',t:'code-xml',c:'trophy'})[o.k[0]])}<div class="grow">${esc(o.t)}<small>${o.d}</small></div>${icon('chevron-right')}</button>`}
function bookmarks(){return `<div class="solo"><h1>Закладки</h1><p>Сохранённые уроки, задачи и соревнования.</p></div><div class="list">${catalog().filter(o=>st.book[o.k]).map(catalogRow).join('')||'<div class="panel">Нажми на значок закладки в нужном уроке или задаче.</div>'}</div>`}
function search(){popup('Поиск по тренажёру','<input id="find" placeholder="Например, groupby или ROC-AUC" oninput="findItems(this.value)"><div id="found"></div>');findItems('');$('find').focus()}
function findItems(q){
 q=q.toLowerCase().trim();
 let matches=catalog().filter(o=>(o.t+' '+o.s+' '+o.d).toLowerCase().includes(q)).sort((a,b)=>+b.t.toLowerCase().includes(q)- +a.t.toLowerCase().includes(q));
 $('found').innerHTML=matches.map(catalogRow).join('')||'<p>Совпадений нет. Попробуй другое слово.</p>'
}
function statistics(){
 return `<div class="solo"><h1>Мой профиль</h1><p>Прогресс по курсу и лучшие результаты на тестовых данных.</p></div><div class="flow">
 ${profileSummary()}<div class="stats">${[['Пройдено уроков',numRead(),lessons.length],['Решено задач',numSolved(),tasks.length],['Зачтено соревнований',numWin(),competitions.length]].map(([t,n,a])=>`<div class="panel"><small>${t}</small><strong>${n} / ${a}</strong><div class="track"><b style="width:${100*n/a}%"></b></div></div>`).join('')}</div>
 <h3>Модули</h3><div class="list">${modules.map((t,i)=>`<button class="item" onclick="openM(${i})">${icon(micons[i])}<div class="grow">${t}<small>Уроки · ${ls(i).filter(j=>st.read[j]).length}/${ls(i).length} &nbsp; Задачи · ${ts(i).filter(j=>st.solved[j]).length}/${ts(i).length}</small></div>${icon('chevron-right')}</button>`).join('')}</div>
 <h3>Соревнования</h3><div class="list">${competitions.map((c,i)=>`<button class="item" onclick="openContest(${i})">${icon('trophy')}<div class="grow">${esc(c.title)}<small>${c.kind} ${lower(c)?'≤':'≥'} ${fmt(c.goal)}</small></div><strong class="${win(i)?'lime':''}">${fmt(st.scores[i])}</strong>${icon('chevron-right')}</button>`).join('')}</div>
 <h3>Решённые задачи</h3><div class="list">${tasks.map((t,i)=>st.solved[i]?taskItem(i):'').join('')||'<div class="panel subtle">Пока нет решённых задач.</div>'}</div>
 ${me?'<h3>Мои достижения</h3><div id="profileAwards" class="flow"></div><h3>История отправок</h3><div class="panel" id="myHistory"></div>':''}
 <p class="subtle">Черновики и закладки сохраняются на этом устройстве. Сервер проверяет прогнозы в соревнованиях. Прогресс практики основан на браузерных тестах.</p></div>`
}
function editor(k,code,name){
 editors[k]={code,name};let t=k.startsWith('t');
 return `<div class="editor" id="box${k}"><div class="bar"><span class="row mono"><span class="lime">${icon('file-code-2')}</span>${name}</span><div class="row">${ib('rotate-ccw','Исходный код',`resetCode('${k}')`)}${ib('copy','Копировать',`copyCode('${k}')`)}${ib('download','Скачать Python',`download('${name}',editors['${k}'].cm.getValue())`)}</div></div>
 <textarea id="src${k}" aria-label="Редактор Python"></textarea>
 <div class="between editorfoot"><div class="buttons">${button('play','Запустить',`run('${k}',false)`,(t?'':'primary ')+'go')}${t?button('check-check','Проверить',`run('${k}',true)`,'primary go'):''}<button class="btn sm stop" onclick="stopRun()" style="display:none">${icon('square')}Остановить</button></div><span class="subtle">Ctrl + Enter</span></div>
 <div class="result" aria-live="polite" id="out${k}"></div></div>`
}
function setupEditor(k,obj){
 let area=$('src'+k);area.value=st.draft[k]??obj.code;
 let cm=CodeMirror.fromTextArea(area,{mode:'python',lineNumbers:true,indentUnit:4,tabSize:4,indentWithTabs:false,autoCloseBrackets:true,lineWrapping:false,viewportMargin:20,extraKeys:{'Ctrl-Enter':()=>run(k,false),'Cmd-Enter':()=>run(k,false),'Tab':c=>c.somethingSelected()?c.indentSelection('add'):c.replaceSelection('    '),'Shift-Tab':c=>c.indentSelection('subtract')}});
 obj.cm=cm;cm.on('change',()=>{st.draft[k]=cm.getValue();save()});paintResult(k);
 document.fonts.ready.then(()=>cm.refresh())
}
function resetCode(k){
 const ed=editors[k];
 if(ed.cm.getValue()!==ed.code&&!confirm('Вернуть исходный код этого примера?'))return;
 ed.cm.setValue(ed.code);delete outputs[k];paintResult(k)
}
async function copyCode(k){
 const src=editors[k].cm.getValue();
 try{await navigator.clipboard.writeText(src);toast('Код скопирован')}
 catch{let cm=editors[k].cm;cm.focus();cm.execCommand('selectAll');toast(document.execCommand('copy')?'Код скопирован':'Нажми Ctrl + C')}
}
function statusUI(){
 if($('engine'))$('engine').innerHTML=`<span class="dot ${!worker?"idle":pyState==='Ошибка Python'?'fail':!ready||running?'wait':''}"></span>${esc(pyState)}`;
 document.querySelectorAll('.go').forEach(b=>b.disabled=!!running);
 document.querySelectorAll('.stop').forEach(b=>b.style.display=running?'inline-flex':'none');
 if(running&&$('out'+running))$('out'+running).innerHTML='<span class="subtle">'+esc(pyState)+'…</span>'
}
function bootPython(){
 if(worker)worker.terminate();
 ready=false;pyState='Запуск Python';statusUI();
 try{
  worker=new Worker('worker.js');
  worker.onerror=e=>{failPython(e.message||'Браузер заблокировал Web Worker.')};
  worker.onmessage=({data:d})=>{
   if(d.status)pyState=String(d.status);
   if(d.ready){ready=true;pyState='Python готов';if(queued){let next=queued;queued=null;worker.postMessage(next);pyState='Выполнение'}}
   if(d.init&&d.error){failPython(d.error);return}
   if(d.result||d.error){
    const k=running;running=null;pyState='Python готов';
    if(k){
     let r=d.result||{error:d.error};outputs[k]=r;
     if(r.tests?.length&&r.tests.every(t=>t.ok)&&!r.error&&r.tests.length===tasks[+k.slice(1)]?.cases.length){
       st.solved[k.slice(1)]=true;save();$('progress').innerHTML=progress();toast('Задача решена!')
     }
     practiceAttempt(k,r);paintResult(k,true)
    }
   }
   statusUI()
  };
  worker.postMessage({init:true})
 }catch(e){failPython(e.message)}
}
function failPython(error){
 pyState='Ошибка Python';ready=false;
 if(running){outputs[running]={error};paintResult(running)}
 running=null;queued=null;statusUI();toast('Ошибка Python. Открой справку и перезапусти среду.')
}
function stopRun(){
 if(running){outputs[running]={out:'Выполнение остановлено.'};paintResult(running)}
 running=null;queued=null;bootPython()
}
function run(k,check){
 if(running)return;
 const data={code:editors[k].cm.getValue(),check},i=+k.slice(1);
 if(k[0]==='t'){data.cases=tasks[i].cases;data.checks=tasks[i].checks;data.external=!!tasks[i].external;if(tasks[i].data)data.inputs={'data.csv':tasks[i].data}}
 if(k[0]==='c')data.inputs=competitions[i].files;
 if(k==='lab'&&labText!==null)data.inputs={'data.csv':labText};
 if(!worker||pyState==='Ошибка Python')bootPython();
 running=k;
 if(!ready)queued=data;else{pyState='Выполнение';worker.postMessage(data)}
 statusUI()
}
function paintResult(k,scroll=false){
 const el=$('out'+k),r=outputs[k];if(!el)return;
 if(!r){el.innerHTML='';return}
 let t=r.tests||[],n=t.filter(a=>a.ok).length,idx=+k.slice(1);
 el.innerHTML=`<div class="between"><span class="kicker">Консоль</span>${ib('x','Очистить вывод',`delete outputs['${k}'];paintResult('${k}')`)}</div>${r.out?'<pre>'+esc(r.out)+'</pre>':''}
 ${(r.plots||[]).map(b=>`<img alt="График Matplotlib" src="data:image/png;base64,${esc(b)}">`).join('')}${r.error?'<pre class="err">'+esc(r.error)+'</pre>':''}
 ${!r.out&&!r.error&&!r.plots?.length?'<small>Код выполнен без вывода.</small>':''}
 ${t.length?`<h3 class="${n===t.length?'pass':'warn'}" style="margin-top:15px">Пройдено тестов · ${n} / ${t.length}</h3>${t.map((a,i)=>`<div class="test ${a.ok?'pass':'err'}">${icon(a.ok?'circle-check':'circle-x')}${i?'Скрытый тест '+i:'Открытый пример'}${a.msg?' · '+esc(a.msg):''}</div>`).join('')}`:''}
 ${r.csv?`<div class="buttons">${button('download','submission.csv',`download('submission.csv',outputs['${k}'].csv)`,'sm')}${k[0]==='c'?button('upload','Проверить CSV',`judge(${idx},outputs['${k}'].csv)`,'primary sm'):''}</div>`:''}`
 if(scroll)el.scrollIntoView({block:'nearest',behavior:'smooth'})
}
document.addEventListener('keydown',e=>{
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search()}
 if(e.key==='Escape')document.body.classList.remove('open')
 if(e.key==='Enter'&&e.target.id==='find')$('found').querySelector('button')?.click()
});
startSite();
