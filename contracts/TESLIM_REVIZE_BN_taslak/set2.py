src=open('set.py',encoding='utf-8').read(); exec(src[:src.index("types=[('jaluzi'")])
page=lambda name,W,H,s:open(f'{name}.html','w',encoding='utf-8').write(f'<meta charset=utf-8><style>body{{margin:0;background:#F7F9F9}}svg{{display:block;font-family:Barlow,"Segoe UI",sans-serif}}</style><svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}">{s}</svg>')
GLASS='#DCE8EF'
def pleats(x,y,w,h,c,zig):
    dark=lum(c)<.25; n=max(5,round(h/11)); p=h/n; A=4 if zig else 0; o=''
    up=mix(c,'#FFFFFF',.2 if dark else .5); dn=mix(c,'#000000',.35 if dark else .13); ln=mix(c,'#FFFFFF' if dark else '#000000',.38)
    for i in range(n):
        a=y+i*p; m=a+p/2
        o+=f'<polygon points="{x+A},{a:.2f} {x+w-A},{a:.2f} {x+w},{m:.2f} {x},{m:.2f}" fill="{up}"/><polygon points="{x},{m:.2f} {x+w},{m:.2f} {x+w-A},{a+p:.2f} {x+A},{a+p:.2f}" fill="{dn}"/>'
        if i: o+=L(x+A,a,x+w-A,a,ln,.7,.7)
    return o
def plise1(x,y,w,h,col=None):
    c=col or BASE; pr='#B9C3C5'
    return R(x,y,w,h,GLASS)+pleats(x+3,y+7,w-6,h-14,c,True)+bar(x,y,w,7,pr)+bar(x,y+h-7,w,7,pr)
def plise2(x,y,w,h,col=None):
    c=col or BASE; pr='#C3CCCE'; e='#7E8C8F'
    o=pleats(x+8,y+8,w-16,h-16,c,True); o=R(x+8,y+8,w-16,h-16,GLASS)+o
    o+=bar(x,y,w,8,pr)+bar(x,y+h-8,w,8,pr)
    for q in (x,x+w-8): o+=gr(q,y+4,8,h-8,[(0,mix(pr,'#FFFFFF',.5),1),(1,mix(pr,'#000000',.2),1)],False)
    return o+R(x+8,y+8,w-16,h-16,'none',stroke=e,stroke_width=1)
def stor(x,y,w,h,col=None):
    c=col or BASE; dark,hi,lo=tones(c)
    return R(x,y,w,h,c)+gr(x,y,w,h,[(0,'#FFFFFF',.05 if dark else .16),(1,'#000000',.06)],False)+under(x,y+11,w,14)+gr(x,y,w,11,[(0,lo,1),(.35,hi,1),(.6,c,1),(1,lo,1)])+under(x,y+h-9,w,3,.25)+bar(x,y+h-6,w,6,c)
def dikey(x,y,w,h,col=None):
    c=col or BASE; dark,hi,lo=tones(c); n=max(3,round(w/15)); p=w/n; o=R(x,y,w,h,GLASS)
    for i in range(n):
        o+=gr(x+i*p,y+8,p*.9,h-13,[(0,lo,1),(.3,c,1),(.8,hi,1),(1,c,1)],False)+R(x+i*p,y+h-8,p*.9,3,mix(c,'#FFFFFF' if dark else '#000000',.3))
    return o+L(x,y+h-4,x+w,y+h-4,'#7E8C8F',.8)+under(x,y+8,w,7)+bar(x,y,w,8,c)
def tul(x,y,w,h):
    o=R(x,y,w,h,GLASS)+R(x,y,w,h,'#FFFFFF',opacity=.72)
    q=3
    while q<w: o+=L(x+q,y,x+q,y+h,'#8FA0A3',.4,.5); q+=3
    q=3
    while q<h: o+=L(x,y+q,x+w,y+q,'#8FA0A3',.4,.35); q+=3
    return o+under(x,y+11,w,10,.22)+bar(x,y,w,11,'#E4E8E9')+bar(x,y+h-6,w,6,'#E4E8E9')
def tulstor(x,y,w,h,col=None): 
    k=h/2; return tul(x,y,w,k)+frame(x,y,w,k)+stor(x,y+k,w,k,col)+frame(x,y+k,w,k)
colors=(('Renksiz',None),('Bej','#D8C3A0'),('Siyah','#1B1D20'))
# plise denemesi
s=T(24,32,'Pliseyi jaluziden ayırmak: iki deneme',20,700)
for i,n in enumerate(('Jaluzi','Plise · önceki','1 · Zikzak kenar','2 · Çerçeveli')): s+=T(190+i*150,66,n,14,700,'#101E1A','middle')
s+=T(777,66,'Dar cam (1 ve 2)',14,700,'#101E1A','middle')
J=lambda x,y,w,h,c:draw('jaluzi',x,y,w,h,c); P0=lambda x,y,w,h,c:draw('plise',x,y,w,h,c)
for r,(n,c) in enumerate(colors):
    y=82+r*184; s+=T(24,y+82,n,15,700)
    for i,f in enumerate((J,P0,plise1,plise2)): s+=f(130+i*150,y,120,160,c)+frame(130+i*150,y,120,160)
    for i,f in enumerate((plise1,plise2)): s+=f(725+i*62,y,44,160,c)+frame(725+i*62,y,44,160)
page('plise',860,650,s)
import sys
pl=plise2 if len(sys.argv)<2 or sys.argv[1]=='2' else plise1
fs=[('Jaluzi',J),('Stor',stor),('Dikey Stor',dikey),('Zebra',lambda *a:draw('zebra',*a)),('Tül Stor',tulstor),('Plise',pl),('Katlama',lambda *a:draw('katlama',*a))]
for lab in (1,0):
    s=T(24,32,'Mekanik perdeler, yeni çizim' if lab else 'Hangisi hangisi?',20,700)
    for r,(n,c) in enumerate(colors):
        y=82+r*184; s+=T(24,y+82,n,15,700)
        for i,(t,f) in enumerate(fs):
            x=110+i*142
            if lab and r==0: s+=T(x+60,66,t,14,700,'#101E1A','middle')
            if not lab and r==0: s+=T(x+60,66,str(i+1),14,700,'#101E1A','middle')
            s+=f(x,y,120,160,c)+('' if t=='Tül Stor' else frame(x,y,120,160))
    page('mekanik' if lab else 'mekanik-isimsiz',1110,650,s)
