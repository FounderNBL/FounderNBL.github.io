import {readFileSync} from "node:fs";
const html=readFileSync(new URL("../pulse/nova-moment/index.html",import.meta.url),"utf8");
const must=["not live for residents","dispatch OFF","no charge","nothing ever auto-posts","authenticated yes","exact final card","30-day cooldown","noindex"];
for(const m of must) if(!html.includes(m)) throw new Error("missing: "+m);
const banned=["Kwanzaa","Ujima","DEV simulation","receipt sent","Yes — make it","Yes, post it","today is the open slot"];
for(const b of banned) if(html.includes(b)) throw new Error("stale/fake prototype content present: "+b);
console.log("nova-moment checker PASS");
