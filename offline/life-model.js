const LIFE_AREAS=[
 ['health','Здоровье','#7ed4bd',5],['mind','Психологическое состояние','#b8a1ff',5],['music','Музыка и вокал','#9d9aff',5],['brand','DIVANGELION и соцсети','#ff8cbd',4],['education','Образование и ЕГЭ','#dfcf88',4],['finance','Финансы','#8dd59d',5],['sport','Спорт','#72beee',4],['art','Творчество','#c6a3f1',3],['work','Работа','#e87580',2],['relationship','Отношения','#fa9ba7',2],['social','Друзья и социальная жизнь','#ffc18f',2],['home','Быт и пространство','#a9b9cb',2],['rest','Отдых','#b9bccc',5]
];
const LIFE_METRICS=[
 ['sleep','health','Сон','ч','average'],['steps','health','Шаги','шагов','sum'],['activity','health','Активность','мин','sum'],['wellbeing','health','Самочувствие','1–5','average'],['water','health','Вода','мл','sum'],['meal_regular','health','Регулярность питания','1–5','average'],['recovery','rest','Восстановление','мин','sum'],
 ['workouts','sport','Тренировки','шт','sum'],['vocal','music','Вокал','мин','sum'],['practice','music','Музыкальная практика','мин','sum'],['ableton','music','Ableton','мин','sum'],['demos','music','Демо','шт','sum'],['albums','music','Прослушанные альбомы','шт','sum'],
 ['twitch','brand','Twitch · подписчики','чел','last'],['tiktok','brand','TikTok · подписчики','чел','last'],['telegram','brand','Telegram · подписчики','чел','last'],['youtube','brand','YouTube · подписчики','чел','last'],['avg_online','brand','Средний онлайн','чел','average'],['peak_online','brand','Пиковый онлайн','чел','max'],['posts','brand','Публикации','шт','sum'],['views','brand','Просмотры','шт','sum'],['donations','brand','Донаты','₽','sum'],['study','education','Учебное время','мин','sum'],['topics','education','Пройденные темы','шт','sum'],['mock','education','Пробный экзамен','балл','last'],['income','finance','Доходы','₽','sum'],['expense','finance','Расходы','₽','sum'],['obligations','finance','Обязательства','₽','last']
];
const LIFE_COLLECTIONS=['areas','metrics','metricLogs','checkins','workProjects','inbox','notes','habits','habitLogs','reviews','balanceReviews','voiceMemos','learningItems','financeEntries','savingGoals','workOrders','aiAdvice','contentLinks','reminders','meetingRequests','focusLogs','rewardRules','houseRoutines','routineLogs','pets','petRecords','people','personEvents','smmProfiles','smmReviews','adCampaigns','psychSessions','psychProfiles','musicReferences','medicalReports','medicalResults','uiPrefs','inventory','healthDiary','recoveryNotes','financeSchedule','achievements','musicProjects','measurements','contentIdeas','exercises','workouts','workoutPrograms','meals','foodLibrary','alarms','studyMaterials','imports','calendarLinks'];
const LIFE_AREA_MAP={'Личное':'relationship','Стрим':'brand','Дом':'home','Спорт':'sport','Творчество':'art','Отдых':'rest','Учёба':'education','Работа':'work'};
const LIFE_STATES=['Физическая энергия','Умственная энергия','Социальная энергия','Эмоциональное состояние','Концентрация','Тревожность','Качество сна'];
const LIFE_MODES=['Восстановительный','Стандартный','Повышенный ресурс'];
const LIFE_PRIORITIES=['Низкий','Средний','Высокий','Главный'];
const LIFE_PROJECT_STATUS=['Идея','Запланировано','В работе','Пауза','Завершено'];
const LIFE_GOAL_KINDS=['Жизненная стратегия','Долгосрочная','Годовая','Квартальная','Месячная','Проект / этап','Подцель'];
const LIFE_GOAL_STATES=['Активна','Пауза','Достигнута','Неактуальна'];
function lifeMigrate(v){
 if(!v||typeof v!=='object')return v;
 for(const k of LIFE_COLLECTIONS)if(!Array.isArray(v[k]))v[k]=k==='areas'?LIFE_AREAS.map(([id,name,color,priority])=>({id,name,color,priority})):k==='metrics'?LIFE_METRICS.map(([id,areaId,name,unit,aggregation])=>({id,areaId,name,unit,aggregation})):[];
 v.goals||=[];v.schemaVersion=5;return v
}
function lifeAreaFor(t){return t.areaId||LIFE_AREA_MAP[t.cat]||'art'}
function lifeHasCustom(d){return LIFE_COLLECTIONS.some(k=>!['areas','metrics'].includes(k)&&(d[k]||[]).some(x=>true))}
function lifeValidExtra(v){
 if(!v||v.schemaVersion!==5)return false;
 const validID=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,150}$/.test(id);
 for(const k of LIFE_COLLECTIONS){
  const a=v[k];if(!Array.isArray(a)||a.length>30000)return false;
  const ids=new Set();for(const x of a){if(!x||typeof x!=='object'||!validID(x.id)||ids.has(x.id))return false;ids.add(x.id)}
 }
 return v.balanceReviews.every(x=>lifeISO(x.date)&&x.scores&&typeof x.scores==='object'&&!Array.isArray(x.scores)&&Object.values(x.scores).every(n=>Number.isInteger(n)&&n>=1&&n<=10))&&v.areas.every(x=>typeof x.name==='string'&&x.name.length<=150&&/^#[0-9a-f]{6}$/i.test(x.color)&&Number.isInteger(x.priority)&&x.priority>=1&&x.priority<=5)&&v.metrics.every(x=>typeof x.name==='string'&&typeof x.unit==='string'&&['sum','average','last','max'].includes(x.aggregation))
}
const LIFE_IMPORT_TYPES=['task','task_update','metric','meal','food','note','project','material','flashcard','workout','exercise','calendar_event','checkin','content_link','content_link_review','content_idea','reminder','pet','pet_update','pet_record','person','person_update','person_event','smm_profile','smm_review','ad_campaign','music_reference','music_reference_review','medical_report','medical_result','measurement','health_diary','recovery','achievement','inventory_item','music_project','finance_schedule'];
const PET_TYPES=['Еда','Анализы','Ветеринар','Прививки','Лекарства','Вес','Уход','Наблюдение'];
const PERSON_EVENT_TYPES=['Поддержка','Сложный опыт','Нейтрально / смешанное'];
const PERSON_TAGS=['Поддержка','Забота','Уважение границ','Выполненная договорённость','Давление','Игнорирование границ','Обесценивание','Нарушение договорённости','Конфликт','Другое'];
const MEASURE_FIELDS=[['weight','Вес','кг','⚖'],['height','Рост','см','↕'],['waist','Талия','см','◌'],['hips','Бёдра','см','◯'],['chest','Грудь','см','♡'],['underbust','Под грудью','см','◌'],['neck','Шея','см','◌'],['arm','Рука','см','✦'],['thigh','Бедро','см','✦'],['calf','Голень','см','✦']];
const lifeISO=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T12:00:00Z'));
const lifeClock=s=>typeof s==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const lifeStr=(s,max=200)=>typeof s==='string'&&s.trim().length>0&&s.length<=max;
const lifeNumber=(n,min=0,max=1e12)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
const lifeOptionalNumber=(n,min=0,max=1e12)=>n===null||n===undefined||lifeNumber(n,min,max);
const lifeText=(s,m=4000)=>typeof s==='string'?s.slice(0,m):'';
const lifeDupKey=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(s);
async function lifeBatchId(payload){let b=new TextEncoder().encode(JSON.stringify(payload));let digest=await crypto.subtle.digest('SHA-256',b);return 'imp_'+Array.from(new Uint8Array(digest)).map(x=>x.toString(16).padStart(2,'0')).join('').slice(0,32)}
function lifePreview(data,payload){
 if(!payload||payload.version!==1||!Array.isArray(payload.operations)||payload.operations.length<1||payload.operations.length>100)throw Error('Нужен JSON с version: 1 и от 1 до 100 operations.');
 let operations=payload.operations.map(op=>{
  if(!op||!LIFE_IMPORT_TYPES.includes(op.type))throw Error('Неизвестный тип записи.');
  const t=op.type;
  const needName=!['task_update','metric','flashcard','checkin','content_link_review','pet_update','person_update','music_reference_review','measurement'].includes(t);
  if(needName&&!lifeStr(op.name))throw Error('Укажи название: '+t);
  const needDate=['task','calendar_event','metric','meal','workout','checkin','reminder','pet_record','person_event','smm_review','ad_campaign','medical_report','measurement','health_diary','recovery','achievement','finance_schedule'].includes(t);
  if(needDate&&!lifeISO(op.date))throw Error('Укажи дату YYYY-MM-DD для '+t);
  if(['task','calendar_event'].includes(t)&&(!lifeClock(op.time)||!lifeNumber(op.minutes,1,1440)||!Number.isInteger(op.minutes)))throw Error('У задачи должны быть время HH:MM и целое число минут.');
  if(t==='task_update'&&(!data.tasks.some(x=>x.id===op.id)||op.date!==undefined&&!lifeISO(op.date)||op.time!==undefined&&!lifeClock(op.time)))throw Error('Задача не найдена или дата/время некорректны.');
  if(t==='metric'&&(!data.metrics.some(x=>x.id===op.metric_id)||!lifeNumber(op.value)))throw Error('Неизвестный показатель или значение.');
  if(['meal','food'].includes(t)&&!['kcal','protein','fat','carbs'].every(k=>lifeOptionalNumber(op[k],0,100000)))throw Error('КБЖУ должны быть числами или null.');
  if(t==='meal'&&op.time!==undefined&&!lifeClock(op.time))throw Error('У записи питания время HH:MM.');
  if(t==='flashcard'&&(!data.studyMaterials.some(x=>x.id===op.material_id)||!lifeStr(op.question,2000)||!lifeStr(op.answer,6000)))throw Error('У карточки должны быть материал, вопрос и ответ.');
  if(t==='workout'&&(!lifeOptionalNumber(op.minutes,0,1440)||op.sets!==undefined&&(!Array.isArray(op.sets)||!op.sets.every(s=>data.exercises.some(e=>e.id===s.exercise_id)&&lifeOptionalNumber(s.weight,0,10000)&&lifeOptionalNumber(s.reps,0,10000)&&lifeNumber(s.sets||1,1,100)))))throw Error('Проверь упражнение, нагрузку и подходы.');
  if(t==='checkin'&&!(op.scores||[]).every(n=>n==null||Number.isInteger(n)&&n>=1&&n<=5))throw Error('Оценки состояния от 1 до 5 или null.');
  if(t==='material'&&op.cards!==undefined&&(!Array.isArray(op.cards)||op.cards.length>100||!op.cards.every(c=>c&&lifeStr(c.question,2000)&&lifeStr(c.answer,6000))))throw Error('Проверь карточки материала.');
  if(t==='content_link'){try{let u=new URL(op.url);if(u.protocol!=='https:'||u.username||u.password)throw Error()}catch{throw Error('Нужна HTTPS-ссылка.')}} 
  if(t==='content_link_review'&&!data.contentLinks.some(x=>x.id===op.link_id))throw Error('Ссылка для разбора не найдена.');
  if(t==='content_idea'&&op.link_id&&!data.contentLinks.some(x=>x.id===op.link_id))throw Error('Ссылка для идеи не найдена.');
  if(t==='reminder'&&!lifeClock(op.time))throw Error('У напоминания должно быть время HH:MM.');
  if(t==='pet_update'&&!data.pets.some(x=>x.id===op.id)||t==='person_update'&&!data.people.some(x=>x.id===op.id))throw Error('Карточка не найдена.');
  if(t==='pet_record'&&(!data.pets.some(x=>x.id===op.pet_id)||!PET_TYPES.includes(op.record_type)))throw Error('Проверь питомца и тип записи.');
  if(t==='person_event'&&(!data.people.some(x=>x.id===op.person_id)||!PERSON_EVENT_TYPES.includes(op.category)))throw Error('Проверь человека и категорию события.');
  if(t==='music_reference'&&!['Исполнитель','Трек','Альбом'].includes(op.kind))throw Error('Укажи тип музыкального референса.');
  if(t==='music_reference_review'&&!data.musicReferences.some(x=>x.id===op.reference_id))throw Error('Референс не найден.');
  if(t==='medical_report'&&op.results!==undefined&&(!Array.isArray(op.results)||op.results.length>100||!op.results.every(r=>r&&lifeStr(r.name)&&lifeStr(r.value))))throw Error('В каждом результате нужны название и значение из бланка.');
  if(t==='medical_result'&&(!data.medicalReports.some(x=>x.id===op.report_id)||typeof op.value!=='string'||!op.value.trim()))throw Error('Выбери обследование и укажи значение в исходном виде.');
  if(t==='measurement'&&!MEASURE_FIELDS.every(([k])=>lifeOptionalNumber(op[k],0.01,1000)))throw Error('Замеры — положительные числа или null.');
  if(t==='measurement'&&!MEASURE_FIELDS.some(([k])=>typeof op[k]==='number'))throw Error('Нужен хотя бы один замер.');
  if(t==='recovery'&&![op.before,op.after].every(n=>n==null||Number.isInteger(n)&&n>=1&&n<=5))throw Error('Самочувствие: 1–5 или null.');
  if(t==='finance_schedule'&&(!lifeNumber(op.amount,0.01,1e9)||!['Доход','Расход'].includes(op.direction)))throw Error('Проверь сумму и направление платежа.');
  if(t==='inventory_item'&&(!lifeOptionalNumber(op.quantity,0,1e9)||!lifeOptionalNumber(op.threshold,0,1e9)))throw Error('Проверь количество и порог.');
  return structuredClone(op)
 });return {version:1,operations}
}
function lifeSyncMeeting(data,t){
 if(t&&lifeISO(t.day)&&lifeClock(t.time)){let o=data.workOrders.find(x=>x.id===t.workOrderId);if(o)Object.assign(o,{date:t.day,time:t.time,minutes:t.len,name:t.name});let ad=data.adCampaigns.find(x=>x.id===t.adId);if(ad)Object.assign(ad,{date:t.day,time:t.time,name:t.name.replace(/^Реклама: /,'')});}
 if(!t?.meetingId||!lifeISO(t.day)||!lifeClock(t.time))return;let m=data.meetingRequests.find(x=>x.id===t.meetingId);if(!m)return;let changed=m.proposedDate!==t.day||m.proposedTime!==t.time;m.proposedDate=t.day;m.proposedTime=t.time;m.duration=t.len;m.taskId=t.id;if(changed)for(let r of data.reminders.filter(x=>x.meetingId===m.id&&!x.done&&x.leadMinutes!=null)){let at=new Date(Date.parse(t.day+'T'+t.time+'Z')-Number(r.leadMinutes)*60000);r.date=at.toISOString().slice(0,10);r.time=at.toISOString().slice(11,16);r.notes='Начало '+t.day+' '+t.time}}
