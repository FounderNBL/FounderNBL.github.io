import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
test("NBL Studios uses its existing exact public promotional video and separate creation lanes",()=>{
 const s=readFileSync(new URL("../studios.html",import.meta.url),"utf8");
 assert.match(s,/https:\/\/raw\.githubusercontent\.com\/FounderNBL\/FounderNBL\.github\.io\/69fefeefff0375661748776d226fcdce25435ec2\/Identity%20isn%27t%20something%20you%20wear\.mp4/);
 assert.doesNotMatch(s,/src="\/Identity%20isn%27t%20something%20you%20wear\.mp4"/);
 assert.match(s,/the-city-series-pitch-45s\.mp4/);assert.match(s,/The City itself is still coming soon/);
 assert.match(s,/studio\/creator\.html/);assert.match(s,/studio\/my-creations\.html\?kind=video/);assert.match(s,/studio\/still-local-motion\.html/);
 assert.doesNotMatch(s,/autoplay/);
});