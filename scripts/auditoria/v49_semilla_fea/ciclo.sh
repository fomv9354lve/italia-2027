#!/bin/bash
# aplica seis dos veces, compara datos y huella
cd "$(dirname "$0")"
bash aplicar6.sh > ap1.log 2>&1; echo "aplicacion 1: $(grep -c 'rc=0' ap1.log) ok"; cat ap1.log | cut -c1-200
bash q.sh < huella.sql > h1.txt
bash aplicar6.sh > ap2.log 2>&1; echo "aplicacion 2: $(grep -c 'rc=0' ap2.log) ok"
bash q.sh < huella.sql > h2.txt; diff h1.txt h2.txt > /dev/null && echo "huella tras 2 aplicaciones = tras 1" || echo "HUELLA DISTINTA 1 vs 2"
bash q.sh < datos_md5.sql > d1.txt; diff d0.txt d1.txt && echo "datos idénticos tras aplicar"
