import json,subprocess,os,numpy as np,soundfile as sf
from kokoro_onnx import Kokoro
R='/home/user/assignments-hub/frontend/';SR=24000
# (id, title, [(text, silence after)])
S=[("wonder","Ever wondered?",[
 ("Put two fingers on the inside of your wrist, and press gently. Can you feel a tap?",.6),
 ("Ever wondered what is tapping back at you?",.6),
 ("Did you know that your heart beats about one hundred thousand times every day, even while you sleep?",.8),
 ("Welcome to Assignment Hub. Today, we follow your blood, all the way around the body.",1.7)]),
("system","What the system is made of",[
 ("Your circulatory system has three main parts: the heart, the blood vessels, and the blood.",.5),
 ("It works like a delivery service. It brings oxygen and food to every part of your body, and takes waste away.",1.1)]),
("heart","Meet the heart",[
 ("This is the heart. It sits in your chest, between your lungs, behind the breastbone.",.5),
 ("It is about the size of your fist, and it is made of strong muscle.",.5),
 ("See the small vessels on its surface? They feed the heart muscle itself.",.5),
 ("So, what is inside? Let us open it up.",1.0)]),
("inside","Inside the heart",[
 ("Inside there are four spaces, called chambers. We are facing the person, so their left side is on your right.",.5),
 ("The two upper chambers are the atria, also called auricles. They receive blood coming into the heart.",.5),
 ("The two lower chambers are the ventricles. They pump blood out of the heart.",.5),
 ("Look at the walls. The left ventricle has the thickest wall, because it pumps blood to almost the whole body.",.5),
 ("These flaps are valves. They open to let blood through, then shut, so that it cannot flow back.",1.2)]),
("flow","Follow the blood",[
 ("Now, let us follow the blood. Blood with little oxygen is shown in blue, but your real blood is always red.",.5),
 ("It comes back from the body, into the right atrium. Then it moves down, into the right ventricle.",.5),
 ("The right ventricle pumps it out, through the pulmonary artery, to the lungs.",.5),
 ("In the lungs, blood picks up oxygen, and gives out carbon dioxide, which you breathe out.",.5),
 ("Now rich in oxygen, it returns to the left atrium, and moves down, into the left ventricle.",.5),
 ("Then the left ventricle pumps it out, through the aorta, to the rest of the body.",.5),
 ("So, in one full trip, blood passes through the heart twice. This is called double circulation.",1.2)]),
("vessels","Three kinds of blood vessels",[
 ("Blood travels in three kinds of vessels. Arteries carry blood away from the heart. Their walls are thick, because the blood is under high pressure.",.5),
 ("Veins carry blood back to the heart. Their walls are thinner, and many have valves, to stop blood flowing backwards.",.5),
 ("Capillaries are the smallest. Their walls are only one cell thick.",.5),
 ("Here, oxygen and food pass out to your cells. Carbon dioxide and other wastes pass in.",1.1)]),
("blood","What is in blood?",[
 ("And what is blood made of? A little more than half of it is a pale yellow liquid, called plasma. It carries food, and wastes.",.5),
 ("Red blood cells carry oxygen.",.5),
 ("White blood cells help to fight germs.",.5),
 ("And platelets help blood to clot, when you get a cut.",1.1)]),
("pulse","Measure your pulse",[
 ("Remember that tap on your wrist? Each time the heart pumps, a wave runs along your arteries. That is your pulse.",.5),
 ("Count the taps for thirty seconds, then multiply by two. That gives you the beats in one minute.",.5),
 ("Now jog on the spot, and count again. It goes up, because your muscles need more oxygen.",1.1)]),
("care","Look after your heart",[
 ("So how do you keep this system healthy? Be active every day. Eat fruits and vegetables, with less salt and fat. Drink enough clean water, and never smoke.",.5),
 ("Some people have high blood pressure, and it often has no signs. A simple check at a clinic can find it early.",1.1)]),
("end","Keep learning",[
 ("So next time you feel that tap on your wrist, remember. That is your heart, sending blood all around your body.",.7),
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
rng=np.random.default_rng(21);m=np.zeros(N+SR*8,'float32');f=lambda n:440*2**((n-69)/12)
def add(t,x,g):
    i=max(0,int(t*SR));j=min(len(m),i+len(x));m[i:j]+=x[:j-i]*g
def pluck(n,d=1.7):
    t=np.arange(int(d*SR))/SR;w=f(n);return ((np.sin(2*np.pi*w*t)+.28*np.sin(2*np.pi*w*2.0*t)*np.exp(-5*t)+.1*np.sin(2*np.pi*w*5.4*t)*np.exp(-22*t))*np.exp(-3.1*t)*np.minimum(1,t/.004)).astype('float32')
def pad(ns,d):
    t=np.arange(int((d+1.4)*SR))/SR;e=np.minimum(1,t/1.2)*np.minimum(1,np.maximum(0,(d+1.4-t))/1.4);return (sum(np.sin(2*np.pi*f(n)*(1+c)*t+n) for n in ns for c in(-.0012,.0012))/len(ns)/2*e).astype('float32')
beat=60/88;bar=beat*4;ch=[(50,[62,66,69,73]),(47,[59,62,66,69]),(43,[59,62,67,71]),(45,[57,61,64,69])];pat=[0,1,2,3,1,2,3,1];b=0
while b*bar<pos:
    r,c=ch[b%4];T=b*bar;add(T,pad(c,bar),.30);add(T,pad([r],bar),.22)
    for q,s in enumerate(pat):
        if b%2 and q in(3,6):continue
        add(T+q*beat/2+rng.normal(0,.006),pluck(c[s]+12),.16+.05*(q==0)+rng.uniform(-.02,.02))
    b+=1
for s in out[1:]:                       # a small rising run carries each change of scene
    for q,n in enumerate([74,78,81,86]): add(s['start']-.25+q*.13,pluck(n,1.4),.13)
m=m[:N];d=np.zeros(N,'float32')
for ms,g in((.23,.22),(.31,.16)):
    i=int(ms*SR);d[i:]+=m[:-i]*g
m+=d;m/=np.abs(m).max()
talk=np.zeros(N,'float32')
for p,a in parts: talk[int(max(0,p-.25)*SR):int((p*SR)+len(a))]=1
w=int(.55*SR);talk=np.convolve(talk[::60],np.ones(w//60)/(w//60),'same');talk=np.interp(np.arange(N),np.arange(len(talk))*60,talk)
g=.34*(1-talk)+.039*talk;t=np.arange(N)/SR;g*=np.minimum(1,t/.8)*np.clip((pos-t)/2.4,0,1)
sf.write('circ-voice.wav',voice,SR);mix=voice+m*g;sf.write('circ-mix.wav',mix/max(1,np.abs(mix).max()),SR)
print('music under voice, dB:',round(20*np.log10(np.sqrt(np.mean((m*g)[talk>.99]**2))/np.sqrt(np.mean(voice[talk>.99]**2))),1),'length',round(pos,1))
P=R+'public/lesson-audio/circulation.mp3';subprocess.run(['ffmpeg','-y','-loglevel','error','-i','circ-mix.wav','-af','loudnorm=I=-16:TP=-1.5:LRA=11','-ar','24000','-ac','1','-b:a','56k',P],check=True)
json.dump({"length":round(pos,2),"scenes":out},open('circ-lesson.json','w'),indent=1)
