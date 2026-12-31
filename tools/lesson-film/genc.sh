cd /tmp/claude-0/s/840284116895/scratchpad/look3d
python3 - <<'P'
import json,re
L=json.load(open('/home/user/assignments-hub/frontend/src/features/student/animated-lessons/mendel-lesson.json')); h=open('film/cap.ass').read().split('Dialogue')[0]; R=[l for s in L['scenes'] for l in s['lines']]; f=lambda t:'%d:%02d:%05.2f'%(t//3600,t%3600//60,t%60)
size=int(re.search(r'Style: C,[^,]*,(\d+)',h).group(1)); SUB=dict(zip('₀₁₂₃₄₅₆₇₈₉ₙ₊₋','0123456789n+−'))
sub=lambda t:re.sub('[₀-₉ₙ₊₋]+',lambda m:'{\\fs%d}'%round(size*.68)+''.join(SUB[c] for c in m.group())+'{\\fs%d}'%size,t)
def split(l,e):
    e=min(e,l['start']+max(3,len(l['text'])/11)); w=l['text']; q=[p.strip() for p in w.replace('? ','?|').replace('. ','.|').split('|')]
    if len(w)<115 or len(q)<2: return [(l['start'],e,w)]
    best=min(range(1,len(q)),key=lambda i:abs(len(' '.join(q[:i]))-len(w)/2)); a,b=' '.join(q[:best]),' '.join(q[best:]); m=l['start']+(e-l['start'])*len(a)/len(w); return [(l['start'],m,a),(m,e,b)]
for i,l in enumerate(R):
    for a,b,t in split(l,R[i+1]['start'] if i+1<len(R) else L['length']): h+=f'Dialogue: 0,{f(a)},{f(b)},C,,0,0,0,,{{\\pos(640,768)}}{sub(t)}\n' if ',C,,' in open('film/hcap.ass').read() else f'Dialogue: 0,{f(a)},{f(b)},C,{{\\pos(640,768)}}{sub(t)}\n'
open('film/gcap.ass','w').write(h)
P
P=/home/user/assignments-hub/frontend/public/lessons; O=../lesson/mendel-lesson.mp4
ffmpeg -v error -y -framerate 30 -i film/fg/%05d.jpg -i ../voice/gene-mix.wav -vf "hqdn3d=2:1.5:5:4,scale=1024:576:flags=lanczos,fps=25,format=yuv420p" -c:v libx264 -preset slower -crf 28 -c:a aac -b:a 64k -ac 1 -movflags +faststart $P/mendels-first-law.mp4 &
ffmpeg -v error -y -framerate 30 -i film/fg/%05d.jpg -i ../voice/gene-mix.wav -vf "hqdn3d=1:1:3:3,pad=1280:816:0:0:0x04090d,ass=film/gcap.ass,format=yuv420p" -af loudnorm=I=-16:TP=-1.5 -ar 44100 -c:v libx264 -preset medium -crf 23 -c:a aac -b:a 128k -movflags +faststart $O & wait
for f in $P/mendels-first-law.mp4 $O; do ffprobe -v error -show_entries format=duration,size -of csv $f; done
ffmpeg -v error -y -i $P/mendels-first-law.mp4 -vf scale=640:-2 -c:v libvpx -deadline realtime -cpu-used 8 -b:v 700k -g 25 -c:a libopus -b:a 32k ../lesson/test5.webm
echo ENCODED
