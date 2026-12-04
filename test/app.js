(() => {
"use strict";
const API_URL="https://kzezuaziblfphjczbbit.supabase.co/functions/v1/phonerecord-import";
const TEST_IMPORT_LIMIT=1;
const $=id=>document.getElementById(id);
const state={zip:null,entries:[],files:[],contacts:{},duplicates:{},busy:false,failed:[],lastUploadedRecordingId:"d52c61ea-aac7-40e3-b5ec-32d2030825c8"};
// HTTP header values must be ISO-8859-1. The importer key is ASCII, so discard
// invisible/non-ASCII characters accidentally introduced by copy/paste.
const key=()=>$("apiKey").value.replace(/[^\x20-\x7E]/g,"").trim();
function updateKeyStatus(){const raw=$("apiKey").value;const cleaned=key();const n=cleaned.length;const el=$("keyStatus");el.textContent="Введено: "+raw.length+" символов."+(raw.length!==n?" · после очистки ключа: "+n+" символов (пробелы и неподдерживаемые знаки не учитываются).":"");$("scanButton").disabled=!state.zip||n===0||state.busy;$("transcribeButton").disabled=n===0||state.busy;}
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const sizeText=n=>n<1048576?(n/1024).toFixed(0)+" KB":(n/1048576).toFixed(1)+" MB";
function dateParts(name){const m=/^(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})\.aac$/i.exec(name);if(!m)throw Error("Неверное имя аудиофайла: "+name);return m.slice(1).map(Number);}
function localTimestamp(name,zone){
 const [y,mo,d,h,mi,s]=dateParts(name),target=Date.UTC(y,mo-1,d,h,mi,s);let guess=target;
 const fmt=new Intl.DateTimeFormat("en-GB",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"});
 for(let i=0;i<4;i++){const p=Object.fromEntries(fmt.formatToParts(new Date(guess)).map(x=>[x.type,x.value]));const shown=Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second);guess+=target-shown;}
 if(!Number.isFinite(guess))throw Error("Некорректная дата "+name);return new Date(guess).toISOString();
}
async function hashBlob(blob){const d=await crypto.subtle.digest("SHA-256",await blob.arrayBuffer());return Array.from(new Uint8Array(d),b=>b.toString(16).padStart(2,"0")).join("");}
async function apiFetch(options={}){const apiKey=key();if(!apiKey)throw Error("Введи PHONERECORD_IMPORT_API_KEY.");let r;try{r=await fetch(API_URL,{...options,headers:{...(options.headers||{}),"x-phonerecord-import-api-key":apiKey}});}catch(e){if(e?.name==="TimeoutError"||e?.name==="AbortError")throw Error("Сервер не ответил за 30 секунд. Проверка Neon прервана; аудиофайл не загружался.");throw Error("Не удалось связаться с сервером: "+(e?.message||"ошибка сети"));}const data=await r.json().catch(()=>({error:"Некорректный ответ сервера"}));if(!r.ok){const detail=data.expectedLength!==undefined?" (длина ключа на сервере: "+data.expectedLength+", на сайте: "+data.receivedLength+")":"";throw Error((data.error||("HTTP "+r.status))+detail);}return data;}
function busy(v){state.busy=v;$("scanButton").disabled=v||!state.zip||key().length===0;$("importButton").disabled=v||!state.files.some(f=>!f.duplicate);}
function log(msg,type=""){const el=document.createElement("div");if(type)el.className=type;el.textContent=msg;$("log").appendChild(el);$("log").scrollTop=$("log").scrollHeight;}
function progress(done,total){const p=total?Math.round(done/total*100):0;$("progressBar").style.width=p+"%";$("progressPercent").textContent=p+"%";$("progressLabel").textContent=done+" из "+total+" файлов обработано";}
function render(){
 const body=$("fileRows"),shown=state.files.slice(0,100);
 body.innerHTML=shown.map(f=>{const c=state.contacts[f.folderPhone],unmatched=!c;const status=f.duplicate?'<span class="row-state duplicate">Уже есть</span>':unmatched?'<span class="row-state unmatched">Нет контакта</span>':'<span class="row-state new">Новая запись</span>';const contact=c?esc(c.display_name||c.phone_e164)+"<small>Telegram ID: "+esc(c.telegram_user_id)+"</small>":'<span class="row-state unmatched">Не сопоставлен</span>';return "<tr><td><strong>"+esc(f.filename)+"</strong><small>"+esc(f.folderPhone)+" · "+sizeText(f.size)+"</small></td><td>"+esc(new Date(f.recordedAt).toLocaleString())+"</td><td>"+contact+"</td><td>"+status+"</td></tr>";}).join("");
 $("tableFoot").textContent=state.files.length>100?"Показаны первые 100 из "+state.files.length+" файлов. Все записи участвуют в проверке.":state.files.length+" файлов в архиве.";
 const n=state.files.filter(f=>!f.duplicate);$("totalCount").textContent=state.files.length;$("newCount").textContent=n.length;$("duplicateCount").textContent=state.files.length-n.length;$("unmatchedCount").textContent=n.filter(f=>!state.contacts[f.folderPhone]).length;$("importButton").disabled=!n.length||state.busy;$("importButton").querySelector("span").textContent=n.length?"Загрузить один тестовый звонок":"Нет новых записей";
}
async function chooseZip(file){
 if(!file)return;if(!/\.zip$/i.test(file.name)){alert("Выбери ZIP-архив.");return;}
 state.zip=file;state.entries=[];state.files=[];$("resultsPanel").classList.add("hidden");$("progressPanel").classList.add("hidden");$("fileTitle").textContent=file.name;$("fileSubtitle").textContent=sizeText(file.size)+" · готов к проверке";updateKeyStatus();
}
async function scan(){
 if(!state.zip||!key()){alert("Укажи PHONERECORD_IMPORT_API_KEY и выбери ZIP-архив.");return;}busy(true);$("scanButton").querySelector("span").textContent="Распаковка и проверка…";
 try{
  const zone=$("timezone").value.trim();new Intl.DateTimeFormat("en-US",{timeZone:zone}).format(new Date());
  const zip=await JSZip.loadAsync(state.zip,{checkCRC32:false}),entries=[];
  zip.forEach((path,e)=>{if(e.dir)return;const m=/^PhoneRecord\/(\d{5,20})\/(\d{8}_\d{6}\.aac)$/i.exec(path);if(m)entries.push({path,entry:e,folderPhone:m[1],filename:m[2]});});
  if(!entries.length)throw Error("Не найдены файлы PhoneRecord/номер/ГГГГММДД_ЧЧММСС.aac");
  const manifest=[];
  for(let i=0;i<entries.length;i++){const e=entries[i],blob=await e.entry.async("blob");if(blob.size>104857600)throw Error(e.path+" превышает лимит 100 MB.");e.size=blob.size;e.sha256=await hashBlob(blob);e.recordedAt=localTimestamp(e.filename,zone);manifest.push({folderPhone:e.folderPhone,filename:e.filename,sha256:e.sha256,recordedAt:e.recordedAt,size:e.size});$("fileSubtitle").textContent="Проверка SHA-256: "+(i+1)+" / "+entries.length;}
  $("fileSubtitle").textContent="SHA-256 готов. Сверка контактов и дубликатов с Neon…";
  const result=await apiFetch({method:"POST",headers:{"Content-Type":"application/json"},signal:AbortSignal.timeout(30000),body:JSON.stringify({action:"inspect",files:manifest})});
  state.entries=entries;state.contacts=result.contacts||{};state.duplicates=result.duplicates||{};state.files=entries.map(e=>({...e,duplicate:!!state.duplicates[e.sha256]}));render();$("resultsPanel").classList.remove("hidden");if(state.lastUploadedRecordingId){$("verifyButton").classList.remove("hidden");$("verifyButton").disabled=false;$("verifyStatus").textContent="Готов к проверке";}$("scanStatus").textContent="Проверка завершена";$("fileSubtitle").textContent=entries.length+" аудиофайлов проверено";$("resultsPanel").scrollIntoView({behavior:"smooth",block:"start"});
 }catch(e){alert("Не удалось проверить архив: "+e.message);}finally{$("scanButton").querySelector("span").textContent="Проверить архив";busy(false);}
}

async function transcribeApprovedCalls(){
 const button=$("transcribeButton");
 if(!key()){alert("Укажи PHONERECORD_IMPORT_API_KEY.");return;}
 button.disabled=true;$("transcribeStatus").textContent="Проверяю семь тестовых записей и отправляю на распознавание…";
 try{
  const result=await apiFetch({method:"POST",headers:{"Content-Type":"application/json"},signal:AbortSignal.timeout(60000),body:JSON.stringify({action:"transcribe-imports"})});
  const outcomes=result.outcomes||[];
  const submitted=outcomes.filter(x=>x.status==="submitted").length;
  const already=outcomes.filter(x=>x.status==="already_started").length;
  const failures=outcomes.filter(x=>x.http_status>=300);
  $("transcribeStatus").textContent="Отправлено: "+submitted+"; уже запущено/готово: "+already+"; ошибок: "+failures.length+"."+(failures.length?" Первая ошибка: "+(failures[0].error||failures[0].status):"");
  for(const item of outcomes){log("Транскрибация "+item.recording_id+": "+item.status+(item.error?" — "+item.error:""),item.status==="submitted"?"ok":item.http_status>=300?"err":"warn");}
  button.dataset.finished=String(outcomes.length===7&&failures.length===0);
 }catch(e){$("transcribeStatus").textContent="Не удалось запустить: "+e.message;log("Запуск транскрибации: "+e.message,"err");}
 finally{button.disabled=!key()||button.dataset.finished==="true";}
}

async function uploadOne(f){const blob=await f.entry.async("blob"),form=new FormData();form.append("metadata",JSON.stringify({folderPhone:f.folderPhone,filename:f.filename,sha256:f.sha256,recordedAt:f.recordedAt,size:f.size}));form.append("file",blob,f.filename);return apiFetch({method:"POST",body:form});}

async function verifyUploaded(){
 const recordingId=state.lastUploadedRecordingId;
 if(!recordingId){alert("Сначала загрузи один пробный звонок.");return;}
 const button=$("verifyButton");button.disabled=true;$("verifyStatus").textContent="Скачивание и проверка SHA-256…";busy(true);
 try{
  const result=await apiFetch({method:"POST",headers:{"Content-Type":"application/json"},signal:AbortSignal.timeout(30000),body:JSON.stringify({action:"verify",recordingId})});
  if(result.sha256_match&&result.size_match){
   $("verifyStatus").textContent="Успешно: размер и SHA-256 совпадают";
   log("Проверка Storage: SHA-256 совпадает с Neon; размер "+result.size_bytes+" байт.","ok");
  }else{
   $("verifyStatus").textContent="ОШИБКА: контрольные значения не совпадают";
   log("Проверка не пройдена: size_match="+result.size_match+", sha256_match="+result.sha256_match,"err");
  }
 }catch(e){
  $("verifyStatus").textContent="Ошибка проверки: "+e.message;
  log("Проверка скачанного файла: "+e.message,"err");
 }finally{button.disabled=false;busy(false);}
}

async function importFiles(files){
 if(!key()){alert("Укажи PHONERECORD_IMPORT_API_KEY.");return;}busy(true);$("progressPanel").classList.remove("hidden");$("progressPanel").scrollIntoView({behavior:"smooth",block:"start"});$("log").innerHTML="";$("retryButton").classList.add("hidden");
 let done=0,uploaded=0,skipped=0,failed=0;const queue=[...files];state.failed=[];progress(0,queue.length);$("progressTitle").textContent="Импорт выполняется";$("progressStatus").textContent="В процессе";
 const worker=async()=>{while(queue.length){const f=queue.shift();try{const r=await uploadOne(f);if(r.uploaded){uploaded++;f.duplicate=true;state.lastUploadedRecordingId=r.recording_id;$("verifyButton").classList.remove("hidden");$("verifyButton").disabled=false;$("verifyStatus").textContent="Готов к проверке";log("Загружено: "+f.folderPhone+"/"+f.filename,"ok");}else{skipped++;f.duplicate=true;log("Пропуск (дубликат): "+f.filename,"warn");}}catch(e){failed++;state.failed.push(f);log("Ошибка "+f.filename+": "+e.message,"err");}done++;progress(done,files.length);$("uploadedCount").textContent=uploaded;$("skippedCount").textContent=skipped;$("failedCount").textContent=failed;}};
 await Promise.all([worker(),worker()]);$("progressTitle").textContent=failed?"Импорт завершён с ошибками":"Импорт завершён";$("progressStatus").textContent=failed?"Нужна проверка":"Готово";if(failed)$("retryButton").classList.remove("hidden");render();busy(false);
}
$("zipFile").addEventListener("change",e=>chooseZip(e.target.files[0]));$("apiKey").addEventListener("input",updateKeyStatus);updateKeyStatus();$("scanButton").addEventListener("click",scan);$("importButton").addEventListener("click",()=>{const first=state.files.find(f=>!f.duplicate);if(first)importFiles([first]);});$("retryButton").addEventListener("click",()=>{const retry=[...state.failed];state.failed=[];importFiles(retry);});$("verifyButton").addEventListener("click",verifyUploaded);$("transcribeButton").addEventListener("click",transcribeApprovedCalls);
const drop=$("dropzone");["dragenter","dragover"].forEach(n=>drop.addEventListener(n,e=>{e.preventDefault();drop.classList.add("dragover");}));["dragleave","drop"].forEach(n=>drop.addEventListener(n,e=>{e.preventDefault();drop.classList.remove("dragover");}));drop.addEventListener("drop",e=>chooseZip(e.dataTransfer.files[0]));$("timezone").value=Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC";
})();