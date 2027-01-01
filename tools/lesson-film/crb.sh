# waits for each scene, makes the in-between frames, then builds both films outside the app
cd /tmp/claude-0/s/840284116895/scratchpad/look3d; mkdir -p ../lesson/stem-app
need(){ while [ $(ls $1/$2-[0-9]*.png 2>/dev/null | wc -l) -lt $3 ]; do sleep 5; done; }
for j in "compass 12 90 36 4" "road 11 80 36 5" "kit 12 90 40 6" "bulb 13 90 40 4.6" "phone 15 100 44 6" "hats 11 80 36 4.6" "bags 9 80 40 5"; do set -- $j
 need ofr $1 $3; need osq $1 $4; sleep 3; rm -f oseq/$1/* osqs/$1/*; (bash hseq.sh ofr oseq $1 $2 </dev/null & bash hseq.sh osq osqs $1 $5 </dev/null & wait); done
sed 's#^e=\$1; s=\$2;#e=$1; s=$2;#; s#A=/home/user/assignments-hub/frontend/public/lessons#A=../lesson/stem-app#' ox1.sh > cx1.sh; bash cx1.sh stem stem-pathway-for-parents </dev/null; echo ALLDONE
