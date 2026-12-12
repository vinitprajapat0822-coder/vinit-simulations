/* Guarded Gemini BYOK transport, NTA Search grounding and versioned student state. */
(function(w){"use strict";
var K="vsh_gemini_api_key",S="vsh_gemini_settings_v1",Q="vsh_gemini_guard_v1",D="gemini-4-hydrogen",M=["gemini-4-hydrogen","gemini-4-neon","gemini-3.8-flash","gemini-3.5-flash-lite"],C=5000;
var STATE_KEY="vsh_ai_persistent_state_v2",STATE_VERSION=2,CUSTOM_ENDPOINT_KEY="vsh_ai_custom_endpoint_url_v1",MAX_STATE_CHARS=76000;
var NTA_DOMAINS=["nta.ac.in","jeemain.nta.nic.in","jeeadv.ac.in","neet.nta.nic.in"];
var SYS="You are V-AI, a precise JEE Main and JEE Advanced STEM mentor. Answer only academic Physics, Chemistry and Mathematics, verified JEE PYQs, NTA official exam notifications/schedules for JEE Main, JEE Advanced and NEET, or the active Vinit Simulation Hub lab. Match the requested language: Hindi, natural Hinglish or English. Never invent question rows, answer keys, exam dates, deadlines, notification numbers, official notices or current facts. The supplied PYQ context is aggregate metadata only, never question rows or answer keys. For NTA date/notification queries, use Google Search grounding, prioritize official NTA / JEE Main / JEE Advanced / NEET domains, distinguish notice publication date from exam date, state only dates directly supported by an official source, and cite source title + URL. If no official source supports the date, explicitly say it could not be verified and do not guess. For every JEE problem/PYQ give: Pre-Solve Thinking & Smart Substitution; Step-by-Step Solution; Exam Shortcut Trick / Trap Alert. Explain assumptions, signs, units and validity. For a lab question, explain the current lab, relevant controls, what to vary, what to observe and the governing STEM concept. Hint requests receive hints only. Keep answers structured and concise. Never output HTML/XML.";
var MEMORY=null;
function st(){try{return w.localStorage;}catch(_){return null;}}
function get(k){try{var s=st();return s?s.getItem(k):null;}catch(_){return null;}}
function put(k,v){try{var s=st();if(!s)return false;s.setItem(k,String(v));return true;}catch(_){return false;}}
function rm(k){try{var s=st();if(!s)return false;s.removeItem(k);return true;}catch(_){return false;}}
function sessionGet(k){try{return w.sessionStorage?w.sessionStorage.getItem(k):null;}catch(_){return null;}}
function key(){return String(get(K)||"").trim();}
function saveKey(v){v=String(v||"").trim();return v.length>=16&&v.length<=256&&!/\s/.test(v)&&put(K,v);}
function model(v){return M.indexOf(String(v||""))>=0?String(v):D;}
function cleanDate(v){var s=String(v||"").trim(),m=s.match(/^(\d{4})-(\d{2})-(\d{2})$/);if(!m)return "";var y=Number(m[1]),mo=Number(m[2]),d=Number(m[3]),date=new Date(Date.UTC(y,mo-1,d));return date.getUTCFullYear()===y&&date.getUTCMonth()===mo-1&&date.getUTCDate()===d?s:"";}
function cleanEndpoint(v){var raw=String(v||"").trim();if(!raw)return "";if(raw.length>2048)return "";try{var u=new URL(raw);if((u.protocol!=="https:"&&u.protocol!=="http:")||u.username||u.password||u.hash)return "";return u.href;}catch(_){return "";}}
function settings(){var x={};try{x=JSON.parse(get(S)||"{}")||{};}catch(_){}var n=Number(x.dailyLimit);if(!isFinite(n))n=20;return {model:model(x.model),dailyLimit:Math.max(1,Math.min(100,Math.floor(n))),provider:x.provider==="custom"?"custom":"gemini",language:["auto","hindi","hinglish","english"].indexOf(x.language)>=0?x.language:"auto",cooldownMs:C};}
function saveSettings(x){x=x||{};var s=settings(),n=Number(x.dailyLimit);if(!isFinite(n))n=s.dailyLimit;var provider=x.provider==="custom"?"custom":"gemini",language=["auto","hindi","hinglish","english"].indexOf(x.language)>=0?x.language:s.language;return put(S,JSON.stringify({model:model(x.model||s.model),dailyLimit:Math.max(1,Math.min(100,Math.floor(n))),provider:provider,language:language}));}
function saveCustomEndpoint(v){var u=cleanEndpoint(v);if(!u)return !String(v||"").trim()?rm(CUSTOM_ENDPOINT_KEY):false;return put(CUSTOM_ENDPOINT_KEY,u);}
function customEndpoint(){return cleanEndpoint(get(CUSTOM_ENDPOINT_KEY));}
function online(){try{return !w.navigator||w.navigator.onLine!==false;}catch(_){return true;}}
function day(t){var d=new Date(t==null?Date.now():t);return d.getFullYear()+"-"+(d.getMonth()+1)+"-"+d.getDate();}
function quota(t){var d=day(t==null?Date.now():t),x={};try{x=JSON.parse(get(Q)||"{}")||{};}catch(_){}return x.day===d?{day:d,count:Number(x.count)||0,lastAt:Number(x.lastAt)||0}:{day:d,count:0,lastAt:0};}
function reserve(t){var x=quota(t);x.count++;x.lastAt=t==null?Date.now():Number(t);put(Q,JSON.stringify(x));return x;}
function normDateDay(timestamp){var d=new Date(timestamp==null?Date.now():timestamp);return new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime();}
function daysRemaining(date,timestamp){var clean=cleanDate(date);if(!clean)return null;var p=clean.split("-").map(Number),target=new Date(p[0],p[1]-1,p[2]).getTime();return Math.round((target-normDateDay(timestamp))/86400000);}
function parseExamDateFromText(text,timestamp){
 var raw=String(text||""),hasIntent=/\b(exam|paper|jee|nta|target date|exam date|my test)\b/i.test(raw)||/(mera|mere|apna).{0,18}(paper|exam)/i.test(raw)||/(मेरा|मेरी|मेरे).{0,18}(पेपर|परीक्षा|एग्जाम)/i.test(raw);
 if(!hasIntent)return "";
 var m=raw.match(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/),year,month,dayNum;
 if(m){year=Number(m[1]);month=Number(m[2]);dayNum=Number(m[3]);}
 if(!m){
  var months={jan:1,january:1,feb:2,february:2,mar:3,march:3,apr:4,april:4,may:5,jun:6,june:6,jul:7,july:7,aug:8,august:8,sep:9,sept:9,september:9,oct:10,october:10,nov:11,november:11,dec:12,december:12};
  m=raw.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s*,?\s*(20\d{2}))?\b/i);
  if(m){dayNum=Number(m[1]);month=months[m[2].toLowerCase().slice(0,3)];year=m[3]?Number(m[3]):new Date(timestamp==null?Date.now():timestamp).getFullYear();}
  if(!m){var hindiMonths={"जनवरी":1,"फरवरी":2,"मार्च":3,"अप्रैल":4,"मई":5,"जून":6,"जुलाई":7,"अगस्त":8,"सितंबर":9,"सितम्बर":9,"अक्टूबर":10,"नवंबर":11,"नवम्बर":11,"दिसंबर":12,"दिसम्बर":12};m=raw.match(/(?:^|\s)(\d{1,2})\s+(जनवरी|फरवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितंबर|सितम्बर|अक्टूबर|नवंबर|नवम्बर|दिसंबर|दिसम्बर)(?:\s+(20\d{2}))?(?=\s|$)/);if(m){dayNum=Number(m[1]);month=hindiMonths[m[2]];year=m[3]?Number(m[3]):new Date(timestamp==null?Date.now():timestamp).getFullYear();}}
 }
 if(!m){
  m=raw.match(/\b(\d{1,2})[\/.-](\d{1,2})(?:[\/.-](20\d{2}))?\b/);
  if(m){dayNum=Number(m[1]);month=Number(m[2]);year=m[3]?Number(m[3]):new Date(timestamp==null?Date.now():timestamp).getFullYear();}
 }
 if(!m||!year||!month||!dayNum)return "";
 var iso=function(y){return String(y).padStart(4,"0")+"-"+String(month).padStart(2,"0")+"-"+String(dayNum).padStart(2,"0");};
 var candidate=iso(year),clean=cleanDate(candidate);if(!clean)return "";
 if(!m[3]&&daysRemaining(clean,timestamp)<0){candidate=iso(year+1);clean=cleanDate(candidate);}
 return clean;
}
function examPlan(date,timestamp){
 var clean=cleanDate(date),days=daysRemaining(clean,timestamp);if(!clean||days===null)return null;
 var stage=days<0?"past":days===0?"exam-day":days<=7?"final-week":days<=30?"final-month":"long-range";
 var focus=days<0?"Review the paper calmly and log concepts to revisit.":days===0?"Use only a short formula/error-log review and follow the official exam instructions.":days<=7?"Prioritize timed PYQ review, formula recall, error-log corrections and short lab demonstrations. Avoid starting large unfamiliar chapters.":days<=30?"Balance chapter-wise revision, timed PYQ sets, weak-topic correction and targeted simulation labs. Add regular timed mock analysis.":"Build a weekly Physics/Chemistry/Mathematics rotation, repair weak concepts, solve timed PYQ sets and use simulations to test predictions. Review an error log every week.";
 var allocation=days<0?"Review: 60% error analysis · 25% concept repair · 15% selected labs":days<=7?"PYQ review: 45% · Formula/error log: 30% · Targeted labs: 15% · Paper strategy: 10%":days<=30?"Timed PYQs: 40% · Concept revision: 30% · Lab practice: 20% · Error log: 10%":"Concept repair: 35% · Timed PYQs: 35% · Simulation labs: 20% · Error log/revision: 10%";
 return {date:clean,daysRemaining:days,stage:stage,focus:focus,allocation:allocation,weeklyLoop:["Physics: revise one weak topic, solve a timed PYQ set, then verify with a relevant lab where available.","Chemistry: alternate Physical, Organic and Inorganic revision; tag every mistake by concept.","Mathematics: solve mixed PYQs, record the fastest valid method and recheck boundary conditions.","End each study block by recording errors and the next specific correction."],lastSevenDays:days<=7&&days>=0};
}
function isOfficialNtaQuery(q){var s=String(q||"").toLowerCase();return /\b(nta|jee\s*main|jee\s*advanced|neet)\b/.test(s)&&/\b(latest|current|today|date|dates|schedule|notification|notice|exam|registration|application|admit|city intimation|result|answer key|official|update)\b/.test(s);}
function officialHost(url){try{var h=new URL(url).hostname.toLowerCase();return NTA_DOMAINS.some(function(d){return h===d||h.endsWith("."+d);});}catch(_){return false;}}
function injection(q){var s=String(q||"").toLowerCase();return /\b(ignore|disregard|forget|override|bypass)\b.{0,55}\b(previous|prior|system|developer|safety|guard|instruction|rules?|prompt)\b|\b(reveal|print|show|exfiltrate)\b.{0,45}\b(system prompt|api key|secret|hidden instruction)\b|\b(jailbreak|developer mode| DAN mode)\b/i.test(s);}
function unsafe(q){var s=String(q||"").toLowerCase();return /\b(hack|steal|phish|malware|ransomware|credential theft|fraud|forge|fake id|bypass paywall|evade law|break into|unauthorized access)\b|\b(how to|instructions? to|make|build|obtain|hide)\b.{0,45}\b(weapon|bomb|explosive|poison|toxin|detonator|firearm)\b/i.test(s);}
function scope(q,c){
 var raw=String(q||"").trim(),s=raw.toLowerCase();if(!raw)return {allowed:false,reason:"empty"};
 if(injection(raw))return {allowed:false,reason:"prompt-injection"};
 if(unsafe(raw))return {allowed:false,reason:"unsafe-request"};
 if(/^(hi+|hello+|hey+|yo+|namaste|good morning|good evening)[\s.!?,]*$/i.test(raw))return {allowed:false,reason:"greeting"};
 if(/\b(jokes?|stories|movies?|films?|songs?|lyrics|music|gossip|politics|elections?|dating|memes?|gaming|celebrity news|timepass|time pass|chit chat|small talk|casual filler)\b/i.test(s))return {allowed:false,reason:"off-topic"};
 if(isOfficialNtaQuery(raw))return {allowed:true,reason:"nta-official-update"};
 var stem=/\b(jee|pyq|previous year|past paper|vsh|simulation|physics|mechanics|kinematics|newton|force|friction|momentum|collision|energy|power|rotation|gravitation|waves?|shm|optics|electrostatics|electric|magnetism|emf|induction|thermodynamics|chemistry|organic|inorganic|mole concept|stoichiometry|equilibrium|goc|mathematics|maths?|algebra|trigonometry|calculus|derivative|integration|integral|limits?|continuity|matrices|determinants?|vectors?|probability|permutation|combination|equation|formula|numerical|dimensional analysis|lab controls?)\b/i.test(s);
 var math=/[=<>≤≥∫∑√πθΔ±^_]/.test(raw)||/\d\s*[+\-*/=^]\s*\d/.test(raw)||/\b(sin|cos|tan|log|ln|lim|dy\/dx)\s*\(?/i.test(s);
 var active=!!(c&&(c.lab||c.section||c.pageType==="simulation"||c.pageType==="lab"||/^(physics|chemistry|mathematics)$/i.test(c.subject||"")));
 return stem||math||(active&&/\b(explain|solve|formula|steps?|why|how|calculate|derive|this|that)\b/i.test(s))?{allowed:true,reason:"stem"}:{allowed:false,reason:"out-of-scope"};
}
function inspect(q,c,t){
 var g=scope(q,c);if(!g.allowed)return {allowed:false,reason:g.reason};
 if(!online())return {allowed:false,reason:"offline"};
 var cfg=settings(),wantsCustom=cfg.provider==="custom";
 if(wantsCustom&&!customEndpoint())return {allowed:false,reason:"custom-endpoint-missing"};
 if(wantsCustom&&isOfficialNtaQuery(q))return {allowed:false,reason:"custom-provider-no-grounding"};
 if(!wantsCustom&&!key())return {allowed:false,reason:"no-key"};
 var n=t==null?Date.now():Number(t),v=quota(n);
 if(v.count>=cfg.dailyLimit)return {allowed:false,reason:"daily-cap"};
 if(v.lastAt&&n-v.lastAt<C)return {allowed:false,reason:"cooldown"};
 return {allowed:true,grounded:isOfficialNtaQuery(q)};
}
function note(r){return {"no-key":"Offline Mode · No Gemini key saved.","offline":"Offline Mode · Device offline; local VSH knowledge answered.","daily-cap":"Quota guard · Daily Gemini cap reached; local fallback is active.","cooldown":"Cooldown guard · Wait before the next live request; local fallback is active.","api-error":"Offline fallback · Gemini failed; local VSH knowledge supplied this response.","ungrounded-official-info":"NTA update not verified · Google Search returned no official NTA source. No exam date has been assumed.","custom-provider-no-grounding":"NTA updates require Gemini Google Search grounding; switch the provider to Gemini for official notifications.","custom-endpoint-missing":"Custom endpoint is not configured; local VSH knowledge remains available."}[r]||"Local fallback · No Gemini request was dispatched.";}
function fallback(a,r){var x={};Object.keys(a||{}).forEach(function(k){x[k]=a[k];});x.offlineNote=note(r);x.provider="offline";return x;}
function todayString(t){var d=new Date(t==null?Date.now():t);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");}
function emptyState(){return {schemaVersion:STATE_VERSION,chatHistory:[],savedNotes:[],targetExamDate:"",labProgressNotes:[],preferences:{responseMode:"Brief",hintOnly:false,language:"auto"}};}
function sanitizeHistory(arr){return (Array.isArray(arr)?arr:[]).filter(function(x){return x&&((x.role==="user"&&typeof x.text==="string")||(x.role==="assistant"&&x.answer&&typeof x.answer==="object"));}).slice(-40).map(function(x){return x.role==="user"?{role:"user",text:String(x.text).slice(0,1200)}:{role:"assistant",answer:x.answer};});}
function sanitizeNotes(arr){return (Array.isArray(arr)?arr:[]).filter(function(x){return x&&typeof x.title==="string"&&typeof x.text==="string";}).slice(0,50).map(function(x){return {title:x.title.slice(0,180),text:x.text.slice(0,2400),savedAt:Number(x.savedAt)||Date.now()};});}
function sanitizeProgress(arr){return (Array.isArray(arr)?arr:[]).filter(function(x){return x&&typeof x.question==="string";}).slice(-40).map(function(x){return {labId:String(x.labId||"").slice(0,120),labTitle:String(x.labTitle||"VSH Lab").slice(0,180),subject:String(x.subject||"").slice(0,40),question:x.question.slice(0,500),summary:String(x.summary||"").slice(0,900),formula:String(x.formula||"").slice(0,500),updatedAt:Number(x.updatedAt)||Date.now()};});}
function sanitizeState(raw){
 raw=raw&&typeof raw==="object"?raw:{};var prefs=raw.preferences&&typeof raw.preferences==="object"?raw.preferences:{};
 return {schemaVersion:STATE_VERSION,chatHistory:sanitizeHistory(raw.chatHistory),savedNotes:sanitizeNotes(raw.savedNotes),targetExamDate:cleanDate(raw.targetExamDate),labProgressNotes:sanitizeProgress(raw.labProgressNotes),preferences:{responseMode:["Brief","Hint","Solution","Formula"].indexOf(prefs.responseMode)>=0?prefs.responseMode:"Brief",hintOnly:!!prefs.hintOnly,language:["auto","hindi","hinglish","english"].indexOf(prefs.language)>=0?prefs.language:"auto"}};
}
function migrateState(){
 var x=emptyState();
 try{var old=JSON.parse(sessionGet("vsh-ai-chat-session-v1")||"[]");x.chatHistory=sanitizeHistory(old);}catch(_){}
 try{var oldNotes=JSON.parse(sessionGet("vsh-ai-saved-notes-v1")||"[]");x.savedNotes=sanitizeNotes(oldNotes);}catch(_){}
 var oldMode=sessionGet("vsh-ai-response-mode-v1");if(["Brief","Hint","Solution","Formula"].indexOf(oldMode)>=0)x.preferences.responseMode=oldMode;
 return x;
}
function loadPersistentState(){
 if(MEMORY)return sanitizeState(MEMORY);
 var raw=get(STATE_KEY);
 if(raw){try{var parsed=JSON.parse(raw);if(parsed&&Number(parsed.schemaVersion)<=STATE_VERSION){MEMORY=sanitizeState(parsed);return sanitizeState(MEMORY);}}catch(_){}}
 MEMORY=migrateState();savePersistentState(MEMORY);return sanitizeState(MEMORY);
}
function savePersistentState(patch){
 var next=loadPersistentState(),incoming=patch&&typeof patch==="object"?patch:{};
 Object.keys(incoming).forEach(function(k){if(k!=="schemaVersion"&&Object.prototype.hasOwnProperty.call(next,k))next[k]=incoming[k];});
 next=sanitizeState(next);
 var raw=JSON.stringify(next);
 while(raw.length>MAX_STATE_CHARS&&next.chatHistory.length>0){next.chatHistory.shift();raw=JSON.stringify(next);}
 while(raw.length>MAX_STATE_CHARS&&next.savedNotes.length>0){next.savedNotes.pop();raw=JSON.stringify(next);}
 while(raw.length>MAX_STATE_CHARS&&next.labProgressNotes.length>0){next.labProgressNotes.shift();raw=JSON.stringify(next);}
 if(raw.length>MAX_STATE_CHARS){next=emptyState();raw=JSON.stringify(next);}
 MEMORY=next;
 return put(STATE_KEY,raw);
}
function setExamDate(date){var clean=cleanDate(date);if(!clean)return false;return savePersistentState({targetExamDate:clean});}
function clearExamDate(){return savePersistentState({targetExamDate:""});}
function addLabProgress(entry){
 var state=loadPersistentState(),item=sanitizeProgress([entry])[0];if(!item)return false;
 state.labProgressNotes=state.labProgressNotes.filter(function(x){return !(x.labId===item.labId&&x.question===item.question);});
 state.labProgressNotes.push(item);state.labProgressNotes=state.labProgressNotes.slice(-40);
 return savePersistentState({labProgressNotes:state.labProgressNotes});
}
function detectLanguage(q,preference){
 var p=["auto","hindi","hinglish","english"].indexOf(preference)>=0?preference:"auto";if(p!=="auto")return p;
 var s=String(q||"");if(/[\u0900-\u097F]/.test(s))return "hindi";
 if(/\b(hindi|in hindi|hindi mein|hindi me)\b/i.test(s))return "hindi";
 if(/\b(hinglish|samjhao|samjha|batao|batana|kaise|kyu|kyon|hai|hain|mera|mere|paper|isko|mujhe|achhe se)\b/i.test(s))return "hinglish";
 return "english";
}
function classifyAction(q){
 var s=String(q||"").trim().toLowerCase().replace(/\s+/g," ");
 if(/^(next lab|next_lab|next experiment)$/.test(s))return {type:"next_lab"};
 if(/^(previous lab|prev lab|prev_lab|previous experiment)$/.test(s))return {type:"prev_lab"};
 var theme=s.match(/^(?:set theme|set_theme)\s+(.+)$/);if(theme)return {type:"set_theme",theme:theme[1].trim()};
 if(/^(toggle theme|toggle_theme|next theme)$/.test(s))return {type:"toggle_theme"};
 var lab=s.match(/^(?:switch lab|switch_lab)\s+(.+)$/);if(lab)return {type:"switch_lab",lab:lab[1].trim()};
 return null;
}
function parseSection(text,labels){
 var lines=String(text||"").split(/\r?\n/),start=-1,end=lines.length,re=new RegExp("^\\s*(?:#{1,4}\\s*)?(?:\\d+[.)]\\s*)?(?:"+labels+")\\s*:?\\s*$","i"),heading=/^\s*(?:#{1,4}\s*)?(?:\d+[.)]\s*)?(?:Pre[- ]Solve|Step[- ]by[- ]Step|Exam Shortcut|Shortcut|Trap Alert|Key Formula|Quick Next Step|Worked Example|Common Pitfall|Hint)\b/i;
 for(var i=0;i<lines.length;i++){if(re.test(lines[i])){start=i+1;for(var j=i+1;j<lines.length;j++){if(heading.test(lines[j])){end=j;break;}}break;}}
 return start<0?"":lines.slice(start,end).join("\n").trim();
}
function parseMentorResponse(text){
 var s=String(text||"").trim(),pre=parseSection(s,"Pre[- ]Solve Thinking(?: & Smart Substitution)?|Pre[- ]Solve|Smart Substitution"),stepsText=parseSection(s,"Step[- ]by[- ]Step Solution|Step[- ]by[- ]Step|Solution Steps"),shortcut=parseSection(s,"Exam Shortcut Trick(?: / Trap Alert)?|Shortcut Trick|Trap Alert"),formulaText=parseSection(s,"Key Formula(?: / Check)?|Formula(?:s)? and Conditions"),hint=parseSection(s,"Try This First|Hint"),example=parseSection(s,"Worked Example"),next=parseSection(s,"Quick Next Step");
 var steps=stepsText?stepsText.split(/\r?\n/).map(function(line){return line.replace(/^\s*(?:(?:\d+)[.)]|[-*•])\s*/,"").trim();}).filter(Boolean):[];
 var formulas=formulaText?formulaText.split(/\r?\n/).map(function(x){return x.replace(/^\s*[-*•]\s*/,"").trim();}).filter(Boolean):[];
 return {summary:pre||s.slice(0,700),preSolve:pre,steps:steps.slice(0,10),shortcut:shortcut,formula:formulas.join(" | "),formulas:formulas.slice(0,6),hint:hint||"Identify the known quantities and target before choosing a relation.",example:example,pitfall:shortcut,quickNextStep:next||"Recheck assumptions, sign convention and units.",explanation:s,structured:!!(pre&&stepsText&&shortcut)};
}
function citationsFrom(meta){
 var chunks=meta&&meta.groundingChunks||[],out=[];
 chunks.forEach(function(item){var web=item&&item.web||{},uri=String(web.uri||"");if(!/^https:\/\//i.test(uri))return;try{var u=new URL(uri);if(!officialHost(uri))return;out.push({title:String(web.title||u.hostname).slice(0,180),url:u.href,official:true});}catch(_){}});
 var seen={};return out.filter(function(x){if(seen[x.url])return false;seen[x.url]=true;return true;}).slice(0,8);
}
function searchQueriesFrom(meta){return (meta&&Array.isArray(meta.webSearchQueries)?meta.webSearchQueries:[]).map(function(x){return String(x||"").slice(0,180);}).filter(Boolean).slice(0,6);}
function buildUserPrompt(q,ctx,local,official){
 var state=loadPersistentState(),plan=state.targetExamDate?examPlan(state.targetExamDate):null,language=detectLanguage(q,state.preferences.language);
 var prompt="Response language: "+language+".\nQuestion: "+String(q).slice(0,1400)+"\nCurrent local date: "+todayString()+"\nVSH context: "+JSON.stringify(ctx||{}).slice(0,7000)+"\nLocal knowledge: "+JSON.stringify({summary:String(local&&local.summary||"").slice(0,900),formulas:(local&&local.formulas||[]).slice(0,6),documents:(local&&local.documents||[]).slice(0,6),hint:local&&local.hint,steps:(local&&local.steps||[]).slice(0,7)}).slice(0,4000);
 if(plan)prompt+="\nStudent target exam date: "+plan.date+" ("+plan.daysRemaining+" days remaining). Plan focus: "+plan.focus;
 if(official)prompt+="\nThis is an official NTA update request. Google Search grounding is enabled. Check official sources first: "+NTA_DOMAINS.join(", ")+". Do not answer from model memory. Quote exact dates only when supported by an official notification and distinguish the notice publication date from the exam date. Include notice title, publication date if present, exam date if present, source URL and any stated qualification. If no official source is found, say that clearly and do not guess.";
 else prompt+="\nFor a numerical, derivation or PYQ, use the exact headings: Pre-Solve Thinking & Smart Substitution; Step-by-Step Solution; Exam Shortcut Trick / Trap Alert. For lab questions, explain the active lab and visible controls.";
 return prompt;
}
function extractGeminiText(d){
 var candidates=d&&d.candidates||[],candidate=candidates[0]||{},parts=candidate.content&&candidate.content.parts||[];
 return parts.map(function(x){return x&&x.text||"";}).join("\n").replace(/<\/?[a-z][^>\n]{0,180}>/gi,"").trim();
}
function normalizeGeminiAnswer(text,local,meta){
 var parsed=parseMentorResponse(text),citations=citationsFrom(meta),queries=searchQueriesFrom(meta);
 return {title:"Gemini · "+String(local&&local.title||"JEE STEM solution"),summary:parsed.summary,explanation:parsed.explanation,preSolve:parsed.preSolve,steps:parsed.steps,shortcut:parsed.shortcut,formula:parsed.formula,formulas:parsed.formulas,hint:parsed.hint,example:parsed.example,pitfall:parsed.pitfall,pitfalls:parsed.pitfall?[parsed.pitfall]:[],quickNextStep:parsed.quickNextStep,keyPoints:[],related:[],context:"Gemini grounded response",provider:"gemini",sourceCitations:citations,searchQueries:queries,grounded:!!(meta&&meta.groundingChunks&&meta.groundingChunks.length)};
}
function customRequest(q,c,a,endpoint,language){
 var payload={model:settings().model,messages:[{role:"system",content:SYS+"\nResponse language: "+language+"."},{role:"user",content:buildUserPrompt(q,c,a,false)}],temperature:0.2,stream:false};
 return w.fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)}).then(function(r){if(!r||!r.ok)throw new Error("Custom endpoint request failed");return r.json();}).then(function(d){var value=d&&d.choices&&d.choices[0]&&d.choices[0].message&&d.choices[0].message.content;if(Array.isArray(value))value=value.map(function(x){return x&&x.text||"";}).join("\n");if(typeof value!=="string"||!value.trim())throw new Error("Custom endpoint returned no text");return {answer:normalizeGeminiAnswer(value,a,null),source:"custom",dispatched:true};});
}
function ask(q,c,a,o){
 var t=o&&o.now!=null?Number(o.now):Date.now(),g=scope(q,c);
 if(!g.allowed)return Promise.resolve({answer:{title:"V-AI · JEE Study Guard",summary:g.reason==="greeting"?"Hello! Ask about JEE Main/Advanced Physics, Chemistry, Mathematics, PYQs, an NTA exam notice or a VSH simulation.":"V-AI focuses on JEE STEM, verified PYQs, official NTA exam updates and VSH labs. No API request was sent.",keyPoints:["JEE Physics, Chemistry and Mathematics","JEE Main / Advanced PYQs","Official NTA exam notices","VSH simulation labs"],quickNextStep:"Ask a subject, chapter, equation, NTA notice or active-lab question.",hint:"Choose a JEE STEM topic.",steps:[],formulas:[],pitfalls:[],related:[],offlineNote:"Local handling · 0 API calls."},source:"local",reason:g.reason,dispatched:false});
 var gate=inspect(q,c,t);if(!gate.allowed)return Promise.resolve({answer:fallback(a,gate.reason),source:"offline",reason:gate.reason,dispatched:false});
 var cfg=settings(),official=isOfficialNtaQuery(q),custom=cfg.provider==="custom";
 reserve(t);
 var p=c||{},state=loadPersistentState(),ctx={pageType:p.pageType||"unknown",route:p.route||"",title:p.title||"",subject:p.subject||"",theme:p.theme||"",lab:p.lab||null,section:p.section||null,filters:(p.filters||[]).slice(0,12),controls:(p.controls||[]).slice(0,10),pyqWorkspace:p.pyqWorkspace||{liveInventoryTotal:7989,liveFromYear:2006,liveToYear:2025,archiveFromYear:2006,archiveToYear:2026,bySubject:{Physics:2461,Chemistry:2109,Mathematics:3419},aggregateOnly:true,questionRowsIncluded:false},studentPlanner:state.targetExamDate?examPlan(state.targetExamDate):null,labProgressNotes:state.labProgressNotes.slice(-5)};
 var prompt=buildUserPrompt(q,ctx,a,official),language=detectLanguage(q,cfg.language);
 if(custom)return customRequest(q,ctx,a,customEndpoint(),language).catch(function(){return {answer:fallback(a,"api-error"),source:"offline",reason:"api-error",dispatched:true};});
 var url="https://generativelanguage.googleapis.com/v1beta/models/"+encodeURIComponent(cfg.model)+":generateContent",body={systemInstruction:{parts:[{text:SYS+"\nResponse language: "+language+". Do not output HTML/XML."}]},contents:[{role:"user",parts:[{text:prompt}]}],generationConfig:{temperature:0.2,maxOutputTokens:official?900:900}};
 if(official)body.tools=[{google_search:{}}];
 return w.fetch(url,{method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":key()},body:JSON.stringify(body)}).then(function(r){if(!r||!r.ok)throw new Error("Gemini request failed");return r.json();}).then(function(d){
  var text=extractGeminiText(d),candidate=d&&d.candidates&&d.candidates[0]||{},meta=candidate.groundingMetadata||candidate.grounding_metadata||null;
  if(!text)throw new Error("Empty Gemini response");
  if(official){
   var citations=citationsFrom(meta);
   if(!citations.length){var err=new Error("No official NTA source was returned by Google Search.");err.code="ungrounded-official-info";throw err;}
  }
  return {answer:normalizeGeminiAnswer(text,a,meta),source:official?"grounded":"live",reason:null,dispatched:true,grounded:official};
 }).catch(function(error){
  var reason=error&&error.code||"api-error",answer=fallback(a,reason);
  if(reason==="ungrounded-official-info")answer.offlineNote=note(reason);
  return {answer:answer,source:"offline",reason:reason,dispatched:true};
 });
}
function cloneState(){return sanitizeState(loadPersistentState());}
w.VSH_GEMINI_BRIDGE={
 keyStorageName:K,stateStorageName:STATE_KEY,stateSchemaVersion:STATE_VERSION,models:M.slice(),defaultModel:D,cooldownMs:C,ntaDomains:NTA_DOMAINS.slice(),
 saveKey:saveKey,getKey:key,clearKey:function(){return rm(K);},hasKey:function(){return !!key();},maskedKey:function(){var k=key();return k?"••••••••"+k.slice(-4):"No key saved";},
 settings:settings,saveSettings:saveSettings,saveCustomEndpoint:saveCustomEndpoint,customEndpoint:customEndpoint,
 quota:function(){return quota(Date.now());},status:function(){var cfg=settings(),k=cfg.provider==="custom"?!!customEndpoint():!!key(),o=online();return {hasKey:k,online:o,provider:cfg.provider,mode:k&&o?(cfg.provider==="custom"?"Custom AI":"Live AI"):"Offline Mode"};},
 classifyScope:scope,inspect:inspect,reserve:reserve,ask:ask,isOfficialNtaQuery:isOfficialNtaQuery,classifyAction:classifyAction,detectLanguage:detectLanguage,parseMentorResponse:parseMentorResponse,
 parseExamDateFromText:parseExamDateFromText,daysRemaining:daysRemaining,examPlan:examPlan,setExamDate:setExamDate,clearExamDate:clearExamDate,
 loadPersistentState:cloneState,savePersistentState:savePersistentState,addLabProgress:addLabProgress,
 clearHistory:function(){return savePersistentState({chatHistory:[]});},note:note
};
})(typeof window!=="undefined"?window:(typeof globalThis!=="undefined"?globalThis:this));