function lifeApply(data,draft){
 const p=lifePreview(data,draft.payload);let applied=0;
 for(const [i,o] of p.operations.entries()){
  const id=draft.id+'_'+i,t=o.type,date=o.date,common={id,name:lifeText(o.name,200),notes:lifeText(o.notes),areaId:data.areas.some(a=>a.id===o.area_id)?o.area_id:''};
  const append=(key,x)=>{if(!data[key].some(y=>y.id===x.id)){data[key].push(x);applied++}};
  if(t==='task'||t==='calendar_event'){
   const categories=Object.keys(LIFE_AREA_MAP),cat=categories.includes(o.category)?o.category:'Личное';
   const eventKey=t==='calendar_event'&&lifeDupKey(o.external_id)?o.external_id:null;
   const found=eventKey?data.tasks.find(x=>x.externalId===eventKey):null;
   if(found){Object.assign(found,{name:o.name,day:date,time:o.time,len:o.minutes,fixed:true});applied++}
   else append('tasks',{...common,day:date,time:o.time,len:o.minutes,cat,items:Array.isArray(o.checklist)?o.checklist.filter(x=>lifeStr(x)).map(name=>({name})):[],fixed:t==='calendar_event'||!!o.fixed,externalId:eventKey||undefined})
  }else if(t==='task_update'){const x=data.tasks.find(x=>x.id===o.id);if((o.date&&o.date!==x.day)||(o.time&&o.time!==x.time)){x.moves=(x.moves||0)+1;x.moveHistory=[...(x.moveHistory||[]),{from:x.day+' '+x.time,to:(o.date||x.day)+' '+(o.time||x.time),at:new Date().toISOString()}].slice(-100)}if(o.date)x.day=o.date;if(o.time)x.time=o.time;if(typeof o.done==='boolean'){x.done=o.done;if(o.done&&x.activeSince){x.actualSeconds=Math.round((x.actualSeconds||0)+(Date.now()-x.activeSince)/1000);delete x.activeSince}}if(lifeNumber(o.actual_minutes,0,100000))x.actualSeconds=o.actual_minutes*60;lifeSyncMeeting(data,x);applied++
  }else if(t==='metric')append('metricLogs',{id,metricId:o.metric_id,date,value:o.value,notes:common.notes});
  else if(t==='meal'||t==='food'){let x={...common,portion:lifeText(o.portion,200),source:o.source==='Оценка по фото'?'Оценка по фото':'Вручную',kcal:o.kcal??null,protein:o.protein??null,fat:o.fat??null,carbs:o.carbs??null};if(t==='meal')append('meals',{...x,date,time:o.time||'12:00',type:lifeText(o.meal_type,40)||'Другое'});if(t==='food'||o.remember===true){let same=data.foodLibrary.find(f=>f.name.toLowerCase()===x.name.toLowerCase()&&f.portion===x.portion);if(!same)append('foodLibrary',{...x,id:id+'_food'})}}
  else if(t==='note')append('notes',{...common,date:o.date||new Date().toISOString().slice(0,10),kind:lifeText(o.kind,40)||'Заметка',driveUrl:lifeText(o.drive_url,2000)});
  else if(t==='project')append('workProjects',{...common,status:'Идея',priority:'Средний',deadline:lifeISO(o.deadline)?o.deadline:''});
  else if(t==='exercise')append('exercises',{...common,group:lifeText(o.group,100),unit:lifeText(o.unit,40)||'кг'});
  else if(t==='workout')append('workouts',{...common,date,type:lifeText(o.workout_type,50)||'Силовая',minutes:o.minutes??null,feeling:lifeText(o.feeling,50),sets:(o.sets||[]).map((s,j)=>({id:id+'_s'+j,exerciseId:s.exercise_id,weight:s.weight??null,reps:s.reps??null,sets:s.sets||1,notes:lifeText(s.notes)}))});
  else if(t==='material')append('studyMaterials',{...common,date:o.date||new Date().toISOString().slice(0,10),type:lifeText(o.material_type,40)||'Урок',status:'Изучаю',author:lifeText(o.author,200),source:lifeText(o.source,2000),position:lifeText(o.position,100),summary:lifeText(o.summary,16000),takeaways:lifeText(o.takeaways,12000),cards:(o.cards||[]).map((c,j)=>({id:id+'_c'+j,question:lifeText(c.question,2000),answer:lifeText(c.answer,6000),source:lifeText(c.source,500)}))});
  else if(t==='flashcard'){let m=data.studyMaterials.find(x=>x.id===o.material_id);m.cards||=[];if(!m.cards.some(x=>x.id===id)){m.cards.push({id,question:o.question,answer:o.answer,source:lifeText(o.source,500)});applied++}}
  else if(t==='content_link'){let u=new URL(o.url).href;if(!data.contentLinks.some(x=>x.url===u))append('contentLinks',{...common,url:u,created:lifeISO(o.date)?o.date:new Date().toISOString().slice(0,10),status:'На разбор',platform:lifeText(o.platform,40)||'Другие'})}
  else if(t==='content_link_review'){let r=data.contentLinks.find(x=>x.id===o.link_id);r.analysis=lifeText(o.analysis,16000);r.idea=lifeText(o.idea,8000);r.status='Разобрано';applied++}
  else if(t==='content_idea'){let r=data.contentLinks.find(x=>x.id===o.link_id);append('contentIdeas',{...common,platform:['YouTube','TikTok','Telegram','Twitch','Музыка','Другое'].includes(o.platform)?o.platform:'YouTube',format:lifeText(o.format,40)||'Видео',script:lifeText(o.script,12000),status:'Идея',created:lifeISO(o.date)?o.date:new Date().toISOString().slice(0,10),refs:[],sourceLinkId:r?.id,sourceUrl:r?.url});if(r){r.status='В идеи';r.ideaIds=[...new Set([...(r.ideaIds||[]),id])]}}
  else if(t==='reminder')append('reminders',{...common,date,time:o.time,type:lifeText(o.reminder_type,40)||'Договорённость',priority:LIFE_PRIORITIES.includes(o.priority)?o.priority:'Высокий',person:lifeText(o.person,100),done:false});
  else if(t==='pet'||t==='person'||t==='pet_update'||t==='person_update'){
   const pet=t.startsWith('pet'),key=pet?'pets':'people',fields=pet?['name','species','birthday','food','vet','notes']:['name','birthday','connection','important','interests','communication','boundaries','observations','selfReports','notes'];
   let x=t.endsWith('_update')?data[key].find(y=>y.id===o.id):{id};
   for(const k of fields)if(typeof o[k]==='string')x[k]=lifeText(o[k],k==='name'?200:4000);
   if(t.endsWith('_update'))applied++;else if(!data[key].some(y=>y.name.trim().toLowerCase()===x.name.trim().toLowerCase()))append(key,x)
  }
  else if(t==='pet_record')append('petRecords',{...common,petId:o.pet_id,date,type:o.record_type,result:lifeText(o.result),value:lifeText(o.value,200),source:lifeText(o.source,250)});
  else if(t==='person_event')append('personEvents',{...common,personId:o.person_id,date,category:o.category,tag:PERSON_TAGS.includes(o.tag)?o.tag:'Другое',source:lifeText(o.source,100)||'Мой опыт',impact:lifeText(o.impact),response:lifeText(o.response)});
  else if(t==='smm_profile')append('smmProfiles',{...common,kind:lifeText(o.kind,60)||'Конкурент / референс',platform:lifeText(o.platform,60),url:lifeText(o.url,2000),audience:lifeText(o.audience,4000),positioning:lifeText(o.positioning,4000)});
  else if(t==='smm_review')append('smmReviews',{...common,date,source:lifeText(o.source,4000),findings:lifeText(o.findings,16000),ideas:lifeText(o.ideas,12000),next:lifeText(o.next,6000)});
  else if(t==='ad_campaign')append('adCampaigns',{...common,date,time:lifeClock(o.time)?o.time:'12:00',platform:lifeText(o.platform,60),partner:lifeText(o.partner,200),status:'Идея',budget:lifeText(o.budget,200),result:lifeText(o.result,4000)});
  else if(t==='music_reference')append('musicReferences',{...common,date:lifeISO(date)?date:new Date().toISOString().slice(0,10),kind:o.kind,artist:lifeText(o.artist,200),url:lifeText(o.url,2000),genre:lifeText(o.genre,200),status:lifeText(o.status,60)||'В списке',favorite:!!o.favorite,sound:lifeText(o.sound,4000),ideas:lifeText(o.ideas,4000),history:lifeText(o.history,12000),sources:lifeText(o.sources,4000)});
  else if(t==='music_reference_review'){let x=data.musicReferences.find(x=>x.id===o.reference_id);for(let k of ['history','sources','genre'])if(typeof o[k]==='string')x[k]=lifeText(o[k],k==='history'?12000:4000);if(typeof o.sound==='string')x.analysisSound=lifeText(o.sound);if(typeof o.ideas==='string')x.analysisIdeas=lifeText(o.ideas);applied++}
  else if(t==='medical_report'){append('medicalReports',{...common,date,kind:lifeText(o.kind,60)||'Анализы',clinic:lifeText(o.clinic,200),doctor:lifeText(o.doctor,200),conclusion:lifeText(o.conclusion,8000),questions:lifeText(o.questions,4000)});for(const [j,r] of (o.results||[]).entries())append('medicalResults',{id:id+'_r'+j,reportId:id,name:lifeText(r.name,200),value:lifeText(r.value,200),unit:lifeText(r.unit,100),range:lifeText(r.range,200),flag:lifeText(r.flag,100),notes:lifeText(r.notes)})}
  else if(t==='medical_result')append('medicalResults',{...common,reportId:o.report_id,value:lifeText(o.value,200),unit:lifeText(o.unit,100),range:lifeText(o.range,200),flag:lifeText(o.flag,100)});
  else if(t==='measurement')append('measurements',{id,date,notes:common.notes,...Object.fromEntries(MEASURE_FIELDS.map(([k])=>[k,o[k]??null]))});
  else if(t==='health_diary')append('healthDiary',{...common,date,kind:lifeText(o.kind,60),details:lifeText(o.details,8000),source:lifeText(o.source,200)});
  else if(t==='recovery')append('recoveryNotes',{...common,date,kind:lifeText(o.kind,60),before:o.before??null,after:o.after??null});
  else if(t==='achievement')append('achievements',{...common,date,kind:lifeText(o.kind,60),url:lifeText(o.url,2000)});
  else if(t==='inventory_item')append('inventory',{...common,kind:lifeText(o.kind,60),quantity:o.quantity??null,threshold:o.threshold??null,unit:lifeText(o.unit,100)});
  else if(t==='music_project')append('musicProjects',{...common,deadline:lifeISO(o.deadline)?o.deadline:'',stage:lifeText(o.stage,60)||'Идея',completed:[],next:lifeText(o.next,1000)});
  else if(t==='finance_schedule')append('financeSchedule',{...common,date,amount:o.amount,direction:o.direction,repeat:lifeText(o.repeat,40)||'Нет',paid:false});
  else if(t==='checkin'){let x=data.checkins.find(x=>x.id===date);if(!x){x={id:date,date};data.checkins.push(x)}for(let j=0;j<7;j++)if(o.scores?.[j]!==undefined)x['s'+j]=o.scores[j];if(o.notes)x.notes=lifeText(o.notes);applied++}
 }
 draft.status='Применён';draft.appliedAt=new Date().toISOString();draft.count=applied;return applied
}

