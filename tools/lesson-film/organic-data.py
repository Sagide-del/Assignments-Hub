"""Run from frontend/: copies the sound, makes the pictures and writes the data of the organic chemistry lessons."""
import json,os,shutil,subprocess
S='/tmp/claude-0/s/840284116895/scratchpad/'; D='src/features/student/animated-lessons/'
SL=dict(crude='crude-oil',isomer='isomers',making='making-hydrocarbons',react='hydrocarbon-reactions',alkanol='alkanols',acid='alkanoic-acids',soap='soaps-and-detergents',polymer='polymers')
P=["M80 40L590 40L590 345L80 345Z","M690 40L1200 40L1200 345L690 345Z","M80 375L590 375L590 680L80 680Z","M690 375L1200 375L1200 680L690 680Z"]
W=dict(crude=[('largest-molecules','Bitumen, for roads'),('smallest-molecules','Gases, for cooking'),('lorry-fuel','Diesel, for lorries'),('lamp-fuel','Kerosene, for lamps')],
isomer=[('three-in-line','A chain of 3 carbons with 8 hydrogens'),('branched-four','A chain of 3 carbons, and CH₃ on the middle carbon'),('five-in-line','A chain of 5 carbons with 12 hydrogens'),('with-double-bond','A chain of 4 carbons. Two lines join the first two carbons')],
making=[('salt-of-two-carbons','Sodium ethanoate and soda lime'),('alcohol-and-acid','Ethanol and hot concentrated sulphuric acid'),('no-heat-needed','Calcium carbide and water'),('salt-of-three-carbons','Sodium propanoate and soda lime')],
react=[('swap-of-atoms','CH₄ and Cl₂ give CH₃Cl and HCl'),('burning-in-air','CH₄ and 2O₂ give CO₂ and 2H₂O'),('one-product','C₂H₄ and Br₂ give C₂H₄Br₂'),('chain-breaks','C₁₀H₂₂ gives C₈H₁₈ and C₂H₄')],
alkanol=[('end-of-chain','Three carbons. OH is on the last carbon'),('middle-of-chain','Three carbons. OH is on carbon 2'),('three-neighbours','Three carbons. OH and CH₃ are on carbon 2'),('single-carbon','One carbon, with OH')],
acid=[('sour-two-carbons','CH₃COOH'),('fermentation-product','CH₃CH₂OH'),('joined-by-oxygen','CH₃COOCH₂CH₃'),('salt-of-acid','CH₃COONa')],
soap=[('tails-outside','A ring. Round ends are in the centre and zigzags point out'),('heads-outside','A large ball. Zigzags are inside it and round ends are around it'),('single-molecule','One zigzag with one round end'),('no-grease','A large ball with nothing around it')],
polymer=[('only-hydrogen','Two carbons with four hydrogens'),('extra-carbon','Two carbons with three hydrogens and CH₃'),('one-chlorine','Two carbons with three hydrogens and Cl'),('ring-group','Two carbons with three hydrogens and C₆H₅')])
for e,s in SL.items():
    g=json.load(open(S+f'voice/ox-{e}-lesson.json')); f=f'public/lessons/{s}.mp4'
    shutil.copy(S+f'voice/ox-{e}.mp3',f'public/lesson-audio/{s}.mp3')
    for k,n in enumerate(['question','worksheet']): subprocess.run(['ffmpeg','-v','error','-y','-i',S+f'look3d/tmp/oqq-{e}-{k}.png','-quality','84',f'public/lessons/{s}-{n}.webp'],check=True)
    o=dict(files=dict(film=f'/lessons/{s}.mp4',sound=f'/lesson-audio/{s}.mp3',cover=f'/lessons/{s}-cover.webp',question=f'/lessons/{s}-question.webp',worksheet=f'/lessons/{s}-worksheet.webp'),
      megabytes=dict(film=round(os.path.getsize(f)/1e6,1) if os.path.exists(f) else 4,sound=round(os.path.getsize(f'public/lesson-audio/{s}.mp3')/1e6,1)),length=g['length'],scenes=[dict(id=x['id'],title=x['title'],start=x['start'],lines=[dict(start=l['start'],text=l['text']) for l in x['lines']]) for x in g['scenes']])
    json.dump(o,open(D+f'organic-{e}-lesson.json','w'),ensure_ascii=False,indent=1); json.dump([dict(part=p,words=f'Card {"ABCD"[i]}. {w}',path=P[i]) for i,(p,w) in enumerate(W[e])],open(D+f'organic-{e}-parts.json','w'),ensure_ascii=False,indent=1)
