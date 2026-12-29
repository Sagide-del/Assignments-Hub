import cv2,json,numpy as np
A='/home/user/assignments-hub/frontend/src/features/student/animated-lessons/'
W=[('wall','wall','The firm outer layer'),('cytoplasm','cytoplasm','The jelly that fills the cell'),('membrane','membrane','The thin layer inside the firm outer layer'),('vacuole','vacuole','The large blue space in the middle'),('nucleus','nucleus','The round purple part'),('chloro','chloroplast','The green parts')]
o=[]
for f,p,w in W:
    m=cv2.resize(cv2.imread(f'out/plantshot-mask-{f}.png',0),(1280,720),interpolation=cv2.INTER_LINEAR);m=((cv2.GaussianBlur(m,(5,5),0)>110)*255).astype('uint8')
    cs,_=cv2.findContours(m,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE);d=''
    for c in cs:
        if cv2.contourArea(c)<250: continue
        a=cv2.approxPolyDP(c,1.6,True)[:,0];d+='M'+'L'.join(f'{x} {y}' for x,y in a)+'Z'
    o.append(dict(part=p,words=w,path=d));print(p,len(d),d.count('M'))
json.dump(o,open(A+'cell-parts.json','w'),indent=1)
a=json.load(open('out/plantshot.json'));json.dump({k:[round(v[0]*1280),round(v[1]*720)] for k,v in a.items()},open(A+'cell-points.json','w'))
