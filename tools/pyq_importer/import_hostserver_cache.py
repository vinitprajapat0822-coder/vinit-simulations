#!/usr/bin/env python3
"""Restricted extraction of HostServer001's v007 question cache for VSH review."""
from __future__ import annotations
import argparse, hashlib, html, json, pickle, re
from collections import Counter, OrderedDict
from datetime import date, datetime
from html.parser import HTMLParser
from pathlib import Path
from typing import Any

SOURCE_URL = "https://github.com/HostServer001/jee_mains_pyqs_data_base/releases/tag/v007"
SOURCE_AUTHORITY = "HostServer001 JEE Main cache v007; content reuse rights unreviewed"
MAX_CACHE_BYTES = 100 * 1024 * 1024

class _Question: pass
class _Chapter: pass

class RestrictedUnpickler(pickle.Unpickler):
    CLASSES = {
        ("jee_data_base.core.chapter", "Chapter"): _Chapter,
        ("jee_data_base.core.question", "Question"): _Question,
        ("core.chapter", "Chapter"): _Chapter,
        ("core.question", "Question"): _Question,
        ("__main__", "Chapter"): _Chapter,
        ("__main__", "Question"): _Question,
    }
    BUILTINS = {"dict","list","tuple","set","frozenset","str","int","float","bool","bytes"}
    def find_class(self, module: str, name: str) -> Any:
        if (module,name) in self.CLASSES: return self.CLASSES[(module,name)]
        if module in ("builtins","__builtin__") and name in self.BUILTINS:
            import builtins
            return getattr(builtins,name)
        if module == "collections" and name == "OrderedDict": return OrderedDict
        if module == "datetime" and name in ("date","datetime","time","timedelta","timezone"):
            import datetime as dt
            return getattr(dt,name)
        raise pickle.UnpicklingError("Blocked unexpected pickle global: "+module+"."+name)

class TextOnly(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True); self.parts=[]; self.has_image=False
    def handle_starttag(self,tag,attrs):
        tag=tag.lower()
        if tag=="img": self.has_image=True
        if tag in ("br","p","div","li","tr"): self.parts.append(" ")
    def handle_endtag(self,tag):
        if tag.lower() in ("p","div","li","tr"): self.parts.append(" ")
    def handle_data(self,data): self.parts.append(data)

def plain_text(value):
    if value is None: return "",False
    p=TextOnly(); p.feed(str(value)); p.close()
    return html.unescape(" ".join("".join(p.parts).split())),p.has_image

def clean(value):
    return re.sub(r"\s+"," ",str(value)).strip() if value is not None else ""

def slug(value):
    return re.sub(r"-+","-",re.sub(r"[^a-z0-9]+","-",clean(value).lower())).strip("-")

def as_list(value):
    if value is None: return []
    if isinstance(value,list): return value
    if isinstance(value,tuple): return list(value)
    if isinstance(value,dict): return list(value.values())
    return [value]

def get(obj,*names):
    for name in names:
        value=getattr(obj,name,None)
        if value is not None and value!="": return value
    return None

def parse_date(value):
    if isinstance(value,datetime): return value.date()
    if isinstance(value,date): return value
    raw=clean(value)
    if not raw: return None
    for candidate in (raw,raw.replace("/","-")):
        try: return datetime.fromisoformat(candidate[:10]).date()
        except ValueError: pass
        for fmt in ("%d-%m-%Y","%d-%m-%y","%d %B %Y","%d %b %Y","%B %d, %Y","%b %d, %Y"):
            try: return datetime.strptime(candidate,fmt).date()
            except ValueError: pass
    return None

def subject_name(value):
    return {"physics":"Physics","chemistry":"Chemistry","math":"Mathematics",
            "maths":"Mathematics","mathematics":"Mathematics"}.get(clean(value).lower())

def exam_identity(exam,group,year,title):
    label=" ".join((exam,group,title)).lower()
    if "advanced" in label: return "jee-advanced","JEE Advanced","IITs"
    if "aieee" in label: return "aieee","AIEEE","CBSE"
    if "iit-jee" in label or "iit jee" in label or "iitjee" in label:
        return "iit-jee","IIT-JEE","IITs"
    if "jee main" in label or "jeemain" in label or "mains" in label:
        return "jee-main","JEE Main","CBSE" if year<=2018 else "National Testing Agency"
    if year>=2013:
        return "jee-main","JEE Main (source metadata inferred)","CBSE" if year<=2018 else "National Testing Agency"
    return "other","Legacy JEE paper (exam identity unverified)","Unverified"

def session_name(title,exam_date):
    low=title.lower()
    if exam_date:
        if exam_date.month==1: return "January"
        if exam_date.month==4: return "April"
        if exam_date.month in (2,3): return "Other session"
    if "january" in low or re.search(r"\bjan\b",low): return "January"
    if "april" in low or re.search(r"\bapr\b",low): return "April"
    return "annual"

