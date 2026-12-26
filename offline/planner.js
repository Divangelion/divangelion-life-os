const $=s=>document.querySelector(s),dlg=$('dialog'),key='divan.plans.1',uid=()=>crypto.randomUUID(),esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Moscow'}),date=d=>new Date(d+'T12:00:00Z'),add=(d,n)=>new Date(+date(d)+86400000*n).toISOString().slice(0,10),fmt=(d,o={day:'numeric',month:'long'})=>date(d).toLocaleDateString('ru',{...o,timeZone:'UTC'}),wd=d=>(date(d).getUTCDay()+6)%7,days='Пн Вт Ср Чт Пт Сб Вс'.split(' '),cats={'Личное':'#ff95bf','Стрим':'#bc9bff','Дом':'#ffbd80','Спорт':'#87ddc5','Творчество':'#88caff','Отдых':'#d7caff','Учёба':'#e4da86','Работа':'#ff858b'},cams=['DJI','Kodak','Fish-eye','Телефон']
let day=today(),month=day.slice(0,7)+'-01',tab=6,filter='Все',project=0,goalFilter='Все',goalStatus='Активные',expandedGoals=new Set()
let data={tasks:[],projects:[],goals:[]}, db=null, offlineReady=false, storageWarning='', syncStatus='Локальная копия', syncMeta={revision:0,base:null}, changeNo=0,syncing=false,syncTimer,conflictPending=false
const dbName='divangelion-planner-v2';
function openDB(){return new Promise((resolve,reject)=>{
 const r=indexedDB.open(dbName,1);
 r.onupgradeneeded=()=>r.result.createObjectStore('planner');
 r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('База занята'));
})}
function readDB(){return new Promise((resolve,reject)=>{
 const t=db.transaction('planner','readonly'),a=t.objectStore('planner').get('data'),b=t.objectStore('planner').get('syncMeta');
 t.oncomplete=()=>resolve({saved:a.result,meta:b.result});t.onerror=()=>reject(t.error)
})}
function writeDB(){return new Promise((resolve,reject)=>{
 const t=db.transaction('planner','readwrite');
 t.objectStore('planner').put(data,'data');t.objectStore('planner').put(syncMeta,'syncMeta');
 t.oncomplete=resolve;t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)
})}
function status(){const el=$('#storageStatus');if(el){el.textContent=storageWarning|| (navigator.onLine?syncStatus:'Без интернета');el.classList.toggle('pink',!!storageWarning)}}
async function init(){
 try{db=await openDB();const {saved,meta}=await readDB();if(saved)data=saved;else{try{data=JSON.parse(localStorage.getItem(key))||data}catch{}};syncMeta=meta||syncMeta;normalizeIds(data);if(syncMeta.base)normalizeIds(syncMeta.base);await writeDB()}
 catch(e){storageWarning='⚠ Хранилище недоступно';alert('Не удалось открыть хранилище. Изменения могут не сохраниться. Скачивай резервные копии.')}
 normalizeIds(data);render();status();syncNow();setInterval(()=>{if(!document.hidden)syncNow()},20000)
 if('serviceWorker' in navigator){
  try{await navigator.serviceWorker.register('./sw.js');await navigator.serviceWorker.ready;offlineReady=true;status()}
  catch(e){storageWarning='⚠ Офлайн не готов';status()}
 }else{storageWarning='⚠ Офлайн не поддерживается';status()}
}
addEventListener('online',()=>{status();syncNow()});addEventListener('offline',status);document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncNow()});
const paths=['M3 5h18v16H3z M7 3v4m10-4v4M3 10h18M7 15h5','M3 4h18v16H3zM9 4v16m6-16v16','M2 5h13v14H2zM15 10l7-4v12l-7-4','M3 7h6m4 0h8M9 4h4v6H9zM3 17h10m4 0h4m-8-3h4v6h-4z','M12 4v16M4 12h16','M5 12l4 4L19 6','M15 6l-6 6 6 6','M9 6l6 6-6 6','M6 6l12 12M6 18L18 6','M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2','M3 3h18v18H3z','M3 5h18v16H3z M7 3v4m10-4v4M3 10h18m-12 4h2m4 0h2m4 0h2m-12 4h2m4 0h2','M3 4h18v16H3zM3 9h18M3 15h18M9 4v16M15 4v16','M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5M12 11l9-9M17 2h4v4']
const icon=i=>'<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[i]+'"/></svg>',btn=(label,fn,cls='flat',title='')=>'<button type="button" class="'+cls+'" onclick="'+fn+'" '+(title?'aria-label="'+title+'" title="'+title+'"':'')+'>'+label+'</button>',arr=n=>Array.from({length:n},(_,i)=>i),opts=(a,v)=>a.map(x=>'<option '+(x===v?'selected':'')+'>'+esc(x)+'</option>').join(''),tasks=d=>sortTasks(data.tasks.filter(t=>t.day===d&&calendarAllowed(t)),daySort),start=t=>Date.parse(t.day+'T'+t.time+'Z')/60000,end=t=>start(t)+t.len,clock=m=>new Date(m*60000).toISOString().slice(11,16),clash=t=>data.tasks.some(x=>x.id!==t.id&&!x.done&&!t.done&&start(x)-(Number(x.meetingBufferBefore)||0)<end(t)+(Number(t.meetingBufferAfter)||0)&&end(x)+(Number(x.meetingBufferAfter)||0)>start(t)-(Number(t.meetingBufferBefore)||0)),count=a=>a.filter(x=>x.done).length
function save(){
 normalizeIds(data);changeNo++;conflictPending=false;syncStatus='Сохранено локально';status();
 if(db)writeDB().catch(()=>{storageWarning='⚠ Не сохранено';status();alert('Не удалось сохранить изменения на устройстве. Скачай резервную копию.')})
 else{storageWarning='⚠ Не сохранено';status()}
 dlg.close();render();clearTimeout(syncTimer);syncTimer=setTimeout(()=>syncNow(),450)
}
function pick(d){day=d;month=d.slice(0,7)+'-01';tab=0;render()}
function cal(){return '<div class="box calendar"><div class="line between">'+btn(icon(6),'turn(-1)','flat mini','Предыдущий месяц')+'<b style="text-transform:capitalize">'+fmt(month,{month:'long',year:'numeric'})+'</b>'+btn(icon(7),'turn(1)','flat mini','Следующий месяц')+'</div><div class="grid">'+days.map(x=>'<span>'+x+'</span>').join('')+'<i></i>'.repeat(wd(month))+arr(31).map(i=>{let d=add(month,i);return d.slice(0,7)!==month.slice(0,7)?'':btn(i+1,"pick('"+d+"')",(day===d?'chosen':'flat')+(tasks(d).length?' dot':'')+(d===today()?' today':''))}).join('')+'</div></div>'}
function turn(n){month=add(month,n>0?32:-1).slice(0,7)+'-01';render()}
function check(t,f){return btn(t.done?icon(5):'',f,'check '+(t.done?'checked':''),t.done?'Снять отметку':'Готово')}
function row(t){let i=data.tasks.indexOf(t),a=t.items
return '<div class="task '+(t.done?'done':'')+'" draggable="true" data-task-id="'+esc(t.id)+'" style="--c:'+cats[t.cat]+'"><div class="time">'+t.time+'<small>'+clock(end(t))+'</small></div>'+check(t,'toggle('+i+')')+btn('<strong>'+esc(t.name)+'</strong><small><span class="tag">'+t.cat+'</span>'+t.len+' мин '+(t.fixed?' • Закреплено':'')+(inTaskBank(t)?' • В банке':(!t.done&&t.day===today()&&t.time<mskTime()?' • Время прошло':''))+(a.length?' • '+count(a)+'/'+a.length:'')+(t.priority||t.energy?'<span>'+esc(t.priority||'Средний')+' · ресурс '+esc(t.energy||3)+'/5</span>':'')+(t.goalId&&getGoal(t.goalId)?'<span class="goal-link">Цель · '+esc(getGoal(t.goalId).name)+'</span>':'')+(clash(t)?'<span class="pink">Пересечение</span>':'')+'</small>','edit('+i+')','info')+timerButton(t,i)+btn(icon(9),'move('+i+')','flat','Перенести')+'</div>'+(a.length&&!t.done?'<div class="subs">'+a.map((x,j)=>btn(icon(x.done?5:10)+esc(x.name),'toggle('+i+','+j+')','sub')).join('')+'</div>':'')}
function toggle(i,j){let t=data.tasks[i],x=j==null?t:t.items[j];x.done=!x.done;if(j==null){if(x.done){stopTimer(t);t.completedAt=new Date().toISOString()}else delete t.completedAt;}save()}
function render(){
renderNavigation();
if(tab>=6){$('main').innerHTML=renderLife(tab);afterRender();return}
// legacy navigation replaced by Life OS
if(false)$('nav').innerHTML=['День','Неделя','Месяц','Год','Цели','Съёмки'].map((n,i)=>{let t=[0,1,3,4,5,2][i];return btn(icon([0,1,11,12,13,2][i])+n,'tab='+t+';render()',tab===t?'active':'flat')}).join('')
if(tab===3){$('main').innerHTML=calendarFilterBar()+monthView();afterRender();return}
if(tab===4){$('main').innerHTML=calendarFilterBar()+yearView();afterRender();return}
if(tab===5){$('main').innerHTML=goalsView();afterRender();return}
let a=tab===0?dayTasks(day):tasks(day),week=arr(7).map(i=>add(day,i-wd(day))),title=tab?fmt(week[0])+' — '+fmt(week[6]):fmt(day),controls=btn(icon(6),'shiftDay(-1)','flat mini','Назад')+btn('Сегодня','pick(today())','mini')+btn(icon(7),'shiftDay(1)','flat mini','Вперёд')
$('main').innerHTML=tab===2?contentStudio():'<div class="line between wrap"><div><small>'+ (tab?'НЕДЕЛЯ':fmt(day,{weekday:'long'}).toUpperCase())+' · '+day.slice(0,4)+' · МСК</small><h1>'+title+'</h1></div><div class="line">'+controls+btn(icon(4)+'Добавить','edit()','primary')+'</div></div>'+(tab?'<div class="week">'+week.map(d=>'<div class="box">'+btn(days[wd(d)]+' · '+fmt(d),"pick('"+d+"')",day===d?'active':'flat')+tasks(d).map(t=>'<div style="--c:'+cats[t.cat]+'">'+btn(t.time+' '+(t.done?'✓ ':'')+esc(t.name),'edit('+data.tasks.indexOf(t)+')','item')+'</div>').join('')+btn(icon(4),"edit(-1,'"+d+"')",'flat','Добавить дело')+'</div>').join('')+'</div>':
'<div class="layout"><section><div class="strip">'+week.map((d,i)=>btn(days[i]+'<b>'+Number(d.slice(-2))+'</b>',"pick('"+d+"')",d===day?'chosen':'flat'+(d===today()?' today':''))).join('')+'</div><div class="line between wrap"><h2>Расписание дня</h2><small>'+a.reduce((s,t)=>s+(t.done?0:t.len),0)+' мин осталось</small></div>'+dayTaskControls(day)+linkedDayItems(day)+(a.map(row).join('')||'<div class="empty">День свободен</div>'+btn('Добавить первое дело','edit()','wide'))+'</section><aside><div class="box hero"><img src="web.svg" alt=""><small>Выполнено</small><b>'+count(a)+' из '+a.length+'</b><progress max="'+(a.length||1)+'" value="'+count(a)+'"></progress></div>'+cal()+btn(icon(2)+'Съёмочные планы · '+data.projects.length,'tab=2;render()','wide')+'</aside></div>');if(tab===0){$('main').insertAdjacentHTML('afterbegin',dayOverview());}if(tab===1)$('main').insertAdjacentHTML('afterbegin',calendarFilterBar()+dayTaskControls(day));afterRender()}
const periods=['Неделя','Месяц','3 месяца','6 месяцев','Год','Несколько лет','Свой срок'];
const periodMonths={'Месяц':1,'3 месяца':3,'6 месяцев':6,'Год':12,'Несколько лет':36};
const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(+date(d));
const monthFirst=d=>d.slice(0,7)+'-01';
function nextMonth(d,n){const x=date(monthFirst(d));x.setUTCMonth(x.getUTCMonth()+n);return x.toISOString().slice(0,10)}
const monthLast=d=>add(nextMonth(d,1),-1);
function jumpMonth(n){const d=nextMonth(day,n);day=d;month=d;render()}
function jumpYear(n){const y=Number(day.slice(0,4))+n;if(y<1900||y>9998)return;day=y+'-01-01';month=day;render()}
function openMonth(d){day=monthFirst(d);month=day;tab=3;render()}
function selectMonthDay(d){day=d;month=monthFirst(d);render()}
function jumpToday(){day=today();month=monthFirst(day);render()}
const getGoal=id=>data.goals?.find(g=>g.id===id);
const goalChildren=id=>(data.goals||[]).filter(g=>g.parentId===id);
const goalDue=d=>(data.goals||[]).filter(g=>g.deadline===d);
const betweenGoals=(a,b)=>(data.goals||[]).filter(g=>g.start<=b&&g.deadline>=a&&(!g.parentId||g.deadline<=b));
const monthTasks=d=>data.tasks.filter(t=>t.day.slice(0,7)===d.slice(0,7)&&calendarAllowed(t)).sort((a,b)=>a.day.localeCompare(b.day)||(daySort==='По важности'?importance(b)-importance(a):0)||a.time.localeCompare(b.time));
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
function categoryDot(c){return '<i class="category-dot" style="--c:'+cats[c]+'"></i>'}
function monthCell(d,small=false){
 const a=tasks(d),goals=goalDue(d),deadlines=lifeDeadlines(d),selected=d===day,counts=[...new Set(a.map(t=>t.cat))];
 return '<button type="button" class="'+(small?'year-day':'month-cell')+(selected?' selected-day':'')+(d===today()?' current-day':'')+'" onclick="'+(small?'selectYearDay':'selectMonthDay')+"('"+d+"')"+'" aria-label="'+esc(fmt(d)+', '+a.length+' дел, '+goals.length+' целей')+'"><span class="cell-num">'+Number(d.slice(-2))+'</span><span class="day-dots">'+counts.slice(0,4).map(categoryDot).join('')+(goals.length||deadlines.length?'<i class="goal-dot"></i>':'')+'</span>'+(small?'':'<span class="cell-events">'+a.slice(0,3).map(t=>'<span draggable="true" data-task-id="'+esc(t.id)+'" class="cell-event '+(t.done?'cell-done':'')+'" style="--c:'+cats[t.cat]+'">'+esc(t.time+' '+t.name)+'</span>').join('')+(goals.length?'<span class="cell-goal">◎ '+esc(goals[0].name)+'</span>':'')+(deadlines.length?'<span class="cell-goal">◆ '+esc(deadlines[0].name)+'</span>':'')+(a.length>3?'<small>+'+(a.length-3)+' ещё</small>':'')+'</span>')+'</button>'
}
function calGrid(d,small=false){
 const first=monthFirst(d),last=monthLast(d),len=Number(last.slice(-2));return '<div class="'+(small?'year-grid':'month-grid')+'">'+days.map(x=>'<span class="weekday">'+(small?x.slice(0,1):x)+'</span>').join('')+Array.from({length:wd(first)},()=>'<span class="blank-cell"></span>').join('')+arr(len).map(i=>monthCell(add(first,i),small)).join('')+'</div>'
}
function selectYearDay(d){day=d;month=monthFirst(d);tab=3;render()}
function periodHeader(title,sub,prev,next,addAction,addTitle){return '<div class="line between wrap"><div><small>'+sub+'</small><h1>'+title+'</h1></div><div class="line wrap">'+btn(icon(6),prev,'flat mini','Назад')+btn('Сегодня','jumpToday()','mini')+btn(icon(7),next,'flat mini','Вперёд')+btn(icon(4)+addTitle,addAction,'primary')+'</div></div>'}
function goalsSummary(a,title,addFn){
 return '<div class="box period-goals"><div class="line between wrap"><h2>'+title+'</h2>'+btn(icon(4)+'Цель',addFn,'mini')+'</div>'+(a.length?a.map(g=>{let p=goalProgress(g.id);return '<div class="period-goal">'+btn('<strong>'+esc(g.name)+'</strong><small>'+esc(g.period)+' · до '+fmt(g.deadline)+'</small>',"openGoal('"+g.id+"')",'info')+'<span class="pink">'+p+'%</span></div><progress max="100" value="'+p+'"></progress>'}).join(''):'<p class="muted space">Пока нет целей на этот период.</p>')+'</div>'
}
function monthView(){
 const d=monthFirst(day),a=monthTasks(d),goals=betweenGoals(d,monthLast(d)),selected=dayTasks(day),due=goalDue(day);
 return periodHeader(cap(fmt(d,{month:'long',year:'numeric'})),'МЕСЯЦ · МСК','jumpMonth(-1)','jumpMonth(1)','edit(-1,day)','Дело')+
 '<div class="period-stats"><div class="box"><small>Запланировано</small><b>'+a.length+'</b></div><div class="box"><small>Выполнено</small><b>'+count(a)+'</b></div><div class="box"><small>Целей в периоде</small><b>'+goals.length+'</b></div></div>'+
 '<div class="month-layout"><div><div class="box big-calendar">'+calGrid(d)+'</div><div class="line wrap legend"><small>Цвета категорий</small>'+Object.keys(cats).map(c=>'<span>'+categoryDot(c)+esc(c)+'</span>').join('')+'<span><i class="goal-dot"></i>Срок цели</span></div></div><aside><div class="box selected-agenda"><div class="line between wrap"><h2>'+fmt(day,{weekday:'short',day:'numeric',month:'long'})+'</h2>'+btn('Открыть день',"pick('"+day+"')",'mini')+'</div>'+dayTaskControls(day)+(selected.length?selected.map(calendarDayTaskRow).join(''):'<p class="muted space">День свободен.</p>')+due.map(g=>btn('◎ '+esc(g.name),"openGoal('"+g.id+"')",'agenda-item pink')).join('')+lifeDeadlines(day).map(x=>btn('◆ '+esc(x.name),x.action,'agenda-item pink')).join('')+btn(icon(4)+'Дело на эту дату',"edit(-1,'"+day+"')",'wide')+'</div>'+goalsSummary(goals,'Цели месяца',"newPeriodGoal('Месяц','"+d+"','"+monthLast(d)+"')")+'</aside></div>'+
 '<section class="box month-agenda"><div class="line between"><h2>Все дела месяца</h2><small>'+a.length+'</small></div>'+ (a.length?[...new Set(a.map(t=>t.day))].map(date=>'<div class="agenda-group"><b>'+fmt(date,{weekday:'short',day:'numeric',month:'long'})+'</b>'+a.filter(t=>t.day===date).map(t=>'<div class="agenda-line">'+categoryDot(t.cat)+btn('<small>'+t.time+'</small> '+(t.done?'✓ ':'')+esc(t.name),'edit('+data.tasks.indexOf(t)+')','agenda-item '+(t.done?'agenda-done':''))+'</div>').join('')+'</div>').join(''):'<p class="empty">Пока нет запланированных дел.</p>')+'</section>'
}
function yearView(){
 const y=day.slice(0,4),first=y+'-01-01',last=y+'-12-31',a=data.tasks.filter(t=>t.day.slice(0,4)===y&&calendarAllowed(t)),gs=betweenGoals(first,last);
 return periodHeader(y,'ГОД · МСК','jumpYear(-1)','jumpYear(1)',"newPeriodGoal('Год','"+first+"','"+last+"')",'Цель')+
 '<div class="period-stats"><div class="box"><small>Запланировано</small><b>'+a.length+'</b></div><div class="box"><small>Выполнено</small><b>'+count(a)+'</b></div><div class="box"><small>Целей в периоде</small><b>'+gs.length+'</b></div></div><div class="year-layout">'+arr(12).map(i=>{const d=nextMonth(first,i),ta=monthTasks(d),g=goalDue(monthLast(d));return '<section class="box year-month"><div class="line between">'+btn(cap(fmt(d,{month:'long'})),"openMonth('"+d+"')",'month-title')+'<small>'+ta.length+' дел</small></div>'+calGrid(d,true)+'</section>'}).join('')+'</div>'+goalsSummary(gs,'Цели года',"newPeriodGoal('Год','"+first+"','"+last+"')")
}
function goalSelect(id){return '<label>Связанная цель<select name="goalId"><option value="">Без цели</option>'+(data.goals||[]).map(g=>'<option value="'+esc(g.id)+'" '+(g.id===id?'selected':'')+'>'+esc(g.name)+'</option>').join('')+'</select></label>'}
function goalProgress(id,visited=new Set()){
 if(visited.has(id))return 0;const g=getGoal(id);if(!g)return 0;visited=new Set(visited);visited.add(id);
 const children=goalChildren(id),projects=data.workProjects.filter(p=>p.goalId===id),linked=data.tasks.filter(t=>t.goalId===id&&!projects.some(p=>p.id===t.workProjectId)),okr=Number(g.target)>0?Math.max(0,Math.min(100,Math.round((Number(g.current)||0)/Number(g.target)*100))):null;
 if(g.manualProgress!==undefined&&g.manualProgress!==null&&g.manualProgress!=='')return Math.max(0,Math.min(100,Number(g.manualProgress)||0));if(g.done)return 100;const n=children.length+linked.length+projects.length+(okr!==null?1:0);if(!n)return 0;
 return Math.round((children.reduce((a,x)=>a+goalProgress(x.id,visited),0)+linked.filter(t=>t.done).length*100+projects.reduce((a,p)=>a+projectProgress(p),0)+(okr??0))/n)
}
function openGoal(id){tab=5;goalFilter='Все';goalStatus='Все';let g=getGoal(id),seen=new Set();while(g&&!seen.has(g.id)){expandedGoals.add(g.id);seen.add(g.id);g=getGoal(g.parentId)}render();document.getElementById('goal-'+id)?.scrollIntoView({block:'center',behavior:'smooth'})}
function toggleExpand(id){if(expandedGoals.has(id))expandedGoals.delete(id);else expandedGoals.add(id);render()}
function markGoal(id){let g=getGoal(id);if(g){g.done=!g.done;g.status=g.done?'Достигнута':'Активна';recordGoalHistory(g,'Статус: '+g.status);save()}}
function renderGoal(g,depth=0,seen=new Set()){
 if(seen.has(g.id))return '';seen=new Set(seen);seen.add(g.id);const p=goalProgress(g.id),kids=goalChildren(g.id),linkedProjects=data.workProjects.filter(p=>p.goalId===g.id),linked=data.tasks.filter(t=>t.goalId===g.id&&!linkedProjects.some(p=>p.id===t.workProjectId)).sort((a,b)=>(a.day+a.time).localeCompare(b.day+b.time)),open=expandedGoals.has(g.id);
 return '<article class="goal-card '+(depth?'child-goal':'')+'" id="goal-'+esc(g.id)+'" style="--c:'+cats[g.cat]+'"><div class="goal-top">'+check(g,"markGoal('"+g.id+"')")+btn('<strong>'+esc(g.name)+'</strong><small><span class="tag">'+esc(g.cat)+'</span> '+esc(g.period)+' · '+fmt(g.start)+' — '+fmt(g.deadline)+'</small>',"editGoal('"+g.id+"')",'info')+btn(open?'−':'+',"toggleExpand('"+g.id+"')",'mini','Раскрыть подцели')+'</div><div class="goal-progress"><progress max="100" value="'+p+'"></progress><b>'+p+'%</b></div><small>'+kids.length+' подцелей · '+linkedProjects.length+' проектов · '+linked.length+' дел'+(g.deadline<today()&&!g.done?' · срок прошёл':'')+'</small>'+(open?'<div class="goal-details">'+(g.notes?'<p class="note">'+esc(g.notes)+'</p>':'')+'<div class="line wrap space">'+btn(icon(4)+'Подцель',"newChild('"+g.id+"')",'mini')+btn(icon(4)+'Дело в календарь',"edit(-1,day,'"+g.id+"')",'mini')+btn('+ Проект',"editWorkProject('',{goalId:'"+safeId(g.id)+"',areaId:'"+safeId(g.areaId)+"'})",'mini')+'</div>'+linkedProjects.map(p=>btn('▤ '+esc(p.name)+' · '+projectProgress(p)+'%',"openLinkedProject('"+safeId(p.id)+"')",'agenda-item')).join('')+linked.map(t=>'<div class="goal-task">'+check(t,'toggle('+data.tasks.indexOf(t)+')')+btn('<strong>'+esc(t.name)+'</strong><small>'+fmt(t.day)+' · '+t.time+'</small>','edit('+data.tasks.indexOf(t)+')','info')+'</div>').join('')+kids.map(k=>renderGoal(k,depth+1,seen)).join('')+'</div>':'')+'</article>'
}
function goalsView(){
 const roots=(data.goals||[]).filter(g=>!g.parentId||!getGoal(g.parentId)),items=roots.filter(g=>(goalFilter==='Все'||g.period===goalFilter)&&(goalStatus==='Все'||(goalStatus==='Активные'?!g.done:g.done))),finished=roots.filter(g=>g.done).length;
 return '<div class="line between wrap"><div><small>ДОЛГОСРОЧНОЕ ПЛАНИРОВАНИЕ</small><h1>Цели</h1></div>'+btn(icon(4)+'Новая цель','editGoal()','primary')+'</div><div class="period-stats"><div class="box"><small>Основных целей</small><b>'+roots.length+'</b></div><div class="box"><small>Выполнено</small><b>'+finished+'</b></div><div class="box"><small>Подцелей</small><b>'+((data.goals||[]).length-roots.length)+'</b></div></div><div class="line wrap space goal-filters">'+['Все',...periods].map(x=>btn(x,"goalFilter='"+x+"';render()",goalFilter===x?'active mini':'mini')).join('')+'</div><div class="line wrap space">'+['Активные','Выполненные','Все'].map(x=>btn(x,"goalStatus='"+x+"';render()",goalStatus===x?'active mini':'flat mini')).join('')+'</div><section class="goal-list">'+(items.length?items.map(g=>renderGoal(g)).join(''):'<div class="box empty">Здесь появятся твои цели. Создай цель, разбей её на подцели и добавь дела в календарь.</div>')+'</section>'
}
function deadlineFrom(start,period){if(!validDay(start))return '';if(period==='Неделя')return add(start,6);const n=periodMonths[period];if(!n)return start;const target=nextMonth(start,n),dayNum=Number(start.slice(-2)),last=Number(monthLast(target).slice(-2));return add(target,Math.min(last,dayNum)-1-1)}
function autoDeadline(){const form=dlg.querySelector('form'),start=form.elements.start.value,period=form.elements.period.value;if(period!=='Свой срок')form.elements.deadline.value=deadlineFrom(start,period)}
function newPeriodGoal(period,start,deadline){editGoal('',{period,start,deadline})}
function newChild(parentId){let p=getGoal(parentId);editGoal('',{parentId,period:'Свой срок',start:p.start,deadline:p.deadline,cat:p.cat})}
function editGoal(id='',preset={}){return editGoalLife(id,preset)}
function shiftDay(n){day=add(day,tab?7*n:n);month=day.slice(0,7)+'-01';render()}
function modal(title,html,submit,del){dlg.innerHTML='<div class="line between"><h2>'+title+'</h2>'+btn(icon(8),'dlg.close()','flat','Закрыть')+'</div><form>'+html+(submit?'<div class="line between space">'+(del?btn('Удалить','removeItem()','flat pink'):'')+'<button class="primary">Сохранить</button></div>':'')+'</form>';dlg.querySelector('form').onsubmit=e=>{e.preventDefault();if(submit)submit(Object.fromEntries(new FormData(e.target)))};window.removeItem=()=>{if(confirm('Удалить запись?')){del();save()}};if(!dlg.open)dlg.showModal()}
const field=(title,k,v,type='text',attr='')=>'<label>'+title+'<input required type="'+type+'" name="'+k+'" value="'+esc(v)+'" '+attr+'></label>',nameField=t=>field('Название','name',t.name,'text','maxlength="150" pattern=".*\\S.*"'),area=(title,k,v)=>'<label>'+title+'<textarea rows="4" name="'+k+'">'+esc(v)+'</textarea></label>',flag=(k,v,title)=>'<label><input type="checkbox" name="'+k+'" '+(v?'checked':'')+'> '+title+'</label>'
function put(i,t){if(i>=0)trackTaskMove(data.tasks[i],t);if(clash(t)&&!confirm('Есть пересечение с другим делом. Сохранить это время?'))return
if(i<0)data.tasks.push(t);else data.tasks[i]=t;syncMeetingTask(t);day=t.day;month=day.slice(0,7)+'-01';save()}
function edit(i=-1,d=day,gid=''){return editTaskLife(i,d,gid)}
function move(i){let t=data.tasks[i];modal('Перенести','<p class="space">'+esc(t.name)+' · '+t.time+'</p><div class="line wrap">'+[15,30,60,1440].map(n=>btn(n===1440?'На день позже':'+'+n+' мин','later('+i+','+n+')','')).join('')+'</div><div class="space">'+btn('Выбрать дату и время','edit('+i+')','wide')+'</div>')}
function later(i,n){let t=data.tasks[i],m=start(t)+n;if(!t.fixed||confirm('Перенести закреплённое дело?'))put(i,{...t,day:new Date(m*60000).toISOString().slice(0,10),time:clock(m)})}
const current=()=>data.projects[project]
const validRef=v=>typeof v==='string'&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v)
function studio(){let p=current(),head='<div class="line between wrap"><h1>Съёмки</h1>'+btn(icon(4)+'Проект','plan(true)','primary')+'</div>';if(!p)return head+'<div class="empty">Создай первый проект и добавь кадры с референсами.</div>'
let a=p.shots
return '<section class="clip">'+head+'<select class="space" aria-label="Проект" onchange="project=this.selectedIndex;filter=&quot;Все&quot;;render()">'+data.projects.map((x,i)=>'<option '+(i===project?'selected':'')+'>'+esc(x.name)+'</option>').join('')+'</select><div class="box"><div class="line between"><h2>Идея</h2>'+btn('Изменить','plan()','mini')+'</div><p class="note">'+esc(p.ideas)+'</p></div><div class="line between space"><h2>Кадры · '+count(a)+' из '+a.length+'</h2>'+btn(icon(4)+'Кадр','shot()','primary')+'</div><progress value="'+count(a)+'" max="'+(a.length||1)+'"></progress><div class="line wrap space">'+['Все','Осталось','★ Обязательные',...cams].map(x=>btn(x,"filter='"+x+"';render()",filter===x?'active camera':'camera')).join('')+'</div>'+(a.map((t,i)=>{
 if(!(filter==='Все'||filter==='Осталось'&&!t.done||filter.startsWith('★')&&t.must||filter===t.cam))return ''
 let refs=(t.refs||[]).filter(validRef);
 return '<div class="shot-box"><div class="task '+(t.done?'done':'')+'">'+check(t,'mark('+i+')')+btn((t.must?'<span class="pink">★ </span>':'')+'<strong>'+esc(t.name)+'</strong>'+shotSummary(t),'shot('+i+')','info')+btn(t.cam,'cycle('+i+')','camera active','Сменить камеру')+'</div><div class="ref-strip">'+refs.map((r,j)=>'<button type="button" class="ref-thumb" onclick="viewRef('+i+','+j+')" aria-label="Открыть референс '+(j+1)+'"><img src="'+esc(r)+'" alt="Референс '+(j+1)+'" loading="lazy"></button>').join('')+btn('+ Фото','shot('+i+')','ref-add','Добавить или изменить референсы')+'</div></div>'
 }).join('')||'<p class="empty">Нет кадров по этому фильтру</p>')+'</section>'}
