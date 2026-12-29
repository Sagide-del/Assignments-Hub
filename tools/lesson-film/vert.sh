for j in heartloop opening flowright flowleft fullbody wrist; do for k in 1 2 3; do b/bin/python vert.py $j; [ $? = 3 ] || break; done; done; echo VDONE
