import json,subprocess,os,numpy as np,soundfile as sf
from kokoro_onnx import Kokoro
R='/home/user/assignments-hub/frontend/';SR=24000
import sys;TALL=sys.argv[1]=='tall'
import re;from genetics_scripts import E;EP=sys.argv[2];S=E[EP]['tall' if TALL else 'full']
say=lambda t:re.sub(r"\bA\b(?!\w)(?= (?:and|or|with|is|pairs|as|recessive|,)|(?= child. Five)|(?= child. You)|(?= father)(?<=group A)|[,.:?]|$| [IBGTCU]\b)",'zay',re.sub(r'\[([^|\]]*)\|[^\]]*\]',r'\1',t));show=lambda t:re.sub(r'\[[^|\]]*\|([^\]]*)\]',r'\1',t)
# the voice reads some chemical names badly, so their sounds are written here
FIX=[('ɹˈɛsəs','ɹˈiːsəs'),('zˈeɪ','ˈeɪ'),('zeɪ','ˈeɪ'),('pɹəpˈiːn','pɹˈəʊpiːn'),('bɹˈəʊmaɪn','bɹˈəʊmiːn'),('ˈɛθaɪn','ˈiːθaɪn'),('bˌʌt wˈɒnˈiːn','bjˈuːt wˈɒn ˈiːn'),('bˌʌt tˈuːˈiːn','bjˈuːt tˈuː ˈiːn'),('ɔːɹ ˈʌn','ɔːɹ ˈaɪn')]
NAME='gx-'+EP+('-tall' if TALL else '')
k=Kokoro('k.onnx','voices.bin');ph=lambda t:__import__('functools').reduce(lambda s,x:s.replace(*x),FIX,k.tokenizer.phonemize(t,'en-gb'));LEAD=.35 if TALL else .75;pos=.35 if TALL else 1.3;parts=[];out=[]
for sid,title,lines in S:
    scene=0 if not out else round(pos-LEAD,2);L=[]
    for text,gap in lines:
        a,_=k.create(ph(say(text)),is_phonemes=True,voice='bf_emma',speed=1.06 if TALL else .95,lang='en-gb');nz=np.where(np.abs(a)>.008)[0];a=a[max(0,nz[0]-300):nz[-1]+1800].astype('float32')
        L.append({"start":round(pos,2),"text":show(text)});parts.append((pos,a));pos+=len(a)/SR+gap
    out.append({"id":sid,"title":title,"start":scene,"lines":L})
N=int(pos*SR);voice=np.zeros(N,'float32')
for p,a in parts:
    i=int(p*SR);voice[i:i+len(a)]+=a[:N-i]
voice*=.9/np.abs(voice).max()
# Music made here from plain waves: a soft pad with a thumb-piano tune.
rng=np.random.default_rng(sum(map(ord,EP)));m=np.zeros(N+SR*8,'float32');f=lambda n:440*2**((n-69)/12)
def add(t,x,g):
    i=max(0,int(t*SR));j=min(len(m),i+len(x));m[i:j]+=x[:j-i]*g
def pluck(n,d=1.7):
    t=np.arange(int(d*SR))/SR;w=f(n);return ((np.sin(2*np.pi*w*t)+.28*np.sin(2*np.pi*w*2.0*t)*np.exp(-5*t)+.1*np.sin(2*np.pi*w*5.4*t)*np.exp(-22*t))*np.exp(-3.1*t)*np.minimum(1,t/.004)).astype('float32')
def pad(ns,d):
    t=np.arange(int((d+1.4)*SR))/SR;e=np.minimum(1,t/1.2)*np.minimum(1,np.maximum(0,(d+1.4-t))/1.4);return (sum(np.sin(2*np.pi*f(n)*(1+c)*t+n) for n in ns for c in(-.0012,.0012))/len(ns)/2*e).astype('float32')
beat=60/(92 if TALL else 84);bar=beat*4;ch=[(43,[59,62,67,71]),(40,[59,64,67,71]),(48,[60,64,67,72]),(50,[62,66,69,74])];pat=[0,1,2,3,1,2,3,1];b=0
while b*bar<pos:
    r,c=ch[b%4];T=b*bar;add(T,pad(c,bar),.30);add(T,pad([r],bar),.22)
    for q,s in enumerate(pat):
        if b%2 and q in(3,6):continue
        add(T+q*beat/2+rng.normal(0,.006),pluck(c[s]+12),.16+.05*(q==0)+rng.uniform(-.02,.02))
    b+=1
for s in out[1:]:                       # a small rising run carries each change of scene
    for q,n in enumerate([74,79,83,86]): add(s['start']-.25+q*.13,pluck(n,1.4),.13)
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
P=NAME+'.mp3';subprocess.run(['ffmpeg','-y','-loglevel','error','-i',NAME+'-mix.wav','-af','loudnorm=I=-16:TP=-1.5:LRA=11','-ar','24000','-ac','1','-b:a','56k',P],check=True)
json.dump({"length":round(pos,2),"count":round(t0,2),"scenes":out},open(NAME+'-lesson.json','w'),indent=1)
