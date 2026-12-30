import json,subprocess,os,numpy as np,soundfile as sf
from kokoro_onnx import Kokoro
R='/home/user/assignments-hub/frontend/';SR=24000
import sys;TALL=sys.argv[1]=='tall'
CHECK=("True or false? Progesterone causes ovulation. You have five seconds.",6.0)
# (id, title, [(text, silence after)])
S=[("wonder","Ever wondered?",[
 ("Ever wondered how the body knows when to start a period, and when to release an egg?",.6),
 ("Did you know that four chemical messengers run the whole cycle? They are called hormones, and they travel in the blood.",.7),
 ("Welcome back to Assignment Hub. This is part two of the menstrual cycle: the hormones.",1.7)]),
("meet","Meet the four hormones",[
 ("This is the brain, cut down the middle. Hanging below it is the pituitary gland, about the size of a pea.",.5),
 ("The pituitary makes two of our hormones. FSH, follicle stimulating hormone, and LH, luteinising hormone.",.5),
 ("The ovaries make the other two: oestrogen, and progesterone.",.5),
 ("So remember it this way. The pituitary's two hormones act on the ovary. The ovary's two hormones act on the lining of the uterus, and they also report back to the brain.",1.1)]),
("menses","Stage 1: Menstruation",[
 ("Stage one, menstruation. Oestrogen and progesterone are both low. Without them, the thick lining breaks down, and the period begins.",.5),
 ("Low levels also free the pituitary to release more FSH.",1.0)]),
("follicular","Stage 2: Follicular phase",[
 ("Stage two, the follicular phase. FSH reaches the ovary, and a follicle begins to grow. A follicle is the small sac that holds an egg.",.5),
 ("The growing follicle makes oestrogen. Oestrogen repairs the lining, and makes it thick again.",.5),
 ("Oestrogen also tells the pituitary to make less FSH. So, usually, only one follicle becomes fully ripe.",.5),
 ("Be careful here. The follicular phase is counted from day one, so it overlaps with menstruation.",1.0)]),
("ovulation","Stage 3: Ovulation",[
 ("Stage three, ovulation. When oestrogen has been very high for about two days, it does the opposite. It makes the pituitary release a sudden surge of LH.",.5),
 ("About a day and a half after the surge begins, the ripe follicle bursts, and the egg is released. In our example, that is near day fourteen.",1.1)]),
("luteal","Stage 4: Luteal phase",[
 ("Stage four, the luteal phase. LH turns the empty follicle into a yellow body, called the corpus luteum.",.5),
 ("The corpus luteum makes progesterone, and some oestrogen. Progesterone keeps the lining thick, and ready for a fertilised egg.",.5),
 ("Together, they hold back FSH and LH. So no new egg ripens.",1.1)]),
("no","If the egg is not fertilised",[
 ("What happens next depends on the egg. If it is not fertilised, the corpus luteum breaks down after about two weeks.",.5),
 ("Progesterone and oestrogen fall. The lining breaks down, and that is day one again.",1.0)]),
("yes","If the egg is fertilised",[
 ("If the egg is fertilised, the tiny embryo settles in the lining, and makes a new hormone, called hCG.",.5),
 ("hCG keeps the corpus luteum working. So progesterone stays high, the lining stays, and periods stop. Later, the placenta takes over.",1.1)]),
("graph","Read the graph",[
 ("Now put it all on one graph. The top shows the four hormones. The bottom shows the thickness of the lining.",.6),
 ("Start with LH. It has one tall, narrow peak, just before ovulation. FSH has a smaller peak at the same time.",.6),
 ("Next, oestrogen. It peaks just before LH. Then it rises again, but lower, in the luteal phase.",.6),
 ("Then, progesterone. It stays low until after ovulation, and it is highest near day twenty one.",.6),
 ("Now look down. As oestrogen rises, the lining grows. When oestrogen and progesterone fall, the lining breaks down.",1.6)]),
("check","True or false?",[
 CHECK,
 ("False. A surge of LH causes ovulation. Progesterone rises after ovulation, and keeps the lining thick.",1.1)]),
("end","Remember",[
 ("So remember. FSH ripens the follicle. Oestrogen rebuilds the lining. LH releases the egg. Progesterone keeps the lining.",.7),
 ("Now try the questions, and keep learning with Assignment Hub.",3.2)])]
if TALL: S=[("hook","Hook",[("Four hormones run the menstrual cycle. Can you name them?",.35)]),
("menses","Menstruation",[("Stage one, menstruation. Oestrogen and progesterone are low, so the lining breaks down.",.3)]),
("follicular","Follicular phase",[("Stage two, the follicular phase. FSH ripens a follicle. The follicle makes oestrogen, which rebuilds the lining.",.3)]),
("ovulation","Ovulation",[("Stage three, ovulation. A surge of LH releases the egg.",.3)]),
("luteal","Luteal phase",[("Stage four, the luteal phase. The corpus luteum makes progesterone, which keeps the lining thick.",.35)]),
("no","Not fertilised",[("Egg not fertilised? Both hormones fall, and a new period begins.",.3)]),
("yes","Fertilised",[("Fertilised? hCG keeps progesterone high, and periods stop.",.35)]),
("graph","One graph",[("On the graph, LH peaks just before ovulation. Progesterone peaks after it.",.4)]),
("check","True or false?",[("True or false? Progesterone causes ovulation. Five seconds!",5.7),("False! LH does. Did you get it right?",.3)]),
("end","End",[("For more, visit Assignment Hub.",1.6)])]
SAY=[('oviducts','ohvi-ducts'),('FSH','F S H'),('hCG','H C G'),('LH','L H')]
def say(t):
    for x,y in SAY: t=t.replace(x,y)
    return t
