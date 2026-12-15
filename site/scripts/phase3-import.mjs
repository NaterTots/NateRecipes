import {readFileSync,writeFileSync} from "node:fs";
import {pack,validateBundle} from "../book/portable.ts";
const source=JSON.parse(readFileSync(process.argv[2],"utf8"));
const assets={};
const data={revisions:source.revisions,archives:source.archives,pantry:source.pantry,assets};
for(const r of data.revisions){
 const recipe=JSON.parse(r.snapshot);
 for(const g of recipe.ingredientGroups)for(const i of g.ingredients){
   if(typeof i.quantity==="string")throw Error("Unparsed migration quantity "+i.id);
 }
}
const bundle=await pack(data);
await validateBundle(bundle);
writeFileSync(process.argv[3],JSON.stringify(bundle),{flag:"wx"});
console.log(JSON.stringify(bundle.manifest));
