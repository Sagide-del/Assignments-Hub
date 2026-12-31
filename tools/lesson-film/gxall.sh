cd /tmp/claude-0/s/840284116895/scratchpad/look3d; export TH=1
N="helix:118:14 unzip:130:16 mrna:124:17 assort:96:10.6 swap:122:8.2 xy:104:14 groups:100:11 flowers:100:11 plasmid:92:9 bact:100:10 cobs:96:12 field:80:16 sickle:118:12 spot:76:7.5"
M="helix:40:4.1 unzip:44:4 mrna:50:6 assort:40:4.7 swap:40:4.5 xy:44:4.2 groups:40:4 flowers:40:4 plasmid:56:7.4 bact:40:4.3 cobs:36:4.4 sickle:50:5.6 spot:40:4.4"
get(){ # source folder, output folder, list, names
 for n in $4; do for r in $3; do IFS=: read a c d <<<"$r"; [ $a = $n ] || continue; until [ $(ls $1/$n-[0-9]*.png 2>/dev/null | wc -l) -ge $c ]; do sleep 10; done; sleep 3; [ $(ls $2/$n 2>/dev/null | wc -l) -gt 20 ] || bash hseq.sh $1 $2 $n $d; done; done; }
one(){ get g2fr g2seq "$N" "$3"; get g2sq g2sqs "$M" "$4"; bash gx1.sh $1 $2; }
one dna dna-and-rna "helix unzip mrna" "helix unzip mrna"
one pedigree pedigree-charts "helix" ""
one blood blood-groups "groups flowers" "groups"
one sexlink sex-linkage "xy" "xy"
one mutation mutations "spot sickle" "spot sickle"
one uses uses-of-genetics "plasmid bact cobs" "plasmid bact cobs"
one variation genetic-variation "cobs swap assort spot field" "cobs swap assort spot"
echo ALLDONE
