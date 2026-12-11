# Herramienta de la vuelta 6a: copia el bloque compartido de logica.js (SIN_ESCRIBIR hasta corregirAfirmaciones) a web/reglas.js.
import re,sys
ra='web/reglas.js'; lb='supabase/functions/agente/logica.js'
a=open(ra).read(); b=open(lb).read()
A0='export const SIN_ESCRIBIR = ['
ai=a.index(A0); aj=a.index('/** Las propuestas que la app puede mostrar')
bi=b.index(A0); bj=b.index('// Barrera determinista')
nuevo=b[bi:bj]
if '--comprobar' in sys.argv:
    n=lambda s: re.sub(r'\n\s*\n','\n',s).strip()
    print('IGUAL' if n(a[ai:aj])==n(nuevo) else 'DIFERENTE'); sys.exit(0)
a=a[:ai]+nuevo.rstrip('\n')+'\n'+a[aj:]
open(ra,'w').write(a); print('copiado')
