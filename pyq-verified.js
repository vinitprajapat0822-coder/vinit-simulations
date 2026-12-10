(function () {
  "use strict";
  
  var PAGE_SIZE=20, config=window.VSH_SUPABASE_CONFIG||{};
  var statusNode=document.getElementById("bank-status"), countNode=document.getElementById("bank-count");
  var listNode=document.getElementById("question-list"), subjectNode=document.getElementById("filter-subject");
  var yearNode=document.getElementById("filter-year"), chapterNode=document.getElementById("filter-chapter");
  var previousButton=document.getElementById("previous-page"), nextButton=document.getElementById("next-page");
  var pageLabel=document.getElementById("page-label"), pageIndex=0, exactCount=0, loading=false;
  function status(s){statusNode.textContent=s;}
  function text(parent,tag,cls,value){var n=document.createElement(tag);if(cls)n.className=cls;n.textContent=value==null?"":String(value);parent.appendChild(n);return n;}
  function endpoint(path){return String(config.url).replace(/\/+$/,"")+path;}
  function headers(range,json){var h={apikey:config.publishableKey,Accept:"application/json"};if(range){h.Prefer="count=exact";h["Range-Unit"]="items";h.Range=range;}if(json)h["Content-Type"]="application/json";return h;}
  async function fetchRows(params,range){
    var r=await fetch(endpoint("/rest/v1/pyq_verified_questions")+"?"+params.toString(),{headers:headers(range,false)});
    if(!r.ok)throw new Error("Supabase HTTP "+r.status+": "+(await r.text()).slice(0,220));
    var cr=r.headers.get("content-range")||"",m=cr.match(/\/(\d+|\*)$/);
    return {rows:await r.json(),total:m&&m[1]!=="*"?Number(m[1]):null};
  }
  async function rpc(path,payload){
    var r=await fetch(endpoint(path),{method:"POST",headers:headers(null,true),body:JSON.stringify(payload)});
    var raw=await r.text(),data={};try{data=raw?JSON.parse(raw):{};}catch(e){data={message:raw};}
    if(!r.ok)throw new Error("RPC HTTP "+r.status+": "+(data.message||raw.slice(0,220)));
    return data;
  }
  function optText(o){return typeof o==="string"?o:(o&&(o.text||o.option_text))||"";}
  function answerControls(row,card){
    var section=document.createElement("section");section.className="answer-section";
    text(section,"h3","","Your answer");
    var choices=document.createElement("div");choices.className="answer-choices";
    var numeric=null, opts=Array.isArray(row.options)?row.options:[];
    if(row.question_type==="numerical-value"||row.question_type==="integer"){
      var lab=text(choices,"label","numeric-label","Enter your numeric answer");
      numeric=document.createElement("input");numeric.type="text";numeric.inputMode="decimal";numeric.maxLength=120;numeric.autocomplete="off";numeric.className="numeric-answer";numeric.setAttribute("aria-label","Numeric answer");lab.appendChild(numeric);
    }else{
      var multi=row.question_type==="multiple-correct-mcq";
      opts.forEach(function(o){var key=o&&o.key?String(o.key):"",lab=document.createElement("label");lab.className="choice";
        var input=document.createElement("input");input.type=multi?"checkbox":"radio";input.name="answer-"+row.id;input.value=key;
        lab.appendChild(input);text(lab,"span","choice-key",key);text(lab,"span","choice-text",optText(o));choices.appendChild(lab);});
      if(multi)text(section,"p","hint","Select every option you think is correct.");
    }
    section.appendChild(choices);
    var actions=document.createElement("div");actions.className="card-actions";
    var btn=text(actions,"button","primary-button answer-check","Check Answer");btn.type="button";
    var feedback=text(actions,"p","answer-feedback","");feedback.setAttribute("role","status");feedback.setAttribute("aria-live","polite");
    btn.addEventListener("click",async function(){
      var selected=numeric?numeric.value.trim():Array.from(choices.querySelectorAll("input:checked")).map(function(i){return i.value;}).filter(Boolean).join(",");
      if(!selected){feedback.className="answer-feedback error";feedback.textContent="Select or enter an answer first.";return;}
      btn.disabled=true;feedback.textContent="Checking this question…";
      try{
        var result=await rpc("/rest/v1/rpc/check_pyq_answer",{p_question_id:row.id,p_selected_answer:selected});
        var answerAvailable=result.available===true||typeof result.is_correct==="boolean";
        var answerIsCorrect=typeof result.is_correct==="boolean"?result.is_correct:result.correct;
        if(!answerAvailable||typeof answerIsCorrect!=="boolean"){feedback.className="answer-feedback error";feedback.textContent="Answer checking is unavailable for this unreleased record.";}
        else if(answerIsCorrect){feedback.className="answer-feedback success";feedback.textContent="Correct.";}
        else{feedback.className="answer-feedback error";feedback.textContent="Not correct. Review the method and try again.";}
      }catch(e){feedback.className="answer-feedback error";feedback.textContent="Could not check this answer. "+e.message;}
      finally{btn.disabled=false;}
    });
    section.appendChild(actions);card.appendChild(section);
  }
  function reportControls(row,card){
    var wrap=document.createElement("section");wrap.className="report-section issue-report";
    var toggle=text(wrap,"button","text-button","Report an Issue");toggle.type="button";
    var panel=document.createElement("div");panel.className="report-panel";panel.hidden=true;
    var typeLabel=text(panel,"label","","Issue type"),select=document.createElement("select");
    [["typo","Typo / question text"],["wrong-options","Incorrect or missing options"],["formatting","Formatting / notation"],["answer-disagreement","Answer-key disagreement"],["other","Other"]].forEach(function(x){var o=document.createElement("option");o.value=x[0];o.textContent=x[1];select.appendChild(o);});
    typeLabel.appendChild(select);
    var notesLabel=text(panel,"label","","Notes (optional, max 500 characters)"),notes=document.createElement("textarea");notes.maxLength=500;notes.rows=3;notes.placeholder="Describe the issue briefly.";notesLabel.appendChild(notes);
    var send=text(panel,"button","primary-button","Send report");send.type="button";
    var feedback=text(panel,"p","report-feedback","");feedback.setAttribute("role","status");feedback.setAttribute("aria-live","polite");
    toggle.addEventListener("click",function(){panel.hidden=!panel.hidden;toggle.textContent=panel.hidden?"Report an Issue":"Close report";});
    send.addEventListener("click",async function(){
      send.disabled=true;feedback.textContent="Submitting report…";
      try{
        var result=await rpc("/rest/v1/rpc/report_pyq_issue",{p_question_id:row.id,p_issue_type:select.value,p_notes:notes.value.trim()});
        feedback.textContent=result.submitted?"Report submitted. Thank you.":(result.message||"Report was not accepted.");
        if(result.submitted){notes.disabled=true;select.disabled=true;}
      }catch(e){feedback.textContent="Could not submit report. "+e.message;}
      finally{if(!notes.disabled)send.disabled=false;}
    });
    [typeLabel,notesLabel,send,feedback].forEach(function(n){panel.appendChild(n);});
    wrap.appendChild(panel);card.appendChild(wrap);
  }
  function render(row){
    var card=document.createElement("article");card.className="question-card";
    var meta=[row.subject,row.year,row.chapter,row.exam_type].filter(Boolean);if(row.session)meta.push(row.session);if(row.shift)meta.push(row.shift);if(row.paper_code)meta.push("Paper "+row.paper_code);
    text(card,"p","question-meta",meta.join(" · "));
    text(card,"p","key-status","Community / Unverified Key Practice");
    text(card,"h2","question-heading","Question");
    var q=text(card,"p","question-text",row.question_text);q.setAttribute("dir","auto");
    var opts=Array.isArray(row.options)?row.options:[];
    if(opts.length){var list=document.createElement("ol");list.className="options";opts.forEach(function(o){var k=o&&o.key?String(o.key):"";text(list,"li","",(k?k+". ":"")+optText(o));});card.appendChild(list);}
    answerControls(row,card);reportControls(row,card);return card;
  }
  function pager(rows){
    var pages=Math.max(1,Math.ceil(exactCount/PAGE_SIZE));
    pageLabel.textContent="Page "+(pageIndex+1)+" of "+pages;
    previousButton.disabled=loading||pageIndex<=0;
    nextButton.disabled=loading||pageIndex+1>=pages||rows<PAGE_SIZE;
    countNode.textContent=exactCount+" matching question(s)";
  }
  async function chapters(){
    var rows=[],params=new URLSearchParams({select:"chapter",chapter:"not.is.null",order:"chapter.asc",limit:"1000"});
    var first=await fetchRows(params,"0-999");rows=first.rows||[];
    var total=first.total==null?rows.length:first.total;
    for(var off=1000;off<total&&off<10000;off+=1000){
      var p=new URLSearchParams({select:"chapter",chapter:"not.is.null",order:"chapter.asc",limit:"1000",offset:String(off)});
      var r=await fetchRows(p,off+"-"+(off+999));rows=rows.concat(r.rows||[]);if(!r.rows||!r.rows.length)break;
    }
    Array.from(new Set(rows.map(function(x){return x.chapter;}).filter(Boolean))).sort(function(a,b){return a.localeCompare(b);}).forEach(function(ch){
      var o=document.createElement("option");o.value=ch;o.textContent=ch;chapterNode.appendChild(o);
    });
  }
  async function load(){
    if(loading)return;loading=true;previousButton.disabled=true;nextButton.disabled=true;status("Loading verified questions…");listNode.textContent="";
    try{
      var p=new URLSearchParams({select:"id,exam_type,year,subject,chapter,question_type,question_text,options,session,paper_code,shift,created_at",order:"year.desc,created_at.asc",limit:String(PAGE_SIZE),offset:String(pageIndex*PAGE_SIZE)});
      if(subjectNode.value)p.set("subject","eq."+subjectNode.value);if(yearNode.value)p.set("year","eq."+yearNode.value);if(chapterNode.value)p.set("chapter","eq."+chapterNode.value);
      var start=pageIndex*PAGE_SIZE,r=await fetchRows(p,start+"-"+(start+PAGE_SIZE-1));
      exactCount=r.total==null?(r.rows||[]).length:r.total;
      if(!r.rows||!r.rows.length){text(listNode,"p","empty-state","No community questions match these filters. Image-dependent, incomplete-answer and unknown-year rows remain hidden.");status("Public verified bank: 0 matching questions. Only self-contained questions with cleared reuse rights and release approval are listed.");}
      else{r.rows.forEach(function(row){listNode.appendChild(render(row));});status("Public verified bank: "+exactCount+" matching questions. Only self-contained questions with cleared reuse rights and release approval are listed.");}
      loading=false;pager(r.rows?r.rows.length:0);
    }catch(e){loading=false;status("Public verified bank unavailable. "+e.message);text(listNode,"p","empty-state","Check the Supabase project URL, publishable key and public question view.");pager(0);}
  }
  function years(){for(var y=2026;y>=2006;y--){var o=document.createElement("option");o.value=String(y);o.textContent=String(y);yearNode.appendChild(o);}}
  if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(String(config.url||""))||!String(config.publishableKey||"").trim()){
    status("Supabase is not configured. Add the project URL and publishable/anon key to vsh-pyq-config.js. Never add a service-role key to browser code.");
    text(listNode,"p","empty-state","The community practice bank is not connected in this build.");return;
  }
  years();chapters().then(load).catch(function(e){status("Chapter filter unavailable: "+e.message);load();});
  document.getElementById("apply-filters").addEventListener("click",function(){pageIndex=0;load();});
  [subjectNode,yearNode,chapterNode].forEach(function(n){n.addEventListener("change",function(){pageIndex=0;load();});});
  previousButton.addEventListener("click",function(){if(pageIndex>0){pageIndex--;load();}});
  nextButton.addEventListener("click",function(){if((pageIndex+1)*PAGE_SIZE<exactCount){pageIndex++;load();}});
})();