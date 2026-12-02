import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
export function incidentEvidence(report, routes=""){
 const lines=[];
 if(report && ["PASS","FAIL","UNVERIFIED"].includes(report.summary?.status) && Array.isArray(report.findings)){
   lines.push("GREEN contract: "+report.summary.status+" (scoped, not full website certification)");
   for(const f of report.findings){
     if(f.status!=="FAIL"&&f.status!=="UNVERIFIED")continue;
     const safe=v=>String(v??"unknown").replace(/[^a-zA-Z0-9_:/.-]/g,"_").slice(0,200);
     lines.push(safe(f.status)+" "+safe(f.id)+" "+safe(f.reason));
   }
 }else lines.push("GREEN evidence missing or malformed; inspection failure requires triage, not proof of outage.");
 if(routes.trim())lines.push("Registered route probe:",routes.trim());
 else lines.push("Registered route results unavailable (probe may have been skipped after earlier failure).");
 return lines.join("\n");
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 let report=null,routes="";
 try{report=JSON.parse(readFileSync(".inspector/nbl-green-live.json","utf8"));}catch{}
 try{routes=readFileSync("health-route-results.txt","utf8");}catch{}
 console.log(incidentEvidence(report,routes));
}
