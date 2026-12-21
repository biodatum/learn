#!/usr/bin/env python3
"""Make the 'damaged' E. coli assembly of the assembly-QC tutorials: NC_000913.3 with 2,000 random substitutions (seed 1),
a 10 kb inversion at 1,000,001-1,010,000 and a 5 kb deletion at 3,000,001-3,005,000 (coordinates of the original).
Usage: make_damaged_assembly.py ecoli.fa damaged.fa   (python 3, no other packages)"""
import random, sys
random.seed(1)
s = ''.join(l.strip() for l in open(sys.argv[1]) if l[0] != '>')
q = list(s)
for i in random.sample(range(len(q)), 2000):
    q[i] = random.choice([b for b in 'ACGT' if b != q[i]])
q = ''.join(q)
q = q[:1000000] + q[1000000:1010000][::-1].translate(str.maketrans('ACGT', 'TGCA')) + q[1010000:]
q = q[:3000000] + q[3005000:]   # after the inversion, coordinates before 3,000,000 are unchanged
open(sys.argv[2], 'w').write('>damaged\n' + '\n'.join(q[i:i + 80] for i in range(0, len(q), 80)) + '\n')
