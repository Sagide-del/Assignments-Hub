// Language Lab for a learner, a teacher and an administrator, with an invented activity and a small stand-in server.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=process.env.AUTH_UI_BASE_URL||'http://127.0.0.1:4284',shots=process.env.AUTH_UI_ARTIFACT_DIR;
if(shots)fs.mkdirSync(shots,{recursive:true});
const source={outcome:'use fixture words in a sentence',strand:'1.0 Fixture Listening',subStrand:'1.1 Fixture Greetings',version:'fixture',title:'Fixture design',pages:'4',ai:true};
const body={instructions:'Read the passage. Then answer every question.',passage:{title:'Au marché',text:'Awa va au marché. Elle achète des mangues.'},listening:{text:'Bonjour, Awa.'},next:'Read the passage aloud to a friend.',items:[
 {id:'q1',type:'CHOICE',prompt:'Where does Awa go?',options:['The school','The market'],answer:1,explanation:'“Au marché” means to the market.',hint:'Look at the title.'},
 {id:'q2',type:'GAP',prompt:'Elle ___ des mangues.',accepted:['achète'],explanation:'The verb is acheter.'},
 {id:'q3',type:'ORDER',prompt:'Make a sentence.',parts:['Awa','va','au marché'],explanation:'The subject comes first.'},
 {id:'q4',type:'MATCH',prompt:'Match the words.',pairs:[['mango','la mangue'],['market','le marché']],explanation:'Two nouns.'},
 {id:'q5',type:'WRITE',prompt:'Write one sentence about a market.',words:8,lines:4,include:['marché'],model:'Je vais au marché avec ma mère.',checklist:['I used a capital letter']},
 {id:'q6',type:'SPEAK',prompt:'Read the passage aloud.',checklist:['I spoke clearly']}]};
