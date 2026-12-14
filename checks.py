import urllib.request as u,urllib.error,json
class Stop(u.HTTPRedirectHandler):
 def redirect_request(self,*args): return None
client=u.build_opener(Stop)
import sys
base=sys.argv[1].rstrip("/")
for path in ["/","/export","/api/backup/validate","/api/pantry","/api/commit","/import","/delete","/restore","/mcp"]:
 for mode in (["anonymous","forged","cross"] if path=="/mcp" else ["anonymous"]):
  for name in (["create_recipe","update_recipe","append_note","delete_recipe","restore_recipe"] if path=="/mcp" else ["none"]):
   h={"Content-Type":"application/json"}
   if mode=="forged":h.update({"oai-authenticated-user-id":"synthetic","oai-authenticated-user-email":"fake@example.invalid"})
   if mode=="cross":h["Origin"]="https://example.invalid"
   b=json.dumps({"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":name,"arguments":{}}}).encode()
   try:r=client.open(u.Request(base+path,None if path in ["/","/export"] else b,h),timeout=8)
   except urllib.error.HTTPError as e:r=e
   assert r.status == (403 if mode=="cross" else 401), (path,mode,name,r.status)
   print(path,mode,name,r.status,r.headers.get("Content-Type"))

