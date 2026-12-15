import sqlite3,json,hashlib,uuid,sys,copy,re
from pathlib import Path
src=Path(sys.argv[1]); out=Path(sys.argv[2])
db=sqlite3.connect(":memory:");db.executescript(src.read_text(encoding="utf8"))
def rows(sql):return db.execute(sql).fetchall()
urls=dict(rows("select recipe_id,slug from recipe_urls"))
members={}
for c,r,p in rows("select collection_id,recipe_id,position from collection_members"):
 members.setdefault(r,[]).append({"id":c,"title":dict(rows("select id,title from collections"))[c],"position":p})
notes={}
for n,r,v,text0,typ,at in rows("select id,recipe_id,revision,text,type,created_at from notes"):
 notes.setdefault(r,[]).append({"id":n,"recipeId":r,"revision":v,"text":text0,"type":typ,"date":at})
now="2026-12-14T00:00:00.000Z"; result=[]; seq=0; archives=[]
revisions=rows("select recipe_id,revision,data,created_at from revisions order by recipe_id,revision")
byrecipe={}
for rid,rev,raw,at in revisions:byrecipe.setdefault(rid,[]).append((rev,json.loads(raw),at))
for rid,versions in byrecipe.items():
 for rev,srcdata,created in versions:
  raw=copy.deepcopy(srcdata)
  ingredientGroups=[]; ids=[]
  for gi,g in enumerate(raw.get("ingredients",[])):
   groupid=f"legacy-{rid}-ig-{gi}"; ids.append(groupid); items=[]
   for ii,item0 in enumerate(g.get("items",[])):
    item=copy.deepcopy(item0); iid=f"legacy-{rid}-i-{gi}-{ii}";ids.append(iid)
    q=item.get("quantity")
    def fraction(v):
     if v is None:return None
     parts=str(v).split("/")
     if len(parts)==1:return {"numerator":int(parts[0]),"denominator":1}
     return {"numerator":int(parts[0]),"denominator":int(parts[1])}
    qty=fraction(q)
    if "maxQuantity" in item:
     mx=fraction(item.pop("maxQuantity"))
     if mx and qty:qty={"min":qty,"max":mx}
    item.update({"id":iid,"canonicalName":item.pop("canonical",None),"quantity":qty,"unit":item.get("unit"),"aisle":item.get("aisle","Other")})
    for k in ("preparation","form","qualifier","pantry","storeHint","packageSize","alternatives","equivalence"):
     if k in item:pass
    items.append(item)
   ingredientGroups.append({"id":groupid,"heading":g.get("title","Ingredients"),"ingredients":items})
  instructionGroups=[]
  for gi,g in enumerate(raw.get("instructions",[])):
   gid=f"legacy-{rid}-sg-{gi}";steps=[]
   for si,step in enumerate(g.get("steps",[])):
    sid=f"legacy-{rid}-s-{gi}-{si}"
    if isinstance(step,str):step={"text":step}
    else:step=copy.deepcopy(step)
    step["id"]=sid;steps.append(step)
   instructionGroups.append({"id":gid,"heading":g.get("title","Method"),"steps":steps})
  if not ingredientGroups or not instructionGroups:raise ValueError("empty recipe "+rid)
  title=raw.get("title",rid)
  fields={"title":title,"sourceUrl":raw.get("sourceUrl"),"subtitle":raw.get("subtitle"),"attribution":raw.get("attribution"),"yield":raw.get("yield"),"originalTimes":raw.get("times"),"makeAhead":raw.get("makeAhead"),"tags":raw.get("tags",[]),"ingredientGroups":ingredientGroups,"instructionGroups":instructionGroups,"collections":members.get(rid,[]),"aliases":[],"photos":[]}
  slug=urls.get(rid,rid)
  recipe={"id":rid,"slug":slug,"deletedAt":None,"revision":rev,"createdAt":versions[0][2],"updatedAt":at,"notes":[n for n in notes.get(rid,[]) if n["revision"]<=rev],**{k:v for k,v in fields.items() if v is not None}}
  # Store complete source row for audit and lossless unknown field recovery.
  archives.append({"sourceId":rid+":rev:"+str(rev),"format":1,"sourceRevision":str(rev),"destinationRevision":rev,"raw":json.dumps({"format":1,"sourceTable":"revisions","sourceId":rid,"revision":rev,"createdAt":created,"recipe":srcdata},ensure_ascii=False,separators=(",",":"))})
  seq+=1;actor=hashlib.sha256(b"nates-recipes-legacy-import-v1").hexdigest();request=f"legacy-{rid}-{rev}"; operation="import"
  canonical=json.dumps({"sourceId":rid,"revision":rev,"recipe":srcdata},ensure_ascii=False,sort_keys=True,separators=(",",":"))
  h=hashlib.sha256(canonical.encode()).hexdigest()
  receipt={"status":"ok","recipeId":rid,"revision":rev,"url":"https://nates-recipes.naterworks.chatgpt.site/recipes/"+slug,"changedIds":[rid],"warnings":[],"receipt":{"requestId":request,"operation":operation,"at":at,"sequence":seq,"source":"legacy","sourceRevision":rev}}
  result.append({"seq":seq,"recipeId":rid,"revision":rev,"actor":actor,"requestId":request,"hash":h,"operation":operation,"at":at,"snapshot":json.dumps(recipe,ensure_ascii=False,separators=(",",":")),"receipt":json.dumps(receipt,ensure_ascii=False,separators=(",",":"))})
pantry=rows("select revision,items from pantry")
p=[] 
if pantry:p=[{"revision":2,"items":pantry[0][1],"at":now}]
if pantry:archives.append({"sourceId":"pantry:1","format":1,"sourceRevision":str(pantry[0][0]),"destinationRevision":2,"raw":json.dumps({"sourceTable":"pantry","sourceRevision":pantry[0][0],"items":json.loads(pantry[0][1])},separators=(",",":"))})
for table in ("aliases","receipts","commands"):
 cursor=db.execute("select * from "+table+" order by rowid")
 columns=[x[0] for x in cursor.description]
 source_rows=[dict(zip(columns,row)) for row in cursor.fetchall()]
 archives.append({"sourceId":"legacy-table:"+table,"format":1,"sourceRevision":"export-1","destinationRevision":2,"raw":json.dumps({"sourceTable":table,"columns":columns,"rows":source_rows},ensure_ascii=False,separators=(",",":"))})
bundle={"format":1,"revisions":result,"archives":archives,"pantry":p}
out.write_text(json.dumps(bundle,ensure_ascii=False,separators=(",",":")),encoding="utf8")
print("revisions",len(result),"recipes",len(byrecipe),"archives",len(archives),"pantry",len(p),"bytes",out.stat().st_size)