def shift_name(title):
    low=title.lower()
    m=re.search(r"\bshift[\s:_-]*(1|2|3|4)\b",low)
    if m: return "Shift "+m.group(1)
    m=re.search(r"\b(first|second|third|fourth)\s+shift\b",low)
    if m: return "Shift "+{"first":"1","second":"2","third":"3","fourth":"4"}[m.group(1)]
    if "morning" in low: return "Morning"
    if "afternoon" in low or "evening" in low: return "Afternoon"
    return "not-applicable"

def options_list(raw):
    options=[]; idmap={}; has_image=False
    for i,item in enumerate(as_list(raw)):
        if isinstance(item,dict):
            rawkey=clean(item.get("key") or item.get("label") or item.get("option_key"))
            key=rawkey.upper() if re.fullmatch(r"[A-Za-z]",rawkey) else chr(65+i)
            body=item.get("content") or item.get("text") or item.get("value") or ""
            oid=clean(item.get("id") or item.get("option_id") or item.get("value_id"))
        else:
            key,body,oid=chr(65+i),item,""
        text,hasimg=plain_text(body); has_image=has_image or hasimg
        if text:
            options.append({"key":key,"text":text})
            if oid: idmap[oid]=key; idmap[oid.upper()]=key
    return options,idmap,has_image

def correct_keys(q,idmap,valid_keys):
    raw=get(q,"correct_options")
    if not raw: raw=get(q,"answer")
    out=[]
    for item in as_list(raw):
        if isinstance(item,dict):
            value=clean(item.get("key") or item.get("option_key") or item.get("id") or item.get("option_id") or item.get("value_id"))
        else: value=clean(item)
        key=idmap.get(value) or idmap.get(value.upper())
        if not key and value.upper() in valid_keys: key=value.upper()
        if key and key not in out: out.append(key)
    return sorted(out)

def make_record(q,chapter_key,chapter_subject):
    try: year=int(get(q,"year") or 0)
    except (ValueError,TypeError): year=0
    exam_date=parse_date(get(q,"examDate","exam_date"))
    if not year and exam_date: year=exam_date.year
    if year<2006 or year>2026: year=None
    subject=subject_name(get(q,"subject") or chapter_subject)
    if not subject: return None,"unknown_subject"
    title=clean(get(q,"paperTitle","paper_title"))
    exam_code,exam_name,organizer=exam_identity(clean(get(q,"exam")),clean(get(q,"examGroup","exam_group")),year or 0,title)
    chapter=clean(get(q,"chapter") or chapter_key)
    raw_prompt=get(q,"question")
    prompt,prompt_img=plain_text(raw_prompt)
    options,idmap,options_img=options_list(get(q,"options"))
    image_dependent=bool(prompt_img or options_img)
    if image_dependent:
        # Retain the source's literal HTML/text in restricted staging, never in
        # the verified browser feed. This is original source content, not a stub.
        prompt=clean(raw_prompt)
    if not prompt: return None,"empty_question_text"
    source_id=clean(get(q,"question_id"))
    if not source_id:
        identity_material="|".join((subject,chapter,prompt,json.dumps(options,ensure_ascii=False,sort_keys=True)))
        source_id="derived-"+hashlib.sha256(identity_material.encode("utf-8")).hexdigest()[:24]
    keys=correct_keys(q,idmap,{o["key"] for o in options})
    rawtype=clean(get(q,"type")).lower()
    if "matrix" in rawtype: qtype="matrix-match"
    elif "match" in rawtype: qtype="match-list"
    elif "assertion" in rawtype: qtype="assertion-reason"
    elif "comprehension" in rawtype: qtype="comprehension"
    elif "multiple" in rawtype or "multi-correct" in rawtype or "msq" in rawtype: qtype="multiple-correct-mcq"
    elif "single" in rawtype and options: qtype="single-correct-mcq"
    elif options and len(keys)==1: qtype="single-correct-mcq"
    elif options and len(keys)>1: qtype="multiple-correct-mcq"
    elif options: qtype="other"  # retain options; no verified key means no auto-grading
    else:
        rawanswer=clean(get(q,"answer")).replace(",","")
        if re.fullmatch(r"[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?",rawanswer):
            qtype="integer" if "integer" in rawtype else "numerical-value"
        else: qtype="other"
    # Keep incomplete answer records for restricted manual review. The importer
    # classifies them as drafts; they are never auto-graded or publicly exposed.
    numeric=""
    if qtype in ("integer","numerical-value"):
        candidate=clean(get(q,"answer")).replace(",","")
        if re.fullmatch(r"[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?",candidate): numeric=candidate
    explanation,explanation_img=plain_text(get(q,"explanation"))
    if explanation_img: explanation=""
    difficulty=clean(get(q,"difficulty")).lower()
    if difficulty not in ("easy","medium","hard"): difficulty="unclassified"
    topic=clean(get(q,"topic"))
    question_num="src-"+hashlib.sha256(source_id.encode()).hexdigest()[:20]
    return {
        "exam_code":exam_code,"exam_name":exam_name,"organizer":organizer,"year":str(year) if year else "",
        "session":session_name(title,exam_date),"paper_code":slug(title) or "source-paper-unspecified",
        "paper_name":title or "Source paper details unavailable",
        "paper_type":"Paper 1" if "paper 1" in title.lower() else "Unspecified",
        "shift":shift_name(title),"exam_date":exam_date.isoformat() if exam_date else "",
        "subject":subject,"chapter_name":chapter,"topic_name":topic,
        "question_type":qtype,"is_image_dependent":image_dependent,
        "difficulty":difficulty,"question_number":question_num,
        "source_question_id":source_id,"prompt":prompt,
        "options_json":json.dumps(options,ensure_ascii=False),
        "correct_option_key":",".join(keys),"numeric_answer":numeric,
        "answer_payload_json":"{}","solution_text":explanation,"language":"English",
        "source_url":SOURCE_URL,"source_authority":SOURCE_AUTHORITY,
        "reuse_rights_status":"not-reviewed","publication_status":"draft",
        "verification_status":"unverified",
        "answer_source_url":clean(get(q,"answerSourceUrl","answer_source_url"))
    },None

