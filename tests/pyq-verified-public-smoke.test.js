"use strict";
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const base=(process.env.VSH_BASE_URL||"https://vinit-simulation.is-a.dev").replace(/\/+$/,"");
(async()=>{
  const browser=await chromium.launch({headless:true});
  const context=await browser.newContext({viewport:{width:1365,height:900}});
  const page=await context.newPage();
  const pageErrors=[],consoleErrors=[],badResponses=[];
  page.on("pageerror",error=>pageErrors.push(error.message));
  page.on("console",message=>{if(message.type()==="error")consoleErrors.push(message.text());});
  page.on("response",response=>{
    try{
      const url=new URL(response.url());
      if((url.origin===new URL(base).origin||url.hostname.endsWith(".supabase.co"))&&response.status()>=400)
        badResponses.push(response.url()+" HTTP "+response.status());
    }catch(error){}
  });
  try{
    const response=await page.goto(base+"/pyq-verified.html",{waitUntil:"domcontentloaded",timeout:45000});
    assert.ok(response&&response.status()===200,"public PYQ page must return HTTP 200");
    await page.waitForFunction(()=>{
      const node=document.getElementById("bank-status");
      return node&&/Public verified bank:|Only self-contained questions/.test(node.textContent);
    },null,{timeout:20000});
    for(const selector of ["#filter-subject","#filter-year","#filter-chapter","#bank-disclosure","#active-filters","#clear-all-filters"])
      assert.ok(await page.locator(selector).isVisible(),selector+" must be visible");
    const cards=page.locator(".question-card");
    const count=await cards.count();
    const countText=await page.locator("#bank-count").innerText();
    const countMatch=countText.match(/^(\d+)\s+matching question/);
    assert.ok(countMatch && Number(countMatch[1])>0,
      "public verified feed must expose a positive exact question count; got: "+countText);
    assert.ok(count>0,"public verified feed must render at least one question card");
    assert.equal(await cards.first().locator(".answer-check").count(),1);
    assert.equal(await cards.first().getByRole("button",{name:"Report an Issue"}).count(),1);

    const firstChapter=await page.locator("#filter-chapter option").nth(1).getAttribute("value");
    if(firstChapter){
      await page.locator("#filter-chapter").selectOption(firstChapter);
      await page.locator("#filter-subject").selectOption("Mathematics");
      await page.waitForFunction(()=>document.querySelector("#filter-chapter").value==="");
    }
    await page.locator("#filter-subject").selectOption("Physics");
    await page.locator("#filter-year").selectOption("2026");
    await page.locator("#clear-all-filters").click();
    await page.waitForFunction(()=>{
      const value=document.querySelector("#bank-count")?.textContent||"";
      return /^(\d+)\s+matching question/.test(value) &&
        !document.querySelector("#filter-subject").value &&
        !document.querySelector("#filter-year").value &&
        !document.querySelector("#filter-chapter").value;
    },null,{timeout:20000});
    const clearedCountText=await page.locator("#bank-count").innerText();
    const clearedCountMatch=clearedCountText.match(/^(\d+)\s+matching question/);
    assert.ok(clearedCountMatch && Number(clearedCountMatch[1])>0,
      "Clear all filters must restore the full positive feed");
    await page.waitForFunction(() => document.querySelectorAll(".question-card").length > 0,
      null, { timeout: 20000 });
    assert.ok(await cards.count()>0,"Clear all filters must restore rendered questions");
    assert.deepEqual(pageErrors,[],"uncaught errors: "+pageErrors.join("\n"));
    assert.deepEqual(consoleErrors,[],"console errors: "+consoleErrors.join("\n"));
    assert.deepEqual(badResponses,[],"HTTP/RLS errors: "+badResponses.join("\n"));
    console.log("PASS: public-verified-pyq-page",JSON.stringify({
      status:"PASS",questionCards:count,subjectYearChapterFilters:true,
      answerCheck:true,reportIssue:true,consoleErrors:0,failedResponses:0
    }));
  }finally{
    await context.close();
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
