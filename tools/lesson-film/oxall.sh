cd /tmp/claude-0/s/840284116895/scratchpad/look3d; export TH=1
N="tower:110:20 crack:96:17 branch:90:11 lab:110:16 flames:100:17 subst:96:14 purple:80:18 ferment:100:16 etoh:90:13 dichro:80:15 etac:90:13 fizz:100:14.3 ester:96:17 suds:100:11 micelle:110:19 goods:80:10 poly:110:17"
M="tower:48:5.1 crack:40:6.6 branch:40:4.4 lab:44:4.4 flames:44:11 subst:40:3.3 purple:36:4 ferment:40:5.2 etoh:40:3.6 dichro:36:4.4 etac:40:4.6 fizz:40:4.7 ester:44:4.2 suds:40:5 micelle:50:5 goods:36:4 poly:50:5.8"
get(){ for n in $4; do for r in $3; do IFS=: read a c d <<<"$r"; [ $a = $n ] || continue; until [ $(ls $1/$n-[0-9]*.png 2>/dev/null | wc -l) -ge $c ]; do sleep 10; done; sleep 3; [ $(ls $2/$n 2>/dev/null | wc -l) -gt 20 ] || bash hseq.sh $1 $2 $n $d; done; done; }
one(){ get ofr oseq "$N" "$3"; get osq osqs "$M" "$3"; [ -f ../lesson/$2-lesson.mp4 ] || nice bash ox1.sh $1 $2; }
while read e s n; do case " $* " in *" $e "*) one $e $s "$n" </dev/null;; esac; done <<'L'
crude crude-oil tower crack
isomer isomers branch
making making-hydrocarbons lab
react hydrocarbon-reactions flames subst purple
alkanol alkanols ferment etoh dichro
acid alkanoic-acids etac fizz ester
soap soaps-and-detergents suds micelle
polymer polymers goods poly
L
echo ALLDONE
