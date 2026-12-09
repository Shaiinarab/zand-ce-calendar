(function(){
"use strict";
var names=["فروردین","اردیبهشت","خرداد","تیر","مرداد","شهریور","مهر","آبان","آذر","دی","بهمن","اسفند"];
var weekdays=["شنبه","یکشنبه","دوشنبه","سه‌شنبه","چهارشنبه","پنجشنبه","جمعه"];
var fmt=new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn",{year:"numeric",month:"numeric",day:"numeric",timeZone:"Asia/Tehran"});
var numberFmt=new Intl.NumberFormat("fa-IR");
var data=null,selected=null,viewYear=null,viewMonth=null,localKey="sace-calendar-local-draft-v1";
function pDate(date){var p={};fmt.formatToParts(date).forEach(function(x){if(x.type==="year"||x.type==="month"||x.type==="day")p[x.type]=Number(x.value)});return p}
function key(y,m,d){return String(y).padStart(4,"0")+"-"+String(m).padStart(2,"0")+"-"+String(d).padStart(2,"0")}
function keyOf(p){return key(p.year,p.month,p.day)}
function fromKey(k){var a=k.split("-").map(Number);return {year:a[0],month:a[1],day:a[2]}}
function fa(n){return numberFmt.format(n)}
function jalaliMonthDates(y,m){
 var start=Date.UTC(y+621,0,1,12),end=Date.UTC(y+623,0,1,12),out=[];
 for(var ms=start;ms<end;ms+=86400000){var d=new Date(ms),p=pDate(d);if(p.year===y&&p.month===m)out.push(d)}
 return out;
}
function inPeriod(dateKey,period){return dateKey>=period.start&&dateKey<=period.end}
function blackoutFor(k){return (data.policy.blackout_periods||[]).find(function(b){return inPeriod(k,b)})||null}
function labelStatus(s){var map={"proposed-unconfirmed":"پیشنهادی، تأییدنشده","concept-after-blackout":"ایده پس از بازگشایی","recurring-concept":"چرخه پیشنهادی","confirmed":"تأییدشده","cancelled":"لغوشده"};return map[s]||s}
function statusClass(s){return s==="confirmed"?"confirmed":s==="cancelled"?"cancelled":"proposed"}
function allExactEvents(k){return (data.events||[]).filter(function(e){return e.date===k&&e.status!=="cancelled"})}
function selectedDateCopy(k){var p=fromKey(k),b=blackoutFor(k),ev=allExactEvents(k);var title=names[p.month-1]+" "+fa(p.year)+"، "+fa(p.day);var html="<b>"+title+"</b>";if(b)html+="<span class='blocked-label'>⛔ "+b.reason_fa+"</span>";if(ev.length)ev.forEach(function(e){html+="<span>"+e.title+" · "+labelStatus(e.status)+"</span>"});if(!b&&!ev.length)html+="<span>رویداد قطعی ثبت نشده است.</span>";document.getElementById("selectedDay").innerHTML=html}
function renderCalendar(){
 if(!data)return;
 var days=jalaliMonthDates(viewYear,viewMonth);if(!days.length)return;
 document.getElementById("monthTitle").textContent=names[viewMonth-1]+" "+fa(viewYear);
 document.getElementById("monthSub").textContent=fa(days.length)+" روز";
 var today=pDate(new Date()),todayKey=keyOf(today),first=days[0],offset=(first.getUTCDay()+1)%7;
 var start=new Date(first.getTime()-offset*86400000),html=weekdays.map(x=>"<div class='weekday'>"+x+"</div>").join("");
 for(var i=0;i<42;i++){
  var d=new Date(start.getTime()+i*86400000),p=pDate(d),k=keyOf(p),same=p.year===viewYear&&p.month===viewMonth,b=blackoutFor(k),ev=allExactEvents(k);
  var cls="calendar-day"+(same?"":" outside")+(k===todayKey?" today":"")+(b?" blocked":"")+(k===selected?" selected":"");
  var title=ev.length?ev.map(x=>x.title).join("، "):"";
  html+="<button type='button' class='"+cls+"' data-day='"+k+"' aria-label='"+names[p.month-1]+" "+p.day+" "+p.year+(b?"، بازه ممنوع":"")+(title?"، "+title:"")+"'>";
  html+="<span class='day-number'>"+fa(p.day)+"</span>";
  if(b)html+="<span class='day-label blocked-label'>عدم برنامه</span>";
  else if(ev.length)html+="<span class='event-marker'>"+ev[0].title+"</span>";
  html+="</button>";
 }
 document.getElementById("calendarGrid").innerHTML=html;
 document.querySelectorAll("[data-day]").forEach(function(btn){btn.addEventListener("click",function(){selected=btn.dataset.day;renderCalendar();selectedDateCopy(selected)})});
 if(!selected||!sameMonthKey(selected,viewYear,viewMonth))selected=keyOf(pDate(days[0]));
 selectedDateCopy(selected);
}
function sameMonthKey(k,y,m){if(!k)return false;var p=fromKey(k);return p.year===y&&p.month===m}
function moveMonth(delta){viewMonth+=delta;if(viewMonth<1){viewMonth=12;viewYear--}if(viewMonth>12){viewMonth=1;viewYear++}renderCalendar()}
function renderEvents(){
 var list=document.getElementById("eventList");
 var events=data.events||[];
 if(!events.length){list.textContent="رویدادی ثبت نشده است.";return}
 list.innerHTML=events.map(function(e){
  var when=e.date?"تاریخ: "+e.date:e.window?"پنجره پیشنهادی: "+e.window.start+" تا "+e.window.end:e.available_after?"زودتر از "+e.available_after+" برنامه‌ریزی نشود":"بدون تاریخ";
  var topics=e.topics?("<ul>"+e.topics.map(x=>"<li>"+x+"</li>").join("")+"</ul>"):"";
  var sessions=e.sessions?("<div class='session-list'>"+e.sessions.map(s=>"<div class='session'><b>روز "+fa(s.day)+" · "+s.title+"</b><span>"+s.topics.join(" · ")+"</span></div>").join("")+"</div>"):"";
  return "<article class='event-card'><div class='event-meta'><span>"+e.type+"</span><span>"+labelStatus(e.status)+"</span><span>"+when+"</span></div><h3>"+e.title+"</h3><p>"+(e.description_fa||"")+"</p>"+topics+sessions+(e.note_fa?"<p class='note'>"+e.note_fa+"</p>":"")+(e.planning_rule_fa?"<p class='note'>"+e.planning_rule_fa+"</p>":"")+"</article>";
 }).join("");
}
function validateImported(obj){
 if(!obj||obj.schema_version!=="1.0.0"||!obj.policy||!Array.isArray(obj.events)||!Array.isArray(obj.policy.blackout_periods))throw new Error("ساختار JSON با تقویم SACE سازگار نیست.");
 (obj.policy.blackout_periods||[]).forEach(function(b){if(!/^\d{4}-\d{2}-\d{2}$/.test(b.start)||!/^\d{4}-\d{2}-\d{2}$/.test(b.end)||b.start>b.end)throw new Error("بازه ممنوع معتبر نیست.")});
 obj.events.forEach(function(e){if(e.date){if(!/^\d{4}-\d{2}-\d{2}$/.test(e.date))throw new Error("تاریخ رویداد معتبر نیست: "+e.id);var hit=obj.policy.blackout_periods.some(b=>e.date>=b.start&&e.date<=b.end);if(hit&&e.status==="confirmed")throw new Error("رویداد قطعی داخل بازه ممنوع است: "+e.id)}});
 return true;
}
function saveLocal(obj){try{localStorage.setItem(localKey,JSON.stringify(obj))}catch(_){throw new Error("ذخیره محلی در این مرورگر در دسترس نیست.")}}
function download(name,text){var blob=new Blob([text],{type:"application/json;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url)}
function refreshAll(){renderCalendar();renderEvents();document.getElementById("dataStatus").textContent="داده نسخه "+data.schema_version+(localStorage.getItem(localKey)?" · پیش‌نویس محلی فعال":" · منبع canonical");}
async function init(){
 try{
  var r=await fetch("./calendar.json",{cache:"no-store"});if(!r.ok)throw new Error("calendar.json دریافت نشد");data=await r.json();validateImported(data);
  try{var local=localStorage.getItem(localKey);if(local){var parsed=JSON.parse(local);validateImported(parsed);data=parsed;document.getElementById("importStatus").textContent="وضعیت: پیش‌نویس محلی بازیابی شد."}}catch(_){}
  var now=pDate(new Date());viewYear=now.year;viewMonth=now.month;
  document.getElementById("todayLabel").textContent="امروز: "+fa(now.day)+" "+names[now.month-1]+" "+fa(now.year);
  document.getElementById("prevMonth").addEventListener("click",()=>moveMonth(-1));document.getElementById("nextMonth").addEventListener("click",()=>moveMonth(1));
  document.getElementById("downloadCanonical").addEventListener("click",()=>fetch("./calendar.json").then(x=>x.text()).then(t=>download("sace-calendar.json",t)));
  document.getElementById("exportJson").addEventListener("click",()=>download("sace-calendar-draft.json",JSON.stringify(data,null,2)));
  document.getElementById("importJson").addEventListener("change",async function(e){var f=e.target.files[0];if(!f)return;try{var obj=JSON.parse(await f.text());validateImported(obj);data=obj;saveLocal(obj);document.getElementById("importStatus").textContent="وضعیت: پیش‌نویس معتبر وارد و فقط محلی ذخیره شد.";refreshAll()}catch(err){document.getElementById("importStatus").textContent="خطا: "+err.message}});
  refreshAll();
 }catch(e){document.getElementById("calendarGrid").innerHTML="<p class='calendar-loading'>خطا در خواندن تقویم: "+e.message+"</p>";document.getElementById("dataStatus").textContent="خطا در بارگذاری";}
}
if(typeof Intl==="undefined"||!Intl.DateTimeFormat.prototype.formatToParts){document.getElementById("calendarGrid").textContent="برای تقویم شمسی پویا، مرورگر به‌روز لازم است."}else{init()}
}());