function lifePaymentEntry(d,id){return d.financeEntries.find(e=>e.scheduleId===id)}
function lifePaymentPaid(d,p){return !!lifePaymentEntry(d,p.id)||!!p.paid}
function lifePaymentNext(date,repeat,anchor){let d=new Date(date+'T12:00:00Z');if(repeat==='Каждую неделю'){d.setUTCDate(d.getUTCDate()+7);return d.toISOString().slice(0,10)}if(!['Каждый месяц','Каждый год'].includes(repeat))return '';let day=Number(anchor)||d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+(repeat==='Каждый год'?12:1));let max=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(day,max));return d.toISOString().slice(0,10)}
function lifeSettlePayment(d,id,actual,existingId=''){let p=d.financeSchedule.find(x=>x.id===id);if(!p)return null;let e=lifePaymentEntry(d,id);if(e){p.paid=true;return e}
 if(existingId){e=d.financeEntries.find(x=>x.id===existingId&&!x.scheduleId&&x.type===p.direction);if(!e)return null}
 else {if(!actual||!lifeISO(actual.date)||!lifeNumber(actual.amount,.01,1e9))return null;e={id:'pay_'+id.slice(0,140),name:p.name,date:actual.date,amount:Math.round(actual.amount*100)/100,type:p.direction,category:actual.category||p.category||'Другое',notes:p.notes||'',...(p.orderId?{orderId:p.orderId}:{}),...(p.adId?{adId:p.adId}:{})};d.financeEntries.push(e)}
 e.scheduleId=id;if(p.orderId&&!e.orderId)e.orderId=p.orderId;if(p.adId&&!e.adId)e.adId=p.adId;p.paid=true;for(let r of (d.reminders||[]).filter(r=>r.financeScheduleId===id))r.done=true;let date=lifePaymentNext(p.date,p.repeat,p.anchorDay);if(date&&!d.financeSchedule.some(x=>x.previousScheduleId===id)){let next={...p,id:'next_'+(p.seriesId||p.id.slice(0,90))+'_'+date,date,paid:false,anchorDay:p.anchorDay||Number(p.date.slice(-2)),previousScheduleId:id,seriesId:p.seriesId||p.id.slice(0,90)};d.financeSchedule.push(next)}return e
}
function lifeDeleteFinanceEntry(d,id){let e=d.financeEntries.find(x=>x.id===id);if(!e)return;d.financeEntries=d.financeEntries.filter(x=>x.id!==id);if(e.scheduleId){let p=d.financeSchedule.find(x=>x.id===e.scheduleId);if(p&&!lifePaymentEntry(d,p.id))p.paid=false}}
