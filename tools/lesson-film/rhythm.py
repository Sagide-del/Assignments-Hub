"""Voice, drum and music for the Grade 10 rhythm lesson. Everything sits on one beat of 0.8 s, which is 24 film frames."""
import json,subprocess,sys,numpy as np,soundfile as sf
from kokoro_onnx import Kokoro
SR=48000;BEAT=.8
SAY=[("ta-fa-te-fe","tah-fah-teh-feh"),("ta-te-ti","tah-teh-tee"),("ta-fa, te","tah-fah, teh"),("ta, te-fe","tah, teh-feh"),("ta-te","tah-teh"),("taa","tah")]
# A string is a sentence. A list is the drum: one entry for each beat.
# 1 crotchet, 2 two quavers, 4 four semiquavers, q quaver+two semiquavers, s two semiquavers+quaver, 3 triplet, m minim (then -), . silent beat for the learner
S=[("wonder","Ever wondered?",[["1","4","2","4"],
  "Ever wondered why a good drum rhythm makes you want to move?",
  "Did you know that a drummer can play twice as many notes, while the beat stays exactly the same?",
  "Welcome to Assignment Hub. Today, we look inside one beat."]),
("beat","Feel the beat",[
  "First, find the beat. It is the steady pulse that you step to.",["1","1","1","1"],
  "In two four, three four, and four four time, each beat is worth one crotchet. Its rhythm name is taa.",
  "This is simple time. Simple time means that each beat divides into two equal parts.",
  "Two quavers fill one beat. Say, ta-te.",["2","2","2","2"]]),
("semi","The semiquaver",[
  "Now divide each quaver into two. One beat holds four equal notes. These are semiquavers.",
  "Say, ta-fa-te-fe.",["4","4","4","4"],
  "Look closely. A quaver has one tail. A semiquaver has two. When we join them, the tails become beams.",
  "Four semiquavers last as long as one crotchet. The notes are quicker, but the beat does not change. Listen.",["1","1","4","4"]]),
("mix","Mix them in one beat",[
  "You can mix them too. One quaver, then two semiquavers. Say, ta, te-fe.",["q","q","q","q"],
  "Or turn it round. Two semiquavers, then one quaver. Say, ta-fa, te.",["s","s","s","s"]]),
("triplet","The triplet",[
  "But what if you want three equal notes in one beat? Simple time divides the beat in two, not in three.",
  "So we use a triplet. A triplet is three equal notes, played in the time of two of the same kind. We mark it with a small three.",
  "Say, ta-te-ti.",["3","3","3","3"],
  "Hear the difference. Two quavers, then a triplet.",["2","2","3","3"]]),
("listen","Which one is it?",[
  "Now test your ear. Which pattern is the drum playing?",["s","s","s","s"],
  "It was two semiquavers, then one quaver. Ta-fa, te."]),
("group","Group notes into beats",[
  "When you write rhythms, help the reader to see the beat. Join the semiquavers that belong to one beat. Then start a new beam for the next beat.",
  "In three eight time, the beat is a quaver. So each beat holds two semiquavers, and a full bar holds six."]),
("make","Make your own four bars",[
  "Now make your own rhythm. Choose two four time, and draw four bars. Every bar must add up to two beats.",
  "Start with an idea. Repeat it, change it a little, and end on a longer note.",
  "Here is ours, with semiquavers.",["2","4","2","4","2","1","m","-"],
  "And here is one with triplets.",["1","3","1","3","2","1","m","-"]]),
("turn","Your turn",[
  "Your turn. Listen first. Then keep stepping, and clap it back.",["1","4","2","1",".",".",".","."],["2","3","1","1",".",".",".","."],
  "Record your four bars, and play them to a friend. Ask what they liked, and what they would change."]),
("end","Keep learning",[
  "So next time a drum makes you move, find the beat, and listen for what is inside it.",
  "Now try the questions, and keep learning with Assignment Hub."])]
HIT={"1":[0],"2":[0,.5],"4":[0,.25,.5,.75],"q":[0,.5,.75],"s":[0,.25,.5],"3":[0,1/3,2/3],"m":[0],"-":[],".":[]}
k=Kokoro('k.onnx','voices.bin');pos=0.;parts=[];out=[];demos=[]
def up(a):
    n=len(a);F=np.fft.rfft(a);return np.fft.irfft(np.r_[F,np.zeros(n+1-len(F))],2*n).astype('float32')*2
