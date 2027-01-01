# draws every picture for the two new guides; each run stops after 60 pictures, so it goes round again
cd /tmp/claude-0/s/840284116895/scratchpad/look3d; export TH=1
printf "%s\n" "x globe:90" "x mic:80" "x scales:90" "x cap:80" "x steps:110" "x friends:90" "x music:100" "x paint:80" "x sport:100" "1.2 globe:40" "1.2 mic:36" "1.2 scales:40" "1.2 cap:36" "1.2 steps:54" "1.2 friends:40" "1.2 music:48" "1.2 paint:36" "1.2 sport:44" | xargs -P${1:-2} -L1 nice -n 6 sh -c 'w=960; if [ $0 = x ]; then unset SQ; else export SQ=$0; w=720; fi; for k in 1 2 3 4; do b/bin/python car2.py $1 $w 8 >/dev/null 2>logs/d-$0-$1.log; [ $? = 3 ] || break; done; echo $0 $1 $(date +%T)'
echo DRAWN2
