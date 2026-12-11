import sys, itertools
from ui_comun import *
import ui_comun
SIZES = [('360x740',360,740),('390x844',390,844),('320x568',320,568),('412x915',412,915),
         ('tecl 360x440',360,440),('tecl 390x500',390,500),('tecl 320x300',320,300),('tecl 412x560',412,560),
         ('horiz 740x360',740,360),('horiz 844x390',844,390),('horiz 568x320',568,320)]
def texto(n, lang):
    base = {'es': 'Esta es una respuesta de prueba del asistente sobre tu viaje con datos del plan. ', 'en': 'This is a test answer from the assistant about your trip with data from the plan. '}[lang]
    if n == 1: return {'es':'Listo, es a las 21:00.','en':'Sure, it is at 9pm.'}[lang]
    s = ''
    while len(s) < n: s += base
    return s[:n].rstrip() + '.'
def props(k, t):
    return [{'tabla':'plan','h':f'{19+i}:{t%6}0','quien':'ambos','txt':f'Cena prueba {t}-{i}','lugar':'Trattoria','dur_min':90} for i in range(k)]
MEDIR = """()=>{
 const d=document.querySelector('#dlg'), lin=[...document.querySelectorAll('#as-r .as-estado')].pop(), resp=document.querySelector('#as-r .as-resp');
 if(!lin||!resp) return {err:'sin linea o respuesta'};
 const dr=d.getBoundingClientRect(); const top=Math.max(0,dr.top+d.clientTop), bot=Math.min(innerHeight, dr.top+d.clientTop+d.clientHeight);
 const lr=lin.getBoundingClientRect(), rr=resp.getBoundingClientRect();
 const dentro=lr.top>=top-0.5 && lr.bottom<=bot+0.5;
 const cub=(r)=>{ const pts=[[r.left+3,r.top+3],[r.right-3,r.top+3],[r.left+3,r.bottom-3],[r.right-3,r.bottom-3],[(r.left+r.right)/2,(r.top+r.bottom)/2]]; let bad=0; for(const [x,y] of pts){ if(y<top||y>bot||x<0||x>innerWidth){bad++;continue;} const e=document.elementFromPoint(x,y); if(!e||!(lin.contains(e)||e.contains(lin)&&e!==d&&e.id!=='as-r'&&false)) { if(!(e&&lin.contains(e))) bad++; } } return bad; };
 const tapa=cub(lr);
 const ta=document.querySelector('#as-t').getBoundingClientRect(), ir=document.querySelector('#as-ir').getBoundingClientRect();
 const solap=(a,b)=>a.top<b.bottom-0.5&&a.bottom>b.top+0.5&&a.left<b.right&&a.right>b.left;
 // inicio de la respuesta alcanzable: ponemos su borde superior al tope de la zona visible
 const guardado=d.scrollTop; const maxS=d.scrollHeight-d.clientHeight; const objetivo=Math.min(maxS,Math.max(0,d.scrollTop+(rr.top-top)-2)); d.scrollTop=objetivo; const rr2=resp.getBoundingClientRect(); const alcanza= rr2.top>=top-1 && rr2.top<=bot; const e0=document.elementFromPoint(Math.min(innerWidth-2,rr2.left+4),Math.min(bot-2,Math.max(top+2,rr2.top+4))); const alcCub=!!(e0&&resp.contains(e0)); d.scrollTop=guardado;
 return {dentro, tapa, linTop:Math.round(lr.top), linBot:Math.round(lr.bottom), zTop:Math.round(top), zBot:Math.round(bot), solTa:solap(lr,ta), solIr:solap(lr,ir), rVisPx:Math.round(Math.max(0,Math.min(rr.bottom,bot)-Math.max(rr.top,top))), rAlto:Math.round(rr.height), zAlto:Math.round(bot-top), alcanza, alcCub, st:Math.round(d.scrollTop), foco:document.activeElement.id||document.activeElement.tagName, sx:d.scrollWidth-d.clientWidth, txt:lin.querySelector('.as-estado-txt').innerText, vivas:document.querySelectorAll('#dlg [aria-live]:not([aria-live=off])').length, nProp:document.querySelectorAll('#as-r [data-cambio]').length}
}"""
res=[]; peores=[]
sel = sys.argv[1] if len(sys.argv)>1 else None
with sync_playwright() as pw:
    b = pw.chromium.launch(); ci=0
    for (nom,w,h) in SIZES:
        for idioma in ('es','en'):
            for yo in ('osv','lau'):
                ci+=1
                if sel and sel not in nom: continue
                c, pg = nuevo(b, w, idioma, alto=h, yo=yo); abrir(pg)
                pg.evaluate("window.__it27.E.plan.length")
                for t in range(1,9):
                    n=[1,300,1200][(t+ci)%3]; k=[0,1,2][(t*2+ci)%3]
                    pref = ({'es':'Listo, tu cena quedó reservada. ','en':'Done, your dinner is booked. '}[idioma] if t%2 else ''); ui_comun.RESP.update(respuesta=pref+texto(n,idioma), cambios=props(k,t))
                    q=f'pregunta {t}' if idioma=='es' else f'question {t}'
                    st0=pg.evaluate("document.querySelector('#dlg').scrollTop")
                    foco0=pg.evaluate("document.activeElement.id")
                    pg.fill('#as-t', q); pg.click('#as-ir'); pg.wait_for_selector('#as-ir:not([disabled])', timeout=20000); pg.wait_for_timeout(150)
                    m=pg.evaluate(MEDIR); m.update(nom=nom,idioma=idioma,yo=yo,t=t,n=n,k=k,foco0=foco0,ref=bool(t%2))
                    esperado = ({'es':'Nada se ha agregado todavía','en':'Nothing added yet'} if k else {'es':'Sin cambios en tu viaje','en':'No changes to your trip'})[idioma]
                    m['textoOK'] = m.get('txt','').startswith(esperado)
                    m['propOK'] = m.get('nProp')==k
                    res.append(m)
                    mal = m.get('err') or not m['dentro'] or m['tapa'] or m['solTa'] or m['solIr'] or not m['alcanza'] or not m['alcCub'] or not m['textoOK'] or not m['propOK'] or m['sx']>0
                    if mal: peores.append(m); print('MAL', m, flush=True)
                    if mal and len([p for p in peores])<=6:
                        pg.screenshot(path=os.path.join(AQUI,f'A4_peor_{len(peores)}_{nom.replace(" ","_")}_{idioma}_{yo}_t{t}.png'))
                if pg.errs: print('ERRS', nom, pg.errs[:2])
                c.close()
    b.close()
import json
json.dump(res, open(os.path.join(AQUI,'a4_res%s.json'%('_'+sel.replace(' ','_') if sel else '')),'w'))
print('turnos',len(res),'MAL',len(peores))
