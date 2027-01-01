cd /tmp/claude-0/s/840284116895/scratchpad/look3d; export TH=1; mkdir -p logs
printf "%s\n" "x compass:90" "x road:80" "x kit:90" "x bulb:90" "x phone:100" "x hats:80" "x bags:80" "1.2 compass:36" "1.2 road:36" "1.2 kit:40" "1.2 bulb:40" "1.2 phone:44" "1.2 hats:36" "1.2 bags:40" | xargs -P4 -L1 sh -c 'w=960; if [ $0 = x ]; then unset SQ; else export SQ=$0; w=720; fi; for k in 1 2 3 4; do b/bin/python car.py $1 $w 8 >/dev/null 2>logs/c-$0-$1.log; [ $? = 3 ] || break; done; echo $0 $1 $(date +%T)'
echo DRAWN
