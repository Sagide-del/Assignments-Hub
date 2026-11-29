const {chromium}=require('playwright'),assert=require('node:assert/strict');
const templates=require('../../backend/dist/src/teacher/evidence-templates').EVIDENCE_TEMPLATES;
const base=process.env.AUTH_UI_BASE_URL||'http://127.0.0.1:4197';
(async()=>{const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.AUTH_CHROMIUM_EXECUTABLE?{executablePath:process.env.AUTH_CHROMIUM_EXECUTABLE}:{})});try{
 const ctx=await browser.newContext({viewport:{width:1280,height:900}});let schedule=null,writes=0,last=null,fail=true;
 const pair={id:'p',subject:'Biology',stream_id:'p',stream:{id:'p',grade:'Grade 10',name:'Personal plan',school_id:2}};
 await ctx.addInitScript(()=>localStorage.setItem('assignments-hub-auth',JSON.stringify({state:{accessToken:'fixture',refreshToken:'fixture',accessTokenExpiresAt:Date.now()+3600000,user:{id:10,schoolId:2,name:'Teacher',role:'TEACHER',isIndependentTeacher:true}},version:0})));
 await ctx.route('**/api/v1/**',async route=>{const path=new URL(route.request().url()).pathname.replace('/api/v1',''),body=route.request().postDataJSON();let value={};
  if(path==='/auth/me')value={id:10,schoolId:2,name:'Teacher',role:'TEACHER',isIndependentTeacher:true};
  else if(path==='/teacher/productivity/classes')value=[pair];
  else if(path==='/teacher/subscription/status')value={isActive:false};
  else if(path==='/teacher/timetable'){if(route.request().method()==='POST'){writes++;last=body;if(fail){fail=false;return route.fulfill({status:503,json:{message:'Internal server error'}})}assert.equal(body.revision,schedule?.revision??null);schedule={id:'timetable',...body,revision:schedule?schedule.revision+1:0};}value=schedule;}
  else if(path==='/teacher/productivity/evidence/templates')value=templates;
  else if(path==='/teacher/productivity/evidence'||path==='/teacher/sow')value=[];
  await route.fulfill({json:value});
 });
 const page=await ctx.newPage();page.on('dialog',d=>d.accept());
 await page.goto(base+'/teacher/productivity');await page.getByRole('heading',{name:'My timetable',exact:true}).waitFor();
 await page.getByRole('button',{name:'Save',exact:true}).click();await page.getByRole('alert').filter({hasText:'HTTP 503'}).waitFor();assert.equal(writes,1);
 await page.reload();await page.getByRole('button',{name:'Restore draft',exact:true}).click();await page.getByRole('button',{name:'Save',exact:true}).click();await page.getByText('All changes saved',{exact:true}).waitFor();assert.equal(writes,2);assert.equal(last.timetable_json.periods.length,7);assert.deepEqual(last.timetable_json.slots,[]);
 await page.reload();await page.getByLabel('Monday period 1 class',{exact:true}).selectOption('p');await page.getByText('All changes saved',{exact:true}).waitFor();assert.equal(last.revision,0);
 const before=writes;await page.getByRole('button',{name:'Edit lesson times',exact:true}).click();await page.getByLabel('Period 1 end',{exact:true}).fill('09:00');await page.getByRole('button',{name:'Apply lesson times',exact:true}).click();await page.getByRole('alert').filter({hasText:'Period 2 overlaps'}).waitFor();assert.equal(writes,before);
 await page.getByLabel('Period 2 start',{exact:true}).fill('09:00');await page.getByRole('button',{name:'Apply lesson times',exact:true}).click();await page.getByText('All changes saved',{exact:true}).waitFor();assert.equal(schedule.timetable_json.periods[0].end_time,'09:00');
 for(const width of [390,320]){await page.setViewportSize({width,height:844});await page.getByLabel('Workspace tool',{exact:true}).waitFor();await page.waitForTimeout(400);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.getByLabel('Workspace tool',{exact:true}).selectOption('aids');await page.getByRole('heading',{name:'Teaching aids',exact:true}).waitFor();await page.getByText(/design\/use record, not a ready-made resource library/).waitFor();assert.equal(await page.getByLabel('Record category',{exact:true}).locator('option').count(),1);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.getByLabel('Workspace tool',{exact:true}).selectOption('timetable');await page.getByRole('heading',{name:'My timetable',exact:true}).waitFor();}
 console.log('PASS: default save, recoverable server error, reload/draft recovery, serialized saves, atomic lesson-time edits, phone tool navigation and visible teaching-aid records.');await ctx.close();
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
