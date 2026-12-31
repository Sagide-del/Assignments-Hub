cd /tmp/claude-0/s/840284116895/scratchpad/look3d; O=/tmp/claude-0/-home-user/6166be62-1803-5242-9d9f-6b41edbfb627/tasks/bll3je2gy.output
until grep -q ^DONE $O; do sleep 10; done; tail -1 $O
mkdir -p gfr-old; for i in $(seq 0 65); do mv gfr/first-$(printf %03d $i).png gfr-old/; done; for k in 1 2 3; do TH=4 b/bin/python gene.py first:140 1120 8 >/dev/null 2>&1; [ $? = 3 ] || break; done; ls gfr/first-* | wc -l
bash gall.sh
