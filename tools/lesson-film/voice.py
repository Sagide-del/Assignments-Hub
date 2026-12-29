import json,subprocess,os,numpy as np,soundfile as sf
from kokoro_onnx import Kokoro
R='/home/user/assignments-hub/frontend/';SR=24000
# (id, title, [(text, silence after)])
S=[("wonder","Ever wondered?",[
 ("Ever wondered what you are made of?",.7),
 ("Did you know that you started life as just one cell, smaller than a full stop?",.7),
 ("Today, you have trillions of them, working together to keep you alive.",.9),
 ("Welcome to Assignment Hub. Today, we go inside the cell.",1.7)]),
("cells","Living things are made of cells",[
 ("Let us start with something you know: a maize leaf. It looks smooth.",.4),
 ("But go closer, and you see tiny parts, packed side by side. These are cells.",.5),
 ("Your skin is made of cells too. And some living things, like the amoeba, have just one.",.5),
 ("Most cells are too small to see with your eyes alone. So how do we see them? With a light microscope.",1.1)]),
("slide","Make a slide of onion cells",[
 ("First, we need something to look at. Let us use an onion. Peel a very thin layer of skin from the inside of an onion scale.",.45),
 ("Put a drop of water on a glass slide, and lay the skin flat in it.",.45),
 ("Then add a drop of iodine solution. This stain makes parts of the cells easier to see.",.45),
 ("Now lower the cover slip slowly, one edge first. This keeps air bubbles out.",.45),
 ("Place the slide on the microscope, start with the lowest power, and look! Onion cells.",1.2)]),
("plant","Inside a plant cell",[
 ("So, what is inside? Let us open up a plant cell, this time from a green leaf.",.5),
 ("On the outside is the cell wall. It is firm. It supports the cell, and keeps its shape.",.5),
 ("Just inside the wall is the cell membrane. It controls what goes in and out. It is very thin, so it is hard to see.",.5),
 ("The cytoplasm fills the cell like jelly. Many of the cell's activities happen here.",.5),
 ("This round part is the nucleus. It controls the activities of the cell.",.5),
 ("The large vacuole holds cell sap, and helps to keep the cell firm.",.5),
 ("And these green parts are chloroplasts. They trap light, to make food.",1.2)]),
("animal","Inside an animal cell",[
 ("Now, what about your own cells? This one is like the cells inside your cheek.",.45),
 ("It also has a cell membrane around the outside.",.45),
 ("Inside are the cytoplasm and the nucleus. They do the same jobs as in a plant cell.",.45),
 ("But there is no cell wall, so its shape is less regular.",.45),
 ("And there are no chloroplasts, so it cannot make its own food. If it has vacuoles, they are small.",1.1)]),
("compare","Compare the two cells",[
 ("So, let us put them side by side. What is the same, and what is different?",.5),
 ("Both have a cell membrane, cytoplasm, and a nucleus.",.5),
 ("But only the plant cell has a cell wall, and one large vacuole.",.5),
 ("Chloroplasts are found only in the green parts of plants. Our onion cells had none, because the bulb does not make food from light.",1.1)]),
("magnify","Work out the magnification",[
 ("Remember the microscope? How much bigger does it make cells look? It has two lenses, so we multiply their numbers.",.45),
 ("The eyepiece lens says times ten. The objective lens also says times ten.",.45),
 ("Ten times ten is one hundred. So the cells look one hundred times bigger.",.5),
 ("Now turn to the times forty objective. Ten times forty is four hundred.",.5),
 ("You see fewer cells, but each one looks bigger. The real cells have not changed size.",1.1)]),
("matter","Why cells matter",[
 ("So why do cells matter? Because each kind has its own job. Root hair cells take in water from the soil.",.4),
 ("Red blood cells carry oxygen around your body.",.4),
 ("Leaf cells make food, using light.",.4),
 ("Together, cells keep plants, animals, and you, alive.",1.1)]),
("end","Keep learning",[
 ("So next time you look at a leaf, or at your own hand, remember. You are looking at millions of cells.",.7),
 ("Now try the questions, and keep learning with Assignment Hub.",3.2)])]
