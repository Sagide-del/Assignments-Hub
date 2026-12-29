// node shoot.cjs test t1,t2..   |  node shoot.cjs film from to worker
const {chromium}=require('playwright'),fs=require('fs');const D=__dirname;
(async()=>{const J=JSON.parse(fs.readFileSync('/home/user/assignments-hub/frontend/src/features/student/animated-lessons/cell-lesson.json'));
const A={};for(const f of fs.readdirSync(D+'/out').filter(f=>f.endsWith('.json')))A[f.slice(0,-5)]=JSON.parse(fs.readFileSync(D+'/out/'+f));
const N={};for(const d of fs.readdirSync(D+'/seq'))N[d]=fs.readdirSync(D+'/seq/'+d).length;
const b=await chromium.launch({args:['--allow-file-access-from-files']}),p=await b.newPage({viewport:{width:1280,height:720}});
p.on('pageerror',e=>console.log('ERR',e.message));p.on('requestfailed',r=>console.log('MISS',r.url().slice(-50),r.failure()?.errorText));
await p.addInitScript(x=>{Object.assign(window,x)},{LESSON:J,ANCH:A,COUNT:N});await p.goto('file://'+D+'/film/film.html');await p.evaluate(()=>window.ready);
const [,,m,x,y]=process.argv;
if(m==='test'){let i=0;for(const t of x.split(',').map(Number)){await p.evaluate(t=>window.draw(t),t);await p.screenshot({path:`${D}/tmp/t${String(i++).padStart(2,'0')}.jpg`,type:'jpeg',quality:85})}}
else for(let f=+x;f<+y;f++){const o=`${D}/film/f/${String(f).padStart(5,'0')}.jpg`;if(fs.existsSync(o))continue;await p.evaluate(t=>window.draw(t),f/30);await p.screenshot({path:o+'.tmp',type:'jpeg',quality:94});fs.renameSync(o+'.tmp',o)}
await b.close()})()
