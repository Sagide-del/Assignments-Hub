import json,re,sys
e=sys.argv[1]; L=json.load(open(f'../voice/ox-{e}-lesson.json')); h=open('film/cap.ass').read().split('Dialogue')[0]; R=[l for s in L['scenes'] for l in s['lines']]; f=lambda t:'%d:%02d:%05.2f'%(t//3600,t%3600//60,t%60)
S=int(re.search(r'Style: C,[^,]*,(\d+)',h).group(1)); U=dict(zip('₀₁₂₃₄₅₆₇₈₉ₙ₊','0123456789n+')); up=lambda t:re.sub('[₀-₉ₙ₊]+',lambda m:'{\\fs%d}'%round(S*.68)+''.join(U[c] for c in m.group())+'{\\fs%d}'%S,t)
def split(l,x):
    x=min(x,l['start']+max(3,len(l['text'])/11)); w=l['text']; q=[p.strip() for p in w.replace('? ','?|').replace('. ','.|').split('|')]
    if len(w)<115 or len(q)<2: return [(l['start'],x,w)]
    b=min(range(1,len(q)),key=lambda i:abs(len(' '.join(q[:i]))-len(w)/2)); a,c=' '.join(q[:b]),' '.join(q[b:]); m=l['start']+(x-l['start'])*len(a)/len(w)
    out=[(l['start'],m,a),(m,x,c)]; return out
C=',C,,' in open('film/hcap.ass').read()
for i,l in enumerate(R):
    for a,b,t in split(l,R[i+1]['start'] if i+1<len(R) else L['length']): h+=f'Dialogue: 0,{f(a)},{f(b)},C,{",0,0,0,," if C else ""}{{\\pos(640,768)}}{up(t)}\n'
open(f'film/ox-{e}.ass','w').write(h)
