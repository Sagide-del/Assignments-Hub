# gx1.sh topic slug : tall film, wide film, cover and test copy for one lesson
e=$1; s=$2; cd /tmp/claude-0/s/840284116895/scratchpad/look3d; export NODE_PATH=$(npm root -g) EP=$e; A=/home/user/assignments-hub/frontend/public/lessons; O=../lesson
mkdir -p film/oft-$e film/of-$e
T=$(python3 -c "import json;print(int(json.load(open('../voice/ox-$e-tall-lesson.json'))['length']*30))"); W=$(python3 -c "import json;print(int(json.load(open('../voice/ox-$e-lesson.json'))['length']*25))")
seq 0 $(( (T-1)/140 )) | xargs -P4 -I{} sh -c "node oxtshoot.cjs film \$(({}*140)) \$(( ({}+1)*140<$T?({}+1)*140:$T ))"
ffmpeg -v error -y -framerate 30 -i film/oft-$e/%05d.jpg -i ../voice/ox-$e-tall-mix.wav -vf format=yuv420p -af loudnorm=I=-15:TP=-1.5 -ar 44100 -c:v libx264 -preset medium -crf 20 -c:a aac -b:a 160k -movflags +faststart $O/$s-tiktok.mp4
seq 0 $(( (W-1)/250 )) | xargs -P4 -I{} sh -c "node oxshoot.cjs film \$(({}*250)) \$(( ({}+1)*250<$W?({}+1)*250:$W ))"
[ $(ls film/of-$e/*.jpg | wc -l) -ge $W ] || { echo SHORT $e; exit 1; }
python3 oxcap.py $e
ffmpeg -v error -y -framerate 25 -i film/of-$e/%05d.jpg -i ../voice/ox-$e-mix.wav -vf "hqdn3d=2:1.5:5:4,scale=1024:576:flags=lanczos,format=yuv420p" -c:v libx264 -preset slower -crf 28 -c:a aac -b:a 64k -ac 1 -movflags +faststart $A/$s.mp4
ffmpeg -v error -y -framerate 25 -i film/of-$e/%05d.jpg -i ../voice/ox-$e-mix.wav -vf "hqdn3d=1:1:3:3,pad=1280:816:0:0:0x04090d,ass=film/ox-$e.ass,format=yuv420p" -af loudnorm=I=-16:TP=-1.5 -ar 44100 -c:v libx264 -preset medium -crf 23 -c:a aac -b:a 128k -movflags +faststart $O/$s-lesson.mp4
echo "MADE $e $(ls $A/$s.mp4 $O/$s-*.mp4 | xargs -n1 stat -c %s | tr '\n' ' ') $(date +%T)"
