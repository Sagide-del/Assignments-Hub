# outlines of the four chambers on the question picture, and the points the worksheet names
import cv2,json,numpy as np
A='/home/user/assignments-hub/frontend/src/features/student/animated-lessons/'
W=[('ra','right-atrium','The upper chamber on the left of the picture'),('la','left-atrium','The upper chamber on the right of the picture'),('rv','right-ventricle','The lower chamber on the left of the picture'),('lv','left-ventricle','The lower chamber on the right of the picture')]
o=[];M={}
for f,p,w in W:
    m=cv2.imread(f'cout/mask-{f}-000.png',0); m=((m>110)*255).astype('uint8'); m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(31,31)))
    cs,_=cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); c=max(cs,key=cv2.contourArea); a=cv2.approxPolyDP(c,2,True)[:,0]; o.append(dict(part=p,words=w,path='M'+'L'.join(f'{x} {y}' for x,y in a)+'Z')); print(p,len(a),cv2.contourArea(c))
json.dump(o,open(A+'circulation-parts.json','w'),indent=1)
a={k:v[0] for k,v in json.load(open('ctrack-chambers.json')).items()}
json.dump({'right-atrium':a['ra'],'left-atrium':a['la'],'right-ventricle':a['rv'],'left-ventricle':a['lv'],'valve':[705,345]},open(A+'circulation-points.json','w'))
v=cv2.imread('cout/chambers-000.png'); [cv2.polylines(v,[np.array([[int(n) for n in q.split()] for q in s['path'][1:-1].split('L')])],True,(60,240,200),3) for s in o]; cv2.imwrite('tmp/tr.jpg',v)
