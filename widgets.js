const toolsByLesson={
 34:['Как шаг меняет размер карты','Шаг свёртки',1,5,1,2],
 42:['Можно ли доверять детектору?','Доля ошибок, %',1,50,1,2],
 43:['Почему выгодно назвать честную вероятность','Прогноз p',.01,.99,.01,.5],
 8:['Среднее двух прошлых дней','День прогноза',1,6,1,4],
 11:['Влияние сглаживания','Вес общего среднего α',0,20,1,4],
 16:['Угол между векторами','Угол в градусах',0,180,5,45],
 18:['Шаги к минимуму','Скорость обучения η',.05,1.1,.05,.15],
 21:['Матрица ошибок','Порог класса 1',0,1,.05,.5],
 25:['Размер сети 2 → h → 2','Нейроны скрытого слоя',1,16,1,6],
 26:['Детектор вертикального края','Позиция окна',1,5,1,3],
 32:['Распределение внимания','Сходство с ключом «заказ»',-4,5,.25,2]
};
function widget(i){
 if(i===12)return `<section class="flow"><h3>Как выбрать график</h3><div class="list">${[['Как распределяется время?','Гистограмма и KDE',12],['Где выше типичный чек?','Boxplot и violinplot',13],['Связаны ли два признака?','Scatter, regplot и heatmap',14],['Какие классы путает модель?','Матрица ошибок',15]].map(([q,t,j])=>`<button class="item" onclick="${i===j?`$('boxl12').scrollIntoView({behavior:'smooth'})`:'jump('+j+')'}"><div class="grow">${q}<small>${t}</small></div>${icon('arrow-right')}</button>`).join('')}</div></section>`
 if(!toolsByLesson[i])return '';
 let [name,lab,min,max,step,v]=toolsByLesson[i];
 return `<section class="panel visual"><h3>${name}</h3><div id="visualData"></div><label class="between" for="slider"><span>${lab}</span><b id="val" class="lime"></b></label><input id="slider" type="range" min="${min}" max="${max}" step="${step}" value="${v}" oninput="displayTool(${i})"><p id="observe"></p></section>`
}
function displayTool(i){
 const n=+$('slider').value, d=$('visualData'),f=x=>Math.abs(x)<.00001?'0':fmt(+x.toFixed(3));
 $('val').textContent=fmt(n);
 let graphic='',msg='';
 const line=(x,y,u,v,stroke='#454b51',w=1)=>`<path d="M${x} ${y}L${u} ${v}" stroke="${stroke}" stroke-width="${w}"/>`,
 point=(x,y,r=5,color='#68ead6')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="#13171a" stroke-width="1"/>`,
 label=(x,y,t,c='#aab4bf')=>`<text x="${x}" y="${y}" font-size="12" fill="${c}" text-anchor="middle">${t}</text>`,
 svg=(s,h=174)=>`<svg width="100%" viewBox="0 0 460 ${h}" role="img" aria-label="${toolsByLesson[i][0]}">${s}</svg>`,
 bars=(keys,values)=>keys.map((k,a)=>`<div class="row plotRow"><span>${k}</span><div class="grow track"><b style="width:${values[a]*100}%"></b></div><b class="mono">${f(values[a])}</b></div>`).join('');
 if(i===8){
  let x=[4,6,11,7,9,15],past=x.slice(Math.max(0,n-3),n-1);
  graphic=svg(x.map((z,j)=>{
   let xx=j*74+22,c=j===n-1?'#eabb82':j<n-1&&j>=n-3?'#68ead6':'#606976';
   return `<rect x="${xx}" y="${139-z*7}" width="46" height="${z*7}" rx="4" fill="${c}"/>`+label(xx+23,131-z*7,z)+label(xx+23,160,'День '+(j+1))
  }).join(''));
  msg=past.length?'Зелёные столбцы входят в окно. Среднее равно ('+past.join(' + ')+') / '+past.length+' = '+f(past.reduce((s,v)=>s+v,0)/past.length)+'. Оранжевый столбец ещё неизвестен на момент прогноза.':'В первый день нет истории. Оставляем NaN.'
 }
 if(i===11){
  let v=(1+.5*n)/(1+n);graphic=bars(['Категория','После сглаживания','Общее среднее'],[1,v,.5]);
  msg='Один успех из одной попытки. (1 + '+n+' × 0,5) / (1 + '+n+') = '+f(v)+'. Чем выше α, тем больше вес общего среднего.'
 }
 if(i===16){
  let a=n*Math.PI/180,u=230+120*Math.cos(a),v=145-120*Math.sin(a);
  graphic=svg('<path d="M110 145A120 120 0 0 1 350 145" stroke="#525961" fill="none" stroke-dasharray="4 4"/>'+line(52,145,408,145)+line(230,10,230,156)+line(230,145,350,145,'#92caff',3)+line(230,145,u,v,'#68ead6',3)+point(230,145,4,'#e1e4e6')+point(u,v)+label(375,149,'a','#92caff')+label(u,v-9,'b','#68ead6'));
  msg='Косинус равен '+f(Math.cos(a))+'. '+(n===90?'Векторы перпендикулярны.':n===180?'Векторы направлены противоположно.':n===0?'Направления совпадают.':n>90?'Угол тупой, поэтому сходство отрицательно.':'Угол острый, поэтому сходство положительно.')
 }
 if(i===18){
  const values=[0];for(let j=1;j<=6;j++)values.push(values[j-1]-n*2*(values[j-1]-3));
  let loss=values.map(w=>(w-3)**2),max=Math.max(10,...loss),Y=z=>141-z/max*109,pts=loss.map((v,j)=>[35+65*j,Y(v)]);
  graphic=svg(line(18,141,445,141)+pts.map(([x,y],j)=>(j?line(...pts[j-1],x,y,'#68ead6',2):'')+point(x,y,4)+label(x,160,'t='+j)+label(x,y-10,f(loss[j]))).join(''));
  msg='График показывает ошибку после каждого шага. Через шесть шагов w = '+f(values[6])+'. '+(n>1?'Ошибка растёт. Уменьши η.':n===1?'Вес скачет между 0 и 6. Ошибка остаётся прежней.':n===.5?'Попали в минимум с первого шага.':'Ошибка уменьшается.')
 }
 if(i===21){
  const y=[0,0,0,1,1],p=[.1,.2,.6,.4,.9];let a=[[0,0],[0,0]];
  p.forEach((v,j)=>a[y[j]][+(v>=n)]++);let [[tn,fp],[fn,tp]]=a;
  graphic=`<table><tr><th>Факт</th><th>Прогноз 0</th><th>Прогноз 1</th></tr><tr><td>0</td><td class="lime">TN · ${tn}</td><td>FP · ${fp}</td></tr><tr><td>1</td><td>FN · ${fn}</td><td class="lime">TP · ${tp}</td></tr></table>`+bars(['Accuracy','F1 класса 1'],[(tn+tp)/5,2*tp/(2*tp+fn+fp)]);
  msg='Оценки p у объектов с истинным классом 0 равны 0,1, 0,2 и 0,6. Для объектов класса 1 они равны 0,4 и 0,9. Метку 1 даём при p ≥ порога.'
 }
 if(i===25){
  let s='',nodes='';for(let j=0;j<n;j++){
   let yy=86+(j-(n-1)/2)*Math.min(24,136/Math.max(1,n-1));
   for(let z of [53,119])s+=line(70,z,230,yy,'#5b7046')+line(230,yy,390,z,'#5b7046');
   nodes+=point(230,yy,n>11?4:6)
  }
  for(let z of [53,119])nodes+=point(70,z,8,'#92caff')+point(390,z,8,'#efbf87');
  graphic=svg(s+nodes);msg='Первый слой содержит '+3*n+' параметров, второй '+(2*n+2)+'. Со сдвигами получается '+(5*n+2)+'. Увеличение ширины добавляет параметры даже при неизменном числе классов.'
 }
 if(i===26){
  let s='',v=[0,0,0,1,1,1,1],res=3*(v[n+1]-v[n-1]);
  for(let y=0;y<3;y++)for(let x=0;x<7;x++){
   let active=x>=n-1&&x<n+2,a=24+x*42,b=19+y*42;
   s+=`<rect x="${a}" y="${b}" width="39" height="39" rx="4" fill="${v[x]?'#e5e9f1':'#282e33'}"/>`+label(a+19,b+23,active?v[x]+'×'+['−1','0','1'][x-n+1]:v[x],v[x]?'#181c22':'#d6dbe0')
  }
  graphic=svg(s+`<rect x="${22+(n-1)*42}" y="17" width="127" height="127" fill="none" rx="5" stroke="#68ead6" stroke-width="3"/>`+label(387,70,'Сумма')+label(387,94,res,'#68ead6'));
  msg='Для каждой строки окна получаем '+v[n+1]+' − '+v[n-1]+'. Всего три строки, отклик равен '+res+'. '+(res?'Фильтр пересекает край.':'Внутри окна яркость постоянна.')
 }
 if(i===32){
  let p=[n,1,0].map(Math.exp),sum=p.reduce((a,b)=>a+b);graphic=bars(['заказ','не','пришёл'],p.map(t=>t/sum));
  msg='При фиксированных оценках 1 и 0 у двух других слов softmax перераспределяет общий вес. Сумма остаётся равной 1 до округления.'
 }
 if(i===34){
  const count=Math.floor((32+2-3)/n)+1,cyan='#68ead6';
  let s=label(100,16,'Вход 32 × 32')+label(356,16,'Выход '+count+' × '+count,cyan);
  const grid=(x,y,ncells,color)=>{
   const u=138/ncells;
   let a='<rect x="'+x+'" y="'+y+'" width="138" height="138" fill="'+color+'" opacity=".14"/>';
   for(let j=0;j<=ncells;j++)a+=line(x+j*u,y,x+j*u,y+138,color,.5)+line(x,y+j*u,x+138,y+j*u,color,.5);
   return a
  };
  s+=grid(31,28,32,'#699fe1')+grid(287,28,count,cyan);
  s+=line(192,96,264,96,cyan,2)+line(252,88,264,96,cyan,2)+line(252,104,264,96,cyan,2)+label(228,75,'Шаг '+n,cyan);
  graphic=svg(s,180);
  msg='Ядро 3 × 3, дополнение 1, 16 фильтров. Сторона выхода равна ⌊31 / '+n+'⌋ + 1 = '+count+'. Всего '+fmt(16*count*count)+' активаций. Веса и смещения по-прежнему занимают 448 чисел.'
 }
 if(i===42){
  const a=90*n,b=5*(100-n),q=a/(a+b),w=420*q;
  graphic=svg(label(230,22,'Из 10 000 решений отмечено '+fmt(a+b))+
   '<rect x="20" y="42" width="420" height="36" rx="4" fill="#758dcc"/>'+
   '<rect x="20" y="42" width="'+w+'" height="36" rx="3" fill="#68ead6"/>'+
   label(115,106,'Верных тревог · '+a,'#68ead6')+label(335,106,'Ложных тревог · '+b,'#9fb5fb'),122);
  msg='При доле ошибок '+n+'% детектор находит 90% ошибок и помечает 5% правильных решений. Среди срабатываний доля настоящих ошибок равна '+a+' / '+(a+b)+' ≈ '+fmt(+(100*q).toFixed(2))+'%.'
 }
 if(i===43){
  const loss=p=>-.7*Math.log(p)-.3*Math.log(1-p),xx=p=>42+390*p,yy=p=>153-40*loss(p);
  let s=line(42,153,432,153)+line(42,12,42,153);
  for(let j=1;j<=3;j++)s+=line(42,153-40*j,432,153-40*j)+label(22,157-40*j,j);
  for(let p of [0,.25,.5,.75,1])s+=label(xx(p),172,fmt(p));
  for(let j=2;j<=99;j++)s+=line(xx((j-1)/100),yy((j-1)/100),xx(j/100),yy(j/100),'#8db6ff',2);
  graphic=svg(s+line(xx(n),153,xx(n),yy(n),'#68ead6',2)+point(xx(n),yy(n),5,'#68ead6')+label(245,28,'Средняя LogLoss · '+f(loss(n)),'#68ead6'),181);
  msg='В десяти наблюдениях семь единиц. Для постоянного прогноза p = '+fmt(n)+' средняя потеря равна −0,7 ln(p) − 0,3 ln(1 − p) ≈ '+f(loss(n))+'. Минимум при p = 0,7.'
 }
 d.innerHTML=graphic;$('observe').textContent=msg
}
