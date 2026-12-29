# cseq.sh name seconds [loop] [source prefix] : in-between frames at 30 a second
n=$1; D=$2; L=$3; c=$(ls cout/$n-[0-9]*.png|wc -l); rm -rf cseq/$n; mkdir -p cseq/$n; M="minterpolate=fps=30:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1:scd=none"
if [ -n "$L" ]; then t=$(mktemp -d); k=0; for r in 1 2 3; do for f in cout/$n-[0-9]*.png; do ln -s $PWD/$f $t/$(printf %03d $k).png; k=$((k+1)); done; done; m=$(python3 -c "print(round($D*30))"); ffmpeg -v error -y -framerate $c/$D -i $t/%03d.png -vf "$M,trim=start_frame=$m:end_frame=$((m*2)),setpts=PTS-STARTPTS" -fps_mode passthrough -threads 1 -q:v 2 cseq/$n/%04d.jpg
else r=$(python3 -c "print(($c-1)/$D)"); ffmpeg -v error -y -framerate $r -i cout/$n-%03d.png -vf "tpad=stop_mode=clone:stop_duration=0.3,$M,trim=end_frame=$(python3 -c "print(round($D*30)+1)")" -threads 1 -q:v 2 cseq/$n/%04d.jpg; fi
echo $n $c $(ls cseq/$n|wc -l)