const content={...body,next:undefined,items:body.items.map(q=>({id:q.id,type:q.type,prompt:q.prompt,hint:q.hint,options:q.options,words:q.words,lines:q.lines,include:q.include,checklist:q.checklist,...(q.parts?{parts:['va','au marché','Awa']}:{}),...(q.pairs?{left:q.pairs.map(p=>p[0]),right:['le marché','la mangue']}:{})}))};
const answerFor={q1:'The market',q2:'achète',q3:'Awa va au marché',q4:'mango – la mangue; market – le marché'};
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222';
(async()=>{const browser=await chromium.launch({headless:true,args:['--no-sandbox']});try{
 const open=async(user,handler,{voice=true,mobile=false}={})=>{const ctx=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:900},hasTouch:mobile});
  await ctx.addInitScript(({u,voice})=>{localStorage.setItem('assignments-hub-auth',JSON.stringify({state:{accessToken:'fixture',refreshToken:'fixture',accessTokenExpiresAt:Date.now()+3600000,user:u},version:0}));
   window.print=()=>{const css=[...document.styleSheets].map(s=>{try{return[...s.cssRules].map(r=>r.cssText).join('\n')}catch{return''}}).join('\n');window.top.printed={title:document.title,html:document.body.innerHTML,css};};
   window.spoken=[];speechSynthesis.getVoices=()=>voice?[{lang:'fr-FR',name:'Fixture'}]:[];speechSynthesis.speak=u=>window.spoken.push([u.text,u.lang,u.rate]);
   const Real=window.SpeechSynthesisUtterance;window.SpeechSynthesisUtterance=function(t){const u=new Real(t);Object.defineProperty(u,'voice',{writable:true,value:null});return u;};},{u:user,voice});
  await ctx.route('**/api/v1/**',async r=>{const q=r.request(),p=new URL(q.url()).pathname.replace(/^.*\/api\/v1/,'');const out=await handler(p,q.method(),q.postData()?q.postDataJSON():null,new URL(q.url()).searchParams);if(out==='offline')return r.abort();const {status=200,json=[]}=out||{};return r.fulfill({status,json});});
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));return{ctx,page,errors};};
 const fits=async(page,label)=>{for(const width of [320,390,1280]){await page.setViewportSize({width,height:900});await page.waitForTimeout(100);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${label} overflows at ${width}`);if(shots&&width!==320)await page.screenshot({path:path.join(shots,`${label}-${width}.png`),fullPage:true});}};
 // Every control has a name, and text has enough contrast with its background.
 const accessible=async(page,label)=>{const bad=await page.evaluate(()=>{
   const main=document.querySelector('main')||document.body,out=[],visible=e=>e.checkVisibility({visibilityProperty:true})&&e.getBoundingClientRect().width>1;
   for(const e of main.querySelectorAll('button,a[href],input,select,textarea,summary')){if(!visible(e))continue;const name=e.getAttribute('aria-label')||(e.getAttribute('aria-labelledby')||'').split(' ').map(i=>document.getElementById(i)?.textContent||'').join('')||[...(e.labels||[])].map(l=>l.textContent).join('')||e.textContent;if(!name.trim())out.push('no name: '+e.outerHTML.slice(0,120));}
   const cv=document.createElement('canvas').getContext('2d',{willReadFrequently:true});const rgb=c=>{cv.clearRect(0,0,1,1);cv.fillStyle=c;cv.fillRect(0,0,1,1);return[...cv.getImageData(0,0,1,1).data];};
   const lum=c=>{const[r,g,b]=c.map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b;};
   for(const e of main.querySelectorAll('*')){if(!visible(e)||e.disabled||e.closest(':disabled')||![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))continue;let b=e,bg=[255,255,255,255];while(b){const c=rgb(getComputedStyle(b).backgroundColor);if(c[3]>250){bg=c;break;}b=b.parentElement;}
    const x=lum(rgb(getComputedStyle(e).color).slice(0,3)),y=lum(bg.slice(0,3)),ratio=(Math.max(x,y)+.05)/(Math.min(x,y)+.05);if(ratio<4.5)out.push(`contrast ${ratio.toFixed(2)}: ${e.textContent.trim().slice(0,40)}`);}
   if(main.querySelectorAll('h1').length!==1)out.push('h1 count '+main.querySelectorAll('h1').length);return[...new Set(out)];});assert.deepEqual(bad,[],label);};
 const printed=async(page,name,pages=2)=>{await page.waitForFunction(()=>window.printed);const doc=await page.evaluate(()=>{const p=window.printed;window.printed=null;return p;});const sheet=await browser.newPage();await sheet.goto(base+'/robots.txt');await sheet.setContent(`<style>${doc.css}</style>${doc.html}`);const pdf=await sheet.pdf({preferCSSPageSize:true,printBackground:true,...(shots?{path:path.join(shots,`${name}.pdf`)}:{})});await sheet.close();const n=(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length;assert(n>=1&&n<=pages,`${name} has ${n} pages`);return doc;};
 const learnerUser={id:10,schoolId:2,role:'STUDENT',name:'Sample learner',grade:'Grade 10',isIndependentTrial:false};
 const scope={grade:10,pathway:'STEM',track:'Pure Sciences',subjects:['French','Biology','Physics'],assignment_subjects:['English','Kiswahili'],availability:{labs:1,skills:0,csl:false}};
 const LAB={label:'Pure Sciences Lab',route:'/student/labs/pure',category:'STEM_PURE'},MORE=[{label:'Language Lab',route:'/student/labs/languages',category:'SOCIAL_LANGUAGES'}];
 /** The stand-in server keeps attempts and revisions as the real one does. */
 const server=(over={})=>{const s={work:null,last:null,done:0,saves:0,mode:'ok',more:MORE,scope,lab:LAB,active:true,...over};
  const progress=()=>({started:!!s.work,completed:s.done,best:s.last?{score:s.last.score,max:8}:null});
  const empty=(subject,coverage,compulsory=true)=>({subject,compulsory,optional:!compulsory,coverage,outcomes:coverage==='NO_ACTIVITIES'?9:0,covered:0,completed:0,next:null,activities:[]});
  s.handler=async(p,method,data)=>{
   if(s.mode==='offline'&&p.startsWith('/student/language-lab')&&method!=='GET')return'offline';
   if(p.endsWith('/content-scope'))return{json:s.scope};if(p==='/student/lab-config')return{json:s.more?{...s.lab,more:s.more}:s.lab};
   if(p==='/student/language-lab'){if(s.mode==='down')return{status:500,json:{message:'Fixture failure'}};return{json:{grade:s.scope.grade,active:s.active,earlier:s.earlier??[],subjects:!s.active?[]:[empty('English','NO_ACTIVITIES'),empty('Kiswahili','AWAITING_REVIEW'),{subject:'French',compulsory:false,optional:false,coverage:'READY',outcomes:12,covered:1,completed:s.done?1:0,next:s.work?{id:A,reason:'RESUME'}:!s.done?{id:A,reason:'START'}:{id:B,reason:'START'},activities:[{id:A,title:'Au marché',skill:'READING',strand:source.strand,subStrand:source.subStrand,languageName:'French',questions:6,progress:progress()},{id:B,title:'Les salutations',skill:'VOCABULARY',strand:source.strand,subStrand:source.subStrand,languageName:'French',questions:3,progress:{started:false,completed:0,best:null}}]}]}};}
   if(p===`/student/language-lab/activities/${A}`)return{json:{id:A,grade:10,subject:'French',skill:'READING',title:'Au marché',version:1,source,languageName:'French',languageTag:'fr-FR',content,work:s.work,last:s.last,progress:progress()}};
   if(p.startsWith('/student/language-lab/activities/')&&method==='GET')return{status:404,json:{message:'This activity is not available.'}};
   if(p.endsWith('/start')){s.work??={id:'w'+(s.done+1),attempt:s.done+1,status:'IN_PROGRESS',revision:0,answers:{},content};return{json:s.work};}
   if(p.startsWith('/student/language-lab/work/')){if(!s.work||s.work.revision!==data.revision)return{status:409,json:{message:'changed'}};
    if(p.endsWith('/submit')){const v=data.answers,results=Object.fromEntries(body.items.slice(0,4).map(q=>{const points=q.id==='q1'?+(v.q1===1):q.id==='q2'?+(v.q2==='achète'):q.id==='q3'?+(v.q3.join(' ')==='Awa va au marché'):(v.q4[0]==='la mangue')+(v.q4[1]==='le marché'),max=q.id==='q4'?2:1;return[q.id,{correct:points===max,points,max,answer:answerFor[q.id],explanation:q.explanation,...(q.id==='q2'&&v.q2==='achete'?{note:'Almost: check the accents or special letters.'}:{})}];}));
     results.q5={correct:false,points:2,max:3,answer:body.items[4].model,explanation:'Good: uses “marché”. To improve: write at least 5 words; you have 4.'};
     s.last={...s.work,answers:v,status:'COMPLETED',results,score:Object.values(results).reduce((n,r)=>n+r.points,0),maxScore:8,next:body.next};s.work=null;s.done++;return{json:s.last};}
    s.saves++;s.work={...s.work,revision:data.revision+1,answers:data.answers};return{json:s.work};}
   return{};};return s;};
 const q=(page,n)=>page.getByRole('group',{name:new RegExp(`^${n}\\.`)});

 const learner=async()=>{const s=server(),{ctx,page,errors}=await open(learnerUser,s.handler);
  await page.goto(base+'/student');const nav=page.getByRole('navigation').first();
  await page.getByRole('link',{name:'Pure Sciences Lab'}).first().waitFor();assert.equal(await page.getByLabel('Learning tools').getByRole('link',{name:/Language Lab/}).count(),1,'dashboard has the extra lab');
  await nav.getByRole('link',{name:'Language Lab'}).first().click();await page.getByRole('heading',{name:'Language Lab',level:1}).waitFor();
  // French is chosen because it has something to do; the others say what is missing.
  await page.getByText('Your next activity').waitFor();await page.getByText('1 of the 12 learning outcomes',{exact:false}).waitFor();await accessible(page,'home');await fits(page,'home');
  // Status and skill filters narrow the real list, and one press brings everything back.
  const list=page.getByRole('region',{name:'French activities'}).getByRole('listitem');assert.equal(await list.count(),2);
  await page.getByRole('button',{name:/^Finished 0/}).click();await page.getByText('No activities match').waitFor();await page.getByRole('button',{name:'Show all of them'}).click();assert.equal(await list.count(),2);
  await page.getByRole('button',{name:/^Vocabulary: 0 of 1 finished/}).click();assert.equal(await list.count(),1);await page.getByRole('button',{name:'Show every skill'}).click();assert.equal(await list.count(),2);
  await page.getByRole('button',{name:'English'}).click();await page.getByText('The first activities are being prepared').waitFor();await page.getByRole('button',{name:'Kiswahili'}).click();await page.getByText('Not ready yet').waitFor();await fits(page,'waiting');
  await page.getByRole('button',{name:'French'}).click();await page.getByRole('button',{name:'Open',exact:true}).click();
  await page.getByRole('heading',{name:'Au marché',level:1}).waitFor();assert.equal(await page.evaluate(()=>document.activeElement.tagName),'H1','focus moves to the activity');
  const html=await page.content();assert(!html.includes('The verb is acheter')&&!html.includes('means to the market')&&!html.includes('avec ma mère'),'no answers before finishing');
  await accessible(page,'activity');await fits(page,'activity');
  // The numbered steps go to a question and say whether it is answered.
  await page.getByText('0 of 6 answered').waitFor();await page.getByRole('button',{name:'Question 4, not answered'}).click();assert.equal(await page.evaluate(()=>document.activeElement.id),'question-q4');
  await page.getByRole('button',{name:'Play',exact:true}).click();await page.getByRole('button',{name:'Play slowly'}).click();assert.deepEqual(await page.evaluate(()=>window.spoken.map(x=>[x[0],Math.round(x[2]*10)])),[['Bonjour, Awa.',9],['Bonjour, Awa.',6]]);
  await page.getByRole('button',{name:'Show the words'}).click();await page.getByText('Bonjour, Awa.').first().waitFor();
  await page.getByRole('button',{name:'Print worksheet'}).click();const blank=await printed(page,'learner-blank');assert(!/acheter|Answers<|means to the market/.test(blank.html)&&blank.html.includes('Learning outcome'),'blank sheet has no answers');
  // Keyboard only.
  await page.getByRole('button',{name:'Finish'}).focus();await page.keyboard.press('Enter');await page.getByText('Answer question 1 first.').waitFor();assert.equal(await page.evaluate(()=>document.activeElement.id),'question-q1');
  await q(page,1).getByRole('radio').first().focus();await page.keyboard.press('ArrowDown');assert(await q(page,1).getByRole('radio',{name:'The market'}).isChecked());
  await q(page,2).getByRole('textbox').focus();await page.keyboard.type('achete');
  for(const part of ['Awa','au marché']){await q(page,3).getByRole('button',{name:part,exact:true}).focus();await page.keyboard.press('Enter');}
  await q(page,3).getByRole('button',{name:'Undo last'}).click();for(const part of ['va','au marché'])await q(page,3).getByRole('button',{name:part,exact:true}).click();
  await q(page,4).getByRole('combobox',{name:'mango'}).selectOption('la mangue');
  await page.getByRole('status').filter({hasText:/^Saved$/}).waitFor();assert.equal(s.saves>=1,true);assert.equal(s.work.answers.q2,'achete');
  // Resume after a reload.
  await page.reload();await page.getByRole('heading',{name:'Au marché',level:1}).waitFor();assert.equal(await q(page,2).getByRole('textbox').inputValue(),'achete');assert.equal(await q(page,4).getByRole('combobox',{name:'mango'}).inputValue(),'la mangue');
  await q(page,4).getByRole('combobox',{name:'market'}).selectOption('le marché');
  // A lost connection keeps the work and warns before leaving.
  s.mode='offline';await q(page,5).getByRole('textbox').fill('Je vais au marché.');await page.getByText('Not saved. Check your connection.').waitFor();
  let asked=0;page.once('dialog',d=>{asked++;void d.dismiss();});await page.getByRole('button',{name:'All activities'}).click();await page.waitForFunction(()=>document.querySelector('textarea')?.value==='Je vais au marché.');assert.equal(asked,1,'asks before leaving unsaved work');
  await q(page,6).getByRole('checkbox',{name:'I said it aloud'}).check();await page.getByRole('button',{name:'Finish'}).click();await page.getByRole('alert').waitFor();assert.equal(s.done,0);
  s.mode='ok';await page.getByRole('button',{name:'Finish'}).click();await page.getByRole('heading',{name:'6 of 8 marks'}).waitFor();await page.getByRole('button',{name:'Question 1, correct'}).waitFor();
  await page.getByText('Writing marks are for length',{exact:false}).waitFor();await page.getByText('2 of 3 marks').waitFor();await page.getByText('Je vais au marché avec ma mère.').first().waitFor();assert(!/your teacher (when|read)|with your teacher/i.test(await page.locator('main').innerText()));await page.getByText('Almost: check the accents or special letters.').waitFor();await page.getByText('Read the passage aloud to a friend.').waitFor();
  await accessible(page,'result');await fits(page,'result');await page.getByRole('button',{name:'Print with answers'}).click();const key=await printed(page,'learner-answers');assert(key.html.includes('The verb is acheter')&&key.html.includes('Example:'));
  // Another attempt starts empty and the special letters work.
  await page.getByRole('button',{name:'Try again'}).click();assert.equal(await q(page,2).getByRole('textbox').inputValue(),'');await q(page,2).getByRole('textbox').fill('achte');await q(page,2).getByRole('textbox').evaluate(e=>e.setSelectionRange(3,3));await q(page,2).getByRole('button',{name:'è',exact:true}).click();assert.equal(await q(page,2).getByRole('textbox').inputValue(),'achète');
  await page.getByRole('status').filter({hasText:/^Saved$/}).waitFor();assert.equal(s.work.attempt,2);
  // Someone answers in another tab: nothing is overwritten.
  s.work={...s.work,revision:9,answers:{q2:'autre'}};await q(page,2).getByRole('textbox').fill('mien');await page.getByText('This activity was changed in another tab or device.').waitFor();await fits(page,'conflict');await page.getByRole('button',{name:'Load the latest copy'}).click();await page.waitForFunction(()=>[...document.querySelectorAll('input')].some(i=>i.value==='autre'));assert.equal(s.work.answers.q2,'autre');
  await page.getByRole('button',{name:'All activities'}).click();await page.getByText('Carry on where you stopped').waitFor();
  await page.goto(base+'/student/labs/languages?activity='+B);await page.getByText('This activity is not available.').waitFor();
  await page.goto(base+'/student/labs/pure');await page.getByRole('heading',{name:'Pure Sciences Lab'}).waitFor();
  assert.deepEqual(errors,[]);await ctx.close();};

 const states=async()=>{
  // No voice on the device: the words are shown at once. Nothing pretends to play.
  let s=server(),t=await open(learnerUser,s.handler,{voice:false,mobile:true});await t.page.goto(base+'/student/labs/languages?activity='+A);await t.page.getByText('This device has no French voice.',{exact:false}).waitFor();await t.page.getByText('Bonjour, Awa.').first().waitFor();assert.equal(await t.page.getByRole('button',{name:'Play',exact:true}).count(),0);
  await t.page.getByRole('button',{name:'Open navigation'}).click();await t.page.getByRole('link',{name:'Language Lab'}).last().waitFor();if(shots)await t.page.screenshot({path:path.join(shots,'mobile-menu.png')});assert.deepEqual(t.errors,[]);await t.ctx.close();
  // Failure, then recovery.
  s=server({mode:'down'});t=await open(learnerUser,s.handler);await t.page.goto(base+'/student/labs/languages');await t.page.getByRole('alert').waitFor({timeout:20000});s.mode='ok';await t.page.getByRole('button',{name:'Try again'}).click();await t.page.getByText('Your next activity').waitFor();await t.ctx.close();
  // Nothing to open: no menu entry. No subscription: a plain reason.
  s=server({more:undefined,active:false});t=await open(learnerUser,s.handler);await t.page.goto(base+'/student');await t.page.getByRole('link',{name:'Pure Sciences Lab'}).first().waitFor();assert.equal(await t.page.getByRole('link',{name:'Language Lab'}).count(),0);await t.page.goto(base+'/student/labs/languages');await t.page.getByText('An active subscription is needed').waitFor();await t.ctx.close();
  // The Languages track still has it as its own lab, with one page heading.
  s=server({more:undefined,lab:MORE[0],scope:{...scope,pathway:'Social Sciences',track:'Languages and Literature'}});t=await open(learnerUser,s.handler);await t.page.goto(base+'/student/labs');await t.page.waitForURL('**/student/labs/languages');await t.page.getByText('Your next activity').waitFor();assert.equal(await t.page.getByRole('heading',{level:1}).count(),1);await t.ctx.close();
  // The youngest learners keep their playground and gain one menu entry.
  s=server({scope:{...scope,grade:2,pathway:null,track:null},lab:{label:'Play Lab',route:'/student/labs/play',category:'EARLY_YEARS'}});t=await open({...learnerUser,grade:'Grade 2'},s.handler);await t.page.goto(base+'/student');await t.page.getByText('Hello, little explorer!',{exact:false}).waitFor();await t.page.getByRole('link',{name:'Language Lab'}).first().click();await t.page.getByRole('heading',{name:'Language Lab',level:1}).waitFor();assert.deepEqual(t.errors,[]);await t.ctx.close();};

 const teacher=async()=>{const handler=async p=>p==='/teacher/language-lab'?{json:[{id:A,grade:10,subject:'French',skill:'READING',title:'Au marché',source,body}]}:/classes/.test(p)?{json:[{id:1,name:'East',grade:'Grade 10',subject:'French',stream_id:'x',learners:[]}]}:{};
  const {ctx,page,errors}=await open({id:20,schoolId:2,role:'TEACHER',name:'Sample teacher',isIndependentTrial:false},handler);await page.goto(base+'/teacher/language-lab');await page.getByText('marked automatically',{exact:false}).waitFor();await page.getByRole('link',{name:'Language Lab'}).first().waitFor();assert.equal(await page.getByRole('link',{name:'Music submissions'}).count(),0);await accessible(page,'teacher');assert.equal(await page.getByRole('textbox',{name:'Comment for the learner'}).count(),0);
  await page.getByRole('button',{name:'Print worksheet'}).click();const blank=await printed(page,'teacher-blank');assert(!blank.html.includes('The verb is acheter')&&!blank.html.includes('avec ma mère'));await page.getByRole('button',{name:'Print answers'}).click();const key=await printed(page,'teacher-answers');assert(key.html.includes('The verb is acheter')&&key.html.includes('la mangue')&&key.html.includes('avec ma mère'));await page.getByRole('button',{name:'See with answers'}).click();await fits(page,'teacher-worksheets');assert.deepEqual(errors,[]);await ctx.close();};

 const admin=async()=>{const calls=[];let row={id:A,grade:10,subject:'French',skill:'READING',title:'Au marché',source,body,status:'APPROVED',version:1,review_note:null,outdated:false};
  const handler=async(p,method,data)=>{if(method!=='GET'&&p.startsWith('/platform/language-lab'))calls.push([method,p.replace('/platform/language-lab',''),data]);
   if(p.endsWith('/language-lab/coverage'))return{json:[{grade:10,subject:'French',outcomes:12,approved:1,drafts:0,withdrawn:0},{grade:10,subject:'Arabic',outcomes:0,approved:0,drafts:0,withdrawn:0}]};
   if(p.endsWith('/language-lab/writer'))return{json:{on:true,limit_usd:5,spent_usd:.42,waiting:3,written:27,last_problem:{error:'Fixture problem.',at:'2026-12-26T00:00:00Z'}}};
   if(p.endsWith('/language-lab/outcomes'))return{json:{sub_strands:[{strand:source.strand,sub_strand:source.subStrand,outcomes:[source.outcome,'second fixture outcome'],ids:['o1','o2']}]}};
   if(p.endsWith('/decision')){row={...row,status:data.action==='APPROVE'?'APPROVED':'WITHDRAWN',review_note:data.note??null};return{json:row};}
   if(p.endsWith('/import'))return{json:{added:1,results:[{title:'One',added:true},{title:'Two',added:false,reason:'This learning outcome is not approved for the grade and subject.'}]}};
   if(p.endsWith('/language-lab/activities'))return{json:method==='GET'?[row]:row};if(p.includes('/language-lab/activities/'))return{json:row};return{json:{}};};
  const {ctx,page,errors}=await open({id:1,schoolId:1,role:'PLATFORM_ADMIN',name:'Sample admin'},handler);await page.goto(base+'/platform/language-lab');await page.getByText('None yet').waitFor();await page.getByText('Writing now: 3 in line').waitFor();await page.getByText('$0.42 of $5.00',{exact:false}).waitFor();await accessible(page,'admin');await fits(page,'admin');
  await page.locator('input[type=file]').setInputFiles({name:'pack.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({activities:[{title:'One'},{title:'Two'}]}))});await page.getByText('1 added and live, 1 left out.').waitFor();await page.getByText('This learning outcome is not approved',{exact:false}).waitFor();
  await page.locator('input[type=file]').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('nope')});await page.getByText('This is not a Language Lab file.').waitFor();
  await page.getByRole('button',{name:'Open Grade 10 French'}).click();await page.getByRole('button',{name:'View',exact:true}).click();await accessible(page,'admin view');await fits(page,'admin-view');assert.equal(await page.getByRole('checkbox').count(),0,'nothing to approve');
  await page.getByRole('button',{name:'Hide from learners'}).click();await page.getByText('is hidden from learners.',{exact:false}).waitFor();if(!await page.getByRole('button',{name:'Show to learners'}).isVisible())await page.getByRole('button',{name:'View',exact:true}).click();await page.getByRole('button',{name:'Show to learners'}).click();await page.getByText('is live again.',{exact:false}).waitFor();
  await page.getByRole('button',{name:'Edit'}).click();await page.getByText('Learners see your change as soon as you save it.',{exact:false}).waitFor();await page.waitForFunction(()=>document.querySelector('form select')?.value==='o1');await page.getByRole('button',{name:'Save and publish'}).click();await page.getByText('Saved. Learners can open it now.').waitFor();const put=calls.find(c=>c[0]==='PUT');assert.equal(put[2].version,1);assert.deepEqual(put[2].body,JSON.parse(JSON.stringify(body)));
  await page.getByRole('button',{name:'New activity'}).click();await page.getByRole('combobox',{name:'Learning outcome'}).selectOption('o2');await page.getByRole('textbox',{name:'Title',exact:true}).fill('New one');await page.getByRole('textbox',{name:'One choice on each line. Start the correct one with *'}).fill('a\n* b');await page.getByRole('button',{name:'Add a question'}).click();await fits(page,'admin-editor');await page.getByRole('button',{name:'Remove question 2'}).click();await page.getByRole('button',{name:'Save and publish'}).click();await page.getByText('Saved. Learners can open it now.').waitFor();const post=calls.find(c=>c[0]==='POST'&&c[1]==='/activities');assert.equal(post[2].outcomeId,'o2');assert.equal(post[2].body.items[0].answer,1);
  assert.deepEqual(errors,[]);await ctx.close();};
 const wanted=process.env.ONLY,runs={learner,states,teacher,admin};await Promise.all(Object.entries(runs).filter(([k])=>!wanted||wanted===k).map(([k,f])=>f().catch(e=>{throw Object.assign(e,{message:`[${k}] ${e.message}`});})));
 console.log('PASS: Language Lab menu beside the own lab, coverage messages, keyboard, saving, resume, lost connection, unsaved-work warning, two tabs, results, printing, no-voice device, youngest learners, teacher worksheets, and an administrator who approves nothing.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1)});
