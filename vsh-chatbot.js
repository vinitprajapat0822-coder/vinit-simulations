/* VSH Offline Tutor — local retrieval, Socratic hints and worked-solution renderer. */
(function (global, document) {
"use strict";
if (!document || !global.VSH_KNOWLEDGE) return;
var K=global.VSH_KNOWLEDGE, B=global.VSH_GEMINI_BRIDGE, MAX=32;
var STOP=new Set("a an and are as at be by can do for from how i in is it of on or the this to was what when where which who why with show explain please me my your".split(" "));
var ALIASES={
"suvat":["kinematics","constant acceleration","equations of motion"],
"fbd":["free body diagram","newton laws","forces"],
"projectile":["projectile motion","range","time of flight","maximum height"],
"shm":["simple harmonic motion","spring mass","pendulum"],
"goc":["organic chemistry","inductive effect","resonance","hyperconjugation","carbocation"],
"pyq":["previous year questions","practice","verified question bank"],
"previous year question":["pyq","practice","archive"],
"work energy theorem":["kinetic energy","work","conservation of energy"],
"limiting reagent":["stoichiometry","mole concept","excess reagent"],
"bernoulli":["fluid flow","continuity","pressure","speed"],
"snell law":["refraction","optics","critical angle"],
"photoelectric":["work function","threshold frequency","stopping potential"],
"lens formula":["ray optics","image formation","magnification"],
"current electricity":["ohm law","kirchhoff","resistance","circuit"],
"chemical equilibrium":["kc","reaction quotient","le chatelier"],
"ionic equilibrium":["ph","buffer","ka","kb","solubility product"],
"integration":["integral calculus","antiderivative","area"],
"differentiation":["derivative","limits","continuity","rate of change"],
"matrices":["determinant","inverse matrix","linear equations"],
"vectors":["dot product","cross product","3d geometry"],
"probability":["permutation","combination","conditional probability"],
"gravity":["gravitation","orbital speed","escape velocity"],
"magnetic force":["lorentz force","wire force","right hand rule"],
"induced emf":["faraday law","lenz law","magnetic flux"]
};

function norm(v){return String(v==null?"":v).toLowerCase().replace(/½/g," half ").replace(/π/g," pi ").replace(/θ/g," theta ").replace(/ω/g," omega ").replace(/λ/g," lambda ").replace(/μ/g," mu ").replace(/²/g," squared ").replace(/³/g," cubed ").replace(/−/g,"-").replace(/[^a-z0-9.+*/= -]/g," ").replace(/[+*/=]/g," ").replace(/\s+/g," ").trim();}
function words(v){return norm(v).split(" ").filter(function(w){return w.length>1&&!STOP.has(w);});}
var SYNONYMS={
"newton second law":["newton laws","net force","f ma","acceleration"],
"free body diagram":["fbd","force diagram","newton laws","normal reaction"],
"projectile motion":["projectile","oblique projection","range","time of flight"],
"constant acceleration":["suvat","equations of motion","kinematics"],
"simple harmonic motion":["shm","restoring force","spring mass","time period"],
"mole concept":["stoichiometry","moles","molar mass","limiting reagent"],
"chemical equilibrium":["kc","kp","reaction quotient","le chatelier"],
"organic chemistry":["goc","inductive effect","resonance","hyperconjugation"],
"electric potential":["potential difference","electric field","electrostatics"],
"magnetic induction":["faraday law","lenz law","induced emf"],
"previous year questions":["pyq","past papers","question bank","archive"],
"past papers":["previous year questions","pyq","exam paper"],
"question bank":["pyq","verified questions","practice"],
"calculus":["differentiation","integration","limits","continuity"],
"matrix inverse":["matrices","determinants","adjoint"],
"probability":["permutation","combination","conditional probability"]
};
function normalizeQuery(q){var base=norm(q);Object.keys(SYNONYMS).forEach(function(key){if(base.indexOf(key)!==-1){base+=" "+SYNONYMS[key].join(" ");}});return base;}
function classifyIntent(q){
  var raw=norm(q);
  if(/\b(pyq|previous year|past paper|question bank|verified question|archive|7989|2461|2109|3419|question count|question total|inventory)\b/.test(raw))return "pyq-stats";
  if(/\b(compare|comparison|difference|versus|\bvs\b|pitfall|mistake|common error|trap|when not to use)\b/.test(raw))return "comparison";
  if(/\b(formula|equation|relation|identity|derive formula|units of|dimensional formula)\b/.test(raw))return "formula";
  if(/\b(step by step|steps|how to|how do i|procedure|method|solve|calculate|work out|derive)\b/.test(raw))return "steps";
  if(/\b(hint|clue|nudge|small hint|without solution)\b/.test(raw))return "hint";
  return "brief";
}
function expand(q){
  var base=normalizeQuery(q),all=[base],raw=norm(q);
  Object.keys(ALIASES).forEach(function(k){if(raw.indexOf(k)!==-1)all=all.concat(ALIASES[k]);});
  Object.keys(SYNONYMS).forEach(function(k){if(raw.indexOf(k)!==-1)all=all.concat(SYNONYMS[k]);});
  (K.entries||[]).forEach(function(entry){
    (entry.aliases||[]).forEach(function(alias){
      var a=norm(alias);
      if(a.length>2&&raw.indexOf(a)!==-1)all.push(entry.title,entry.subject||"",entry.chapter||"",entry.topic||"");
    });
  });
  var set=new Set();all.forEach(function(x){words(x).forEach(function(w){set.add(w);});});
  return {phrase:raw,terms:Array.from(set)};
}
function corpusText(entry){return [entry.title,entry.text,entry.description,entry.summary,entry.meaning,entry.formula,(entry.formulas||[]).join(" "),(entry.aliases||[]).join(" "),(entry.tags||[]).join(" "),(entry.keyPoints||[]).join(" "),(entry.pitfalls||[]).join(" "),entry.chapter,entry.topic,entry.subject].join(" ");}
var CORPUS=(K.entries||[]).map(function(entry){var text=corpusText(entry);return {entry:entry,terms:new Set(words(text)),text:norm(text)};});
var df=Object.create(null);CORPUS.forEach(function(d){d.terms.forEach(function(t){df[t]=(df[t]||0)+1;});});
function rank(q,ctx){
  var ex=expand(q),c=ctx||{},intent=classifyIntent(q);
  return CORPUS.map(function(d){
    var e=d.entry,score=0,title=norm(e.title||""),aliasHit=false;
    if(ex.phrase&&title.indexOf(ex.phrase)!==-1)score+=12;
    if(ex.phrase&&d.text.indexOf(ex.phrase)!==-1)score+=3;
    ex.terms.forEach(function(t){if(!d.terms.has(t))return;var idf=1+Math.log((CORPUS.length+1)/(1+(df[t]||0)));score+=idf*(title.split(" ").indexOf(t)!==-1?3.8:1);});
    (e.aliases||[]).forEach(function(alias){var a=norm(alias);if(a&&ex.phrase.indexOf(a)!==-1){score+=6;aliasHit=true;}});
    (e.tags||[]).forEach(function(tag){if(ex.phrase.indexOf(norm(tag))!==-1)score+=1.4;});
    if(intent==="formula"&&(e.formulas||[]).length)score*=1.25;
    if(intent==="comparison"&&(e.pitfalls||[]).length)score*=1.2;
    if(intent==="pyq-stats"&&e.pyqMeta&&e.pyqMeta.liveInventoryTotal)score*=1.3;
    if(intent==="steps"&&(e.steps||e.solutionOutline||[]).length)score*=1.15;
    if(c.subject&&e.subject&&norm(c.subject)===norm(e.subject))score*=1.16;
    if(c.section&&e.chapter&&norm(c.section.title).indexOf(norm(e.chapter))!==-1)score*=1.25;
    if(c.lab&&e.id===c.lab.id)score+=3;
    if(e.kind==="concept")score*=1.1;
    return {entry:e,score:score,aliasHit:aliasHit};
  }).filter(function(x){return x.score>0;}).sort(function(a,b){return b.score-a.score;}).slice(0,10);
}
function contextNow(){try{return typeof global.getVshContext==="function"?global.getVshContext():global.VSH_CONTEXT||{};}catch(_){return global.VSH_CONTEXT||{};}}
function contextLabel(c){var a=[];if(c.lab&&c.lab.title)a.push(c.lab.title);else if(c.section&&c.section.title)a.push(c.section.title);else if(c.title)a.push(c.title);if(c.subject)a.push(c.subject);return a.slice(0,2).join(" · ")||"Hub learning context";}
function relatedLab(entry){if(!entry)return null;if(entry.kind==="lab")return K.catalog.find(function(x){return x.id===entry.id&&x.status==="live";})||null;var s=K.syllabus.find(function(x){return norm(x.name)===norm(entry.subject);});if(!s)return null;var chapter=s.chapters.find(function(x){return norm(x.name)===norm(entry.chapter||entry.title);});if(!chapter)return null;var ids=K.chapterLabMap[chapter.id]||[];for(var i=0;i<ids.length;i++){var item=K.catalog.find(function(x){return x.id===ids[i]&&x.status==="live"&&x.url&&x.url!=="#";});if(item)return item;}return null;}

function uniqueText(values,limit){var seen=Object.create(null),out=[];(values||[]).forEach(function(value){var text=String(value==null?"":value).replace(/\s+/g," ").trim(),key=norm(text);if(!text||!key||seen[key])return;seen[key]=true;out.push(text);});return out.slice(0,limit||8);}
function asksExternal(q){return /\b(latest|today|tonight|current|right now|real time|internet|online|web search|news|weather|stock price|market price|cutoff|result declared|seat matrix|official notice)\b/.test(norm(q));}
function makeAnswer(q,ctx){
  var ranked=rank(q,ctx),intent=classifyIntent(q),topScore=ranked[0]?ranked[0].score:0;
  var docs=ranked.filter(function(item,index){return index<4&&(index===0||item.score>=topScore*0.34);}).map(function(item){return item.entry;});
  var best=docs[0]||ranked[0]&&ranked[0].entry||null;
  var concept=docs.find(function(entry){return entry.kind==="concept";})||null;
  var lab=docs.find(function(entry){return entry.kind==="lab";})||null;
  if(!lab&&ctx&&ctx.lab)lab=K.catalog.find(function(item){return item.id===ctx.lab.id;})||null;
  var feature=docs.find(function(entry){return entry.kind==="feature";})||null;
  var topic=docs.find(function(entry){return /chapter|topic|subtopic/.test(entry.kind);})||null;
  if(!lab)lab=relatedLab(concept||topic||best);
  var subjectNames=["Physics","Chemistry","Mathematics"],subject=subjectNames.find(function(name){return new RegExp("\\b"+name.toLowerCase()+"\\b").test(norm(q));});
  var summaryParts=uniqueText(docs.map(function(entry){return entry.summary||entry.meaning||entry.description||entry.title;}),2);
  var keyPoints=uniqueText(docs.reduce(function(all,entry){return all.concat(entry.keyPoints||[],entry.pitfalls||[]);},[]),5);
  var formulas=uniqueText(docs.reduce(function(all,entry){return all.concat(entry.formulas||[],entry.formula?[entry.formula]:[]);},[]),5);
  var pitfalls=uniqueText(docs.reduce(function(all,entry){return all.concat(entry.pitfalls||[],entry.pitfall?[entry.pitfall]:[]);},[]),4);
  var steps=uniqueText(docs.reduce(function(all,entry){return all.concat(entry.solutionOutline||[],entry.steps||[]);},[]),7);
  var related=uniqueText(docs.reduce(function(all,entry){return all.concat(entry.relatedTopics||[],entry.title||[]);},[]).concat(ranked.slice(0,5).map(function(item){return item.entry.title;})),6);
  var controls=(ctx&&ctx.controls||[]).slice(0,5).map(function(item){return item.label+(item.value?" = "+item.value:"");});
  var pyq=K.pyq&&K.pyq.liveInventory||K.pyq||{},pyqCounts=pyq.bySubject||K.pyq&&K.pyq.bySubject||{};
  var pyqMeta=subject?{subject:subject,count:pyqCounts[subject]||null,total:pyq.total||pyq.liveInventoryTotal||7989}:{
    total:pyq.total||pyq.liveInventoryTotal||7989,bySubject:pyqCounts,
    liveFromYear:pyq.liveFromYear||pyq.fromYear||2006,liveToYear:pyq.liveToYear||pyq.toYear||2025
  };
  var title=concept&&concept.title||lab&&lab.title||feature&&feature.title||topic&&topic.title||best&&best.title||"V-AI local knowledge";
  var summary=summaryParts.join(" ")||"No close local knowledge entry matched this wording. V-AI will not invent a formula or factual answer.";
  var nextStep=lab?"Open the matched lab and vary one control at a time, recording the prediction and observed result."
    :intent==="pyq-stats"?"Open JEE PYQ Practice, select the exam/year and subject filters, then verify the exact server total before starting."
    :concept?"Attempt one focused question using the listed relation and check its assumptions."
    :feature?"Open the relevant workspace section and verify its active filters or mode."
    :"Name the exact subject, chapter and target quantity to narrow the local match.";
  var pyqAnswer=intent==="pyq-stats"||docs.some(function(entry){return entry.id==="pyq-practice"||entry.id==="pyq-live-feed";});
  if(pyqAnswer){
    summary="The local PYQ metadata records 7,989 published live-feed questions across 2006–2025; the workspace archive index spans 2006–2026.";
    keyPoints=["Physics: 2,461 questions.","Chemistry: 2,109 questions.","Mathematics: 3,419 questions.","The offline tutor retains aggregate counts and taxonomy only, not question rows or answer keys."];
    if(subject)summary+=" "+subject+" inventory: "+(pyqCounts[subject]||"not available in the aggregate metadata")+".";
    nextStep="Open PYQ Practice and apply exam, year, subject and chapter filters; check the server-provided exact count before attempting questions.";
    formulas=["Live inventory: 7,989 = 2,461 Physics + 2,109 Chemistry + 3,419 Mathematics."];
    pitfalls=["A loaded page/card count is not necessarily the full bank total; use a server-provided exact count."];
  }
  var external=asksExternal(q),officialUpdate=!!(B&&B.isOfficialNtaQuery&&B.isOfficialNtaQuery(q));
  var offlineNote="";
  if(officialUpdate){offlineNote="Official NTA updates require a live Google Search grounded source. If Gemini is unavailable, no exam date or notification is guessed.";}else if(external){
    var closest=ranked.slice(0,3).map(function(item){return item.entry.title;});
    offlineNote="V-AI uses local study knowledge unless guarded Gemini Live AI is available. Live facts are never guessed. "+(closest.length?"Closest local matches: "+uniqueText(closest,3).join(", ")+".":"No close local topic matched; try a JEE subject, chapter, formula, simulation or PYQ filter.");
    if(closest.length)keyPoints=uniqueText(keyPoints.concat(["Closest local matches: "+closest.join(", ")+"."]),5);
  }
  if(!docs.length&& !pyqAnswer){
    keyPoints=["The local index covers VSH simulations, JEE concepts, site workflows and PYQ metadata.","It does not perform web searches or access a live question feed while offline."];
  }
  var explanation=uniqueText(docs.map(function(entry){return entry.summary||entry.meaning||entry.description||"";}),3).join(" ");
  var formula=uniqueText(formulas,5).join("  |  ");
  var mainGuide=concept||feature||best;
  var formulaConditions=mainGuide&&mainGuide.formulaConditions||"Check the model assumptions, sign convention, domain and units before substituting values.";
  var hint=concept&&concept.hint||feature&&feature.hint||"Identify the known quantities and target first. Which definition or governing relation connects them?";
  var example=docs.map(function(entry){return entry.example||"";}).find(Boolean)||"";
  var pitfall=pitfalls[0]||best&&best.pitfall||"Check assumptions, units, sign convention and limiting cases.";
  var matched=best?{id:best.id,kind:best.kind}:null;
  var targetSelector=docs.map(function(entry){return entry.targetSelector;}).find(function(selector){return /^#[A-Za-z][A-Za-z0-9_:-]*$/.test(String(selector||""));})||null;
  var action=lab&&lab.url&&lab.url!=="#"?{label:"Open related lab",url:lab.url}:null;
  var a={
    title:title,summary:summary,keyPoints:keyPoints,quickNextStep:nextStep,offlineNote:offlineNote,
    intent:intent,hint:hint,preSolve:hint,shortcut:pitfall,explanation:explanation||summary,formula:formula,formulas:formulas,
    formulaConditions:formulaConditions,steps:steps,example:example,pitfall:pitfall,pitfalls:pitfalls,
    action:action,matched:matched,targetSelector:targetSelector,context:contextLabel(ctx||{}),
    related:related.slice(0,5),pyqMeta:pyqMeta,
    documents:docs.map(function(entry){return {kind:entry.kind,title:entry.title,subject:entry.subject||"",chapter:entry.chapter||"",topic:entry.topic||""};}),
    rank:ranked.slice(0,6).map(function(item){return {kind:item.entry.kind,title:item.entry.title,score:Number(item.score.toFixed(2))};})
  };
  if(controls.length&&lab)a.keyPoints=uniqueText(a.keyPoints.concat(["Visible lab controls: "+controls.join("; ")+"."]),5);
  if(intent==="comparison"&&pitfalls.length)a.keyPoints=uniqueText(a.keyPoints.concat(pitfalls.map(function(item){return "Pitfall: "+item;})),5);
  return a;
}

function el(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n;}
function btn(text,cls,label){var n=el("button",cls,text);n.type="button";if(label)n.setAttribute("aria-label",label);return n;}
var root=el("div","vsh-ai-root"),fab=btn("✨ Ask V-AI","vsh-ai-fab","Open V-AI offline tutor"),panel=el("section","vsh-ai-panel");
fab.setAttribute("aria-expanded","false");panel.setAttribute("role","dialog");panel.setAttribute("aria-label","V-AI offline tutor");panel.setAttribute("aria-hidden","true");panel.hidden=true;
var header=el("header","vsh-ai-header"),brand=el("div","vsh-ai-brand"),mark=el("span","vsh-ai-brand-mark","✦"),copy=el("div","vsh-ai-brand-copy");copy.appendChild(el("strong","","V-AI · JEE STEM TUTOR"));copy.appendChild(el("small","","Gemini BYOK · grounded local fallback"));brand.appendChild(mark);brand.appendChild(copy);
var actions=el("div","vsh-ai-header-actions"),settingsBtn=btn("Settings","vsh-ai-header-button","Open V-AI settings"),clear=btn("Clear History","vsh-ai-header-button","Clear saved chat history"),savedBtn=btn("Saved notes","vsh-ai-header-button","Open persistent saved notes"),progressBtn=btn("Lab Progress","vsh-ai-header-button","Open saved lab progress"),close=btn("×","vsh-ai-header-button vsh-ai-close","Close tutor");actions.appendChild(settingsBtn);actions.appendChild(clear);actions.appendChild(savedBtn);actions.appendChild(progressBtn);actions.appendChild(close);header.appendChild(brand);header.appendChild(actions);
var contextBar=el("div","vsh-ai-context-bar"),contextText=el("span","vsh-ai-context-text","Hub learning context");contextBar.appendChild(el("span","vsh-ai-context-dot",""));contextBar.appendChild(contextText);
var toolbar=el("div","vsh-ai-toolbar"),responseModes=el("div","vsh-ai-response-modes"),responseButtons={},statusPill=el("span","vsh-ai-mode-pill","Offline Mode"),quotaPill=el("span","vsh-ai-quota-pill","Today 0 / 20"),plannerPill=btn("Set exam date","vsh-ai-planner-pill","Set or review your target JEE exam date"),historyPill=el("span","vsh-ai-history-pill","History saved locally");
["Brief","Hint","Solution","Formula"].forEach(function(label){var b=btn(label,"vsh-ai-response-tab");b.setAttribute("aria-pressed",String(label==="Brief"));b.addEventListener("click",function(){setResponseMode(label);});responseButtons[label]=b;responseModes.appendChild(b);});
var mode=btn("Hint-only: off","vsh-ai-mode","Toggle hint-only mode");mode.setAttribute("aria-pressed","false");toolbar.appendChild(el("span","","Answer mode"));toolbar.appendChild(responseModes);toolbar.appendChild(mode);toolbar.appendChild(plannerPill);toolbar.appendChild(statusPill);toolbar.appendChild(quotaPill);toolbar.appendChild(historyPill);
var messages=el("div","vsh-ai-messages");messages.setAttribute("role","log");messages.setAttribute("aria-live","polite");messages.setAttribute("aria-relevant","additions text");
var chips=el("div","vsh-ai-chips"),form=el("form","vsh-ai-composer"),input=el("textarea","vsh-ai-input");input.rows=2;input.maxLength=1200;input.placeholder="Ask about a concept, formula, lab control or PYQ topic…";input.setAttribute("aria-label","Ask V-AI a question");var send=el("button","vsh-ai-send","Send");send.type="submit";form.appendChild(input);form.appendChild(send);
var foot=el("div","vsh-ai-foot","Optional Gemini BYOK · Local VSH knowledge fallback · Chat and notes persist on this device.");
[header,contextBar,toolbar,messages,chips,form,foot].forEach(function(n){panel.appendChild(n);});root.appendChild(panel);root.appendChild(fab);(document.body||document.documentElement).appendChild(root);

var settingsOverlay=el("div","vsh-ai-settings"),settingsCard=el("section","vsh-ai-settings-card");
settingsOverlay.hidden=true;settingsOverlay.setAttribute("aria-hidden","true");
settingsCard.setAttribute("role","dialog");settingsCard.setAttribute("aria-modal","true");settingsCard.setAttribute("aria-label","Gemini API key settings");
var settingsHead=el("div","vsh-ai-settings-heading"),settingsClose=btn("×","vsh-ai-settings-close","Close API settings");
settingsHead.appendChild(el("strong","","Gemini API Settings"));settingsHead.appendChild(settingsClose);
var settingsIntro=el("p","vsh-ai-settings-intro","Bring your own key. It stays in this browser’s localStorage and is never committed to the repository. localStorage is not encrypted; use a trusted device.");
var keyLabel=el("label","vsh-ai-settings-label","Gemini API key"),keyInput=el("input","vsh-ai-settings-input");keyInput.type="password";keyInput.autocomplete="off";keyInput.placeholder="Paste Gemini API key";keyInput.setAttribute("aria-label","Gemini API key");
var keyState=el("div","vsh-ai-settings-state","No key saved");
var modelLabel=el("label","vsh-ai-settings-label","Gemini model"),modelSelect=el("select","vsh-ai-settings-select");
B.models.forEach(function(modelName){var option=el("option","",modelName);option.value=modelName;modelSelect.appendChild(option);});
var capLabel=el("label","vsh-ai-settings-label","Daily Gemini request limit"),capInput=el("input","vsh-ai-settings-input");capInput.type="number";capInput.min="1";capInput.max="100";capInput.step="1";
var capHelp=el("small","vsh-ai-settings-help","Default 20/day · Maximum 100 · 5-second cooldown between live requests.");
var providerLabel=el("label","vsh-ai-settings-label","AI provider"),providerSelect=el("select","vsh-ai-settings-select");
[["gemini","Gemini BYOK · Google Search grounding"],["custom","Custom OpenAI-compatible REST endpoint"]].forEach(function(x){var o=el("option","",x[1]);o.value=x[0];providerSelect.appendChild(o);});
var endpointLabel=el("label","vsh-ai-settings-label","Optional custom endpoint URL"),endpointInput=el("input","vsh-ai-settings-input");endpointInput.type="url";endpointInput.autocomplete="url";endpointInput.placeholder="https://your-own-endpoint.example/v1/chat/completions";
var languageLabel=el("label","vsh-ai-settings-label","Tutor language"),languageSelect=el("select","vsh-ai-settings-select");
[["auto","Automatic"],["hindi","Hindi"],["hinglish","Hinglish"],["english","English"]].forEach(function(x){var o=el("option","",x[1]);o.value=x[0];languageSelect.appendChild(o);});
var examLabel=el("label","vsh-ai-settings-label","Target JEE exam date"),examDateInput=el("input","vsh-ai-settings-input");examDateInput.type="date";
var examState=el("div","vsh-ai-settings-state","No target exam date saved");
var modeState=el("div","vsh-ai-settings-state","Offline Mode"),settingsNotice=el("p","vsh-ai-settings-notice","Local VSH tutoring remains available when Live AI is unavailable.");settingsNotice.setAttribute("role","status");settingsNotice.setAttribute("aria-live","polite");
var settingsActions=el("div","vsh-ai-settings-actions"),testKey=btn("Test Key","vsh-ai-settings-button"),clearKey=btn("Clear Key","vsh-ai-settings-button"),cancelSettings=btn("Cancel","vsh-ai-settings-button"),saveSettings=btn("Save Settings","vsh-ai-settings-button vsh-ai-settings-primary");
[settingsHead,settingsIntro,keyLabel,keyInput,keyState,modelLabel,modelSelect,capLabel,capInput,capHelp,providerLabel,providerSelect,endpointLabel,endpointInput,languageLabel,languageSelect,examLabel,examDateInput,examState,modeState,settingsNotice,settingsActions].forEach(function(node){settingsCard.appendChild(node);});
[testKey,clearKey,cancelSettings,saveSettings].forEach(function(node){settingsActions.appendChild(node);});
settingsOverlay.appendChild(settingsCard);panel.appendChild(settingsOverlay);
function refreshPlannerPill(){
 var state=B.loadPersistentState(),plan=state.targetExamDate?B.examPlan(state.targetExamDate):null;
 plannerPill.textContent=plan?(plan.daysRemaining<0?"Exam date passed":plan.daysRemaining===0?"Exam today":"JEE · "+plan.daysRemaining+" days left"):"Set exam date";
 plannerPill.setAttribute("data-active",plan?"true":"false");examDateInput.value=state.targetExamDate||"";
 examState.textContent=plan?"Target: "+plan.date+" · "+plan.daysRemaining+" days remaining":"No target exam date saved";
}
function refreshHybridStatus(forceMode){
 var status=B.status(),quota=B.quota(),settings=B.settings(),selected=forceMode||status.mode;
 statusPill.textContent=selected;statusPill.setAttribute("data-mode",selected==="Live AI"||selected==="Grounded AI"||selected==="Custom AI"?"live":"offline");
 quotaPill.textContent="Today "+quota.count+" / "+settings.dailyLimit;
 historyPill.textContent="History "+B.loadPersistentState().chatHistory.length+" · Saved";
 foot.textContent=(status.provider==="custom"?"Custom endpoint configured locally. ":status.hasKey?"Gemini key saved locally. ":"No Gemini key saved. ")+(status.online?"Guarded AI available for JEE/STEM. ":"Offline · local knowledge fallback active. ")+"Chat, pinned notes, exam target and lab progress persist on this device.";
 refreshPlannerPill();
}
function refreshSettings(){
 var setting=B.settings(),status=B.status(),quota=B.quota();
 keyState.textContent=B.hasKey()?"Saved key · "+B.maskedKey():"No Gemini API key saved";
 modelSelect.value=setting.model;capInput.value=String(setting.dailyLimit);providerSelect.value=setting.provider;languageSelect.value=setting.language;endpointInput.value=B.customEndpoint();
 modeState.textContent="Mode: "+status.mode+" · Today "+quota.count+" / "+setting.dailyLimit+" requests";
 refreshPlannerPill();refreshHybridStatus();
}
function openSettings(){refreshSettings();settingsOverlay.hidden=false;settingsOverlay.setAttribute("aria-hidden","false");settingsOverlay.classList.add("is-open");try{keyInput.focus({preventScroll:true});}catch(_){keyInput.focus();}}
function closeSettings(){settingsOverlay.classList.remove("is-open");settingsOverlay.hidden=true;settingsOverlay.setAttribute("aria-hidden","true");}
function saveSettingsPanel(){
 var candidate=keyInput.value.trim(),limit=Number(capInput.value),endpoint=endpointInput.value.trim(),targetDate=examDateInput.value;
 if(candidate&&!B.saveKey(candidate)){settingsNotice.textContent="API key not saved. Check its length (16–256 characters) and remove spaces.";return;}
 if(!isFinite(limit)||limit<1||limit>100){settingsNotice.textContent="Daily limit must be between 1 and 100.";return;}
 if(providerSelect.value==="custom"&&(!endpoint||!B.saveCustomEndpoint(endpoint))){settingsNotice.textContent="Enter a valid http(s) endpoint URL without embedded credentials.";return;}
 if(providerSelect.value==="gemini"&&endpoint&&!B.saveCustomEndpoint(endpoint)){settingsNotice.textContent="Custom endpoint URL is invalid; remove it or correct it.";return;}
 if(!endpoint)B.saveCustomEndpoint("");
 if(!B.saveSettings({model:modelSelect.value,dailyLimit:limit,provider:providerSelect.value,language:languageSelect.value})){settingsNotice.textContent="Browser storage is unavailable; settings were not saved.";return;}
 if(targetDate){if(!B.setExamDate(targetDate)){settingsNotice.textContent="Choose a valid exam date.";return;}}else B.clearExamDate();
 keyInput.value="";settingsNotice.textContent="Settings saved on this device. Exam countdown and student notes persist across reloads.";refreshSettings();store();
}
settingsBtn.addEventListener("click",openSettings);plannerPill.addEventListener("click",showExamPlanner);settingsClose.addEventListener("click",closeSettings);cancelSettings.addEventListener("click",closeSettings);
settingsOverlay.addEventListener("click",function(event){if(event.target===settingsOverlay)closeSettings();});
saveSettings.addEventListener("click",saveSettingsPanel);
clearKey.addEventListener("click",function(){B.clearKey();keyInput.value="";settingsNotice.textContent="Saved API key cleared from this browser.";refreshSettings();});
testKey.addEventListener("click",function(){
 if(!B.status().hasKey){settingsNotice.textContent="Save a Gemini key or configure a custom endpoint before testing.";return;}
 testKey.disabled=true;settingsNotice.textContent="Testing the configured provider with a short STEM prompt. This uses one daily request.";
 B.ask("Evaluate 2 + 2. Reply with the result only.",contextNow(),makeAnswer("Evaluate 2 + 2.",contextNow())).then(function(result){
  settingsNotice.textContent=(result.source==="live"||result.source==="custom")?"Provider connection successful. One daily request was used.":"Test was not live ("+result.reason+"). Local fallback remains available.";refreshSettings();
 }).then(function(){testKey.disabled=false;});
});

var persistent=B.loadPersistentState(),history=persistent.chatHistory.slice(-MAX),hintOnly=!!persistent.preferences.hintOnly,responseMode=persistent.preferences.responseMode||"Brief",notesView=false,progressView=false,savedNotes=persistent.savedNotes.slice(),labProgressNotes=persistent.labProgressNotes.slice(),typing=null,closeTimer=null,activeIntroFinish=null;
function store(){var ok=B.savePersistentState({chatHistory:history.slice(-MAX),savedNotes:savedNotes.slice(0,50),labProgressNotes:labProgressNotes.slice(-40),preferences:{responseMode:responseMode,hintOnly:hintOnly,language:B.settings().language}});historyPill.textContent=ok?"History "+history.length+" · Saved":"Storage unavailable";refreshPlannerPill();}
function restore(){persistent=B.loadPersistentState();history=persistent.chatHistory.slice(-MAX);}
function persistNotes(){store();}
function saveNote(answer,node){savedNotes.unshift({title:String(answer.title||"Saved V-AI note"),text:toText(answer),savedAt:Date.now()});savedNotes=savedNotes.slice(0,50);persistNotes();if(node){node.textContent="Saved";node.setAttribute("aria-pressed","true");}}
function renderSavedNotes(){messages.textContent="";messages.appendChild(el("div","vsh-ai-notes-heading","Pinned explanations · saved on this device"));if(!savedNotes.length){messages.appendChild(el("p","vsh-ai-notes-empty","No pinned explanations yet. Use Pin / Save on an answer to keep them across reloads."));return;}savedNotes.forEach(function(item,index){var card=el("article","vsh-ai-message vsh-ai-saved-note");card.appendChild(el("strong","",item.title));card.appendChild(el("p","",item.text));var remove=btn("Remove","vsh-ai-note-remove","Remove saved note");remove.addEventListener("click",function(){savedNotes.splice(index,1);persistNotes();renderSavedNotes();});card.appendChild(remove);messages.appendChild(card);});messages.scrollTop=messages.scrollHeight;}
function renderProgressNotes(){messages.textContent="";messages.appendChild(el("div","vsh-ai-notes-heading","Lab progress · saved on this device"));if(!labProgressNotes.length){messages.appendChild(el("p","vsh-ai-notes-empty","No lab progress notes yet. Ask a question while a simulation lab is active to record a learning checkpoint."));return;}labProgressNotes.slice().reverse().forEach(function(item){var card=el("article","vsh-ai-message vsh-ai-saved-note");card.appendChild(el("strong","",item.labTitle+" · "+item.subject));card.appendChild(el("p","","Question: "+item.question));if(item.summary)card.appendChild(el("p","",item.summary));if(item.formula)card.appendChild(el("p","vsh-ai-formula",item.formula));card.appendChild(el("small","",new Date(item.updatedAt).toLocaleString()));messages.appendChild(card);});messages.scrollTop=messages.scrollHeight;}
function renderConversation(){notesView=false;progressView=false;savedBtn.textContent="Saved notes";progressBtn.textContent="Lab Progress";messages.textContent="";if(!history.length)welcome();else history.forEach(function(item){if(item.role==="user")renderUser(item.text);else renderAnswer(item.answer);});}
function setNotesView(open){notesView=!!open;progressView=false;if(notesView){savedBtn.textContent="Back to chat";progressBtn.textContent="Lab Progress";renderSavedNotes();}else renderConversation();}
function setProgressView(open){progressView=!!open;notesView=false;if(progressView){progressBtn.textContent="Back to chat";savedBtn.textContent="Saved notes";renderProgressNotes();}else renderConversation();}
function updateResponseModeButtons(){Object.keys(responseButtons).forEach(function(label){responseButtons[label].setAttribute("aria-pressed",String(responseMode===label));});}
function setResponseMode(label){if(["Brief","Hint","Solution","Formula"].indexOf(label)<0)return;responseMode=label;if(label==="Solution")hintOnly=false;store();updateResponseModeButtons();if(!notesView&&!progressView)renderConversation();}
function toText(a){return [a.title,"Pre-Solve Thinking & Smart Substitution: "+(a.preSolve||a.hint||""),"Brief Summary: "+(a.summary||""),"Key Points: "+(a.keyPoints||[]).join("; "),"Step-by-Step Solution: "+(a.steps||[]).map(function(x,i){return (i+1)+". "+x;}).join("\n"),"Exam Shortcut Trick / Trap Alert: "+(a.shortcut||a.pitfall||""),"Quick Next Step: "+(a.quickNextStep||""),a.offlineNote||"","Detailed Explanation: "+a.explanation,(a.formulas||[]).map(function(x){return "Formula: "+x;}).join("\n"),a.example?"Worked example: "+a.example:"",(a.pitfalls||[]).map(function(x){return "Common pitfall: "+x;}).join("\n"),a.sourceCitations&&a.sourceCitations.length?"Sources: "+a.sourceCitations.map(function(x){return x.title+" "+x.url;}).join("; "):""].filter(Boolean).join("\n\n");}
function copyFallback(value,node,done){var t=el("textarea","vsh-ai-copy-buffer");t.value=value;t.setAttribute("readonly","");document.body.appendChild(t);t.select();var ok=false;try{ok=document.execCommand("copy");}catch(_){}t.remove();if(ok)done();else node.textContent="Copy unavailable";}
function copyText(value,node){function done(){node.textContent="Copied";node.classList.add("is-copied");global.setTimeout(function(){node.textContent="Copy";node.classList.remove("is-copied");},1300);}if(global.navigator&&global.navigator.clipboard&&global.navigator.clipboard.writeText)global.navigator.clipboard.writeText(value).then(done).catch(function(){copyFallback(value,node,done);});else copyFallback(value,node,done);}
function findJumpNode(answer){
  if(!document||!answer)return null;
  var ids=[];if(answer.targetSelector&&/^#[A-Za-z][A-Za-z0-9_:-]*$/.test(answer.targetSelector)){try{var selected=document.querySelector&&document.querySelector(answer.targetSelector);if(selected)return selected;}catch(_){}}if(answer.matched&&answer.matched.id)ids.push(String(answer.matched.id));
  if(answer.action&&answer.action.url){try{var targetUrl=new URL(answer.action.url,global.location&&global.location.href||"https://vsh.invalid/"),path=global.location&&global.location.pathname||"/",origin=global.location&&global.location.origin||targetUrl.origin;if(targetUrl.origin===origin&&targetUrl.pathname===path&&targetUrl.hash)ids.push(decodeURIComponent(targetUrl.hash.slice(1)));}catch(_){}}
  for(var i=0;i<ids.length;i++){var node=null;try{node=document.getElementById&&document.getElementById(ids[i]);}catch(_){}if(node)return node;}
  var candidates=[];try{candidates=document.querySelectorAll?document.querySelectorAll("[data-vsh-topic-id], [data-topic-id], [data-vsh-view], section[id]"):[];}catch(_){}
  for(var j=0;j<candidates.length;j++){var candidate=candidates[j],value="";try{value=candidate.getAttribute("data-vsh-topic-id")||candidate.getAttribute("data-topic-id")||candidate.getAttribute("data-vsh-view")||candidate.id||"";}catch(_){}if(ids.indexOf(String(value))!==-1)return candidate;}
  return null;
}

function renderAnswer(a){
  var card=el("article","vsh-ai-message vsh-ai-assistant"),heading=el("div","vsh-ai-answer-heading");
  heading.appendChild(el("strong","",a.title||"V-AI response"));
  var topCopy=btn("Copy","vsh-ai-copy");topCopy.addEventListener("click",function(){copyText(toText(a),topCopy);});heading.appendChild(topCopy);card.appendChild(heading);
  if(responseMode==="Brief"){
    var brief=el("section","vsh-ai-brief-block");brief.appendChild(el("h4","","Brief Summary"));brief.appendChild(el("p","",a.summary||a.explanation||"No concise local summary is available for this match."));card.appendChild(brief);
    if(a.preSolve||a.hint){var preBrief=el("section","vsh-ai-presolve-block");preBrief.appendChild(el("h4","","Pre-Solve Thinking & Smart Substitution"));preBrief.appendChild(el("p","",a.preSolve||a.hint));card.appendChild(preBrief);}
    if(a.keyPoints&&a.keyPoints.length){var points=el("section","vsh-ai-key-points");points.appendChild(el("h4","","Key Points"));var list=el("ul","vsh-ai-steps");a.keyPoints.slice(0,5).forEach(function(point){list.appendChild(el("li","",point));});points.appendChild(list);card.appendChild(points);}
    if(a.steps&&a.steps.length){var briefSteps=el("section","vsh-ai-brief-block");briefSteps.appendChild(el("h4","","Step-by-Step Solution"));var briefList=el("ol","vsh-ai-steps");a.steps.slice(0,4).forEach(function(step){briefList.appendChild(el("li","",step));});briefSteps.appendChild(briefList);card.appendChild(briefSteps);}
    if(a.shortcut){var briefShortcut=el("section","vsh-ai-shortcut-block");briefShortcut.appendChild(el("h4","","Exam Shortcut Trick / Trap Alert"));briefShortcut.appendChild(el("p","",a.shortcut));card.appendChild(briefShortcut);}
    if(a.intent==="formula"&&a.formula){var formulaBrief=el("div","vsh-ai-formula");formulaBrief.appendChild(el("span","","Relevant formula"));formulaBrief.appendChild(el("p","",a.formula));card.appendChild(formulaBrief);}
    if(a.intent==="comparison"&&a.pitfalls&&a.pitfalls.length){var comparison=el("section","vsh-ai-pitfall");comparison.appendChild(el("strong","","Pitfall to check"));comparison.appendChild(el("p","",a.pitfalls[0]));card.appendChild(comparison);}
    if(a.quickNextStep){var next=el("section","vsh-ai-quick-next");next.appendChild(el("h4","","Quick Next Step"));next.appendChild(el("p","",a.quickNextStep));card.appendChild(next);}
  }
  if(responseMode==="Hint"){
    var hint=el("section","vsh-ai-hint-block"),hintText=el("p","",a.hint||"Identify the knowns and unknown.");hint.appendChild(el("h4","","Try This First"));hint.appendChild(hintText);card.appendChild(hint);
  }
  if(responseMode==="Formula"){
    var formulaOnly=el("section","vsh-ai-detail-block");formulaOnly.appendChild(el("h4","","Key formulas and conditions"));
    if(a.formulas&&a.formulas.length){a.formulas.slice(0,5).forEach(function(item){formulaOnly.appendChild(el("p","vsh-ai-formula",item));});}
    else formulaOnly.appendChild(el("p","", "No specific formula is safe to infer from this match."));
    if(a.formulaConditions)formulaOnly.appendChild(el("p","",a.formulaConditions));
    if(a.pitfall)formulaOnly.appendChild(el("p","vsh-ai-pitfall",a.pitfall));card.appendChild(formulaOnly);
  }
  if(responseMode==="Solution"&&!hintOnly){
    var detail=el("section","vsh-ai-detail-block");detail.appendChild(el("h4","","Detailed Explanation"));detail.appendChild(el("p","",a.explanation||a.summary||""));
    if(a.preSolve||a.hint){detail.appendChild(el("h4","","Pre-Solve Thinking & Smart Substitution"));detail.appendChild(el("p","",a.preSolve||a.hint));}
    if(a.formulas&&a.formulas.length){var f=el("div","vsh-ai-formula");f.appendChild(el("span","","Governing relations"));a.formulas.slice(0,5).forEach(function(item){f.appendChild(el("p","",item));});detail.appendChild(f);}
    if(a.steps&&a.steps.length){detail.appendChild(el("h4","","Step-by-Step Solution"));var ol=el("ol","vsh-ai-steps");a.steps.slice(0,10).forEach(function(step){ol.appendChild(el("li","",step));});detail.appendChild(ol);}
    if(a.shortcut){var shortcut=el("section","vsh-ai-shortcut-block");shortcut.appendChild(el("h4","","Exam Shortcut Trick / Trap Alert"));shortcut.appendChild(el("p","",a.shortcut));detail.appendChild(shortcut);}
    if(a.example){var ex=el("div","vsh-ai-example");ex.appendChild(el("h4","","Worked example"));ex.appendChild(el("p","",a.example));detail.appendChild(ex);}
    if(a.pitfalls&&a.pitfalls.length){var trap=el("div","vsh-ai-pitfall");trap.appendChild(el("strong","","Common trap / pitfalls"));var pitfallList=el("ul","vsh-ai-steps");a.pitfalls.slice(0,4).forEach(function(item){pitfallList.appendChild(el("li","",item));});trap.appendChild(pitfallList);detail.appendChild(trap);}card.appendChild(detail);
  }
  if(a.offlineNote)card.appendChild(el("div","vsh-ai-offline-note",a.offlineNote));
  if(a.sourceCitations&&a.sourceCitations.length){var sources=el("section","vsh-ai-source-block");sources.appendChild(el("h4","","Grounded official sources"));a.sourceCitations.slice(0,8).forEach(function(source){try{var u=new URL(source.url);var domains=B.ntaDomains||[];if(u.protocol!=="https:"||!domains.some(function(d){return u.hostname===d||u.hostname.endsWith("."+d);}))return;var badge=el("a","vsh-ai-source-badge",source.title||u.hostname);badge.href=u.href;badge.target="_blank";badge.rel="noopener noreferrer";sources.appendChild(badge);}catch(_){}});if(sources.children.length>1)card.appendChild(sources);}
  if(a.searchQueries&&a.searchQueries.length){var queries=el("div","vsh-ai-search-queries");queries.appendChild(el("span","","Google Search queries"));a.searchQueries.slice(0,5).forEach(function(query){queries.appendChild(el("span","vsh-ai-search-query",query));});card.appendChild(queries);}
  if(a.action&&a.action.url){var safe=null;try{var u=new URL(a.action.url,global.location&&global.location.href||"https://vsh.invalid/"),origin=global.location&&global.location.origin||u.origin;if(u.origin===origin&&!/^javascript:/i.test(a.action.url))safe=u.href;}catch(_){}if(safe){var link=el("a","vsh-ai-action",a.action.label||"Open related lab");link.href=safe;card.appendChild(link);}}
  var controls=el("div","vsh-ai-followups"),hintIndex=0,moreHint=btn("Another Hint","vsh-ai-followup");
  moreHint.addEventListener("click",function(){var sequence=[a.hint].concat(a.steps||[]).filter(Boolean);if(sequence.length>1){hintIndex=Math.min(hintIndex+1,sequence.length-1);var old=card.querySelector(".vsh-ai-hint-block p");if(old)old.textContent=sequence[hintIndex];else{var h=el("section","vsh-ai-hint-block");h.appendChild(el("h4","","Try This First"));h.appendChild(el("p","",sequence[hintIndex]));card.insertBefore(h,controls);}}else{var nextHint=card.querySelector(".vsh-ai-hint-block p");if(nextHint)nextHint.textContent="Check assumptions and sign convention, then identify the equation connecting the knowns to the target.";else input.value="Give me a focused hint for "+a.title;}});
  var full=btn("Full Solution","vsh-ai-followup vsh-ai-followup-primary");full.addEventListener("click",function(){hintOnly=false;mode.textContent="Hint-only: off";mode.setAttribute("aria-pressed","false");setResponseMode("Solution");});
  var copyAnswer=btn("Copy","vsh-ai-followup");copyAnswer.addEventListener("click",function(){copyText(toText(a),copyAnswer);});
  var pin=btn("Pin / Save","vsh-ai-followup");pin.addEventListener("click",function(){saveNote(a,pin);});
  controls.appendChild(moreHint);controls.appendChild(full);controls.appendChild(copyAnswer);controls.appendChild(pin);
  var jumpNode=findJumpNode(a);if(jumpNode){var jump=btn("Jump to section / lab","vsh-ai-followup");jump.addEventListener("click",function(){try{jumpNode.scrollIntoView({behavior:"smooth",block:"start"});if(jumpNode.focus)jumpNode.focus({preventScroll:true});}catch(_){}});controls.appendChild(jump);}
  card.appendChild(controls);
  if(a.related&&a.related.length){var related=el("div","vsh-ai-related");related.appendChild(el("span","","Related topics"));a.related.slice(0,5).forEach(function(topic){var chip=btn(topic,"vsh-ai-related-chip");chip.addEventListener("click",function(){submitQuestion("Explain "+topic);});related.appendChild(chip);});card.appendChild(related);}
  if(a.context)card.appendChild(el("div","vsh-ai-answer-context","Context: "+a.context));
  messages.appendChild(card);messages.scrollTop=messages.scrollHeight;
}

function renderUser(text){var card=el("article","vsh-ai-message vsh-ai-user");card.appendChild(el("p","",text));messages.appendChild(card);messages.scrollTop=messages.scrollHeight;}
function welcome(){var w=el("article","vsh-ai-message vsh-ai-welcome");w.appendChild(el("strong","","Ask V-AI about the active lab or a JEE concept."));w.appendChild(el("p","","Choose Hint, Solution or Formula for the response format. Chat, pinned explanations, exam target and lab progress are saved on this device."));messages.appendChild(w);}
function contextUpdate(){var ctx=contextNow();contextText.textContent=contextLabel(ctx);return ctx;}
function suggest(ctx){chips.textContent="";var data=[];if(ctx.lab&&ctx.lab.title){data.push(["Explain lab controls","Explain how to use the "+ctx.lab.title+" controls"]);data.push(["What should I observe?","What should I observe in the "+ctx.lab.title+" lab?"]);}if(ctx.section&&ctx.section.title)data.push(["Explain active topic","Explain "+ctx.section.title]);data.push(["Formula + assumptions","Give me the formula and its conditions for this topic"],["Common JEE trap","What is the common JEE mistake in this concept?"],["Solve a worked example","Give me one worked example with steps"]);data.slice(0,5).forEach(function(pair){var b=btn(pair[0],"vsh-ai-chip");b.addEventListener("click",function(){submitQuestion(pair[1]);});chips.appendChild(b);});}
function typingShow(){typing=el("div","vsh-ai-typing");typing.setAttribute("aria-label","V-AI is preparing an answer");for(var i=0;i<3;i++)typing.appendChild(el("span","",""));messages.appendChild(typing);messages.scrollTop=messages.scrollHeight;}
function makeExamPlannerAnswer(date,question){
 var plan=B.examPlan(date),language=B.detectLanguage(question||"",B.settings().language);
 if(!plan)return {title:"JEE Exam Planner",summary:"Set a valid target date in Settings.",keyPoints:[],steps:[],formulas:[],pitfalls:[]};
 var remaining=plan.daysRemaining<0?"This target date has passed.":plan.daysRemaining===0?"Your target exam is today.":plan.daysRemaining+" days remaining.";
 var focus=plan.focus,next=plan.lastSevenDays?"Review official exam instructions and your error log.":"Choose your weakest chapter and start one focused concept + PYQ + lab cycle.";
 var allocation=plan.allocation,preSolve="Start from your highest-impact weak chapters and the time remaining. Keep each study block measurable: one concept target, one timed PYQ set and one recorded correction.";
 var steps=plan.weeklyLoop.slice(),shortcut=plan.daysRemaining<=7?"Final-week trap: do not replace revision with unfamiliar material. Review the error log and official exam instructions.":"After revising a concept, solve a timed PYQ set from the same chapter, then use a relevant lab to check intuition.";
 var keyPoints=["Revision allocation: "+allocation,"Use the live JEE PYQ workspace to select exam, year, subject and chapter; use its server-provided exact count.","Use VSH labs to test predictions and record controls/observations for weak topics."];
 if(language==="hindi"){
  remaining=plan.daysRemaining<0?"यह लक्ष्य परीक्षा की तारीख बीत चुकी है।":plan.daysRemaining===0?"आपकी लक्ष्य परीक्षा आज है।":plan.daysRemaining+" दिन बाकी हैं।";
  focus=plan.daysRemaining<=7?"समयबद्ध PYQ अभ्यास, सूत्रों की दोहराई, गलतियों की सूची में सुधार और छोटे simulation lab revision पर ध्यान दें।":"Physics, Chemistry और Mathematics के कमजोर chapters को क्रम से revise करें। Timed PYQ sets लगाएँ और संबंधित simulation labs से concepts जाँचें।";
  next="सबसे कमजोर chapter चुनें और concept revision + timed PYQ + lab का एक focused cycle पूरा करें।";
  allocation="Timed PYQs: 40% · Concept revision: 30% · Simulation labs: 20% · Error log: 10%";
  preSolve="पहले सबसे कमजोर chapters और बचे हुए दिनों को देखें। हर study block में एक स्पष्ट लक्ष्य रखें: एक concept, एक timed PYQ set और एक दर्ज की हुई गलती का सुधार।";
  steps=["Physics: एक कमजोर topic revise करें, timed PYQ set हल करें और उपलब्ध lab से prediction जाँचें।","Chemistry: Physical, Organic और Inorganic revision को rotate करें; हर गलती का concept tag करें।","Mathematics: mixed PYQs हल करें, सबसे तेज valid method लिखें और boundary conditions जाँचें।","हर study block के अंत में गलतियाँ और अगला सुधार लिखें।"];
  shortcut=plan.daysRemaining<=7?"अंतिम सप्ताह की गलती: नया बड़ा chapter शुरू करके revision न छोड़ें। Error log और official exam instructions दोहराएँ।":"Shortcut: concept revise करने के तुरंत बाद उसी chapter का timed PYQ set लगाएँ, फिर relevant lab से अपनी intuition जाँचें।";
  keyPoints=["Revision allocation: "+allocation,"JEE PYQ Practice में exam, year, subject और chapter चुनें; exact count के लिए live server count देखें।","VSH labs में prediction और observation दर्ज करके कमजोर concepts revise करें।"];
 }else if(language==="hinglish"){
  remaining=plan.daysRemaining<0?"Target date pass ho chuki hai.":plan.daysRemaining===0?"Aaj target exam hai.":plan.daysRemaining+" days bache hain.";
  focus=plan.daysRemaining<=7?"Timed PYQ review, formula recall, error-log correction aur short lab revision par focus rakho.":"Physics, Chemistry aur Mathematics rotate karke weak concepts, timed PYQs aur simulation labs revise karo.";
  next="Weakest chapter choose karo aur ek concept + PYQ + lab cycle complete karo.";
  preSolve="Pehle weakest chapters aur remaining days dekho. Har study block ka measurable target rakho: ek concept, ek timed PYQ set aur ek mistake correction.";
  steps=["Physics: ek weak topic revise karo, timed PYQ set solve karo aur relevant lab se prediction check karo.","Chemistry: Physical, Organic aur Inorganic revision rotate karo; har mistake ko concept tag do.","Mathematics: mixed PYQs solve karo, fastest valid method note karo aur boundary conditions check karo.","Har study block ke end par mistakes aur next correction note karo."];
  shortcut=plan.daysRemaining<=7?"Final-week trap: unfamiliar large chapter start karke revision mat chhodo. Error log aur official instructions revise karo.":"Shortcut: concept revise karte hi same chapter ka timed PYQ set lagao, phir relevant lab se intuition verify karo.";
  keyPoints=["Revision allocation: "+allocation,"Live JEE PYQ workspace mein exam, year, subject aur chapter select karo; exact count server se verify karo.","VSH labs mein prediction aur observation record karke weak concepts revise karo."];
 }
 return {title:"JEE Exam Planner",summary:"Target exam: "+plan.date+". "+remaining+" "+focus,keyPoints:keyPoints,preSolve:preSolve,steps:steps,shortcut:shortcut,formulas:[],pitfalls:[],quickNextStep:next,context:"Persistent local exam planner",offlineNote:"Planner generated locally · 0 Gemini API calls."};
}
function renderLocalTurn(q,answer){
 if(notesView||progressView)renderConversation();
 renderUser(q);history.push({role:"user",text:q});renderAnswer(answer);history.push({role:"assistant",answer:answer});store();refreshHybridStatus("Offline Mode");
}
function safeLabHref(item){
 if(!item||!item.url||item.url==="#")return "";
 try{var u=new URL(item.url,global.location&&global.location.href||"https://vsh.invalid/");var origin=global.location&&global.location.origin||u.origin;return u.origin===origin&&/^https?:$/.test(u.protocol)?u.href:"";}catch(_){return "";}
}
function executeLocalAction(action,ctx){
 var themes=["holographic","control-room","constellation","terminal"],answer={title:"VSH local action",summary:"",keyPoints:[],steps:[],formulas:[],pitfalls:[],offlineNote:"Allow-listed action · 0 Gemini API calls."};
 if(!action)return null;
 if(action.type==="set_theme"||action.type==="toggle_theme"){
  var select=document.getElementById("theme-select"),body=document.body,current=select&&select.value||body&&body.getAttribute("data-theme")||"holographic",theme=action.theme;
  if(action.type==="toggle_theme"){var at=themes.indexOf(current);theme=themes[(at+1+themes.length)%themes.length];}
  theme=String(theme||"").toLowerCase().replace(/\s+/g,"-");
  if(themes.indexOf(theme)<0){answer.summary="Theme not changed. Allowed themes: Holographic, Control Room, Constellation and Terminal.";answer.quickNextStep="Use set_theme followed by one of the four allowed theme names.";return answer;}
  if(select){select.value=theme;select.dispatchEvent(new Event("change",{bubbles:true}));}
  else if(body)body.setAttribute("data-theme",theme);
  answer.title="Theme updated";answer.summary="VSH theme set to "+theme+". The current page structure and simulation state were preserved.";answer.quickNextStep="Continue the current topic in the selected theme.";return answer;
 }
 var labs=(K.catalog||[]).filter(function(item){return item&&item.status==="live"&&safeLabHref(item);});
 if(!labs.length){answer.summary="No live lab destination is available in the local VSH catalogue.";return answer;}
 if(action.type==="switch_lab"){
  var term=String(action.lab||"").toLowerCase(),matches=labs.filter(function(item){return item.id.toLowerCase()===term||item.title.toLowerCase()===term;});
  if(!matches.length)matches=labs.filter(function(item){return item.title.toLowerCase().indexOf(term)!==-1;});
  if(matches.length!==1){answer.summary=matches.length?"More than one lab matches that name. Use the exact lab title.":"No live lab matched that exact name.";return answer;}
  var target=safeLabHref(matches[0]);if(!target){answer.summary="The requested lab URL was not a safe same-site destination.";return answer;}
  answer.title="Switching lab";answer.summary="Opening "+matches[0].title+".";
  global.location.href=target;return answer;
 }
 var path=global.location&&global.location.pathname||"/",currentIndex=labs.findIndex(function(item){try{return new URL(item.url,global.location.href).pathname===path;}catch(_){return false;}});
 var delta=action.type==="prev_lab"?-1:1,nextIndex=currentIndex<0?(delta>0?0:labs.length-1):(currentIndex+delta+labs.length)%labs.length,item=labs[nextIndex],href=safeLabHref(item);
 if(!item||!href){answer.summary="No next/previous live lab destination is available.";return answer;}
 answer.title=action.type==="prev_lab"?"Opening previous lab":"Opening next lab";answer.summary="Opening "+item.title+" from the live VSH lab catalogue.";global.location.href=href;return answer;
}
function recordLabProgress(ctx,q,answer){
 if(!ctx||!(ctx.lab&&(ctx.pageType==="simulation"||ctx.pageType==="lab"||ctx.lab.id)))return;
 B.addLabProgress({labId:ctx.lab.id||ctx.route,labTitle:ctx.lab.title||ctx.title||"VSH Lab",subject:ctx.subject||"",question:q,summary:answer&&answer.summary||"",formula:answer&&answer.formula||"",updatedAt:Date.now()});
 labProgressNotes=B.loadPersistentState().labProgressNotes;store();
}
function showExamPlanner(){
 var state=B.loadPersistentState();if(!state.targetExamDate){openSettings();try{examDateInput.focus({preventScroll:true});}catch(_){}return;}
 var answer=makeExamPlannerAnswer(state.targetExamDate,"");renderAnswer(answer);history.push({role:"assistant",answer:answer});store();
}

var requestInFlight=false,requestId=0;
function submitQuestion(raw){
 var q=String(raw||"").trim();if(!q||requestInFlight)return;
 var targetDate=B.parseExamDateFromText(q);
 if(targetDate&&B.setExamDate(targetDate)){input.value="";renderLocalTurn(q,makeExamPlannerAnswer(targetDate,q));return;}
 var chatAction=B.classifyAction(q);
 if(chatAction){input.value="";var actionAnswer=executeLocalAction(chatAction,contextUpdate());renderLocalTurn(q,actionAnswer||{title:"VSH action",summary:"Action was not available.",offlineNote:"Local handling · 0 API calls."});return;}
 if(notesView||progressView)renderConversation();
 renderUser(q);history.push({role:"user",text:q});input.value="";var ctx=contextUpdate(),id=++requestId,local=makeAnswer(q,ctx);
 typingShow();requestInFlight=true;send.disabled=true;store();
 global.setTimeout(function(){
  B.ask(q,ctx,local).then(function(result){
   if(id!==requestId)return;if(typing){typing.remove();typing=null;}
   var a=result&&result.answer?result.answer:local;renderAnswer(a);history.push({role:"assistant",answer:a});recordLabProgress(ctx,q,a);store();suggest(ctx);
   refreshHybridStatus(result&&result.source==="grounded"?"Grounded AI":result&&result.source==="custom"?"Custom AI":result&&result.source==="live"?"Live AI":"Offline Mode");
  }).then(function(){if(id===requestId){requestInFlight=false;send.disabled=false;refreshHybridStatus();}});
 },100);
}
function prefersReducedMotion(){
  try{return !!(global.matchMedia&&global.matchMedia("(prefers-reduced-motion: reduce)").matches);}catch(_){return false;}
}
function runVshCalligraphyIntro(onComplete){
  if(prefersReducedMotion()){if(typeof onComplete==="function")onComplete();return null;}
  var existing=document.querySelector(".vsh-intro-overlay");
  if(existing&&existing.parentNode)existing.parentNode.removeChild(existing);
  var svgNS="http://www.w3.org/2000/svg";
  function svgNode(tag,attrs){
    var node=document.createElementNS(svgNS,tag);
    Object.keys(attrs||{}).forEach(function(key){node.setAttribute(key,String(attrs[key]));});
    return node;
  }
  var overlay=document.createElement("div");
  overlay.className="vsh-intro-overlay";
  overlay.style.setProperty("position","fixed","important");
  overlay.style.setProperty("inset","0","important");
  overlay.style.setProperty("top","0","important");
  overlay.style.setProperty("right","0","important");
  overlay.style.setProperty("bottom","0","important");
  overlay.style.setProperty("left","0","important");
  overlay.style.setProperty("width","100vw","important");
  overlay.style.setProperty("height","100vh","important");
  overlay.style.setProperty("height","100dvh","important");
  overlay.style.setProperty("z-index","9999","important");
  overlay.setAttribute("role","dialog");overlay.setAttribute("aria-modal","true");
  overlay.setAttribute("aria-label","V AI Tutor Intro");overlay.setAttribute("tabindex","-1");
  var svg=svgNode("svg",{viewBox:"0 0 420 110",class:"vsh-calligraphy-svg",role:"img","aria-label":"V AI Tutor",focusable:"false"});
  var defs=svgNode("defs",{});
  var grad=svgNode("linearGradient",{id:"vshGrad",x1:"0%",x2:"100%",y1:"0%",y2:"0%"});
  grad.appendChild(svgNode("stop",{offset:"0%","stop-color":"#38bdf8"}));
  grad.appendChild(svgNode("stop",{offset:"100%","stop-color":"#c084fc"}));
  defs.appendChild(grad);
  var label=svgNode("text",{x:"50%",y:"72","text-anchor":"middle",class:"vsh-calligraphy-text","stroke-dasharray":"520","stroke-dashoffset":"520"});
  label.textContent="V AI Tutor";svg.appendChild(defs);svg.appendChild(label);
  var greeting=document.createElement("div");
  greeting.className="vsh-greeting-text";greeting.textContent="Hey your Studybudy is here <3";
  greeting.setAttribute("aria-live","polite");greeting.setAttribute("aria-atomic","true");
  var skipBtn=document.createElement("button");
  skipBtn.type="button";skipBtn.className="vsh-intro-skip";skipBtn.textContent="Tap to open chat";
  skipBtn.setAttribute("aria-label","Skip intro and open V-AI chat");
  var finished=false,greetingTimer=null,finishTimer=null;
  function finish(immediate){
    if(finished)return;finished=true;
    if(greetingTimer!==null)global.clearTimeout(greetingTimer);
    if(finishTimer!==null)global.clearTimeout(finishTimer);
    global.removeEventListener("keydown",onKeyDown,true);
    overlay.classList.remove("is-active");activeIntroFinish=null;
    function complete(){
      if(overlay.parentNode)overlay.parentNode.removeChild(overlay);
      if(typeof onComplete==="function")onComplete();
    }
    if(immediate||prefersReducedMotion()||!overlay.parentNode)complete();
    else global.setTimeout(complete,350);
  }
  function onKeyDown(event){
    if(event.key!=="Escape")return;
    event.preventDefault();event.stopImmediatePropagation();event.stopPropagation();finish(true);
  }
  overlay.addEventListener("click",function(event){event.stopPropagation();finish(true);});
  skipBtn.addEventListener("click",function(event){event.stopPropagation();finish(true);});
  overlay.appendChild(svg);overlay.appendChild(greeting);overlay.appendChild(skipBtn);
  (document.documentElement||document.body).appendChild(overlay);
  activeIntroFinish=finish;global.addEventListener("keydown",onKeyDown,true);
  var raf=global.requestAnimationFrame||function(callback){global.setTimeout(callback,0);};
  raf(function(){if(!finished)overlay.classList.add("is-active");});
  try{skipBtn.focus({preventScroll:true});}catch(_){skipBtn.focus();}
  greetingTimer=global.setTimeout(function(){if(!finished)greeting.classList.add("is-visible");},1650);
  finishTimer=global.setTimeout(function(){finish(false);},2850);
  return finish;
}
function focusVshComposer(attempt){
  if(panel.hidden||panel.getAttribute("aria-hidden")!=="false")return;
  try{input.focus({preventScroll:true});}catch(_){input.focus();}
  if(document.activeElement!==input&&(attempt||0)<12){
    global.setTimeout(function(){focusVshComposer((attempt||0)+1);},180);
  }
}
panel.addEventListener("transitionend",function(event){
  if(event.target===panel&&event.propertyName==="opacity")focusVshComposer(0);
});
function openVshChatPanel(){
  if(closeTimer){global.clearTimeout(closeTimer);closeTimer=null;}
  panel.hidden=false;panel.setAttribute("aria-hidden","false");
  var raf=global.requestAnimationFrame||function(callback){global.setTimeout(callback,0);};
  raf(function(){panel.classList.add("is-open");focusVshComposer(0);});
  global.setTimeout(function(){focusVshComposer(0);},350);
  global.setTimeout(function(){focusVshComposer(0);},950);
  fab.classList.add("is-open");fab.setAttribute("aria-expanded","true");
  fab.setAttribute("aria-label","Close V-AI STEM tutor");fab.textContent="✕ Close V-AI";
  contextUpdate();
}
function closeVshChatPanel(){
  closeSettings();
  panel.classList.remove("is-open");panel.setAttribute("aria-hidden","true");
  fab.classList.remove("is-open");fab.setAttribute("aria-expanded","false");
  fab.setAttribute("aria-label","Open V-AI STEM tutor");fab.textContent="✨ Ask V-AI";
  closeTimer=global.setTimeout(function(){panel.hidden=true;closeTimer=null;},280);
}
function openVshChatWithIntro(){
  if(!panel.hidden&&panel.getAttribute("aria-hidden")==="false"){input.focus();return;}
  runVshCalligraphyIntro(openVshChatPanel);
}
global.runVshCalligraphyIntro=runVshCalligraphyIntro;
global.openVshChatWithIntro=openVshChatWithIntro;
fab.addEventListener("click",function(){
  if(!panel.hidden&&panel.getAttribute("aria-hidden")==="false")closeVshChatPanel();
  else openVshChatWithIntro();
});
close.addEventListener("click",closeVshChatPanel);
clear.addEventListener("click",function(){history=[];B.clearHistory();renderConversation();store();contextUpdate();});
savedBtn.addEventListener("click",function(){setNotesView(!notesView);});
progressBtn.addEventListener("click",function(){setProgressView(!progressView);});
mode.addEventListener("click",function(){hintOnly=!hintOnly;mode.textContent=hintOnly?"Hint-only: on":"Hint-only: off";mode.setAttribute("aria-pressed",String(hintOnly));store();if(!notesView&&!progressView)renderConversation();});
form.addEventListener("submit",function(e){e.preventDefault();submitQuestion(input.value);});input.addEventListener("keydown",function(e){if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();submitQuestion(input.value);}});
document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!settingsOverlay.hidden){e.preventDefault();e.stopImmediatePropagation();closeSettings();return;}if(e.key==="Escape"&&!panel.hidden&&panel.getAttribute("aria-hidden")!=="true")closeVshChatPanel();});
["change","input","click","scroll"].forEach(function(type){document.addEventListener(type,function(){if(!panel.hidden&&panel.getAttribute("aria-hidden")!=="true")contextUpdate();},{passive:type==="scroll"});});
["hashchange","popstate","vsh-pyq-rendered","vsh-experience-render-end","vsh-view-change"].forEach(function(type){global.addEventListener(type,contextUpdate);});
restore();renderConversation();updateResponseModeButtons();mode.textContent=hintOnly?"Hint-only: on":"Hint-only: off";mode.setAttribute("aria-pressed",String(hintOnly));var initial=contextUpdate();suggest(initial);refreshHybridStatus();
global.VSH_CHATBOT_ENGINE={normalize:norm,classifyIntent:classifyIntent,rank:function(q){return rank(q,contextNow()).map(function(x){return {kind:x.entry.kind,id:x.entry.id,title:x.entry.title,score:x.score};});},answer:function(q){return makeAnswer(q,contextNow());},setResponseMode:setResponseMode,openVshChatWithIntro:openVshChatWithIntro,saveNote:function(q){var answer=makeAnswer(q,contextNow());saveNote(answer,null);return savedNotes.length;},savedNotes:function(){return savedNotes.slice();},labProgress:function(){return labProgressNotes.slice();},examPlan:function(){var date=B.loadPersistentState().targetExamDate;return date?B.examPlan(date):null;},clear:function(){history=[];B.clearHistory();renderConversation();store();},actions:{classify:B.classifyAction,execute:executeLocalAction},hybrid:B,ask:function(q){var c=contextNow();return B.ask(q,c,makeAnswer(q,c));}};
})(window, document);
