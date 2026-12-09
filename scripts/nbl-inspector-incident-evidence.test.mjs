import test from "node:test";
import assert from "node:assert/strict";
import {incidentEvidence} from "./nbl-inspector-incident-evidence.mjs";
test("early GREEN failure preserves actual evidence even when route probe skipped",()=>{
 const out=incidentEvidence({summary:{status:"FAIL"},findings:[{status:"FAIL",id:"live-art:pulse",reason:"cdn_art_differs_from_approved_art"}]});
 assert.match(out,/FAIL live-art:pulse cdn_art_differs_from_approved_art/);
 assert.match(out,/route results unavailable/);
});
test("missing report never creates blank incident or claims outage",()=>{
 assert.match(incidentEvidence(null),/not proof of outage/);
});
test("unverified remains unverified and actual route results preserved",()=>{
 const out=incidentEvidence({summary:{status:"UNVERIFIED"},findings:[{status:"UNVERIFIED",id:"page:/",reason:"runner_network_or_challenge_unverified"}]},"UNVERIFIED route");
 assert.match(out,/UNVERIFIED page:\//);assert.match(out,/UNVERIFIED route/);
});
