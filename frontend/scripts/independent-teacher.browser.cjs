const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.AUTH_CHROMIUM_EXECUTABLE?{executablePath:process.env.AUTH_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox']});
 try{
  const page=await browser.newPage();let registered=0,paid=0;
  const user={id:77,schoolId:90,role:'TEACHER',name:'Personal Teacher',email:'personal@example.test',isIndependentTeacher:true,isIndependentTrial:false};
  await page.route('**/api/v1/**',async route=>{
   const path=new URL(route.request().url()).pathname.replace('/api/v1','');let data={};
   if(/payment|initiate/.test(path))paid++;
   if(path==='/auth/teacher/subjects')data=[{grade:7,subject:'Integrated Science'},{grade:10,subject:'Biology'}];
   else if(path==='/auth/teacher/register'){registered++;const b=route.request().postDataJSON();assert.equal(b.teaching_subjects[0].subject,'Biology');assert.equal(b.schoolId,undefined);data={email:user.email};}
   else if(path==='/auth/login')data={accessToken:'test-session',refreshToken:'test-refresh',expiresIn:900,user};
   else if(path==='/auth/me')data=user;
   else if(path==='/teacher/subscription/status')data={isActive:false};
   else if(path==='/teacher/productivity/classes')data=[{id:'personal-1',subject:'Biology',stream_id:'personal-1',stream:{id:'personal-1',school_id:90,grade:'Grade 10',name:'Personal plan'}}];
   else if(path==='/teacher/timetable')data=null;
   else if(path.includes('/teacher/'))data=[];
   await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data)});
  });
  const base=process.env.AUTH_UI_BASE_URL||'http://127.0.0.1:4197';
  for(const width of [390,1280]){
   await page.setViewportSize({width,height:850});await page.goto(base+'/register?account=teacher');
   await page.getByRole('heading',{name:'Create your teacher account'}).waitFor();
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  await page.getByRole('button',{name:'Or create an account with email and password',exact:true}).click();
  await page.getByLabel('Full name',{exact:true}).fill(user.name);
  await page.getByLabel('Email address',{exact:true}).fill(user.email);
  await page.getByLabel('Phone number').fill('0712345678');
  await page.getByLabel('Grade 1',{exact:true}).selectOption('10');
  await page.getByLabel('Subject 1',{exact:true}).selectOption('Biology');
  await page.getByLabel('Password',{exact:true}).fill('Personal-password-123!');
  await page.getByLabel('Confirm password',{exact:true}).fill('Personal-password-123!');
  await page.getByRole('button',{name:'Create teacher account',exact:true}).click();
  await page.waitForURL('**/teacher/productivity');
  await page.getByRole('heading',{name:'Teacher workspace',exact:true}).waitFor();
  assert.equal(registered,1);assert.equal(paid,0);
  assert.equal(await page.getByRole('button',{name:'Conduct',exact:true}).count(),0);
  assert.equal(await page.getByRole('link',{name:'SBA scorebook',exact:true}).count(),0);
  await page.getByRole('button',{name:'Biology · Grade 10 Personal plan',exact:true}).waitFor();
  assert(await page.getByText('Biology · Grade 10 Personal plan',{exact:false}).count()>0);
  await page.goto(base+'/teacher');await page.waitForURL('**/teacher/productivity');
  assert.equal(paid,0);
  console.log('PASS: independent teacher signup, curriculum choices, mobile/desktop layout, private workspace, school-route redirect and no automatic payment.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
