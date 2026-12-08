"use strict";
const lessons = {"1":[["Blend short-a words","Add within 10"],["Blend short-i words","Subtract within 10"],["Blend short-o words","Make ten"],["Read short-u words","Count by tens"],["Read short-e words","Compare two-digit numbers"],["Read a sentence aloud","Add within 20"],["Practice consonant blends","Subtract within 20"],["Read a short story","Tell time to the hour"],["Retell beginning and end","Measure with objects"],["Read words with sh and ch","Identify 2D shapes"],["Practice common words","Group tens and ones"],["Write one sentence","Solve a simple word problem"],["Read to a grown-up","Compare lengths"],["Review tricky words","Review addition and subtraction"]],"2":[["Read a short passage","Add two-digit numbers"],["Find the main idea","Subtract two-digit numbers"],["Practice long vowel words","Identify hundreds, tens and ones"],["Retell a story","Compare three-digit numbers"],["Practice vowel teams","Count by fives and tens"],["Read with expression","Solve an addition word problem"],["Explain a new word","Solve a subtraction word problem"],["Find details in a passage","Tell time to five minutes"],["Practice prefixes","Measure in inches or centimeters"],["Practice suffixes","Identify halves and fourths"],["Write a story beginning","Compare lengths"],["Read an informational text","Read a simple picture graph"],["Summarize a story","Practice adding within 100"],["Review your favorite story","Review place value and math facts"]],"K":[["Name letters in your name","Count objects to 5"],["Listen for first sounds","Count to 10"],["Match letter sounds","Compare more and fewer"],["Rhyme with a grown-up","Sort objects by color"],["Listen to a short story","Name circles and squares"],["Clap syllables","Count objects to 15"],["Find the letter M","Make groups of five"],["Find the letter S","Compare lengths"],["Blend two or three sounds","Count to 20"],["Describe a picture","Add one more"],["Read a familiar word","Take one away"],["Retell a short story","Make a repeating pattern"],["Practice letters you know","Find shapes at home"],["Review favorite sounds","Review counting and shapes"]]};
const activities={
K:[
["Say each letter in your name. Find the same letter on a page.","Put out five small objects. Touch each one as you count."],
["Say sun and sock. What sound comes first? Find another word with that sound.","Count ten objects. Move each one as you say its number."],
["Say the sound at the start of moon. Find M in a book or on paper.","Make a group of three and a group of five. Which has more?"],
["Say cat, hat, and bat. Make up another rhyming word.","Sort crayons or blocks into color groups. Count each group."],
["Listen to a story. Point to a character and say what they did.","Draw a circle and a square. Find one of each nearby."],
["Clap the beats in ap-ple and ba-na-na. Try your name.","Count fifteen small objects into a line."],
["Find M or m on a page. Say its sound: /m/.","Make two groups of five objects. Count both groups."],
["Find S or s on a page. Say its sound: /s/.","Place two pencils side by side. Which is longer?"],
["Say /s/ /u/ /n/ slowly, then blend the sounds: sun.","Count twenty objects. Try grouping them into tens."],
["Look at a picture. Tell who you see and what is happening.","Put out four objects. Add one more. How many now?"],
["Find the word 'the' in a book. Point to it each time you see it.","Put out five objects. Take one away. How many remain?"],
["Tell a story's beginning, middle, and end in your own words.","Make a red-blue-red-blue pattern with objects or drawings. What comes next?"],
["Write two letters you know. Say a sound for each.","Find a circle, square, and triangle in your surroundings."],
["Choose a letter. Say its sound and a word that starts with it.","Count ten objects, then draw a circle and a square."]
],
1:[
["Sound out c-a-t and m-a-p. Change the first sound in cat to /b/.","Put out 4 objects and add 3. Count them all."],
["Sound out p-i-g and s-i-t. Change the first sound in pig to /d/.","Put out 9 objects and take 4 away. Count what remains."],
["Sound out h-o-p and t-o-p. What rhymes with hop?","Put out 6 objects. How many more make ten?"],
["Sound out s-u-n and r-u-n. Use one in a sentence.","Count 10, 20, 30, 40, 50. Add another ten."],
["Sound out p-e-n and h-e-n. What sound is in the middle?","Compare 24 and 42. Which has more tens?"],
["Read 'Beans sees a red bird.' Point to each word as you read.","Use objects or a drawing to solve 8 + 7."],
["Say each sound in stop. Blend them together. Try flag.","Draw 15 dots and cross out 6. How many are left?"],
["Read the duck story above. Tell one thing Beans saw.","Draw a clock showing 3 o'clock. Where does the short hand point?"],
["Tell what happened first and last in the duck story.","Measure a book using paper clips laid end to end."],
["Read ship, shop, chip, and chop. Sort the words by sh and ch.","Draw a circle, square, and triangle. Count their sides."],
["Read and write: the, and, you. Use one in a sentence.","Draw 3 groups of ten dots and 4 single dots. What number is it?"],
["Write a sentence about a bird. Start with a capital and end with a period.","Beans has 8 crayons and gets 5 more. Draw them and count the total."],
["Read the pigeon story above to someone, or read it aloud to yourself.","Find two objects. Line up one end and compare their lengths."],
["Choose two words from this week's practice and read them aloud.","Solve 9 + 6 and 14 − 5 using drawings."]
],
2:[
["Read the bird count story above. Tell what it is about.","Draw tens and ones to solve 24 + 15."],
["Read the bird count story. Tell its main idea in one sentence.","Use tens and ones to solve 58 − 23."],
["Read cake, bike, and home. Notice the silent e and long vowel.","Draw 126 as a hundred, tens, and ones."],
["Retell the bird count story in order: first, next, last.","Compare 203 and 230. Which has more tens?"],
["Read rain, seed, and boat. Find the vowel team in each word.","Count by fives from 5 to 50, then by tens from 10 to 100."],
["Read the bird count story aloud. Change your voice at each sentence ending.","A class sees 27 ducks and then 14 more. How many altogether?"],
["What does survey mean in the story? Use it in your own sentence.","There are 45 birds. 12 fly away. How many remain?"],
["Name two details that tell how the class counted birds.","Draw a clock showing 2:15. Count by fives around the clock."],
["Add un- to happy. How does the meaning change? Try unfair.","Measure a pencil in inches or centimeters with a ruler."],
["Add -ful to help and -less to care. What do the new words mean?","Draw a rectangle. Divide one copy into halves and another into fourths."],
["Write an opening sentence about a visit to a park.","Measure two objects with the same unit. How much longer is one?"],
["Read the bird count story. Name one fact you learned.","Draw a graph: ducks 3, pigeons 5. Which has more? How many more?"],
["Summarize the bird count story in two sentences.","Solve 36 + 28 using tens and ones."],
["Tell a favorite story in your own words.","Write 340 as hundreds, tens, and ones. Solve 50 − 20."]
]
};
const grade=document.querySelector("#grade"),day=document.querySelector("#day");
for(let n=1;n<=14;n++){const opt=document.createElement("option");opt.value=String(n);opt.textContent="Day "+n;day.append(opt);}
function showLesson(){const index=Number(day.value)-1,row=lessons[grade.value][index],activity=activities[grade.value][index];document.querySelector("#reading").textContent=row[0];document.querySelector("#math").textContent=row[1];document.querySelector("#reading-activity").textContent=activity[0];document.querySelector("#math-activity").textContent=activity[1];}
grade.addEventListener("change",showLesson);day.addEventListener("change",showLesson);showLesson();
const colors=[["Gold","#f0bd36"],["Red","#ef4444"],["Blue","#3b82f6"],["Green","#34b76b"],["Purple","#a78bfa"],["Pink","#f9a8d4"],["Orange","#fb923c"],["White","#ffffff"]];
let color=colors[0][1];
for(const [name,value] of colors){const btn=document.createElement("button");btn.type="button";btn.textContent=name;btn.style.background=value;btn.setAttribute("aria-pressed",String(value===color));btn.addEventListener("click",()=>{color=value;for(const b of document.querySelectorAll("#palette button"))b.setAttribute("aria-pressed",String(b===btn));document.querySelector("#chosen").textContent="Selected color: "+name;});document.querySelector("#palette").append(btn);}
const ns="http://www.w3.org/2000/svg";
const shapes={
book:[["path","Left page",{d:"M60 100 Q150 65 220 110 L220 270 Q135 225 60 255Z"}],["path","Right page",{d:"M220 110 Q290 65 380 100 L380 255 Q300 225 220 270Z"}],["circle","Sun",{cx:220,cy:45,r:27}],["path","Left star",{d:"M70 25 L80 45 L102 48 L86 63 L90 85 L70 75 L50 85 L54 63 L38 48 L60 45Z"}],["path","Right star",{d:"M365 20 L375 40 L397 43 L381 58 L385 80 L365 70 L345 80 L349 58 L333 43 L355 40Z"}]],
rocket:[["path","Rocket body",{d:"M170 205 Q150 90 220 25 Q290 90 270 205Z"}],["circle","Window",{cx:220,cy:110,r:32}],["path","Left fin",{d:"M170 150 L110 230 L170 205Z"}],["path","Right fin",{d:"M270 150 L330 230 L270 205Z"}],["path","Flame",{d:"M190 205 Q180 250 220 305 Q260 250 250 205Z"}],["circle","Planet",{cx:65,cy:70,r:32}]],
home:[["rect","House",{x:115,y:140,width:210,height:145}],["path","Roof",{d:"M85 140 L220 35 L355 140Z"}],["rect","Door",{x:190,y:200,width:60,height:85}],["rect","Left window",{x:135,y:160,width:40,height:40}],["rect","Right window",{x:265,y:160,width:40,height:40}],["circle","Sun",{cx:365,cy:48,r:28}],["rect","Tree trunk",{x:45,y:205,width:22,height:80}],["circle","Tree top",{cx:56,cy:175,r:42}]]
};
shapes.duck=[["ellipse","Body",{cx:190,cy:205,rx:100,ry:58}],["circle","Head",{cx:268,cy:125,r:48}],["path","Beak",{d:"M309 120 L365 137 L309 151Z"}],["ellipse","Wing",{cx:172,cy:204,rx:46,ry:28}],["circle","Eye",{cx:283,cy:112,r:6}]];
shapes.pigeon=[["path","Body",{d:"M70 250 L168 168 Q200 148 228 156 Q213 100 260 90 Q300 86 314 125 L345 137 L313 147 Q305 220 245 250Z"}],["ellipse","Wing",{cx:208,cy:205,rx:50,ry:28}],["circle","Eye",{cx:285,cy:119,r:6}],["rect","Left leg",{x:235,y:250,width:10,height:35}],["rect","Right leg",{x:260,y:250,width:10,height:35}]];
shapes.numbers=[["path","One",{d:"M25 100 L65 70 H88 V250 H105 V280 H25 V250 H52 V110 L25 120Z"}],["path","Two",{d:"M125 120 Q125 70 167 70 Q215 70 215 115 Q215 150 178 190 L150 245 H215 V280 H120 V245 L180 150 Q195 115 170 110 Q155 108 155 130Z"}],["path","Three",{d:"M230 100 Q265 60 300 85 Q330 115 300 165 Q345 210 300 260 Q265 290 230 270 L240 240 Q280 260 293 230 Q307 196 262 195 V165 Q310 145 290 115 Q270 100 245 125Z"}],["path","Four",{d:"M355 80 H390 L354 190 H386 V150 H414 V190 H430 V220 H414 V280 H386 V220 H328 V190Z"}]];

