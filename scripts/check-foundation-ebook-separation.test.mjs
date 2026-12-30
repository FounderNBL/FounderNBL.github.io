import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
const pricing=read("pricing.html");
const campus=read("campus.html");
const campusAlias=read("university-campus.html");
const university=read("university.html");
const cashier=read("university-storefront.js");
const header=read("nbl-world-header.js");
const terms=read("terms.html");
const books=read("books.html");
const music=read("studio/catalog.js");
const musicPage=read("studio/index.html");
const reader=read("reader.html");

test("$29.99 Foundation Materials contains only 2 physical books and first month Beans; ebooks are separate",()=>{
 assert.match(pricing,/Free Homeroom is open\. Adult Guided Foundation checkout remains held until payment, enrollment and refund protections are verified\./);
 assert.match(pricing,/<option value="full_foundation">Guided Foundation — \$54\.99 USD once<\/option>/);
 assert.match(pricing,/A payment receipt alone does not authorize classroom access/);
 assert.match(cashier,/No ebooks, digital course materials, coursework, or University enrollment are included\./);
 assert.match(header,/Two physical books and one month of Beans; no ebooks or Learning materials included/);
 assert.match(terms,/Public Homeroom remains free\. Eligible verified adult school purchases use the separate approved tuition and enrollment process through newbeansland\.org, not the school campus\. Other learning offers and protected classrooms remain subject to current verified eligibility and availability/);
 assert.doesNotMatch(pricing,/Two physical books and digital course materials plus the first month of Beans/);
 assert.doesNotMatch(header,/Two books, course materials and one month of Beans/);
});

test("University ebooks stay protected and .org forwards to the official public campus",()=>{
 for(const content of [campus,campusAlias]){
   assert.match(content,/url=https:\/\/nblschool\.com\//);
   assert.doesNotMatch(content,/data-coursework-pdf|data-grey-log|data-study-lab/);
 }
 assert.match(university,/url=https:\/\/nblschool\.com\//);
 assert.doesNotMatch(university,/data-nbl-university-interest-form|value="foundation_university"/);
 assert.doesNotMatch(university,/nblu-pay|billing\/checkout|\$449\.99/);
 assert.match(university,/href="https:\/\/nblschool\.com\//);
 assert.match(cashier,/if\(!item\.plan\)/);
 assert.match(cashier,/No ebooks, digital course materials, coursework, or University enrollment are included/);
 assert.match(university,/Public campus and free Homeroom are open\. Authorized learner access is separate\./);
});
test("already-built NBL Music catalog and NBL Books digital Payhip/Reader remain independent",()=>{
 assert.match(musicPage,/<h1>NBL Music Productions<\/h1>/);
 assert.match(music,/purchaseUrl: ""/);
 assert.match(books,/Digital · Payhip/);
 assert.match(books,/NBL Reader™/);
 assert.match(books,/eBook \/ digital bundle → Payhip/);
 assert.match(reader,/EPUB \+ PDF/);
 assert.match(reader,/does not yet sync purchases, University entitlements, or other devices/);
});
