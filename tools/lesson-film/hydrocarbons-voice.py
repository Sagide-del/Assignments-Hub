import json,subprocess,os,numpy as np,soundfile as sf
from kokoro_onnx import Kokoro
R='/home/user/assignments-hub/frontend/';SR=24000
import sys;TALL=sys.argv[1]=='tall'
S=[("wonder","Ever wondered?",[
 ("Ever wondered what cooking gas, a candle, and a plastic basin have in common?",.6),
 ("Did you know that all three are made mainly from just two elements? Carbon, and hydrogen.",.7),
 ("Welcome to Assignment Hub. Today we begin organic chemistry, with the hydrocarbons.",1.7)]),
("carbon","Carbon makes four bonds",[
 ("This is a carbon atom. In these molecules, it always makes four bonds. Hydrogen makes only one.",.5),
 ("Join one carbon to four hydrogens, and you get methane, the simplest hydrocarbon.",.6),
 ("Carbon atoms can also join to each other, and form long chains. A compound made of carbon and hydrogen only is called a hydrocarbon.",1.1)]),
("alkanes","Family 1: Alkanes",[
 ("Family one, the alkanes. Every bond between the carbon atoms is a single bond.",.5),
 ("Each carbon holds as many hydrogen atoms as it can. So we say that alkanes are saturated.",.5),
 ("Methane, ethane, propane, butane. Each one has one more carbon, and two more hydrogens, than the one before. A family like this is called a homologous series.",.6),
 ("The general formula is C n, H two n plus two. So, with five carbons: two times five, plus two, is twelve. C five, H twelve. That is pentane.",1.1)]),
("alkenes","Family 2: Alkenes",[
 ("Family two, the alkenes. Imagine taking two hydrogen atoms away from ethane. The carbons now share a double bond. This is ethene.",.5),
 ("There is room to add more atoms, so alkenes are unsaturated. With one double bond, the general formula is C n, H two n.",1.1)]),
("alkynes","Family 3: Alkynes",[
 ("Family three, the alkynes. Take away two more hydrogens, and the carbons share a triple bond. This is ethyne, the gas used in welding.",.5),
 ("Alkynes are also unsaturated. With one triple bond, the general formula is C n, H two n minus two.",1.1)]),
("naming","Name any hydrocarbon",[
 ("To name a hydrocarbon, ask two questions. How many carbons? And which family?",.5),
 ("The count gives the first part. Meth is one, eth is two, prop is three, bute is four. The family gives the ending: ane, ene, or yne.",.5),
 ("Three carbons, and one double bond? Prop, ene. Propene.",.6),
 ("From four carbons, the double bond can sit in different places, so we add a number. This is but-1-ene. And this is but-2-ene.",.5),
 ("They have the same molecular formula, but different structures. So they are isomers.",1.1)]),
("test","The bromine water test",[
 ("How can you tell the families apart in the laboratory? Bubble each gas through bromine water, which is orange.",.5),
 ("With an alkane, the orange colour stays. With an alkene, or an alkyne, it turns colourless.",.6),
 ("Here is why. The double bond opens, and a bromine atom joins each carbon. This is called an addition reaction.",.6),
 ("Be careful in the exam. Write colourless, not clear. Orange bromine water is already clear, because you can see through it.",1.1)]),
("graph","Read the graph",[
 ("Now, read this graph. Along the bottom is the number of carbon atoms in an alkane. Up the side is the boiling point.",.6),
 ("As the chain gets longer, the boiling point rises. Longer molecules attract each other more strongly, so more heat is needed to separate them.",.6),
 ("This line is room temperature, twenty five degrees. The first four alkanes boil below it, so they are gases. From five carbons to ten, they are liquids.",1.6)]),
("check","True or false?",[
 ("True or false? Butane turns bromine water colourless. You have five seconds.",6.0),
 ("False. Butane is an alkane. It is saturated, so there is no double bond to open. The orange colour stays.",1.1)]),
("end","Remember",[
 ("So remember. Alkanes, single bonds. Alkenes, a double bond. Alkynes, a triple bond. Only the unsaturated families turn bromine water colourless.",.7),
 ("Now try the questions, and keep learning with Assignment Hub.",3.2)])]
