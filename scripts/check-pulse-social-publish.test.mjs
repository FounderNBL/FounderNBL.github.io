import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const page=read("pulse/publish.html"),ui=read("pulse/publish.mjs");
const backend=read("server/supabase/functions/nbl-meta-community/index.ts");
const home=read("pulse/index.html"),instagram=read("server/supabase/functions/nbl-instagram-connect/index.ts");
test("all three destinations are discoverable directly from Pulse",()=>{
 assert.match(home,/href="\/pulse\/publish\.html">Post to Facebook · Instagram · TikTok/);
 assert.match(home,/href="\/pulse\/publish\.html">Post to social apps/);
 assert.match(page,/id="shareFacebook"/);assert.match(page,/id="shareInstagram"/);assert.match(page,/id="shareTikTok"/);
 assert.match(page,/id="shareCaption"/);assert.match(page,/id="shareFile"/);
 assert.match(page,/id="shareConsent"/);
 assert.match(page,/src="\/pulse\/publish\.mjs\?v=20261129-member-publish-v1"/);
});
test("Facebook sends text, photo and video through actual Graph API receipts",()=>{
 assert.match(ui,/facebook\/media-publish/);
 assert.match(ui,/nbl-meta-community/);
 assert.match(backend,/page\.id\+"\/photos"/);
 assert.match(backend,/page\.id\+"\/videos"/);
 assert.match(backend,/page\.id\+"\/feed"/);
 assert.match(backend,/facebook\/media-publish/);
 assert.match(backend,/mediaURL\.hostname\.endsWith\("\.stream-io-cdn\.com"\)/);
 assert.match(backend,/page\.token/);
 assert.match(backend,/body\.confirm!=="publish"/);
 assert.match(backend,/accepted:true,published:mediaType!=="video"/);
 assert.doesNotMatch(backend,/return json\(req,\{ok:true,accepted:true\}[\s\S]{0,10}/);
});
test("Instagram requires a real private media container, readiness and explicit final confirmation",()=>{
 assert.match(ui,/api\("nbl-instagram-connect","\/publish\/"\+kind,body\)/);
 for(const kind of ["prepare","status","confirm"])assert.ok(ui.includes('instagramApi("'+kind+'"'));
 assert.match(instagram,/founderPublish\(req,"prepare"\)/);
 assert.match(instagram,/founderPublish\(req,"status"\)/);
 assert.match(instagram,/founderPublish\(req,"confirm"\)/);
 assert.match(ui,/state\.igContainer=res\.container_id/);
 assert.match(ui,/if\(!confirm\("Publish this content/);
 assert.match(ui,/out\.published!==true/);
 assert.match(ui,/new File\(\[blob\]/);
});
test("TikTok private test stays private while configured production uses the existing full posting screen",()=>{
 assert.match(ui,/action:"connection",mode:"sandbox"/);
 assert.match(ui,/action:"creator",mode:"sandbox"/);
 assert.match(ui,/privacy_level_options\?\.includes\("SELF_ONLY"\)/);
 assert.match(ui,/privacy:"SELF_ONLY",consent:"yes"/);
 assert.match(ui,/if\(!result\.publish_id\)throw Error/);
 assert.match(ui,/state\.tkId=result\.publish_id/);
 assert.match(ui,/action:"status",mode:"sandbox",publish_id:state\.tkId/);
 assert.match(ui,/for\(const \[key,value\] of Object\.entries\(body\|\|\{\}\)\)form\.set/);
});
test("No auto posts, no Go Live, no credentials, no fake provider success",()=>{
 assert.doesNotMatch(ui,/STREAM_API_SECRET|NBL_CONNECT_TOKEN_AES_KEY|SERVICE_ROLE_KEY|INSTAGRAM_TOKEN/);
 assert.doesNotMatch(ui,/nbl-live|go-live|createBroadcast/);
 assert.match(ui,/state\.owner/);
 assert.match(ui,/if\(!consent\(\)\)throw Error/);
 assert.match(ui,/state\.clerk\.addListener/);
 assert.match(ui,/await api\("nbl-meta-community"/);
 const result=spawnSync(process.execPath,["--check",new URL("../pulse/publish.mjs",import.meta.url).pathname]);
 assert.equal(result.status,0,result.stderr.toString());
});

 test("Member publishing uses only owner-bound Page tokens, not official NBL credentials",()=>{
 assert.match(backend,/path\.startsWith\("\/member\/"\)/);
 assert.match(backend,/const route=path\.slice\("\/member"\.length\),id=await member\(req\)/);
 assert.match(backend,/\.eq\("clerk_user_id",user\)\.eq\("provider","facebook"\)/);
 assert.match(backend,/memberMode\?await memberPage\(user\):await facebookPage\(user\)/);
 assert.match(backend,/memberInstagram\(page\)/);
 assert.match(backend,/receiptData\(user,page,ig,id\)/);
 assert.match(backend,/creation_not_owned/);
 assert.match(ui,/metaPath\(action\)/);
 assert.match(ui,/instagramApi\("prepare",body\)/);
 assert.match(ui,/state\.igReceipt=res\.receipt/);
 assert.match(ui,/state\.tkProduction=config\.production===true/);
 assert.match(read("pulse/tiktok.mjs"),/value=c\.production\?"production":"sandbox"/);
 assert.match(page,/id="connectMeta"/);
 });
