# after the Biology scenes are drawn: two more scenes, in-between frames, then the eight films
cd /tmp/claude-0/s/840284116895/scratchpad/look3d; while ! grep -q DRAWN /tmp/claude-0/-home-user/6166be62-1803-5242-9d9f-6b41edbfb627/tasks/bwwrpnx7d.output; do sleep 5; done
export TH=1
# each run stops after 60 pictures, so go round again until every picture is there
(for j in beetle:80 collect:80 pitfall:110 herb:90 ecell:90 foods:80 enz:110 tests:100; do echo x $j; done) | xargs -P4 -L1 sh -c 'unset SQ; for k in 1 2 3; do b/bin/python bio.py $1 960 8 >logs/b2-$1.log 2>&1 && break; done'
(unset SQ; b/bin/python bio.py nerve:60 960 8 >logs/b-n2 2>&1 & SQ=1.2 b/bin/python bio.py foods:36 720 8 >logs/b-f1 2>&1 & wait)
while ! grep -q ALLDONE /tmp/claude-0/-home-user/6166be62-1803-5242-9d9f-6b41edbfb627/tasks/b2qbift9x.output; do sleep 5; done
for j in beetle:80 collect:80 pitfall:110 herb:90 ecell:90 foods:80 enz:110 tests:100 nerve:60; do n=${j%:*}; [ $(ls ofr/$n-[0-9]*.png | wc -l) = ${j#*:} ] || { echo SHORT $j; exit 1; }; done
printf '%s\n' "ofr oseq beetle 13" "ofr oseq collect 17" "ofr oseq pitfall 15" "ofr oseq herb 13.5" "ofr oseq ecell 18" "ofr oseq foods 14" "ofr oseq enz 14.5" "ofr oseq tests 26" "ofr oseq nerve 5" "osq osqs beetle 5" "osq osqs pitfall 5.9" "osq osqs herb 5.4" "osq osqs ecell 7" "osq osqs foods 4" "osq osqs enz 5.4" "osq osqs tests 4.2" | xargs -P4 -L1 bash hseq.sh
for j in "bintro what-is-biology" "bspec collecting-specimens" "bcell cell-structure" "bchem chemicals-of-life"; do bash ox1.sh $j </dev/null; done; echo BIODONE