function viewRef(i,j){let t=current().shots[i],r=(t.refs||[]).filter(validRef)[j];if(r)modal('Референс','<img class="ref-large" src="'+esc(r)+'" alt="'+esc(t.name)+'"><p class="note">'+esc(t.name)+'</p>'+btn('Редактировать кадр','shot('+i+')','wide'))}
function cycle(i){let t=current().shots[i];t.cam=cams[(cams.indexOf(t.cam)+1)%cams.length];save()}
function mark(i){let t=current().shots[i];t.done=!t.done;save()}
function plan(fresh=false){let p=fresh?{id:uid(),shots:[]}:current();modal('Съёмочный проект',nameField(p)+area('Идеи и заметки','ideas',p.ideas),v=>{if(fresh){project=data.projects.push(p)-1;filter='Все'}Object.assign(p,v);save()},fresh?null:()=>{data.projects.splice(project,1);project=0;filter='Все'})}
let draftRefs=[],shotSession=0;
function shot(i=-1){
 let a=current().shots,t=a[i]||{id:uid()};draftRefs=[...(t.refs||[])].filter(validRef);shotSession++;
 modal('Кадр',nameField(t)+'<label>Камера<select name="cam">'+opts(cams,t.cam)+'</select></label>'+flag('must',t.must,'★ Обязательный кадр') +shotFields(t)+area('Заметки к кадру','notes',t.notes||'')+'<label>Фото-референсы<input id="refInput" type="file" accept="image/*" multiple onchange="attachRefs(this)"></label><div id="draftRefs" class="ref-strip"></div><small>До 12 фото на кадр. Фото сжимаются и остаются на устройстве.</small>',v=>{
  Object.assign(t,{name:v.name,cam:v.cam,notes:v.notes,must:!!v.must,refs:[...draftRefs],shootDay:v.shootDay||'',shootTime:v.shootTime||'',minutes:Number(v.minutes)||0,location:v.location||'',direction:v.direction||'',setup:v.setup||''});if(i<0)a.push(t);filter='Все';save()
 },i<0?null:()=>a.splice(i,1));paintDraft()
}
function paintDraft(){const el=$('#draftRefs');if(el)el.innerHTML=draftRefs.map((r,j)=>'<div class="ref-edit"><img src="'+esc(r)+'" alt="Референс '+(j+1)+'">'+btn('×','removeRef('+j+')','ref-delete','Убрать фото')+'</div>').join('')}
function removeRef(j){draftRefs.splice(j,1);paintDraft()}
async function resizeImage(file){
 const url=URL.createObjectURL(file)
 try {const image=new Image();image.src=url;await image.decode();
 const scale=Math.min(1,1440/Math.max(image.naturalWidth,image.naturalHeight));const c=document.createElement('canvas');
 c.width=Math.max(1,Math.round(image.naturalWidth*scale));c.height=Math.max(1,Math.round(image.naturalHeight*scale));
 const ctx=c.getContext('2d');ctx.fillStyle='#17151c';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(image,0,0,c.width,c.height);return c.toDataURL('image/jpeg',0.85)
 }finally{URL.revokeObjectURL(url)}
}
async function attachRefs(input){
 const token=shotSession, files=[...input.files], saveButton=dlg.querySelector('button.primary');input.disabled=true;if(saveButton)saveButton.disabled=true;
 try{for(const f of files){if(!dlg.open||token!==shotSession)break;if(draftRefs.length>=12){alert('На один кадр можно добавить до 12 фото.');break}
 try{const r=await resizeImage(f);if(token!==shotSession||!dlg.open)break;draftRefs.push(r);paintDraft()}catch(e){alert('Не удалось открыть '+f.name+'. Попробуй JPG, PNG или WebP.')}}}
 finally{input.value='';input.disabled=false;if(saveButton)saveButton.disabled=false}
}
$('#settings').innerHTML=icon(3)
$('#settings').onclick=()=>modal('Настройки','<p class="space">Время московское. Изменения сохраняются на устройстве и синхронизируются с личной облачной копией. Резервная копия включает фото.</p>'+btn('Синхронизировать сейчас','syncNow(true)','wide')+ '<p class="muted">'+esc(syncStatus)+' · '+(offlineReady?'Офлайн готов':'Офлайн ещё не готов')+'</p>'+btn('Скачать копию','backup()','wide')+btn('Защитить локальные данные','persistStorage()','wide')+'<label>Загрузить копию<input type="file" accept=".json" onchange="restore(this.files[0])"></label><p class="muted">На Android открой меню Chrome и выбери «Добавить на главный экран».</p>')
async function persistStorage(){if(navigator.storage?.persist){let yes=await navigator.storage.persist();alert(yes?'Хранилище защищено от автоматической очистки браузером.':'Браузер не предоставил постоянное хранилище. Скачивай резервные копии.')}else alert('Функция недоступна в этом браузере.')}
function backup(){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));a.download='Divan-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)}
async function restore(file){if(!file)return;try{let v=JSON.parse(await file.text());if(!v.tasks.every(t=>Object.hasOwn(cats,t.cat)&&typeof t.name==='string'&&Array.isArray(t.items)&&t.items.every(x=>typeof x.name==='string')&&Number.isInteger(t.len)&&/^\d{4}-\d\d-\d\d$/.test(t.day)&&/^\d\d:\d\d$/.test(t.time)&&Number.isFinite(start(t)))||!v.projects.every(p=>typeof p.name==='string'&&p.shots.every(t=>typeof t.name==='string'&&cams.includes(t.cam))))throw Error();if(v.goals!==undefined&&(!Array.isArray(v.goals)||!v.goals.every(g=>g&&typeof g.name==='string'&&periods.includes(g.period)&&validDay(g.start)&&validDay(g.deadline)&&g.start<=g.deadline&&Object.hasOwn(cats,g.cat))))throw Error();if(confirm('Заменить все местные данные из копии?')){for(const p of v.projects)for(const t of p.shots)t.refs=(Array.isArray(t.refs)?t.refs:[]).filter(validRef).slice(0,12);if(v.goals===undefined)v.goals=data.goals;for(const k of LIFE_COLLECTIONS)if(v[k]===undefined)v[k]=data[k];normalizeIds(v);if(!lifeValidExtra(v))throw Error('Некорректные данные LIFE OS');data=v;project=tab=0;filter='Все';save()}}catch{alert('Не удалось прочитать копию')}}
function normalizeIds(v){lifeMigrate(v);v.goals||=[];for(const g of v.goals)g.id||=uid();for(const p of v.projects){p.id||=uid();for(const t of p.shots)t.id||=uid()}}
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const hasData=d=>d.tasks.length||d.projects.length||(d.goals||[]).length||lifeHasCustom(d);
const copy=v=>structuredClone(v);
function mergeEntity(base,local,remote,conflicts,path){
 if(equal(local,base))return remote;
 if(equal(remote,base)||equal(local,remote))return local;
 if(base&&local&&remote&&typeof base==='object'&&typeof local==='object'&&typeof remote==='object'&&!Array.isArray(base)&&!Array.isArray(local)&&!Array.isArray(remote)){
 const o={};for(const k of new Set([...Object.keys(base),...Object.keys(local),...Object.keys(remote)])){
 const value=['shots','sets','cards'].includes(k)?mergeList(base[k]||[],local[k]||[],remote[k]||[],conflicts,path+'/кадры'):mergeEntity(base[k],local[k],remote[k],conflicts,path+'/'+k);
 if(value!==undefined)o[k]=value
 }return o}
 conflicts.push(path);return local;
}
function mergeList(b,l,r,conflicts,path){
 const bm=new Map(b.map(t=>[t.id,t])),lm=new Map(l.map(t=>[t.id,t])),rm=new Map(r.map(t=>[t.id,t]));
 return [...new Set([...lm.keys(),...rm.keys(),...bm.keys()])].map(id=>mergeEntity(bm.get(id),lm.get(id),rm.get(id),conflicts,path+'/'+(lm.get(id)?.name||rm.get(id)?.name||bm.get(id)?.name||id))).filter(Boolean)
}
function mergeData(b,l,r,c){const v={tasks:mergeList(b.tasks,l.tasks,r.tasks,c,'Дела'),projects:mergeList(b.projects,l.projects,r.projects,c,'Съёмки'),goals:mergeList(b.goals||[],l.goals||[],r.goals||[],c,'Цели')};for(const k of LIFE_COLLECTIONS)v[k]=mergeList(b[k]||[],l[k]||[],r[k]||[],c,k);return lifeMigrate(v)}
async function syncNow(manual=false){
 syncStatus='Локальная копия · без облака';status();
 if(manual)alert('Эта версия хранит данные только на устройстве. Для синхронизации используй закрытый планировщик; переноси данные через резервную копию JSON осознанно.');
}
