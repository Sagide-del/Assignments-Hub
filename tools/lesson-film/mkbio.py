"""Run from frontend/: copies the sound, makes the pictures and writes the data of the Grade 10 Biology lessons."""
import json,os,shutil,subprocess
S='/tmp/claude-0/s/840284116895/scratchpad/'; D='src/features/student/animated-lessons/'
SL=dict(intro='what-is-biology',specimens='collecting-specimens',cell='cell-structure',chemicals='chemicals-of-life'); V=dict(intro='bintro',specimens='bspec',cell='bcell',chemicals='bchem')
P=["M80 40L590 40L590 345L80 345Z","M690 40L1200 40L1200 345L690 345Z","M80 375L590 375L590 680L80 680Z","M690 375L1200 375L1200 680L690 680Z"]
W=dict(intro=[('green-block','A cell with a thick wall and many small green parts'),('six-legs','A red beetle on a leaf'),('tiny-rods','Many small rounded cells. They are much too small to see without a microscope'),('twisted-ladder','Two long strands that wind round each other')],
specimens=[('hoop-and-bag','A light cloth on a metal ring with a handle'),('jar-two-tubes','A small closed container with ants in it. You can suck through one tube'),('buried-cup','A container sunk in the soil, with a cover above it'),('two-thin-arms','A small metal tool that you squeeze')],
cell=[('purple-ball','The largest round part'),('folds-in-capsule','An oval part with a folded line inside'),('sheets-with-dots','Folded layers near the largest part, covered with small red grains'),('yellow-curves','A stack of curved tubes')],
chemicals=[('dark-liquid','Blue-black'),('red-liquid','Orange-red'),('violet-liquid','Purple'),('milky-liquid','Cloudy white')])
for e,s in SL.items():
    g=json.load(open(S+f'voice/ox-{V[e]}-lesson.json')); f=f'public/lessons/{s}.mp4'
    shutil.copy(S+f'voice/ox-{V[e]}.mp3',f'public/lesson-audio/{s}.mp3')
    for k,n in enumerate(['question','worksheet']): subprocess.run(['ffmpeg','-v','error','-y','-i',S+f'look3d/tmp/bqq-{e}-{k}.png','-quality','84',f'public/lessons/{s}-{n}.webp'],check=True)
    o=dict(files=dict(film=f'/lessons/{s}.mp4',sound=f'/lesson-audio/{s}.mp3',cover=f'/lessons/{s}-cover.webp',question=f'/lessons/{s}-question.webp',worksheet=f'/lessons/{s}-worksheet.webp'),
      megabytes=dict(film=round(os.path.getsize(f)/1e6,1) if os.path.exists(f) else 4,sound=round(os.path.getsize(f'public/lesson-audio/{s}.mp3')/1e6,1)),length=g['length'],scenes=[dict(id=x['id'],title=x['title'],start=x['start'],lines=[dict(start=l['start'],text=l['text']) for l in x['lines']]) for x in g['scenes']])
    json.dump(o,open(D+f'biology-{e}-lesson.json','w'),ensure_ascii=False,indent=1); json.dump([dict(part=p,words=f'Card {"ABCD"[i]}. {w}',path=P[i]) for i,(p,w) in enumerate(W[e])],open(D+f'biology-{e}-parts.json','w'),ensure_ascii=False,indent=1)
