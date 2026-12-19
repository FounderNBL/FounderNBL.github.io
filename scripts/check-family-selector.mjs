import assert from "node:assert";
import {selectorEnabled,validChildUsername,createChildPayload,nextMode,selectorView,FAMILY_API_PATHS} from "../family-selector.mjs";
assert.equal(selectorEnabled("?family_selector=dev"),true);
assert.equal(selectorEnabled(""),false);
assert.equal(validChildUsername("kid_one"),true);
assert.equal(validChildUsername("kid@example.com"),false);
// Server parity (Beans #642 handle /^[a-z][a-z0-9_]{2,23}$/)
assert.equal(validChildUsername("Kid_one"),false);
assert.equal(validChildUsername("kid-one"),false);
assert.equal(validChildUsername("1kid"),false);
assert.equal(validChildUsername("_kid"),false);
assert.equal(validChildUsername("ab"),false);
assert.equal(validChildUsername("a".repeat(24)),true);
assert.equal(validChildUsername("a".repeat(25)),false);
assert.throws(()=>createChildPayload("Kid-One",true),/lowercase/);
assert.deepEqual(createChildPayload("kid_one",true),{username:"kid_one",consent:true});
assert.throws(()=>createChildPayload("kid_one",false),/consent/);
assert.equal(nextMode("adult","enter_child"),"child");
assert.throws(()=>nextMode("child","return_adult"),/Reauthentication/);
assert.equal(nextMode("child","return_adult_reauthenticated"),"adult");
assert.ok(Object.values(FAMILY_API_PATHS).every(p=>p.startsWith("/family/")));
// Counsel #151: chooser open / failed exchange stays adult; success alone flips mode
assert.deepEqual(selectorView("adult",true),{adultPressed:true,childPressed:false,childPanelHidden:false,returnAdultHidden:true});
assert.deepEqual(selectorView("adult",false),{adultPressed:true,childPressed:false,childPanelHidden:true,returnAdultHidden:true});
assert.deepEqual(selectorView("child",true),{adultPressed:false,childPressed:true,childPanelHidden:false,returnAdultHidden:false});
console.log("family-selector checks PASS");