NAME='horm-tall' if TALL else 'horm'
k=Kokoro('k.onnx','voices.bin');LEAD=.35 if TALL else .75;pos=.35 if TALL else 1.3;parts=[];out=[]
for sid,title,lines in S:
    scene=0 if not out else round(pos-LEAD,2);L=[]
    for text,gap in lines:
        a,_=k.create(say(text),voice='bf_emma',speed=1.06 if TALL else .95,lang='en-gb');nz=np.where(np.abs(a)>.008)[0];a=a[max(0,nz[0]-300):nz[-1]+1800].astype('float32')
        L.append({"start":round(pos,2),"text":text});parts.append((pos,a));pos+=len(a)/SR+gap
    out.append({"id":sid,"title":title,"start":scene,"lines":L})
N=int(pos*SR);voice=np.zeros(N,'float32')
for p,a in parts:
    i=int(p*SR);voice[i:i+len(a)]+=a[:N-i]
voice*=.9/np.abs(voice).max()
# Music made here from plain waves: a soft pad with a thumb-piano tune.
rng=np.random.default_rng(41);m=np.zeros(N+SR*8,'float32');f=lambda n:440*2**((n-69)/12)
def add(t,x,g):
    i=max(0,int(t*SR));j=min(len(m),i+len(x));m[i:j]+=x[:j-i]*g
def pluck(n,d=1.7):
    t=np.arange(int(d*SR))/SR;w=f(n);return ((np.sin(2*np.pi*w*t)+.28*np.sin(2*np.pi*w*2.0*t)*np.exp(-5*t)+.1*np.sin(2*np.pi*w*5.4*t)*np.exp(-22*t))*np.exp(-3.1*t)*np.minimum(1,t/.004)).astype('float32')
def pad(ns,d):
    t=np.arange(int((d+1.4)*SR))/SR;e=np.minimum(1,t/1.2)*np.minimum(1,np.maximum(0,(d+1.4-t))/1.4);return (sum(np.sin(2*np.pi*f(n)*(1+c)*t+n) for n in ns for c in(-.0012,.0012))/len(ns)/2*e).astype('float32')
beat=60/(92 if TALL else 84);bar=beat*4;ch=[(45,[64,69,72,76]),(41,[60,65,69,72]),(48,[60,64,67,72]),(43,[59,62,67,71])];pat=[0,1,2,3,1,2,3,1];b=0
while b*bar<pos:
    r,c=ch[b%4];T=b*bar;add(T,pad(c,bar),.30);add(T,pad([r],bar),.22)
    for q,s in enumerate(pat):
        if b%2 and q in(3,6):continue
        add(T+q*beat/2+rng.normal(0,.006),pluck(c[s]+12),.16+.05*(q==0)+rng.uniform(-.02,.02))
    b+=1
for s in out[1:]:                       # a small rising run carries each change of scene
    for q,n in enumerate([76,79,84,88]): add(s['start']-.25+q*.13,pluck(n,1.4),.13)
# five soft ticks while the learner thinks, then a bell
c=out[-2]['lines'];t0=c[1]['start']-5.0-(.35 if TALL else .55);tick=np.zeros(N,'float32')
def put(t,x,g):
    i=int(t*SR);tick[i:i+len(x)]+=x[:N-i]*g
for q in range(5):
    tt=np.arange(int(.09*SR))/SR;put(t0+q,(np.sin(2*np.pi*(1250 if q<4 else 1650)*tt)*np.exp(-55*tt)).astype('float32'),.30)
put(t0+5,pluck(84,1.6),.20);put(t0+5.09,pluck(88,1.6),.16);voice=voice+tick
m=m[:N];d=np.zeros(N,'float32')
for ms,g in((.23,.22),(.31,.16)):
    i=int(ms*SR);d[i:]+=m[:-i]*g
m+=d;m/=np.abs(m).max()
talk=np.zeros(N,'float32')
for p,a in parts: talk[int(max(0,p-.25)*SR):int((p*SR)+len(a))]=1
w=int(.55*SR);talk=np.convolve(talk[::60],np.ones(w//60)/(w//60),'same');talk=np.interp(np.arange(N),np.arange(len(talk))*60,talk)
g=.34*(1-talk)+.039*talk;t=np.arange(N)/SR;g*=np.minimum(1,t/.8)*np.clip((pos-t)/2.4,0,1)
sf.write(NAME+'-voice.wav',voice,SR);mix=voice+m*g;sf.write(NAME+'-mix.wav',mix/max(1,np.abs(mix).max()),SR)
print('music under voice, dB:',round(20*np.log10(np.sqrt(np.mean((m*g)[talk>.99]**2))/np.sqrt(np.mean(voice[talk>.99]**2))),1),'length',round(pos,1))
P=R+'public/lesson-audio/cycle-hormones.mp3' if not TALL else '/tmp/claude-0/s/840284116895/scratchpad/voice/horm-tall.mp3';subprocess.run(['ffmpeg','-y','-loglevel','error','-i',NAME+'-mix.wav','-af','loudnorm=I=-16:TP=-1.5:LRA=11','-ar','24000','-ac','1','-b:a','56k',P],check=True)
json.dump({"length":round(pos,2),"count":round(t0,2),"scenes":out},open(NAME+'-lesson.json','w'),indent=1)
