cd /tmp/claude-0/s/840284116895/scratchpad/look3d; export NODE_PATH=$(npm root -g) TH=1
(printf "gfr gseq %s\n" "pod 11" "heap 6" "duo 8.6" "pair 8.8" "first 16.5" "seg 14.6"; printf "gsq gsqs %s\n" "pod 3.4" "pair 5.7" "seg 4.2" "heap 4.6") | xargs -P4 -L1 bash hseq.sh
W=$(python3 -c "import json;print(int(json.load(open('../voice/gene-lesson.json'))['length']*30))"); T=$(python3 -c "import json;print(int(json.load(open('../voice/gene-tall-lesson.json'))['length']*30))")
seq 0 $(( (T-1)/140 )) | xargs -P4 -I{} sh -c "node gtshoot.cjs film \$(({}*140)) \$(( ({}+1)*140<$T?({}+1)*140:$T ))"
ffmpeg -v error -y -framerate 30 -i film/fgt/%05d.jpg -i ../voice/gene-tall-mix.wav -vf format=yuv420p -af loudnorm=I=-15:TP=-1.5 -ar 44100 -c:v libx264 -preset medium -crf 20 -c:a aac -b:a 160k -movflags +faststart ../lesson/mendel-tiktok.mp4
echo TALL $(ls film/fgt/*.jpg | wc -l) of $T
seq 0 $(( (W-1)/300 )) | xargs -P4 -I{} sh -c "node gshoot.cjs film \$(({}*300)) \$(( ({}+1)*300<$W?({}+1)*300:$W ))"
echo WIDE $(ls film/fg/*.jpg | wc -l) of $W; [ $(ls film/fg/*.jpg | wc -l) -ge $W ] && bash genc.sh