for sid,title,items in S:
    scene=0 if not out else round(pos-.7,2);L=[]
    for j,it in enumerate(items):
        if isinstance(it,list):
            b=int(np.ceil(pos/BEAT-.12)) if pos else 0            # the drum always enters on the beat of the music
            demos.append({"start":round(b*BEAT,3),"beats":it,"scene":sid});pos=(b+len(it))*BEAT+(.25 if sid!='turn' or j>1 else 0);continue
        t=it
        for a,c in SAY: t=t.replace(a,c).replace(a.capitalize(),c.capitalize())
        a,_=k.create(t,voice='bf_emma',speed=.95,lang='en-gb');nz=np.where(np.abs(a)>.008)[0];a=up(a[max(0,nz[0]-300):nz[-1]+1800].astype('float32'))
        L.append({"start":round(pos,2),"text":it});parts.append((pos,a));pos+=len(a)/SR+(.35 if j+1<len(items) and isinstance(items[j+1],list) else .5)
    pos+=.75;out.append({"id":sid,"title":title,"start":scene,"lines":L})
pos=np.ceil((pos+2.6)/BEAT)*BEAT;N=int(pos*SR);voice=np.zeros(N+SR,'float32')
for p,a in parts: i=int(p*SR);voice[i:i+len(a)]+=a
voice=voice[:N]*.9/np.abs(voice).max();rng=np.random.default_rng(4);f=lambda n:440*2**((n-69)/12);T=lambda d:np.arange(int(d*SR))/SR
def put(x,t,s,g):
    i=max(0,int(round(t*SR)));j=min(len(x),i+len(s));x[i:j]+=s[:j-i]*g
# --- the drum: a stretched skin has overtones that are not in tune with each other, over a deep wooden body
def drum(w,d,snap,glide=.35):
    t=T(d*3.2);ph=lambda r:2*np.pi*w*r*(t+glide*.03*(1-np.exp(-t/.03)));y=0
    for r,a,q in((1,1,1),(1.594,.55,.6),(2.136,.32,.45),(2.296,.25,.4),(2.653,.2,.33),(2.918,.14,.3),(3.5,.1,.25)): y=y+a*np.sin(ph(r)+r)*np.exp(-t/(d*q))
    n=rng.normal(0,1,len(t));n=n-np.r_[0,n[:-1]]*.55;y=y+snap*n*np.exp(-t/.006)+.35*np.sin(2*np.pi*w*.5*t)*np.exp(-t/(d*.8))
    return np.tanh(1.3*y*np.minimum(1,t/.0008))
LOW=[drum(92,.30,.45) for _ in range(3)];HI=[drum(168,.15,.75,.2) for _ in range(4)]
step=lambda:(np.sin(2*np.pi*62*T(.25))*np.exp(-T(.25)/.05)*.8+np.convolve(rng.normal(0,1,int(.25*SR)),np.ones(30)/30,'same')*np.exp(-T(.25)/.03))
shake=lambda d=.05:(lambda n:(n-np.r_[0,n[:-1]])*np.minimum(1,T(.14)/.012)*np.exp(-T(.14)/d))(rng.normal(0,1,int(.14*SR)))
at=lambda s,i:next(x for x in out if x["id"]==s)["lines"][i]["start"]
up_=lambda t:int(np.ceil(t/BEAT));G=[(4,"44444"),(9,"222"),(12,"44444"[:max(1,up_(at("wonder",2))-12)]),(up_(at("group",1)+3.4),"222"),(up_(at("turn",1)-.3),"14211421"),(up_(at("end",0)-.4),"4"*(up_(at("end",1)-.3)-up_(at("end",0)-.4)))]
soft=[{"start":round(b*BEAT,3),"beats":list(p),"soft":1} for b,p in G]      # the drum also plays quietly under the voice whenever it is on screen
d=np.zeros(N+SR*4,'float32')
for D in demos+soft:
    for b,c in enumerate(D["beats"]):
        t=D["start"]+b*BEAT;v=.2 if D.get('soft') else 1;put(d,t,step(),.34*v)
        for h in HIT[c]: put(d,t+h*BEAT,(LOW if h==0 else HI)[rng.integers(3)],v*(.95 if h==0 else .62)*rng.uniform(.94,1.04))
