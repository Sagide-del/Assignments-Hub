import json,subprocess,os,numpy as np,soundfile as sf
from kokoro_onnx import Kokoro
R='/home/user/assignments-hub/frontend/';SR=24000
# (id, title, [(text, silence after)])
S=[("wonder","Ever wondered?",[
 ("Ever wondered why periods come, and why they come again?",.6),
 ("Did you know that a human egg cell is smaller than the full stop at the end of a sentence? Yet it is one of the largest cells in the human body.",.7),
 ("Welcome to Assignment Hub. Today, we follow the menstrual cycle, step by step.",1.7)]),
("everyone","For everyone",[
 ("This lesson is for everyone, girls and boys. Periods are a healthy part of growing up. They are not an illness, and they are nothing to be ashamed of.",1.0)]),
("organs","Where it happens",[
 ("The cycle happens inside the body, low in the belly. Here are the organs, seen from the front.",.5),
 ("These two are the ovaries. They store the eggs.",.5),
 ("These are the fallopian tubes, also called oviducts. They lead to the uterus, or womb.",.5),
 ("We have opened the uterus, so that you can see its lining. The lining is the part that changes most during the cycle.",.5),
 ("Below it is the cervix, the narrow neck of the uterus. It opens into the vagina, which leads out of the body.",1.1)]),
("days","Counting the days",[
 ("The cycle is counted in days. Day one is the first day of bleeding.",.5),
 ("We will use twenty eight days as our example. But a cycle can be shorter or longer. For teenagers, twenty one to forty five days is common.",1.1)]),
("menses","Stage 1: Menstruation",[
 ("Stage one is menstruation, the period. The thick lining is no longer needed, so it breaks down.",.5),
 ("It leaves the body through the vagina, as blood and tissue. This usually takes two to seven days.",1.0)]),
("build","Stage 2: The lining grows again",[
 ("In stage two, the lining grows again. It becomes thick and soft, with many tiny blood vessels.",.5),
 ("At the same time, in one of the ovaries, an egg is getting ready.",1.0)]),
("release","Stage 3: Ovulation",[
 ("Stage three is ovulation. The ovary lets go of an egg, and the tube sweeps it in.",.5),
 ("In our example, this is around day fourteen. But the day can change from cycle to cycle, so nobody can be sure of it just by counting.",1.1)]),
("wait","Stage 4: The lining waits",[
 ("In stage four, the egg moves slowly along the tube. The lining stays thick and ready.",.5),
 ("If the egg is not fertilised, it breaks down. The lining is not needed, so it breaks down too. A new period begins, and that is day one again.",.5),
 ("If an egg is fertilised, and settles in the lining, a pregnancy begins, and periods stop until after the birth.",1.2)]),
("challenges","Common challenges",[
 ("Some people have challenges with their periods. Many feel cramps, low in the belly. Warmth, rest, and gentle exercise can help.",.5),
 ("Periods can also be irregular. In the first few years, they may come early, or late. That is common.",.5),
 ("Very heavy bleeding, or bleeding between periods, is different. It needs a check at a clinic.",1.1)]),
("plan","Make a plan",[
 ("So, make a plan. First, mark the first day of each period on a calendar.",.5),
 ("Next, keep a small kit ready: clean pads, spare underwear, and soap. Change the pad every four to six hours, and wash your hands before and after.",.5),
 ("Tell an adult you trust, and go to a clinic, if the pain keeps you from school, if a period lasts more than seven days, or if periods stop for three months.",.5),
 ("And if a friend is on her period, be kind. Never tease. Help her find a pad, or a teacher she trusts.",1.1)]),
("end","Keep learning",[
 ("So, next time you hear the word period, remember. It is the body clearing an old lining, and starting again.",.7),
 ("Now try the questions, and keep learning with Assignment Hub.",3.2)])]
