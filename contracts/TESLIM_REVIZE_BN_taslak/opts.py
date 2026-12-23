import math
src=open('set2.py',encoding='utf-8').read(); exec(src[:src.index("# plise denemesi")])
SL='#B7791F'; LZ='#8B3A62'; FR='#101E1A'
def circ(x,y,r,f='none',st=None,sw=0): return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{f}"'+(f' stroke="{st}" stroke-width="{sw}"' if st else '')+'/>'
def poly(p,c,w): return f'<polyline points="{" ".join(f"{a:.1f},{b:.1f}" for a,b in p)}" fill="none" stroke="{c}" stroke-width="{w}"/>'
def ys(y,h,n): return [y+h-1.5 if k==0 else y+h-k*h/n for k in range(n)]
def slat(x,y,w,h,n=3): return ''.join(L(x,q,x+w,q,SL,3) for q in ys(y,h,n))
def laser(x,y,w,h,n=0):
    if n>=2:
        a,b=ys(y,h,n)[:2]; sz=min(a-b,h*.2); top=(a+b)/2-sz/2
    else: sz=h*.18; top=y+h*.94-sz
    o=L(x,top,x+w,top,LZ,1)+L(x,top+sz,x+w,top+sz,LZ,1); k=int(w/sz); s0=x+(w-k*sz)/2
    for i in range(k): o+=L(s0+i*sz,top,s0+(i+1)*sz,top+sz,LZ,1)+L(s0+(i+1)*sz,top,s0+i*sz,top+sz,LZ,1)
    return o
def ribbon(x,y,w,h,c='#EFE3CC'): return ''.join(L(x+w*q,y,x+w*q,y+h,'#6B4F2A',5)+L(x+w*q,y,x+w*q,y+h,c,3) for q in (.33,.67))
def motor(x,y,w,h): return R(x+w*.6,y-9,w*.4,9,NAVY,rx=4.5)+L(x+w*.6+6,y-9,x+w*.6+6,y,'#C6D0D1',1)
def red(x,y,w,h):
    k=w*.24; q=x+w-3; return R(x+w-k,y-9,k,9,NAVY,rx=4.5)+L(q,y,q,y+h*.35,NAVY,1.5)+circ(q,y+h*.35+3,3,'none',NAVY,1.5)
def chain(x,y,w,h): return L(x+w-4,y,x+w-4,y+h*1.1,FR,1)+circ(x+w-4,y+h*1.1,3,FR)
def lab(x,y,w,t,m='80 × 110'): 
    k=min(w-6,9*len(t)+14); return R(x+w/2-k/2,y+16,k,27,'#FFFFFF',rx=3,opacity=.86)+f'<text x="{x+w/2}" y="{y+27.5}" font-size="10" letter-spacing="1" text-anchor="middle" fill="#3E5250" font-weight="600">{t}</text><text x="{x+w/2}" y="{y+39}" font-size="10" text-anchor="middle" fill="#101E1A" font-weight="600">{m}</text>'
def plk(kind,x,y,w,h):
    o=''; r=x+w; b=y+h
    if kind=='screw': return ''.join(circ(a,c,2.5,FR) for a in (x+5,r-5) for c in (y+5,b-5))
    if kind=='adh':
        k=h*.1
        for t in (y,b-k): o+=R(x,t,w,k,'none',stroke=FR,stroke_width=1)+poly([(x+i*w/60,t+k/2+k*.3*math.sin(i*w/60/12*2*math.pi)) for i in range(61)],FR,1)
        return o
    if kind=='slim': return L(x,y+2,r,y+2,FR,4)+L(x,b-2,r,b-2,FR,4)
    if kind=='hook':
        for cx,d in((x+4,1),(r-4,-1)):
            for e,u in((y,1),(b,-1)): o+=poly([(cx,e),(cx,e-u*6),(cx+d*4,e-u*6),(cx+d*4,e-u*3),(cx+d*2,e-u*3)],FR,1.5)
        return o
    return R(x+w*.06,y+h*.06,w*.88,h*.88,'none',stroke=FR,stroke_width=1.5)
def jz(*a): return draw('jaluzi',*a)
A=[('Jaluzi','kurdele, redüktör',jz,'JALUZİ',lambda *b:ribbon(*b)+red(*b)),
('Stor','3 çıta, zincir',stor,'STOR',lambda *b:slat(*b)+chain(*b)),
('Stor','lazer, motor',stor,'STOR',lambda *b:laser(*b)+motor(*b)),
('Stor','3 çıta ve lazer',stor,'STOR',lambda x,y,w,h:slat(x,y,w,h)+laser(x,y,w,h,3)),
('Dikey Stor','lazer',dikey,'DİKEY STOR',lambda *b:laser(*b)),
('Tül Stor','motor',tulstor,'TÜL STOR',lambda *b:motor(*b))]
def dbl(x,y,w,h,c): return plise1(x,y,w,h/2,c)+frame(x,y,w,h/2)+plise1(x,y+h/2,w,h/2,c)
B=[('Vidalı','',plise1,'PLİSE',lambda *b:plk('screw',*b)),('Yapışkanlı','',plise1,'PLİSE',lambda *b:plk('adh',*b)),('Slim','',plise1,'PLİSE',lambda *b:plk('slim',*b)),('Kancalı','',plise1,'PLİSE',lambda *b:plk('hook',*b)),('Portray','',plise1,'PLİSE',lambda *b:plk('portray',*b)),('Çiftli','',dbl,'PLİSE',lambda *b:'')]
def sheet(name,title,items):
    s=T(24,32,title,20,700)
    for r,(n,c) in enumerate(colors):
        y=112+r*204; s+=T(24,y+82,n,15,700)
        for i,(t,d,f,l,op) in enumerate(items):
            x=110+i*146
            if r==0: s+=T(x+60,64,t,14,700,'#101E1A','middle')+T(x+60,82,d,11.5,500,'#4B5F5D','middle')
            s+=f(x,y,120,160,c)+op(x,y,120,160)+frame(x,y,120,160)+lab(x,y,120,l)
    page(name,1000,735,s)
sheet('secenekler','Seçenekler yeni çizimin üstünde',A); sheet('plise-turleri','Plise türleri yeni çizimin üstünde',B)
