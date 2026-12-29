// node shoot.cjs test t1,t2..   |  node shoot.cjs film from to worker
const {chromium}=require('playwright'),fs=require('fs');const D=__dirname;
(async()=>{const J=JSON.parse(fs.readFileSync('/tmp/claude-0/s/840284116895/scratchpad/voice/rh-lesson.json'));
const A={};for(const f of fs.readdirSync(D).filter(f=>/^ctrack-.*json$/.test(f)))A[f.slice(7,-5)]=JSON.parse(fs.readFileSync(D+'/'+f));A.flowleft=A.flowright;
const N={};for(const d of fs.readdirSync(D+'/mseq'))N[d]=fs.readdirSync(D+'/mseq/'+d).filter(f=>f.endsWith('.jpg')).length;
if(process.argv[2]==='test')for(const k of 'steps low xlow split12 split24 split13 tails bq bs bq0 bs0 xd2 xd3 xd4 xds d3 ds road1 road2 road38 turna turnb xturna xturnb phone macro b2233'.split(' '))N[k]??=96;
const b=await chromium.launch({args:['--allow-file-access-from-files']}),p=await b.newPage({viewport:{width:1280,height:720}});
p.on('pageerror',e=>console.log('ERR',e.message));if(process.argv[2]!=='test')p.on('requestfailed',r=>console.log('MISS',r.url().slice(-50),r.failure()?.errorText));
await p.addInitScript(x=>{Object.assign(window,x)},{LESSON:J,ANCH:A,TRACK:JSON.parse(fs.readFileSync(D+"/mtrack.json")),COUNT:N,COR:[420,300]});await p.goto('file://'+D+'/film/rhythm.html');await p.evaluate(()=>window.ready);
const [,,m,x,y]=process.argv;
if(m==='test'){let i=0;for(const t of x.split(',').map(Number)){await p.evaluate(t=>window.draw(t),t);await p.screenshot({path:`${D}/tmp/r${String(i++).padStart(2,'0')}.jpg`,type:'jpeg',quality:85})}}
else for(let f=+x;f<+y;f++){const o=`${D}/film/fm/${String(f).padStart(5,'0')}.jpg`;if(fs.existsSync(o))continue;await p.evaluate(t=>window.draw(t),f/30);await p.screenshot({path:o+'.tmp',type:'jpeg',quality:94});fs.renameSync(o+'.tmp',o)}
await b.close()})()
