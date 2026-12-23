import colorsys
NAVY='#16304E'
uid=[0]
def h2(c): return [int(c[i:i+2],16) for i in (1,3,5)]
def mix(a,b,t): return '#%02X%02X%02X'%tuple(round(x+(y-x)*t) for x,y in zip(h2(a),h2(b)))
def lum(c): r,g,b=h2(c); return (0.2126*r+0.7152*g+0.0722*b)/255
def R(x,y,w,h,f,**k): return f'<rect x="{x:.2f}" y="{y:.2f}" width="{w:.2f}" height="{h:.2f}" fill="{f}" '+' '.join(f'{a.replace("_","-")}="{v}"' for a,v in k.items())+'/>'
def L(x1,y1,x2,y2,c,w,o=1): return f'<line x1="{x1:.2f}" y1="{y1:.2f}" x2="{x2:.2f}" y2="{y2:.2f}" stroke="{c}" stroke-width="{w}" opacity="{o}"/>'
BASE='#ECEEF1'
PITCH=9; RAIL=8; FOOT=6
def slats(style,x,y,w,h,col):
    c=col or BASE; dark=lum(c)<.25; o=''
    if style=='now':
        o=R(x,y,w,h,c)
        for i in range(1,10): o+=L(x,y+h*i/10,x+w,y+h*i/10,'#C6D0D1',1)
        return o
    top=y+RAIL; n=max(4,round((h-RAIL-FOOT)/PITCH)); p=(h-RAIL-FOOT)/n
    line=mix(c,'#FFFFFF',.45) if dark else mix(c,NAVY,.55)
    lo=mix(c,'#000000',.45) if dark else mix(c,NAVY,.24)
    hi=mix(c,'#FFFFFF',.16 if dark else .6)
    rail=mix(c,'#FFFFFF',.2) if dark else mix(c,NAVY,.3)
    if style=='A':
        o=R(x,y,w,h,c)
        for i in range(1,n): o+=L(x,top+i*p,x+w,top+i*p,line,1.2)
        o+=R(x,y,w,RAIL,rail)+R(x,y+h-FOOT,w,FOOT,rail)
    elif style=='B':
        o=R(x,y,w,h,c)
        for i in range(n):
            t=top+i*p
            o+=R(x,t,w,p*.28,hi)+R(x,t+p*.66,w,p*.34,lo)+L(x,t+p,x+w,t+p,line,.9,.9)
        for q in cords(w): o+=L(x+w*q,top,x+w*q,y+h-FOOT,line,.9,.75)
        o+=R(x,y,w,RAIL,rail)+L(x,y+RAIL,x+w,y+RAIL,line,1)+R(x,y+h-FOOT,w,FOOT,rail)
    else:
        uid[0]+=1; g=f'g{uid[0]}'
        o=f'<defs><linearGradient id="{g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{mix(c,"#FFFFFF",.35 if dark else .75)}"/><stop offset=".35" stop-color="{c}"/><stop offset="1" stop-color="{mix(c,"#000000",.5 if dark else .3)}"/></linearGradient><linearGradient id="{g}r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{mix(c,"#FFFFFF",.4)}"/><stop offset="1" stop-color="{mix(c,"#000000",.35)}"/></linearGradient><linearGradient id="{g}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".35"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient></defs>'
        o+=R(x,y,w,h,'#DCE8EF')
        import random; rnd=random.Random(3)
        for i in range(n):
            t=top+i*p; o+=R(x,t,w,p*.8,f'url(#{g})')
            if col and not dark:
                for _ in range(3):
                    a=rnd.random()*w*.6; o+=L(x+a,t+p*(.2+.45*rnd.random()),x+a+w*.35*rnd.random()+4,t+p*.45,mix(c,'#000000',.35),.4,.5)
            o+=L(x,t+p*.8,x+w,t+p*.8,mix(c,'#000000',.55),.5,.8)
        for q in cords(w):
            for d in(-1.5,1.5): o+=L(x+w*q+d,top,x+w*q+d,y+h-FOOT,mix(c,'#FFFFFF' if dark else '#000000',.45),.6,.9)
        o+=R(x,top,w,7,f'url(#{g}s)')+R(x,y,w,RAIL,f'url(#{g}r)')+R(x,y+h-FOOT,w,FOOT,f'url(#{g}r)')
    return o