function renderDrawing(){if(document.querySelector("#drawing").value==="family"){window.NBLFamilyColoring.mount(document.querySelector("#canvas"),()=>color);return;}const svg=document.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 440 320");svg.setAttribute("role","group");svg.setAttribute("aria-label","Colorable shapes");for(const [tag,name,attrs] of shapes[document.querySelector("#drawing").value]){const shape=document.createElementNS(ns,tag);for(const [key,value] of Object.entries(attrs))shape.setAttribute(key,String(value));shape.setAttribute("fill","#fff");shape.setAttribute("data-part","");shape.setAttribute("tabindex","0");shape.setAttribute("role","button");shape.setAttribute("aria-label","Color "+name);const paint=()=>shape.setAttribute("fill",color);shape.addEventListener("click",paint);shape.addEventListener("keydown",e=>{if(e.key===" "||e.key==="Enter"){e.preventDefault();paint();}});svg.append(shape);}document.querySelector("#canvas").replaceChildren(svg);}
document.querySelector("#drawing").addEventListener("change",renderDrawing);document.querySelector("#reset").addEventListener("click",renderDrawing);document.querySelector("#print").addEventListener("click",()=>window.print());renderDrawing();

const explorer={
K:{title:"Ducks at the park",summary:"Count ducks, read short-a words, and tell what happened.",words:"Map, can, tap, mat. I tap a map. I can tap a mat.",story:"Beans took a walk in a New York City park. At the pond, he saw three ducks. He pointed to each duck as he counted. Then he drew three marks on his pad.",question:"How many ducks did Beans see? What did he do after counting?",readingAnswer:"Three ducks. He drew three marks.",math:["Count: 🦆 🦆 🦆 🦆","Count: ● ● ● ● ● ●","Draw five circles on paper. Write the number."],answer:"4, 6, 5.",write:"Draw or tell what happened first and next. Add a word or label.",check:"First … Then …"},
1:{title:"Pigeons on the plaza",summary:"Read sh and ch words, add and subtract, and retell a story.",words:"Ship, shop, chip, chop. A ship is at the dock. I can chop and mash.",story:"At a plaza in Queens, Nova sat on a bench. Seven pigeons landed beside it. Five more joined them. Nova drew dots for both groups. Then four pigeons flew up to a roof. Nova crossed out four dots so her drawing matched what she saw.",question:"How many joined the first group? What did Nova do when four flew away?",readingAnswer:"Five joined. She crossed out four dots.",math:["7 pigeons are there. 5 join. How many now?","12 pigeons are there. 4 fly away. How many remain?","9 pigeons are there. 2 fly away. How many remain?"],answer:"7 + 5 = 12; 12 − 4 = 8; 9 − 2 = 7.",write:"Write two or three sentences using First, Next or Last.",check:"Check capitals, end marks and the order of events."},
2:{title:"The city bird count",summary:"Find facts, work with hundreds, tens and ones, and explain a count.",words:"Tally: a counting mark. Survey: a careful count or check. Bundle: a group put together.",story:"On a walk in Brooklyn, a class did a bird survey. The students made one tally mark for each pigeon they counted. Grey showed them how to group the marks into tens, so they could read the totals without counting every mark again. When the class combined its counts, Virgo helped them check the total. They found 126 pigeons. They recorded one group of 100, two groups of 10 and six ones. The groups made it easier for another class to check their work.",question:"What is the main topic? Find two details explaining how the class organized or checked the count.",readingAnswer:"The class organized and checked a bird count using tally marks and groups of ten.",math:["Write 126 in expanded form.","Draw 203 using hundreds, tens and ones. What does zero mean?","Write 3 hundreds + 4 tens + 0 ones as a number and in expanded form."],answer:"126 = 100 + 20 + 6; 203 has no tens; 340 = 300 + 40.",write:"Write a paragraph explaining how the class counted. Include two facts.",check:"Topic sentence, two facts, closing sentence."}
};
function showExplorer(){const x=explorer[grade.value];for(const [id,key] of Object.entries({"lesson-title":"title","lesson-summary":"summary","word-work":"words","story":"story","read-question":"question","read-answer":"readingAnswer","math-answer":"answer","write-task":"write","write-check":"check"}))document.getElementById(id).textContent=x[key];const items=x.math.map((v,i)=>{const p=document.createElement("p");p.textContent=(i+1)+". "+v;return p;});document.querySelector("#math-items").replaceChildren(...items);document.querySelector("#writing").value="";for(const d of document.querySelectorAll(".sheets details"))d.open=false;}
grade.addEventListener("change",showExplorer);showExplorer();

const challenges={
K:[
{question:"How many ducks? 🦆 🦆 🦆",choices:["2","3","4"],answer:"3"},
{question:"Which shape has three sides?",choices:["Circle","Triangle","Square"],answer:"Triangle"},
{question:"Which word rhymes with cat?",choices:["Sun","Hat","Dog"],answer:"Hat"},
{question:"What comes after 9?",choices:["8","10","12"],answer:"10"},
{question:"What is one more than 4?",choices:["3","5","7"],answer:"5"},
{question:"Which word starts with the same sound as moon?",choices:["Map","Dog","Sun"],answer:"Map"}
],
1:[
{question:"Beans has 7 crayons and gets 5 more. How many?",choices:["12","10","11"],answer:"12"},
{question:"Which word begins with sh?",choices:["Chip","Ship","Cat"],answer:"Ship"},
{question:"There are 12 birds. 4 fly away. How many remain?",choices:["6","8","9"],answer:"8"},
{question:"Which number has 3 tens and 4 ones?",choices:["43","34","7"],answer:"34"},
{question:"I have 15 stickers and give away 6. How many do I have left?",choices:["8","9","10"],answer:"9"},
{question:"Which word ends with ch?",choices:["Fish","Lunch","Lamp"],answer:"Lunch"}
],
2:[
{question:"What is 126 in hundreds, tens, and ones?",choices:["1 hundred, 2 tens, 6 ones","1 hundred, 6 tens, 2 ones","12 hundreds, 6 ones"],answer:"1 hundred, 2 tens, 6 ones"},
{question:"Which word has a long a sound?",choices:["Cake","Cat","Cup"],answer:"Cake"},
{question:"What is 24 + 15?",choices:["29","39","49"],answer:"39"},
{question:"What is half of 8?",choices:["2","4","6"],answer:"4"},
{question:"Which is another way to write 236?",choices:["200 + 30 + 6","20 + 30 + 6","200 + 3 + 6"],answer:"200 + 30 + 6"},
{question:"Nova saw 17 sparrows and 28 pigeons. How many birds?",choices:["35","45","55"],answer:"45"}
]
};
let challengeIndex=0;
function showChallenge(){const challenge=challenges[grade.value][challengeIndex];document.querySelector("#game-question").textContent=challenge.question;document.querySelector("#game-feedback").textContent="";const buttons=challenge.choices.map(choice=>{const button=document.createElement("button");button.type="button";button.textContent=choice;button.addEventListener("click",()=>{document.querySelector("#game-feedback").textContent=choice===challenge.answer?"You got it!":"Try again!";});return button;});document.querySelector("#game-choices").replaceChildren(...buttons);}
document.querySelector("#next-question").addEventListener("click",()=>{challengeIndex=(challengeIndex+1)%challenges[grade.value].length;showChallenge();});
grade.addEventListener("change",()=>{challengeIndex=0;showChallenge();});showChallenge();
