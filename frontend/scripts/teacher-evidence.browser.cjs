const {chromium}=require('playwright'),assert=require('node:assert/strict');
const templates=require('../../backend/dist/src/teacher/evidence-templates').EVIDENCE_TEMPLATES;
const base=process.env.AUTH_UI_BASE_URL||'http://127.0.0.1:4197';
(async()=>{const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.AUTH_CHROMIUM_EXECUTABLE?{executablePath:process.env.AUTH_CHROMIUM_EXECUTABLE}:{})});try{
 const ctx=await browser.newContext({viewport:{width:1280,height:900}});let records=[],paid=false,stk=0;
 await ctx.addInitScript(()=>localStorage.setItem('assignments-hub-auth',JSON.stringify({state:{accessToken:'fixture',refreshToken:'fixture',accessTokenExpiresAt:Date.now()+3600000,user:{id:10,schoolId:2,name:'Teacher',role:'TEACHER',isIndependentTeacher:true}},version:0})));
 await ctx.route('**/api/v1/**',async route=>{const path=new URL(route.request().url()).pathname.replace('/api/v1',''),method=route.request().method(),body=route.request().postDataJSON();let data={};
  if(path==='/auth/me')data={id:10,schoolId:2,name:'Teacher',role:'TEACHER',isIndependentTeacher:true};
  else if(path==='/teacher/subscription/status')data={isActive:paid};
  else if(path==='/teacher/productivity/classes')data=[{id:'p',subject:'Biology',stream_id:'p',stream:{id:'p',school_id:2,grade:'Grade 10',name:'Personal plan'}}];
  else if(path==='/teacher/productivity/evidence/templates')data=templates;
  else if(path==='/teacher/timetable')data=null;
  else if(path==='/teacher/productivity/evidence'&&method==='GET')data=records.map(r=>({...r,document_json:{status:r.document_json.status}}));
  else if(path.startsWith('/teacher/productivity/evidence')&&method==='POST'){assert(!body.teacher_id&&!body.school_id);data={...body,id:'evidence-1',revision:0};records=[data];}
  else if(path==='/teacher/productivity/evidence/evidence-1'&&method==='GET')data=records[0];
  else if(path==='/teacher/productivity/evidence/evidence-1'&&method==='PATCH'){assert.equal(body.revision,records[0].revision);data={...records[0],...body,revision:records[0].revision+1};records=[data];}
  else if(path.endsWith('/evidence/evidence-1/pdf'))return route.fulfill(paid?{contentType:'application/pdf',body:Buffer.from('%PDF-1.4\nPrepared evidence')}:{status:403,json:{message:'Subscription required.'}});
  else if(path.includes('/initiate'))stk++;
  await route.fulfill({json:data});
 });
 const page=await ctx.newPage();await page.goto(base+'/teacher/productivity');
 const open=async()=>{await page.getByRole('button',{name:'Evidence records',exact:true}).click();await page.getByLabel('Record category',{exact:true}).selectOption('MEETINGS')};await open();
 assert.equal(await page.getByLabel('Record category',{exact:true}).locator('option').count(),18);
 await page.getByRole('button',{name:'Save draft',exact:true}).click();await page.getByRole('status').filter({hasText:'Draft saved.'}).waitFor();
 assert(await page.getByRole('button',{name:'Download PDF',exact:true}).isDisabled());assert.equal(records[0].document_json.status,'DRAFT');
 await page.getByLabel('Document title',{exact:true}).fill('Science department meeting');
 const values={date:'2026-03-04',meeting:'Science department',chair:'Chair',attendees:'Teacher A, Teacher B',agenda:'Review practical safety'};
 for(const f of templates.find(t=>t.kind==='MEETINGS').fields)await page.getByLabel(f.label,{exact:false}).fill(values[f.key]);
 await page.getByRole('button',{name:'Add entry',exact:true}).click();
 for(const [i,v] of ['Prepare checklist','Teacher A','2026-03-10','Agreed'].entries())await page.getByLabel(templates.find(t=>t.kind==='MEETINGS').columns[i]+' entry 1',{exact:true}).fill(v);
 await page.getByRole('checkbox').check();await page.getByRole('button',{name:'Prepare record',exact:true}).click();await page.getByRole('status').filter({hasText:'Record prepared.'}).waitFor();assert.equal(records[0].document_json.status,'PREPARED');
 await page.reload();await open();await page.getByRole('button',{name:/Science department meeting/}).click();await page.waitForFunction(()=>Array.from(document.querySelectorAll('label')).some(label=>label.textContent.includes('Meeting title / venue')&&label.querySelector('input')?.value==='Science department'));assert.equal(await page.getByLabel('Meeting title / venue',{exact:false}).inputValue(),'Science department');
 await page.getByRole('button',{name:'Download PDF',exact:true}).click();await page.getByRole('alert').filter({hasText:'Subscription required for downloads.'}).waitFor();
 paid=true;const download=page.waitForEvent('download');await page.getByRole('button',{name:'Download PDF',exact:true}).click();assert((await download).suggestedFilename().endsWith('.pdf'));
 for(const width of [390,320]){await page.setViewportSize({width,height:844});await page.waitForTimeout(400); const fits=await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1); if(!fits)console.error(await page.evaluate(()=>Array.from(document.querySelectorAll('main *')).map(e=>({tag:e.tagName,cls:e.className,text:e.textContent?.slice(0,70),right:e.getBoundingClientRect().right,width:e.getBoundingClientRect().width})).filter(e=>e.right>innerWidth+1).slice(-16))); assert(fits);}
 await page.getByLabel('Meeting title / venue',{exact:false}).fill('Edited meeting');assert(await page.getByRole('button',{name:'Download PDF',exact:true}).isDisabled());assert.equal(stk,0);
 console.log('PASS: 18 fillable categories, draft/prepared states, real table entries, save/reload, dirty export protection, subscription-only PDF, mobile layout and no automatic payment.');await ctx.close();
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