def content_hash(row):
    payload={"subject":row["subject"],"question_type":row["question_type"],
        "prompt":clean(row["prompt"]).casefold(),
        "options":sorted(json.loads(row["options_json"]),key=lambda x:(x["key"],x["text"].casefold()))}
    return hashlib.sha256(json.dumps(payload,ensure_ascii=False,sort_keys=True,separators=(",",":")).encode()).hexdigest()

def extract(cache):
    size=cache.stat().st_size
    if size<=0 or size>MAX_CACHE_BYTES: raise ValueError("cache size invalid or exceeds 100 MiB")
    with cache.open("rb") as f: payload=RestrictedUnpickler(f).load()
    if not isinstance(payload,dict): raise ValueError("expected chapter dictionary")
    rows=[]; skipped=Counter()
    for chapter_key,chapter in payload.items():
        qdict=getattr(chapter,"question_dict",None)
        if not isinstance(qdict,dict): skipped["invalid_chapter_record"]+=1; continue
        parent=clean(getattr(chapter,"parent_subject",""))
        for q in qdict.values():
            row,reason=make_record(q,str(chapter_key),parent)
            if reason: skipped[reason]+=1
            else: rows.append(row)
    if not rows: raise ValueError("no importable text questions found; cache schema may differ")
    hashes=Counter(content_hash(r) for r in rows)
    papers={(r["exam_code"],r["year"],r["session"],r["paper_code"],r["shift"]) for r in rows}
    report={
        "source_repository":"HostServer001/jee_mains_pyqs_data_base","source_release":"v007",
        "source_release_date":"2025-11-14","source_cache_bytes":size,
        "extracted_records":len(rows),"unique_question_contents":len(hashes),
        "duplicate_appearances":len(rows)-len(hashes),"distinct_papers_inferred":len(papers),
        "years":dict(sorted(Counter(r["year"] for r in rows).items())),
        "subjects":dict(sorted(Counter(r["subject"] for r in rows).items())),
        "exam_codes":dict(sorted(Counter(r["exam_code"] for r in rows).items())),
        "skipped_records":dict(sorted(skipped.items())),
        "publication_status":"draft","reuse_rights_status":"not-reviewed",
        "answers":"only source-mapped answers retained; all require independent verification",
        "note":"The README describes this as JEE Main data. Pre-2013 records without explicit exam identity are classified as other, not presumed AIEEE."
    }
    return rows,report

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--input-cache",required=True,type=Path)
    p.add_argument("--output",required=True,type=Path)
    p.add_argument("--audit",type=Path)
    a=p.parse_args()
    if not a.input_cache.is_file(): p.error("source cache not found")
    try:
        rows,report=extract(a.input_cache)
        a.output.parent.mkdir(parents=True,exist_ok=True)
        with a.output.open("w",encoding="utf-8",newline="\n") as out:
            for row in rows: out.write(json.dumps(row,ensure_ascii=False)+"\n")
        audit=a.audit or a.output.with_suffix(".audit.json")
        audit.parent.mkdir(parents=True,exist_ok=True)
        audit.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        print(json.dumps(report,ensure_ascii=False,indent=2))
        return 0
    except Exception as exc:
        p.exit(1,"Restricted source extraction failed safely: "+str(exc)+"\n")

if __name__=="__main__": raise SystemExit(main())