ir=rng.normal(0,1,int(.55*SR))*np.exp(-T(.55)/.11);ir=np.convolve(ir,np.ones(6)/6,'same');ir/=np.sqrt((ir**2).sum())
M=len(d)+len(ir);wet=np.fft.irfft(np.fft.rfft(d,M)*np.fft.rfft(ir,M),M)[:len(d)];d=(d+.2*wet)[:N];d/=np.abs(d).max()
# --- music: a thumb piano, a soft pad and a light shaker, all on the same beat as the drum
m=np.zeros(N+SR*8,'float32')
def pluck(n,D=1.5): t=T(D);w=f(n);return (np.sin(2*np.pi*w*t)+.28*np.sin(4*np.pi*w*t)*np.exp(-5*t)+.12*np.sin(2*np.pi*w*5.4*t)*np.exp(-22*t))*np.exp(-3.3*t)*np.minimum(1,t/.004)
def pad(ns,D): t=T(D+1.4);e=np.minimum(1,t/1.2)*np.minimum(1,np.maximum(0,(D+1.4-t))/1.4);return sum(np.sin(2*np.pi*f(n)*(1+c)*t+n) for n in ns for c in(-.0012,.0012))/len(ns)/2*e
ch=[(43,[59,62,67,71]),(48,[60,64,67,72]),(45,[57,60,64,69]),(50,[57,62,66,69])];tune=[0,None,2,3,1,None,3,2];b=0
while b*4*BEAT<pos:
    r,c=ch[b%4];t=b*4*BEAT;put(m,t,pad(c,4*BEAT),.26);put(m,t,pad([r],4*BEAT),.24)
    for q,s in enumerate(tune):
        if s is not None: put(m,t+q*BEAT/2,pluck(c[s]+12),.17+.05*(q==0))
        put(m,t+q*BEAT/2,shake(),.018 if q%2 else .010)
    b+=1
for s in out[1:]:
    for q,n in enumerate([67,71,74,79]): put(m,s["start"]-.2+q*.1,pluck(n+12,1.2),.09)
m=m[:N];m/=np.abs(m).max()
talk=np.zeros(N,'float32');play=np.zeros(N,'float32')
for p,a in parts: talk[int(max(0,p-.25)*SR):int(p*SR)+len(a)]=1
for D in demos: play[max(0,int((D["start"]-.2)*SR)):int((D["start"]+len(D["beats"])*BEAT)*SR)]=1
def smooth(x,w=.45): w=int(w*SR)//120;y=np.convolve(x[::120],np.ones(w)/w,'same');return np.interp(np.arange(N),np.arange(len(y))*120,y)
talk=smooth(talk);play=smooth(play,.25);g=.34*(1-talk)+.04*talk;g=g*(1-play)+.03*play;t=np.arange(N)/SR;g*=np.clip((pos-t)/2.6,0,1)
mix=voice+m*g+d*.42;peak=np.abs(mix).max();mix=mix/max(1,peak)*.98
rms=lambda x,w:np.sqrt(np.mean(x[w>.99]**2));print('music under voice dB',round(20*np.log10(rms(m*g,talk)/rms(voice,talk)),1),'drum vs voice dB',round(20*np.log10(rms(d*.42,play)/rms(voice,talk)),1),'length',pos,'peak',round(float(peak),2))
sf.write('rh-mix.wav',mix,SR);sf.write('rh-voice.wav',voice,SR);json.dump({"length":round(pos,2),"scenes":out,"demos":demos,"soft":soft},open('rh-lesson.json','w'),indent=1)
for s in out: print(s["start"],s["title"])
print([(D["start"],''.join(D["beats"])) for D in demos])
print(soft)
R='/home/user/assignments-hub/frontend/public/lesson-audio/rhythm.mp3'
subprocess.run(['ffmpeg','-y','-loglevel','error','-i','rh-mix.wav','-af','loudnorm=I=-16:TP=-1.5:LRA=11','-ar','24000','-ac','1','-b:a','56k',R],check=True)
