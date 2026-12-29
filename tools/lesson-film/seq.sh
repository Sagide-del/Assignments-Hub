n=$1; D=$2; c=$(ls out/$n-[0-9]*.png|wc -l); r=$(python3 -c "print(($c-1)/$D)"); rm -rf seq/$n; mkdir -p seq/$n
ffmpeg -v error -y -framerate $r -i out/$n-%03d.png -vf "tpad=stop_mode=clone:stop_duration=0.3,minterpolate=fps=30:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1:scd=none,scale=1280:720:flags=lanczos,trim=end_frame=$(python3 -c "print(round($D*30)+1)")" -threads 1 -q:v 2 seq/$n/%04d.jpg
echo $n $c $(ls seq/$n|wc -l)
