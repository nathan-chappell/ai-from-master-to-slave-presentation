"""Reproduce the prepared sigmoid network fit; uses only the Python standard library."""
import math, json
n=10
xs=[i/2000 for i in range(2001)]
target=lambda x: .51+.28*math.sin(2*math.pi*x-.3)+.12*math.cos(5*math.pi*x+.5)
rows=[[1]+[1/(1+math.exp(-18*(x-(j+.5)/n))) for j in range(n)] for x in xs]
A=[[sum(r[i]*r[j] for r in rows)+(1e-8 if i==j else 0) for j in range(n+1)]+[sum(r[i]*target(x) for r,x in zip(rows,xs))] for i in range(n+1)]
for i in range(n+1):
    k=max(range(i,n+1),key=lambda k:abs(A[k][i]))
    A[i],A[k]=A[k],A[i]
    scale=A[i][i]; A[i]=[v/scale for v in A[i]]
    for k in range(n+1):
        if k!=i:
            scale=A[k][i]; A[k]=[v-scale*w for v,w in zip(A[k],A[i])]
weights=[r[-1] for r in A]
print(json.dumps(weights))
print('Max error:',max(abs(sum(w*v for w,v in zip(weights,r))-target(x)) for r,x in zip(rows,xs)))
