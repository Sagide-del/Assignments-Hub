const {chromium}=require('playwright'),assert=require('node:assert/strict');
const base=process.env.AUTH_UI_BASE_URL||'http://127.0.0.1:4197';
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.AUTH_CHROMIUM_EXECUTABLE?{executablePath:process.env.AUTH_CHROMIUM_EXECUTABLE}:{})});
 try{
  for(const restore of [false,true]){
   const ctx=await browser.newContext({viewport:{width:390,height:844}});
   await ctx.addInitScript(()=>localStorage.setItem('assignments-hub-auth',JSON.stringify({state:{accessToken:'fixture',refreshToken:'fixture',accessTokenExpiresAt:Date.now()+3600000,user:{id:77,schoolId:90,role:'TEACHER',name:'Teacher',isIndependentTeacher:true}},version:0})));
   const id='eaf37372-651b-4cb7-8668-ad479c9c9fa2';let stk=0,checks=0,active=false;
   await ctx.route('**/api/v1/**',async route=>{
    const path=new URL(route.request().url()).pathname.replace('/api/v1','');let data={};
    if(path==='/auth/me')data={id:77,schoolId:90,role:'TEACHER',name:'Teacher',isIndependentTeacher:true};
    else if(path==='/teacher/subscription/initiate'){stk++;data={paymentId:id};}
    else if(path==='/teacher/subscription/payment/'+id){checks++;active=restore||checks>=2;data={paymentId:id,status:active?'SUCCESS':'PENDING',amount:199};}
    else if(path==='/teacher/subscription/status')data={isActive:active,...(active?{expiresAt:'2027-01-01T00:00:00Z'}:{}),...(restore?{payment:{id,paymentId:id,status:active?'SUCCESS':'PENDING',amount:199}}:{})};
    await route.fulfill({json:data});
   });
   const page=await ctx.newPage();await page.clock.install();
   await page.goto(base+'/teacher/subscribe');
   await page.getByRole('heading',{name:'Keep your teaching file ready.',exact:true}).waitFor();
   if(!restore){await page.getByLabel('Payer’s M-Pesa number').fill('0712345678');await page.getByRole('button',{name:'Send M-Pesa prompt · KES 199',exact:true}).click();}
   await page.getByText('Reference: '+id,{exact:true}).waitFor();
   if(restore){await page.reload();await page.getByText('Reference: '+id,{exact:true}).waitFor();assert.equal(stk,0);}
   await page.clock.fastForward(7500);
   await page.getByText('Downloads active',{exact:true}).waitFor();
   await page.getByRole('link',{name:'Continue to downloads',exact:true}).waitFor();
   assert.equal(stk,restore?0:1);
   assert(await page.getByRole('button',{name:'Send M-Pesa prompt · KES 199',exact:true}).isDisabled());
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await ctx.close();
  }
  console.log('PASS: paymentId-only responses keep polling, pending references survive reload, confirmed payment unlocks downloads and recovery sends no duplicate STK.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
