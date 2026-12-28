import {readFileSync} from "node:fs";
const html=readFileSync(new URL("../pulse/nova-moment/index.html",import.meta.url),"utf8");
const must=["Concept card","Final card","Yes, post it","Make changes","Don't ask again","no charge","dispatch OFF","authenticated receipt","30-day cooldown"];
for(const m of must) if(!html.includes(m)) throw new Error("missing: "+m);
if(/auto-posts(?!.*never)/.test(html)&&!html.includes("nothing ever auto-posts")) throw new Error("auto-post claim");
console.log("nova-moment checker PASS");