if TALL: S=[("hook","Hook",[("Alkane, alkene, alkyne. Can you tell them apart?",.35)]),
("alkane","Alkanes",[("Alkanes have single bonds only. The formula is C n, H two n plus two.",.3)]),
("alkene","Alkenes",[("Take away two hydrogens, and a double bond forms. That is an alkene. C n, H two n.",.3)]),
("alkyne","Alkynes",[("Take away two more, and you get a triple bond. That is an alkyne. C n, H two n minus two.",.35)]),
("name","The name",[("The first part of the name counts the carbons. The ending tells you the family.",.35)]),
("test","Bromine water",[("Now, the bromine water test. With an alkane, it stays orange. With an alkene or an alkyne, it turns colourless.",.3)]),
("why","Why?",[("Why? The double bond opens, and bromine joins on.",.35)]),
("graph","One graph",[("And on the graph, longer chains boil at higher temperatures.",.4)]),
("check","True or false?",[("True or false? Butane turns bromine water colourless. Five seconds!",5.7),("False! Butane is an alkane, so it stays orange. Did you get it right?",.3)]),
("end","End",[("For more, visit Assignment Hub.",1.6)])]
# the voice reads some chemical names badly, so their sounds are written here
FIX=[('pɹəpˈiːn','pɹˈəʊpiːn'),('bɹˈəʊmaɪn','bɹˈəʊmiːn'),('ˈɛθaɪn','ˈiːθaɪn'),('bˌʌt wˈɒnˈiːn','bjˈuːt wˈɒn ˈiːn'),('bˌʌt tˈuːˈiːn','bjˈuːt tˈuː ˈiːn'),('ɔːɹ ˈʌn','ɔːɹ ˈaɪn')]
NAME='chem-tall' if TALL else 'chem'
k=Kokoro('k.onnx','voices.bin');ph=lambda t:__import__('functools').reduce(lambda s,x:s.replace(*x),FIX,k.tokenizer.phonemize(t,'en-gb'));LEAD=.35 if TALL else .75;pos=.35 if TALL else 1.3;parts=[];out=[]
for sid,title,lines in S:
    scene=0 if not out else round(pos-LEAD,2);L=[]
    for text,gap in lines:
        a,_=k.create(ph(text),is_phonemes=True,voice='bf_emma',speed=1.06 if TALL else .95,lang='en-gb');nz=np.where(np.abs(a)>.008)[0];a=a[max(0,nz[0]-300):nz[-1]+1800].astype('float32')
        L.append({"start":round(pos,2),"text":text});parts.append((pos,a));pos+=len(a)/SR+gap
    out.append({"id":sid,"title":title,"start":scene,"lines":L})
N=int(pos*SR);voice=np.zeros(N,'float32')
for p,a in parts:
    i=int(p*SR);voice[i:i+len(a)]+=a[:N-i]
voice*=.9/np.abs(voice).max()
# Music made here from plain waves: a soft pad with a thumb-piano tune.
rng=np.random.default_rng(57);m=np.zeros(N+SR*8,'float32');f=lambda n:440*2**((n-69)/12)
def add(t,x,g):
    i=max(0,int(t*SR));j=min(len(m),i+len(x));m[i:j]+=x[:j-i]*g
def pluck(n,d=1.7):
    t=np.arange(int(d*SR))/SR;w=f(n);return ((np.sin(2*np.pi*w*t)+.28*np.sin(2*np.pi*w*2.0*t)*np.exp(-5*t)+.1*np.sin(2*np.pi*w*5.4*t)*np.exp(-22*t))*np.exp(-3.1*t)*np.minimum(1,t/.004)).astype('float32')
def pad(ns,d):
    t=np.arange(int((d+1.4)*SR))/SR;e=np.minimum(1,t/1.2)*np.minimum(1,np.maximum(0,(d+1.4-t))/1.4);return (sum(np.sin(2*np.pi*f(n)*(1+c)*t+n) for n in ns for c in(-.0012,.0012))/len(ns)/2*e).astype('float32')
beat=60/(92 if TALL else 84);bar=beat*4;ch=[(50,[62,66,69,74]),(47,[62,66,71,74]),(43,[59,62,67,71]),(45,[61,64,69,73])];pat=[0,1,2,3,1,2,3,1];b=0
while b*bar<pos:
    r,c=ch[b%4];T=b*bar;add(T,pad(c,bar),.30);add(T,pad([r],bar),.22)
    for q,s in enumerate(pat):
        if b%2 and q in(3,6):continue
        add(T+q*beat/2+rng.normal(0,.006),pluck(c[s]+12),.16+.05*(q==0)+rng.uniform(-.02,.02))
    b+=1
for s in out[1:]:                       # a small rising run carries each change of scene
    for q,n in enumerate([74,78,81,86]): add(s['start']-.25+q*.13,pluck(n,1.4),.13)
# five soft ticks while the learner thinks, then a bell
c=out[-2]['lines'];t0=c[1]['start']-5.0-(.35 if TALL else .55);tick=np.zeros(N,'float32')
def put(t,x,g):
    i=int(t*SR);tick[i:i+len(x)]+=x[:N-i]*g
for q in range(5):
    tt=np.arange(int(.09*SR))/SR;put(t0+q,(np.sin(2*np.pi*(1250 if q<4 else 1650)*tt)*np.exp(-55*tt)).astype('float32'),.30)
put(t0+5,pluck(86,1.6),.20);put(t0+5.09,pluck(90,1.6),.16);voice=voice+tick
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
P=R+'public/lesson-audio/hydrocarbons.mp3' if not TALL else '/tmp/claude-0/s/840284116895/scratchpad/voice/chem-tall.mp3';subprocess.run(['ffmpeg','-y','-loglevel','error','-i',NAME+'-mix.wav','-af','loudnorm=I=-16:TP=-1.5:LRA=11','-ar','24000','-ac','1','-b:a','56k',P],check=True)
json.dump({"length":round(pos,2),"count":round(t0,2),"scenes":out},open(NAME+'-lesson.json','w'),indent=1)