def cords(w): return (.5,) if w<60 else (.18,.82) if w<110 else (.14,.5,.86)
def jal(style,x,y,w,h,col=None,ribbon=None,drive=None,label=None):
    o=slats(style,x,y,w,h,col)
    if ribbon:
        for q in (.33,.67): o+=L(x+w*q,y,x+w*q,y+h,'#6B4F2A',5)+L(x+w*q,y,x+w*q,y+h,ribbon,3)
    o+=R(x,y,w,h,'none',stroke=NAVY,stroke_width=2)
    if drive=='chain': o+=L(x+w-4,y,x+w-4,y+h*1.12,'#101E1A',1)+f'<circle cx="{x+w-4}" cy="{y+h*1.12}" r="3" fill="#101E1A"/>'
    if drive=='motor': o+=R(x+w*.6,y-9,w*.4,9,NAVY,rx=4.5)+L(x+w*.6+6,y-9,x+w*.6+6,y,'#C6D0D1',1)
    if label:
        lw=min(w-4,62); o+=R(x+w/2-lw/2,y+12,lw,28,'#FFFFFF',rx=3,opacity=.86)
        fs=10 if w>=60 else 8.5
        o+=f'<text x="{x+w/2}" y="{y+23.5}" font-size="{fs}" letter-spacing="1" text-anchor="middle" fill="#3E5250" font-weight="600">JALUZİ</text><text x="{x+w/2}" y="{y+35.5}" font-size="{fs}" text-anchor="middle" fill="#101E1A" font-weight="600">{label}</text>'
    return o
T=lambda x,y,s,z=13,wt=500,f='#101E1A',a='start':f'<text x="{x}" y="{y}" font-size="{z}" font-weight="{wt}" fill="{f}" text-anchor="{a}">{s}</text>'
rows=[('now','Bugün','Renk + düz çizgi'),('A','A · Sade','Kasa, sık lamel, alt çıta'),('B','B · Yarı gölgeli','Her lamelde ışık ve gölge'),('C','C · Gerçekçi','Geçişli gölge, ahşap damarı')]
W,H=1000,1130
s=''
cols=[(200,150,'Renk seçilmemiş · zincir'),(400,150,'Ahşap · kurdele · motor'),(600,150,'Siyah'),(800,54,'Dar cam'),(890,54,'')]
for x,w,t in cols: s+=T(x+w/2 if x!=800 else 872,64,t,13,600,'#4B5F5D','middle')
for r,(k,n,d) in enumerate(rows):
    y=90+r*258
    if r: s+=L(20,y-24,980,y-24,'#D5DCDC',1)
    s+=T(24,y+90,n,19,700)+T(24,y+112,d,12.5,500,'#4B5F5D')
    s+=jal(k,200,y,150,190,None,None,'chain','120 × 150')+jal(k,400,y,150,190,'#B98A56','#EFE3CC','motor','120 × 150')
    s+=jal(k,600,y,150,190,'#1B1D20',None,None,'120 × 150')+jal(k,800,y,54,190,None,None,None,'40 × 150')+jal(k,890,y,54,190,'#B98A56',None,None,'40 × 150')
s=T(24,32,'Jaluzi çizimi: bugünkü hali ve üç tarz',20,700)+s
def page(name,W,H,s):
    open(f'jaluzi/{name}.html','w',encoding='utf-8').write(f'<meta charset=utf-8><style>body{{margin:0;background:#F7F9F9}}svg{{display:block;font-family:Barlow,"Segoe UI",sans-serif}}</style><svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}">{s}</svg>')
page('tarzlar',W,H,s)
# etiketsiz yan yana
def other(t,x,y,w,h):
    o=R(x,y,w,h,BASE)
    if t=='Stor':
        for i in range(1,5): o+=L(x,y+h*i/5,x+w,y+h*i/5,'#C6D0D1',1)
    if t=='Zebra':
        u=h/11
        for i in range(5): o+=R(x,y+u*(2*i+1),w,u,'#8A9A9B')
    if t=='Katlama':
        hs=[h*.84/4]*4+[h*.16/3]*3; q=y
        for i,a in enumerate(hs):
            for j,p in enumerate((.06,.12,.2)): o+=R(x,q+a*.55+a*.15*j,w,a*.15,NAVY,opacity=p)
            q+=a
            if i<6: o+=L(x,q,x+w,q,NAVY,1.2,.6)
    return o+R(x,y,w,h,'none',stroke=NAVY,stroke_width=2)
s=T(24,32,'Etiketi kapatınca ayırt ediliyor mu? (renk seçilmemiş)',20,700); x=24
for t in ('Stor','Zebra','Katlama'): s+=other(t,x,70,105,160)+T(x+52,252,t,13,600,'#101E1A','middle'); x+=125
x+=22; s+=L(x-22,60,x-22,256,'#C6D0D1',1)
for k,n in (('now','Jaluzi bugün'),('A','Jaluzi A'),('B','Jaluzi B'),('C','Jaluzi C')): s+=jal(k,x,70,105,160)+T(x+52,252,n,13,600,'#101E1A','middle'); x+=125
page('etiketsiz',930,275,s)