k=Kokoro('k.onnx','voices.bin');LEAD=.75;pos=1.3;parts=[];out=[]
for sid,title,lines in S:
    scene=0 if not out else round(pos-LEAD,2);L=[]
    for text,gap in lines:
        a,_=k.create(text.replace('oviducts','ohvi-ducts'),voice='bf_emma',speed=.95,lang='en-gb');nz=np.where(np.abs(a)>.008)[0];a=a[max(0,nz[0]-300):nz[-1]+1800].astype('float32')
        L.append({"start":round(pos,2),"text":text});parts.append((pos,a));pos+=len(a)/SR+gap
    out.append({"id":sid,"title":title,"start":scene,"lines":L})
N=int(pos*SR);voice=np.zeros(N,'float32')
for p,a in parts:
    i=int(p*SR);voice[i:i+len(a)]+=a[:N-i]
voice*=.9/np.abs(voice).max()
# Music made here from plain waves: a soft pad with a thumb-piano tune.
rng=np.random.default_rng(33);m=np.zeros(N+SR*8,'float32');f=lambda n:440*2**((n-69)/12)
def add(t,x,g):
    i=max(0,int(t*SR));j=min(len(m),i+len(x));m[i:j]+=x[:j-i]*g
def pluck(n,d=1.7):
    t=np.arange(int(d*SR))/SR;w=f(n);return ((np.sin(2*np.pi*w*t)+.28*np.sin(2*np.pi*w*2.0*t)*np.exp(-5*t)+.1*np.sin(2*np.pi*w*5.4*t)*np.exp(-22*t))*np.exp(-3.1*t)*np.minimum(1,t/.004)).astype('float32')
def pad(ns,d):
    t=np.arange(int((d+1.4)*SR))/SR;e=np.minimum(1,t/1.2)*np.minimum(1,np.maximum(0,(d+1.4-t))/1.4);return (sum(np.sin(2*np.pi*f(n)*(1+c)*t+n) for n in ns for c in(-.0012,.0012))/len(ns)/2*e).astype('float32')
beat=60/80;bar=beat*4;ch=[(53,[65,69,72,76]),(50,[62,65,69,72]),(46,[58,62,65,69]),(48,[60,64,67,72])];pat=[0,1,2,3,1,2,3,1];b=0
while b*bar<pos:
    r,c=ch[b%4];T=b*bar;add(T,pad(c,bar),.30);add(T,pad([r],bar),.22)
    for q,s in enumerate(pat):
        if b%2 and q in(3,6):continue
        add(T+q*beat/2+rng.normal(0,.006),pluck(c[s]+12),.16+.05*(q==0)+rng.uniform(-.02,.02))
    b+=1
for s in out[1:]:                       # a small rising run carries each change of scene
    for q,n in enumerate([77,81,84,89]): add(s['start']-.25+q*.13,pluck(n,1.4),.13)
m=m[:N];d=np.zeros(N,'float32')
for ms,g in((.23,.22),(.31,.16)):
    i=int(ms*SR);d[i:]+=m[:-i]*g
m+=d;m/=np.abs(m).max()
talk=np.zeros(N,'float32')
for p,a in parts: talk[int(max(0,p-.25)*SR):int((p*SR)+len(a))]=1
w=int(.55*SR);talk=np.convolve(talk[::60],np.ones(w//60)/(w//60),'same');talk=np.interp(np.arange(N),np.arange(len(talk))*60,talk)
g=.34*(1-talk)+.039*talk;t=np.arange(N)/SR;g*=np.minimum(1,t/.8)*np.clip((pos-t)/2.4,0,1)
sf.write('mens-voice.wav',voice,SR);mix=voice+m*g;sf.write('mens-mix.wav',mix/max(1,np.abs(mix).max()),SR)
print('music under voice, dB:',round(20*np.log10(np.sqrt(np.mean((m*g)[talk>.99]**2))/np.sqrt(np.mean(voice[talk>.99]**2))),1),'length',round(pos,1))
P=R+'public/lesson-audio/menstrual-cycle.mp3';subprocess.run(['ffmpeg','-y','-loglevel','error','-i','mens-mix.wav','-af','loudnorm=I=-16:TP=-1.5:LRA=11','-ar','24000','-ac','1','-b:a','56k',P],check=True)
json.dump({"length":round(pos,2),"scenes":out},open('mens-lesson.json','w'),indent=1)
