cd /tmp/claude-0/s/840284116895/scratchpad/look3d; B=/tmp/claude-0/-home-user/6166be62-1803-5242-9d9f-6b41edbfb627/tasks
until grep -q DRAWN2 $B/bkx3xfnnh.output; do sleep 5; done
bad=0; for j in globe:90:40 mic:80:36 scales:90:40 cap:80:36 steps:110:54 friends:90:40 music:100:48 paint:80:36 sport:100:44; do IFS=: read n w q <<<$j; [ $(ls ofr/$n-[0-9]*.png|wc -l) = $w ] && [ $(ls osq/$n-[0-9]*.png|wc -l) = $q ] || { echo SHORT $j; bad=1; }; done; [ $bad = 0 ] || exit 1
printf '%s\n' "ofr oseq road2 16.5" "ofr oseq bags2 12" "ofr oseq phone2 17" "ofr oseq hats2 14.5" "ofr oseq globe 14" "ofr oseq mic 9" "ofr oseq scales 9" "ofr oseq cap 14" "ofr oseq steps 16" "ofr oseq friends 18" "ofr oseq music 13" "ofr oseq paint 9.5" "ofr oseq sport 11" "osq osqs globe 5" "osq osqs mic 5.5" "osq osqs scales 10" "osq osqs cap 7.5" "osq osqs steps 10" "osq osqs friends 6" "osq osqs music 5" "osq osqs paint 8" "osq osqs sport 5.5" | xargs -P4 -L1 nice -n 4 bash hseq.sh
until grep -qE "BIODONE|SHORT" $B/brix8p2mm.output; do sleep 5; done
bash cx1.sh soc social-sciences-pathway-for-parents </dev/null; bash cx1.sh arts arts-and-sports-pathway-for-parents </dev/null; echo GUIDEDONE
