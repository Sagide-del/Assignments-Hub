// node shoot.cjs test t1,t2..   |  node shoot.cjs film from to worker
const {chromium}=require('playwright'),fs=require('fs');const D=__dirname,EPI=process.env.EP;
(async()=>{const J=JSON.parse(fs.readFileSync('/tmp/claude-0/s/840284116895/scratchpad/voice/ox-'+EPI+'-lesson.json'));
const A={};for(const f of fs.readdirSync(D).sort().reverse().filter(f=>/^gtrack-.*json$/.test(f)))A[f.slice(7,-5)]=JSON.parse(fs.readFileSync(D+'/'+f));
const N={};for(const d of fs.readdirSync(D+'/'+(process.env.SEQ||'oseq')))N[d]=fs.readdirSync(D+'/'+(process.env.SEQ||'oseq')+'/'+d).length;
if(process.argv[2]==='test')for(const k of 'pod heap duo pair first seg'.split(' '))N[k]??=100;
const b=await chromium.launch({args:['--allow-file-access-from-files']}),p=await b.newPage({viewport:{width:1280,height:720}});
p.on('console',m=>m.type()==='error'&&!/ERR_FILE/.test(m.text())&&console.log('SAY',m.text()));p.on('pageerror',e=>console.log('ERR',e.message));p.on('requestfailed',r=>console.log('MISS',r.url().slice(-50),r.failure()?.errorText));
await p.addInitScript(x=>{Object.assign(window,x)},{LESSON:J,EPI,ANCH:A,COUNT:N,SEQ:'../'+(process.env.SEQ||'oseq')+'/'});await p.goto('file://'+D+'/film/oc.html');await p.evaluate(()=>window.ready);
const [,,m,x,y]=process.argv;
if(m==='test'){let i=0;for(const t of x.split(',').map(Number)){await p.evaluate(t=>window.draw(t),t);await p.screenshot({path:`${D}/tmp/ox-${EPI}-${String(i++).padStart(2,'0')}.jpg`,type:'jpeg',quality:85})}}
else for(let f=+x;f<+y;f++){const o=`${D}/film/of-${EPI}/${String(f).padStart(5,'0')}.jpg`;if(fs.existsSync(o))continue;await p.evaluate(t=>window.draw(t),f/25);await p.screenshot({path:o+'.tmp',type:'jpeg',quality:94});fs.renameSync(o+'.tmp',o)}
await b.close()})()