k=Kokoro('k.onnx','voices.bin');LEAD=.75;pos=1.3;parts=[];out=[]
for sid,title,lines in S:
    scene=0 if not out else round(pos-LEAD,2);L=[]
    for text,gap in lines:
        a,_=k.create(text,voice='bf_emma',speed=.95,lang='en-gb');nz=np.where(np.abs(a)>.008)[0];a=a[max(0,nz[0]-300):nz[-1]+1800].astype('float32')
        L.append({"start":round(pos,2),"text":text});parts.append((pos,a));pos+=len(a)/SR+gap
    out.append({"id":sid,"title":title,"start":scene,"lines":L})
N=int(pos*SR);voice=np.zeros(N,'float32')
for p,a in parts:
    i=int(p*SR);voice[i:i+len(a)]+=a[:N-i]
voice*=.9/np.abs(voice).max()
# Music made here from plain waves: a soft pad with a thumb-piano tune.
rng=np.random.default_rng(8);m=np.zeros(N+SR*8,'float32');f=lambda n:440*2**((n-69)/12)
def add(t,x,g):
    i=max(0,int(t*SR));j=min(len(m),i+len(x));m[i:j]+=x[:j-i]*g
def pluck(n,d=1.7):
    t=np.arange(int(d*SR))/SR;w=f(n);return ((np.sin(2*np.pi*w*t)+.28*np.sin(2*np.pi*w*2.0*t)*np.exp(-5*t)+.1*np.sin(2*np.pi*w*5.4*t)*np.exp(-22*t))*np.exp(-3.1*t)*np.minimum(1,t/.004)).astype('float32')
def pad(ns,d):
    t=np.arange(int((d+1.4)*SR))/SR;e=np.minimum(1,t/1.2)*np.minimum(1,np.maximum(0,(d+1.4-t))/1.4);return (sum(np.sin(2*np.pi*f(n)*(1+c)*t+n) for n in ns for c in(-.0012,.0012))/len(ns)/2*e).astype('float32')
beat=60/84;bar=beat*4;ch=[(48,[60,64,67,71]),(45,[57,60,64,67]),(53,[57,60,65,69]),(43,[59,62,67,69])];pat=[0,2,1,3,2,1,3,2];b=0
while b*bar<pos:
    r,c=ch[b%4];T=b*bar;add(T,pad(c,bar),.30);add(T,pad([r],bar),.22)
    for q,s in enumerate(pat):
        if b%2 and q in(3,6):continue
        add(T+q*beat/2+rng.normal(0,.006),pluck(c[s]+12),.16+.05*(q==0)+rng.uniform(-.02,.02))
    b+=1
for s in out[1:]:                       # a small rising run carries each change of scene
    for q,n in enumerate([72,76,79,84]): add(s['start']-.25+q*.13,pluck(n,1.4),.13)
m=m[:N];d=np.zeros(N,'float32')
for ms,g in((.23,.22),(.31,.16)):
    i=int(ms*SR);d[i:]+=m[:-i]*g
m+=d;m/=np.abs(m).max()
talk=np.zeros(N,'float32')
for p,a in parts: talk[int(max(0,p-.25)*SR):int((p*SR)+len(a))]=1
w=int(.55*SR);talk=np.convolve(talk[::60],np.ones(w//60)/(w//60),'same');talk=np.interp(np.arange(N),np.arange(len(talk))*60,talk)
g=.34*(1-talk)+.039*talk;t=np.arange(N)/SR;g*=np.minimum(1,t/.8)*np.clip((pos-t)/2.4,0,1)
sf.write('cell-voice.wav',voice,SR);mix=voice+m*g;sf.write('cell-mix.wav',mix/max(1,np.abs(mix).max()),SR)
print('music under voice, dB:',round(20*np.log10(np.sqrt(np.mean((m*g)[talk>.99]**2))/np.sqrt(np.mean(voice[talk>.99]**2))),1),'length',round(pos,1))
P=R+'public/lesson-audio/';subprocess.run(['ffmpeg','-y','-loglevel','error','-i','cell-mix.wav','-af','loudnorm=I=-16:TP=-1.5:LRA=11','-ar','24000','-ac','1','-b:a','56k',P+'the-cell.mp3'],check=True)
for i in range(1,8):
    q=P+f'the-cell/{i}.mp3'
    if os.path.exists(q):os.remove(q)
json.dump({"audio":"/lesson-audio/the-cell.mp3","length":round(pos,2),"scenes":out},open(R+'src/features/student/animated-lessons/cell-lesson.json','w'),indent=1)
