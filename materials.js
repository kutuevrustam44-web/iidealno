const modNames=['pandas','eda','math','torch','cv','nlp','prob'],typeText={code:'Практика кода',contest:'Соревнование',lesson:'Теория'},types=['code','contest','lesson'],kinds=['Accuracy','F1-macro','ROC-AUC','RMSE','MAE','ARI'],limit=64*1024*1024;
const builtin={l:lessons.length,t:tasks.length,c:competitions.length},sections={l:lessons,t:tasks,c:competitions},typeKey={lesson:'l',code:'t',contest:'c'};
let library=[],writing=false;
const serial='Iidealno/2'; // Поддержка пакетов предыдущей версии.
function insist(ok,message){if(!ok)throw Error(message)}
function plain(x){return !!x&&typeof x==='object'&&!Array.isArray(x)}
function field(s,msg){insist(typeof s==='string'&&s.trim(),msg);return s.trim()}
function maybe(s){return typeof s==='string'?s:''}
function csvTable(s,tag,empty=false){
 const r=parseCSV(field(s,'Не найден файл '+tag+'.'));
 insist(r.length>(empty?0:1)&&r[0].length&&r[0].every(Boolean)&&new Set(r[0]).size===r[0].length,tag+' · нужны уникальные имена столбцов'+(empty?'.':' и строки с данными.'));
 insist(r.every(row=>row.length===r[0].length),tag+' · число полей не совпадает с заголовком.');
 return r
}
function checkedVal(x){
 if(x===null||typeof x==='string'||typeof x==='boolean'||Number.isFinite(x))return;
 if(Array.isArray(x)){x.forEach(checkedVal);return}
 insist(plain(x),'Неверный тип аргумента.');
 if('csv' in x){csvTable(x.csv,'Таблица теста',true);return}
 if('array' in x){insist(Array.isArray(x.array),'Массив NumPy должен быть списком.');checkedVal(x.array);return}
 let parts='frame' in x&&plain(x.frame)?Object.values(x.frame):[x.series];
 insist(parts.length>0&&parts.every(y=>Array.isArray(y)&&y.length===parts[0].length),'Проверь столбцы DataFrame или значения Series.');
 parts.forEach(checkedVal);
 if(x.index!=null)insist(Array.isArray(x.index)&&x.index.length===parts[0].length,'Длина индекса не совпадает с числом строк.')
}
function visibleVal(x){
 if(!plain(x))return JSON.stringify(x);
 if(x.csv)return x.csv.split(/\r?\n/).slice(0,9).join('\n')+(x.csv.trim().split(/\r?\n/).length>9?'\n…':'');
 if(x.frame){let keys=Object.keys(x.frame),n=x.frame[keys[0]].length;return [keys.join('   '),...Array.from({length:Math.min(8,n)},(_,i)=>(x.index?x.index[i]+'   ':'')+keys.map(k=>x.frame[k][i]??'NaN').join('   ')),n>8?'…':''].join('\n').trimEnd()}
 return (x.series?'Series ':'array ')+JSON.stringify(x.series||x.array)+(x.index?'\nindex = '+JSON.stringify(x.index):'')
}
function prepare(item){
 insist(plain(item)&&types.includes(item.type),'Укажи type · code, contest или lesson.');
 const mi=modNames.indexOf(item.module);insist(mi>=0,'Неизвестный модуль. Доступны '+modNames.join(', ')+'.');
 const uid=field(item.id,'Для каждого материала нужен постоянный id.');
 insist(!/^(system-|unit-\d+$|ex-\d+$)/.test(uid),'Зарезервированный ID. Задай свой уникальный префикс.');
 insist(/^[a-zA-Z0-9._-]{1,120}$/.test(uid),'Используй латиницу, цифры, точку, дефис или подчёркивание в id.');
 const title=field(item.title,'Нет названия.');insist(title.length<=150,'Сократи название до 150 символов.');
 const o={uid,m:mi,title,desc:field(item.text,'Добавь текст урока или условие задачи.'),level:[0,1,2].includes(item.level)?item.level:1,external:true};
 if(item.type==='lesson'){
  const [lead,...rest]=o.desc.split(/\n\s*\n/);
  return {...o,lead,detail:rest.join('\n\n'),code:maybe(item.code),extra:'',note:maybe(item.note)}
 }
 if(item.type==='code'){
  let cases=item.tests;
  insist(Array.isArray(cases)&&cases.length,'Нет проверочных наборов.');
  for(let t of cases){
   insist(plain(t)&&Array.isArray(t.args)&&t.args.length===cases[0].args.length&&'expected' in t,'В каждом тесте нужны args одной длины и expected.');
   t.args.forEach(checkedVal);checkedVal(t.expected)
  }
  let names=maybe(item.params).split(',').map(a=>a.trim()).filter(Boolean);
  if(!names.length)names=cases[0].args.map((_,i)=>'x'+(i+1));
  insist(names.length===cases[0].args.length&&names.every(a=>/^[a-zA-Z_]\w*$/.test(a))&&new Set(names).size===names.length,'Проверь имена аргументов и количество входов.');
  const sample=cases[0].args.map((v,i)=>names[i]+' =\n'+visibleVal(v)).join('\n\n').slice(0,6000);
  const start='import pandas as pd\nimport numpy as np\n\ndef solve('+names.join(', ')+'):\n    return None';
  return {...o,l:ls(mi)[0],lessonId:maybe(item.lessonId),hint:maybe(item.hint),cases,start,sample:[sample||'Функция без аргументов'],data:maybe(item.data)||(cases[0].args.length===1&&cases[0].args[0]?.csv||'')}
 }
 const kind=item.metric,goal=item.goal;
 insist(kinds.includes(kind),'Выбери метрику из списка.');
 insist(Number.isFinite(goal)&&goal>=0&&(['MAE','RMSE'].includes(kind)||goal<=1),'Проверь порог. Для классификации укажи число от 0 до 1.');
 const idCol=maybe(item.idColumn).trim()||'id',yCol=maybe(item.targetColumn).trim()||'target';
 insist(idCol!==yCol,'Столбцы идентификатора и ответа должны различаться.');
 let t=csvTable(item.truth,'Эталон'),ix=t[0].indexOf(idCol),iy=t[0].indexOf(yCol);
 insist(ix>=0&&iy>=0,'В эталоне обязательны ID и столбец ответа. Дополнительные столбцы будут отброшены.');
 const truth=new Map(),labels=new Set();
 for(let [r,row] of t.slice(1).entries()){
  const id=row[ix],v=row[iy],n=Number(v);
  insist(id&&!truth.has(id),'Повтор или пропуск ID в эталоне, строка '+(r+2)+'.');
  insist(v&&Number.isFinite(n)&&/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(v),'Некорректный ответ в эталоне, строка '+(r+2)+'.');
  truth.set(id,n);labels.add(n)
 }
 if(kind==='ARI')insist(labels.size>=2&&[...labels].every(Number.isSafeInteger),'В эталоне ARI нужны целые метки хотя бы двух кластеров.');
 const cls=['Accuracy','F1-macro'].includes(kind);
 let classes=cls?Math.max(...Array.from(labels).slice(0,10000))+1:0;
 if(cls)insist(labels.size>=2&&classes===labels.size&&[...labels].every(x=>Number.isSafeInteger(x)&&x>=0),'В эталоне нужны хотя бы два класса с целыми номерами от 0 без пропусков.');
 if(kind==='ROC-AUC')insist(labels.size===2&&labels.has(0)&&labels.has(1),'Для ROC-AUC в эталоне нужны оба класса 0 и 1.');
 const verifyIds=(rows,name)=>{
  let idx=rows[0].indexOf(idCol),ids=rows.slice(1).map(row=>row[idx]);
  insist(idx>=0&&ids.length===truth.size&&new Set(ids).size===truth.size&&ids.every(id=>truth.has(id)),name+' · ID должны совпадать с эталоном и не повторяться.');
  return ids
 };
 const trainName=item.publicName==='public_train.csv'?'public_train.csv':'train.csv';let files={},preview=[],n=0,ids=[...truth.keys()];
 if(item.train){
  let a=csvTable(item.train,'Открытая выборка');
  if(a[0].includes(idCol)&&a[0].includes(yCol))insist(!a.slice(1).some(row=>truth.has(row[a[0].indexOf(idCol)])),'В открытой обучающей выборке найдены ID из эталона. Загрузи train.csv в закрытое поле.');
  n=a.length-1;preview=a.slice(0,5);files[item.publicName==='public_train.csv'?'public_train.csv':'train.csv']=csvRows(a)
 }
 if(item.test){
  let b=csvTable(item.test,'test.csv');ids=verifyIds(b,'test.csv');
  insist(!b[0].includes(yCol),'Убери столбец ответа из test.csv. Он нужен только в эталоне.');
  files['test.csv']=csvRows(b);if(!preview.length)preview=b.slice(0,5)
 }
 if(item.sample){
  let a=csvTable(item.sample,'Шаблон');
  insist(a[0].length===2&&a[0].includes(yCol),'Проверь названия двух столбцов в шаблоне.');
  verifyIds(a,'Шаблон');
  insist(!a.slice(1).every(row=>row[a[0].indexOf(yCol)]!==''&&Number(row[a[0].indexOf(yCol)])===truth.get(row[a[0].indexOf(idCol)])),'В шаблоне находятся правильные ответы. Убери этот файл, чтобы создать пустой шаблон.');
  files['sample_submission.csv']=csvRows(a);
 }else files['sample_submission.csv']=csvRows([[idCol,yCol],...ids.map(id=>[id,0])]);
 if(!preview.length)preview=parseCSV(files['sample_submission.csv']).slice(0,5);
 const base='import pandas as pd\n'+(item.train?'train = pd.read_csv("'+trainName+'")\nprint(train.head())\n':'')+(item.test?'test = pd.read_csv("test.csv")\nprint(test.head())\n':'')+'out = pd.read_csv("sample_submission.csv", dtype=str, keep_default_na=False)\nprint(out.head())\nout.to_csv("submission.csv", index=False)';
 return {...o,m:[mi],kind,goal,classes,idCol,yCol,truth,files,preview,n,t:truth.size,icon:'trophy',base:maybe(item.code)||base,fields:maybe(item.fields)||'Для отправки используй столбцы из sample_submission.csv. Эталон хранится отдельно.',tip:maybe(item.hint)||'Верни по одному прогнозу на каждый ID. Порядок строк не влияет на результат.'}
}
function validBundle(list){
 insist(Array.isArray(list)&&list.length,'В пакете не найден массив items.');
 const ids=new Set();
 return list.map((item,i)=>{
  try{const x=prepare(item);insist(!ids.has(x.uid),'Повторяется id материала.');ids.add(x.uid);return x}
  catch(e){throw Error('Материал '+(i+1)+' · '+e.message)}
 })
}
async function encodeSet(items){
 const arr=new TextEncoder().encode(JSON.stringify({items}));
 insist(arr.length<=limit,'Пакет больше 64 МиБ. Выгрузи материалы по отдельности.');
 const bin=new Uint8Array(await new Response(new Blob([arr]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
 let s='';for(let i=0;i<bin.length;i+=24576)s+=btoa(String.fromCharCode(...bin.subarray(i,i+24576)));
 return {format:serial,count:items.length,gzip:s}
}
async function unpack(x){
 if(Array.isArray(x))return x;
 insist(plain(x)&&(!x.format||x.format===serial||x.format==='ML-Arena/1'),'Неподдерживаемый формат пакета.');
 if(x.gzip){
  const bin=Uint8Array.from(atob(x.gzip),c=>c.charCodeAt(0));
  const reader=new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  let n=0,parts=[];for(;;){let {value,done}=await reader.read();if(done)break;
   n+=value.length;if(n>limit){reader.cancel();throw Error('Размер распакованных данных выше 64 МиБ.')}parts.push(value)
  }
  x=JSON.parse(await new Blob(parts).text())
 }
 return x.items||(x.type?[x]:[])
}
function positions(list){
 let a={l:[],t:[],c:[]};for(let x of list)a[typeKey[x.type]].push(x.id);return a
}
function remap(s,old,items){
 const dest=positions(items);
 function move(k,i){
  if(+i<builtin[k])return +i;
  const name=old?.[k]?.[+i-builtin[k]],j=dest[k].indexOf(name);
  return j<0?null:builtin[k]+j
 }
 for(let [field,k] of Object.entries({scores:'c',read:'l',quiz:'l',solved:'t',book:'',draft:''})){
  const obj={};for(const [id,v] of Object.entries(s[field])){
   if(id==='lab'){obj[id]=v;continue}
   const part=k||id[0];if(!Object.hasOwn(builtin,part))continue;
   const j=move(part,k?id:id.slice(1));
   if(j!=null)obj[k?String(j):part+j]=v
  }s[field]=obj
 }
 for(const i in s.lesson){
  let j=move('l',s.lesson[i]);if(j==null)delete s.lesson[i];else s.lesson[i]=j
 }
 s.customOrder=dest
}
function mount(list,prepared){
 remap(st,st.customOrder,list);
 for(let k in sections)sections[k].length=builtin[k];
 library=list;
 list.forEach((v,i)=>sections[typeKey[v.type]].push(prepared[i]));
 for(let t of tasks)if(t.external){
  let li=lessons.findIndex(l=>l.uid&&l.uid===t.lessonId&&l.m===t.m);
  t.l=li>=0?li:ls(t.m)[0]
 }
 for(let [k,j] of Object.entries(st.lesson))if(lessons[j]?.m!==+k)delete st.lesson[k];
 outputs={};save()
}
function publicEntry(item){
 const normalized=prepare(item);
 if(item.type!=='contest')return {body:item};
 // Участникам отправляем только явно отобранные поля. Закрытый CSV в body не входит.
 const c=normalized;
 return {gold:Object.fromEntries(c.truth),body:{
  id:c.uid,type:'contest',module:item.module,title:c.title,text:c.desc,level:c.level,
  metric:c.kind,goal:c.goal,idColumn:c.idCol,targetColumn:c.yCol,
  sample:c.files['sample_submission.csv'],test:c.files['test.csv']||'',train:c.files['public_train.csv']||c.files['train.csv']||'',publicName:item.publicName==='public_train.csv'?'public_train.csv':'train.csv',
  code:c.base,fields:c.fields,hint:c.tip,trainSize:c.n,testSize:c.t,classes:c.classes
 }}
}
async function publishNew(items){
 onlyAdmin();
 insist(!running,'Сначала заверши запуск Python.');
 insist(!writing,'Предыдущий пакет ещё публикуется.');
 const gen=syncGeneration;writing=true;
 try{
  const entries=items.map(publicEntry);
  await cloud(db.rpc('ii_publish',{entries}));
  const fresh=await loadCollection();if(gen!==syncGeneration)throw Error('Сеанс изменился.');
  installOpen(fresh);
 }catch(e){throw Error(message(e))}finally{writing=false}
}
async function exportItems(i){
 try{
  onlyAdmin();
  const items=[];
  for(const entry of (i==null?library:[library[i]])){
   let x={...entry};
   if(x.type==='contest'){
    const gold=await cloud(db.rpc('ii_export',{material:x.id}));
    x.truth=csvRows([[x.idColumn,x.targetColumn],...Object.entries(gold)])
   }
   items.push(x)
  }
  download((i==null?'Iidealno-admin':items[0].id)+'.json',JSON.stringify(await encodeSet(items)))
 }catch(e){toast(message(e))}
}
async function removeItem(i){
 onlyAdmin();
 if(!confirm('Снять «'+library[i].title+'» с публикации для всех? История отправок сохранится.'))return;
 try{
  insist(!running,'Сначала заверши запуск Python.');
  await cloud(db.rpc('ii_remove',{material:library[i].id}));
  const fresh=await loadCollection();onlyAdmin();installOpen(fresh);importNotice='';render();toast('Материал снят с публикации')
 }catch(e){toast(message(e))}
}

const packRequest=`Собери новый пакет заданий для ИИдеально на русском языке. Отдай скачиваемый JSON, в сообщении не показывай ответы или решения. Подготовь items — массив объектов с уникальным id (латиница, цифры, дефис), type, module, title, text, level (0,1,2). Модули pandas, eda, math, torch, cv, nlp, prob. Типы:
• lesson — отдельная теория в text с абзацами, code (рабочий пример Python), note.
• code — условие в text с типом результата и правилами порядка строк, params (имена аргументов solve через запятую), hint, необязательный lessonId, tests (минимум 3 разных набора вида {"args":[...],"expected":...}). Первый вход виден, ожидаемые результаты всегда скрыты. Аргументы и результат — числа, строки, списки, {"frame":{"a":[1,2]}}, {"series":[1,2]}, {"array":[1,2]} или {"csv":"a,b\\n1,2\\n"}. Для frame и series можно добавить index. Не включай решение или произвольный код проверяющего.
• contest — metric из Accuracy, F1-macro, ROC-AUC, MAE, RMSE, ARI, числовой goal, fields, train и test (строки CSV с заголовками), truth (скрытая строка CSV с id,target), sample (необязательно), code (необязательный стартовый код без ответов). Обязателен id в test. В test нельзя включать target. Классы — целые 0..K-1, ROC-AUC с метками 0/1 и вероятностями. В редакторе доступны train.csv, test.csv, sample_submission.csv. Нужен вывод submission.csv.
Проверь ответы и отсутствие утечек самостоятельно. Создай файл в Python через json.dump({"format":"Iidealno/2","count":len(items),"gzip":base64.b64encode(gzip.compress(json.dumps({"items":items},ensure_ascii=False).encode("utf-8"))).decode("ascii")},file). Расширение .json. Условия и ответы не пересказывай. Моя тема и количество заданий — `;
function manager(){
 onlyAdmin();
 return `<div class="solo"><h1>Панель администратора</h1><p>Опубликованные материалы появляются в выбранном модуле у всех участников после обновления страницы.</p></div>
 <div class="flow">
 <div class="inbox">
 <button class="drop" onclick="$('packs').click()" ondragover="event.preventDefault();this.classList.add('drag')" ondragleave="this.classList.remove('drag')" ondrop="event.preventDefault();this.classList.remove('drag');importPacks(event.dataTransfer.files)">${icon('cloud-upload')}<strong>Загрузить пакеты</strong><small>Выбери один или несколько JSON-файлов</small></button>
 <input type="file" id="packs" accept=".json,application/json" multiple hidden onchange="importPacks(this.files);this.value=''">
 <div class="panel flow"><h3>Создать вручную</h3><div class="buttons">${button('code-xml','Задача','createMaterial(0)','sm')}${button('plus','Создать соревнование','createMaterial(1)','sm')}${button('plus','Добавить теорию','createMaterial(2)','sm')}${button('trophy','Выдать достижение','awardDialog()','sm')}</div><small>Для задач можно использовать свои CSV с входными данными и правильными ответами.</small></div></div>
 <div id="importStatus" role="status">${importNotice}</div>
 <div class="panel packtools"><div class="grow"><h4>Нужны новые задания от ChatGPT?</h4><small>Скопируй запрос и допиши тему, уровень и количество задач.</small></div>
 <div class="buttons">${button('copy','Запрос для ChatGPT','promptCopy()','sm')}${button('download','Шаблон JSON','examplePack()','sm')}</div></div>
 <div class="between wrap"><h3>Опубликовано · ${library.length}</h3>${library.length?button('download','Экспорт с ответами','exportItems()','sm'):''}</div>
 ${library.length?`<div class="list">${library.map((x,i)=>{
  let k=typeKey[x.type],j=sections[k].findIndex(t=>t.uid===x.id),call={t:'openTask',l:'lessonAt',c:'openContest'}[k],done=k==='t'?st.solved[j]:k==='c'?win(j):st.read[j];
  return `<div class="ownRow"><button class="item grow" onclick="${call}(${j})"><span class="${done?'lime':'subtle'}">${icon(done?'circle-check':{l:'book-open',t:'code-xml',c:'trophy'}[k])}</span><div class="grow">${esc(x.title)}<small>${modules[modNames.indexOf(x.module)]} · ${typeText[x.type]}</small></div></button>${ib('download','Скачать отдельно','exportItems('+i+')')}${ib('trash-2','Удалить материал','removeItem('+i+')')}</div>`
 }).join('')}</div>`:'<div class="panel"><p>Здесь появятся добавленные материалы. Они также будут доступны в соответствующих модулях курса.</p></div>'}
 <details><summary>Где хранятся ответы</summary><p>Эталоны соревнований доступны только серверной проверке и администратору. В экспортированных администратором пакетах есть ответы. Не публикуй их. Кодовые задания проверяются в браузере и служат для самостоятельной практики.</p></details>
 </div>`
}
let importNotice='';
function notifyLib(msg,err=false){
 importNotice=`<div class="notice ${err?'err':'pass'}">${icon(err?'circle-x':'circle-check')}<span>${esc(msg)}</span></div>`;
 if($('importStatus'))$('importStatus').innerHTML=importNotice;else toast(msg)
}
async function promptCopy(){
 try{await navigator.clipboard.writeText(packRequest);toast('Запрос скопирован. Допиши тему и количество задач.')}
 catch{popup('Запрос для ChatGPT','<textarea class="author" rows="12" id="promptText" readonly>'+esc(packRequest)+'</textarea>');$('promptText').select()}
}
function examplePack(){
 download('Iidealno-template.json',JSON.stringify({format:serial,items:[
  {type:'lesson',module:'pandas',id:'example-lesson',title:'Пример урока',text:'Одна строка в таблице соответствует одной покупке.\\n\\nСвойство df.size считает ячейки, len(df) считает строки.'.replaceAll('\\n','\n'),code:'import pandas as pd\ndf = pd.DataFrame({"n":[1,2]})\nprint(len(df))'},
  {type:'code',module:'pandas',id:'example-sum',lessonId:'example-lesson',title:'Пример задачи',level:0,text:'Верни сумму столбца n одним числом.',params:'df',tests:[{args:[{frame:{n:[4,7]}}],expected:11},{args:[{frame:{n:[1,0,-1]}}],expected:0}]},
  {type:'contest',module:'math',id:'example-reg',title:'Пример соревнования',text:'Спрогнозируй y по x.',metric:'MAE',goal:1,train:'id,x,target\n1,1,3\n2,2,6\n',test:'id,x\n3,4\n4,6\n',truth:'id,target\n3,12\n4,18\n'}
 ]},null,2))
}
async function importPacks(files){
 onlyAdmin();
 const selected=Array.from(files);if(!selected.length)return;
 let added=[],ignore=0,errors=[],ids=new Set(library.map(x=>x.id));
 notifyLib('Проверяю файлы…');
 for(let file of selected){
  try{
   insist(file.size<=limit*1.5,'Слишком большой файл.');
   const v=JSON.parse((await file.text()).replace(/^\uFEFF/,''));
   const part=await unpack(v);validBundle(part);
   for(let x of part)if(ids.has(x.id))ignore++;else{ids.add(x.id);added.push(x)}
  }catch(e){errors.push(file.name+' · '+(e instanceof SyntaxError?'Ошибка JSON. Проверь формат пакета.':e.message))}
 }
 if(added.length){
  try{
   await publishNew(added);if(mode==='materials')render()
  }catch(e){notifyLib('Не удалось сохранить коллекцию. '+e.message,true);return}
 }
 notifyLib('Добавлено '+added.length+' · задач '+added.filter(x=>x.type==='code').length+', соревнований '+added.filter(x=>x.type==='contest').length+', уроков '+added.filter(x=>x.type==='lesson').length+'.'+(ignore?' Уже есть в коллекции — '+ignore+'.':'')+(errors.length?'\n'+errors.join('\n'):''),!!errors.length)
}
const fileField=(id,t,req=false)=>`<label class="filelabel">${t}<input type="file" id="${id}" accept=".csv,text/csv" ${req?'required':''}></label>`;
function createMaterial(a=0){
 onlyAdmin();
 const type=types[a];
 popup(['Новая задача','Новое соревнование','Новый урок'][a],`<form class="compose flow" onsubmit="event.preventDefault();saveMaterial('${type}')">
 <div class="inbox"><label>Модуль<select id="aMod">${modules.map((x,j)=>`<option value="${modNames[j]}" ${m===j?'selected':''}>${x}</option>`).join('')}</select></label>${a===2?'':`<label>Сложность<select id="aLevel">${levels.map((x,j)=>`<option value="${j}" ${j===1?'selected':''}>${x}</option>`).join('')}</select></label>`}</div>
 <label>Название<input id="aTitle" required maxlength="150" placeholder="${['Выручка по дням','Прогноз спроса','Агрегации по датам'][a]}"></label>
 <label>${a===2?'Текст урока':'Условие задачи'}<textarea rows="${a===2?7:3}" id="aText" required></textarea></label>
 ${a===1?`<div class="inbox"><label>Метрика<select id="aMetric">${kinds.map(t=>'<option>'+t+'</option>').join('')}</select></label><label>Порог зачёта<input id="aGoal" type="number" step="any" min="0" required value="0.8"></label></div>
 <div class="inbox"><label>Столбец ID<input id="aId" required value="id"></label><label>Столбец ответа<input id="aY" required value="target"></label></div>
 <p class="subtle">CSV в UTF-8. Закрытый train.csv с ID и ответами доступен только для проверки. Участники получают test.csv, шаблон и при наличии отдельный public_train.csv. Для ARI подойдут любые целочисленные номера кластеров.</p>
 <div class="inbox">${fileField('aTruth','Закрытый train.csv · обязательно',true)}${fileField('aTest','Открытый test.csv')}${fileField('aTrain','Открытый public_train.csv')}${fileField('aSample','Шаблон отправки')}</div>
 <label>Пояснение к столбцам<textarea rows="2" id="aFields"></textarea></label>
 <label>Бейзлайн для всех · файл .py<input type="file" id="aPy" accept=".py,text/plain"></label>`:
 a===0?`<label>Способ проверки<select id="aKind" onchange="switchType()"><option value="csv">Пары CSV · вход и результат</option><option value="json">Наборы тестов JSON</option></select></label>
 <div id="csvBlock" class="flow"><p class="subtle">Для каждой пары функция solve(df) получает DataFrame и возвращает таблицу из эталонного CSV с индексом от 0. Сохрани порядок столбцов и строк. Первый вход виден, все ответы скрыты.</p><div id="pairs" class="flow"></div><button type="button" class="ghost" onclick="addPair()">${icon('plus')}Добавить скрытый тест</button></div>
 <div id="jsonBlock" class="flow" hidden><label>Аргументы функции solve<input value="x" id="aParams"></label><label>Проверочные наборы<textarea id="aTests" rows="5" class="mono" placeholder='[{"args":[2],"expected":4}]'></textarea></label><small>Аргументы передаются по порядку. Вложенные объекты frame, series и array обозначают DataFrame, Series и массив NumPy.</small></div>`:''}
 ${a!==0?`<label>Код Python · необязательно<textarea id="aCode" class="mono" rows="3"></textarea></label>`:''}
 <label>${a===2?'Примечание':'Подсказка'} · необязательно<input id="aTip"></label>
 <div id="formError" class="err" role="alert"></div><div class="between"><button type="button" class="ghost" onclick="$('dialog').close()">Отмена</button><button type="submit" class="btn primary" id="aSave">${icon('plus')}Опубликовать для всех</button></div></form>`);
 if(a===0)addPair()
}
let pairN=0;
function addPair(){
 const j=++pairN;
 $('pairs').insertAdjacentHTML('beforeend',`<div class="pair"><div class="inbox">${fileField('pairA'+j,'Вход · CSV',true)}${fileField('pairB'+j,'Ответ · CSV',true)}</div>${$('pairs').children.length?`<button type="button" class="ghost" onclick="this.parentElement.remove()">Убрать пару</button>`:''}</div>`)
}
function switchType(){
 const csv=$('aKind').value==='csv';$('csvBlock').hidden=!csv;$('jsonBlock').hidden=csv;
 $('pairs').querySelectorAll('input').forEach(el=>el.disabled=!csv)
}
async function readFile(el){let file=el?.files?.[0];if(!file)return '';insist(file.size<=limit,'Один файл может занимать до 64 МиБ.');return (await file.text()).replace(/^\uFEFF/,'')}
async function saveMaterial(type){
 onlyAdmin();
 const v=id=>$(id)?.value?.trim()||'',form=$('aSave');form.disabled=true;
 try{
  let x={type,module:v('aMod'),level:+v('aLevel'),title:v('aTitle'),text:v('aText'),id:'local-'+Date.now()+'-'+Math.random().toString(36).slice(2,8)};
  if(type==='contest'){
   Object.assign(x,{publicName:'public_train.csv',fields:v('aFields'),metric:v('aMetric'),goal:Number(v('aGoal')),idColumn:v('aId'),targetColumn:v('aY'),hint:v('aTip'),code:(await readFile($('aPy')))||v('aCode')});
   for(let k of ['train','test','truth','sample'])x[k]=await readFile($('a'+k[0].toUpperCase()+k.slice(1)))
  }else if(type==='code'){
   x.hint=v('aTip');
   if(v('aKind')==='csv'){
    x.params='df';x.tests=[];
    for(const pair of $('pairs').children){
     const [a,b]=pair.querySelectorAll('input');
     let input=csvRows(csvTable(await readFile(a),'Вход',true)),out=csvRows(csvTable(await readFile(b),'Ответ',true));
     x.tests.push({args:[{csv:input}],expected:{csv:out}})
    }
   }else{x.params=v('aParams');x.tests=JSON.parse(v('aTests'))}
  }else Object.assign(x,{code:v('aCode'),note:v('aTip')});
  await publishNew([x]);
  importNotice='';let i=sections[typeKey[type]].findIndex(y=>y.uid===x.id);
  if(type==='code')openTask(i);else if(type==='contest')openContest(i);else lessonAt(i);
  toast('Материал добавлен')
 }catch(e){form.disabled=false;$('formError').textContent=e instanceof SyntaxError?'Проверь формат JSON в тестах.':e.message}
}
function csvRows(rows){
 return rows.map(row=>row.map(x=>/[",\n\r]/.test(String(x))?'"'+String(x).replaceAll('"','""')+'"':String(x)).join(',')).join('\n')+'\n'
}
function parseCSV(input){
 const text=input.replace(/^\uFEFF/,'').trimEnd();
 let rows=[],row=[],field='',q=false,closed=false;
 const sep=text.split(/[\r\n]/)[0].includes(';')?';':',';
 for(let i=0;i<=text.length;i++){
  let ch=i===text.length?'\n':text[i];
  if(q){
   if(ch==='"'){if(text[i+1]==='"'){field+='"';i++}else{q=false;closed=true}}else field+=ch;
  }else if(ch===sep||ch==='\n'||ch==='\r'){
   row.push(field.trim());field='';closed=false;
   if(ch!==sep){if(row.length>1||row[0])rows.push(row);row=[];if(ch==='\r'&&text[i+1]==='\n')i++}
  }else if(ch==='"'&&!field&&!closed)q=true;
  else if(ch==='"'||closed)throw Error('Неверные кавычки в строке '+(rows.length+1));
  else field+=ch;
 }
 if(q)throw Error('В CSV остались незакрытые кавычки.');
 return rows
}
const lower=c=>['RMSE','MAE'].includes(c.kind),pass=(c,v)=>lower(c)?v<=c.goal:v>=c.goal;
