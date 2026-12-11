// Demo pública (?demo): un viaje FICTICIO (mayo de 2032, otra ruta), nombres ficticios y lugares de ejemplo.
// Nada de esto es del viaje real: lo real vive en Supabase y solo se ve tras el login. Generado a mano el 9-dic.
export default {
 "miembros": [
  {
   "email": null,
   "rol": "osv",
   "nombre": "Teo"
  },
  {
   "email": null,
   "rol": "lau",
   "nombre": "Mia"
  }
 ],
 "hoteles": [
  {
   "id": "h1",
   "ciudad": "Roma",
   "nombre": "Hotel de prueba",
   "direccion": "Via di prova 1",
   "desde": 3,
   "hasta": 7,
   "checkin": "14:00",
   "ciudad_en": "Rome"
  }
 ],
 "traslados": [
  {
   "id": "t1",
   "d": 7,
   "de": "Roma",
   "a": "Florencia",
   "sale": "10:00",
   "medio": "Tren Frecciarossa de alta velocidad",
   "boleto": null,
   "compra_antes": "2032-03-01",
   "de_en": "Rome",
   "a_en": "Florence",
   "medio_en": "Frecciarossa high-speed train"
  }
 ],
 "lugares": [
  {
   "id": "arm",
   "nombre": "Armando al Pantheon",
   "tipo": "comida",
   "ciudad": "Roma",
   "lat": 41.8987,
   "lng": 12.4768,
   "el": "amatriciana, abbacchio",
   "ella": "cacio e pepe",
   "eur": "30-45",
   "google": 4.3,
   "google_n": 2248,
   "veredicto": "QUEDA",
   "horario": {
    "lun": [
     [
      "12:30",
      "15:00"
     ],
     [
      "19:00",
      "23:00"
     ]
    ],
    "dom": null
   },
   "reserva": "obligatoria",
   "antelacion_dias": 30,
   "canal": "web",
   "fuente": "https://www.armandoalpantheon.it",
   "verificado": "2026-12-08"
  },
  {
   "id": "col",
   "nombre": "Colline Emiliane",
   "tipo": "comida",
   "ciudad": "Roma",
   "lat": 41.904,
   "lng": 12.488,
   "google": 4.6,
   "google_n": 1799,
   "veredicto": "QUEDA",
   "el": "ragù, bollito",
   "ella": "tortelli de ricotta"
  },
  {
   "id": "tav",
   "nombre": "La Taverna dei Fori Imperiali",
   "tipo": "comida",
   "ciudad": "Roma",
   "lat": 41.8921,
   "lng": 12.4896,
   "google": 4.4,
   "veredicto": "DUDOSO",
   "tanque": true
  },
  {
   "id": "pan",
   "nombre": "Panteón",
   "tipo": "actividad",
   "ciudad": "Roma",
   "lat": 41.8986,
   "lng": 12.4769
  },
  {
   "id": "ej-osteria",
   "nombre": "Osteria dell'Esempio (ejemplo)",
   "tipo": "comida",
   "ciudad": "Roma",
   "lat": 41.8962,
   "lng": 12.4745,
   "para": "juntos",
   "el": "Abbacchio a scottadito",
   "ella": "Cacio e pepe",
   "nota": "Ojo: la parmigiana lleva guanciale."
  },
  {
   "id": "ej-trattoria",
   "nombre": "Trattoria Prova (ejemplo)",
   "tipo": "comida",
   "ciudad": "Roma",
   "lat": 41.8889,
   "lng": 12.4697,
   "para": "juntos"
  },
  {
   "id": "ej-vineria",
   "nombre": "Vineria Campione (ejemplo)",
   "tipo": "comida",
   "ciudad": "Florencia",
   "lat": 43.7695,
   "lng": 11.2558,
   "para": "juntos"
  },
  {
   "id": "ej-bistro",
   "nombre": "Bistró Mezzogiorno (ejemplo)",
   "tipo": "comida",
   "ciudad": "Roma",
   "lat": 41.8975,
   "lng": 12.4731,
   "para": "juntos"
  }
 ],
 "plan": [
  {
   "id": "p1",
   "d": 3,
   "h": "07:55",
   "quien": "osv",
   "txt": "Aterrizas en Fiumicino",
   "lat": 41.8003,
   "lng": 12.2389,
   "txt_en": "You land at Fiumicino"
  },
  {
   "id": "p2",
   "d": 3,
   "h": "10:20",
   "quien": "lau",
   "txt": "Aterriza Mia en Fiumicino",
   "lat": 41.8003,
   "lng": 12.2389,
   "txt_en": "Mia lands at Fiumicino"
  },
  {
   "id": "p3",
   "d": 3,
   "h": "11:00",
   "quien": "ambos",
   "txt": "Leonardo Express a Termini",
   "dur_min": 60,
   "txt_en": "Leonardo Express to Termini"
  },
  {
   "id": "p4",
   "d": 3,
   "h": "15:00",
   "quien": "ambos",
   "txt": "Panteón, Navona y Trevi",
   "lugar_id": "pan",
   "dur_min": 120,
   "txt_en": "Pantheon, Navona and Trevi"
  },
  {
   "id": "p5",
   "d": 3,
   "h": "22:30",
   "quien": "osv",
   "txt": "Drink Kong",
   "lat": 41.8955,
   "lng": 12.4903,
   "txt_en": "Drink Kong"
  },
  {
   "id": "p6",
   "d": 5,
   "h": "17:00",
   "quien": "ambos",
   "txt": "Galleria Borghese",
   "boleto_obligatorio": true,
   "compra_antes": "2032-02-05",
   "lat": 41.9142,
   "lng": 12.4921,
   "txt_en": "Galleria Borghese"
  },
  {
   "id": "p7",
   "d": 6,
   "h": "10:00",
   "quien": "ambos",
   "txt": "Mercado de Testaccio",
   "dur_min": 90,
   "lat": 41.8768,
   "lng": 12.4752,
   "txt_en": "Testaccio market"
  },
  {
   "id": "p8",
   "d": 6,
   "h": "13:00",
   "quien": "lau",
   "txt": "Villa Farnesina",
   "dur_min": 90,
   "lat": 41.8935,
   "lng": 12.4673,
   "txt_en": "Villa Farnesina"
  },
  {
   "id": "p9",
   "d": 6,
   "h": "13:00",
   "quien": "osv",
   "txt": "Centrale Montemartini",
   "dur_min": 90,
   "lat": 41.8676,
   "lng": 12.4778,
   "txt_en": "Centrale Montemartini"
  },
  {
   "id": "p10",
   "d": 6,
   "h": "16:30",
   "quien": "ambos",
   "txt": "Café en Piazza Navona",
   "dur_min": 60,
   "lat": 41.8992,
   "lng": 12.4731,
   "txt_en": "Coffee at Piazza Navona"
  }
 ],
 "slots": [
  {
   "id": "d03-cena",
   "d": 3,
   "momento": "cena",
   "h": "20:30",
   "ancla": true,
   "estado": "abierto"
  }
 ],
 "candidatas": [
  {
   "slot_id": "d03-cena",
   "lugar_id": "arm"
  },
  {
   "slot_id": "d03-cena",
   "lugar_id": "col"
  },
  {
   "slot_id": "d03-cena",
   "lugar_id": "tav"
  }
 ],
 "votos": [
  {
   "slot_id": "d03-cena",
   "lugar_id": "arm",
   "rol": "osv",
   "valor": "si"
  },
  {
   "slot_id": "d03-cena",
   "lugar_id": "tav",
   "rol": "osv",
   "valor": "veto"
  }
 ],
 "acuerdos": [
  {
   "id": "veto",
   "texto": "Un ✕ de cualquiera descarta la candidata.",
   "osv": true,
   "lau": false,
   "texto_en": "An ✕ from either of you drops the candidate."
  },
  {
   "id": "elige",
   "texto": "Si los dos dan ♥ a una sola, queda elegida.",
   "texto_en": "Choose the one place you both like.",
   "osv": true,
   "lau": false
  },
  {
   "id": "empate",
   "texto": "En empate, se turnan para elegir.",
   "texto_en": "Take turns choosing in a tie.",
   "osv": true,
   "lau": false
  }
 ],
 "pagos": [
  {
   "id": "g1",
   "fecha": "2026-12-07T10:00:00Z",
   "monto": 23.5,
   "moneda": "EUR",
   "comercio": "Prueba",
   "fuente": "aviso",
   "pagado_por": "osv"
  },
  {
   "id": "pg-pend",
   "fecha": "2032-05-04T12:00:00Z",
   "monto": 40,
   "moneda": "USD",
   "comercio": "Tienda de ejemplo",
   "monto_eur": null,
   "bruto": {
    "conversion": "pendiente"
   },
   "reparto": "mitad",
   "pagado_por": "lau",
   "fuente": "banco"
  }
 ],
 "presupuesto": [
  {
   "id": 1,
   "total_eur": 6000
  }
 ],
 "posiciones": [
  {
   "rol": "lau",
   "lat": 41.9009,
   "lng": 12.4833,
   "etiqueta": "Trevi",
   "t": "2026-12-08T20:00:00Z"
  }
 ],
 "tareas": [
  {
   "id": "k1",
   "txt": "Revisar ETIAS",
   "dueno": "ambos",
   "fecha": "2032-03-15",
   "txt_en": "Check ETIAS"
  }
 ],
 "sugerencias": [
  {
   "id": "s1",
   "txt": "El domingo 9 es Día de la Madre: reservar la comida en Florencia ya",
   "estado": "nueva",
   "txt_en": "Sunday the 9th is Mother's Day: book lunch in Florence now"
  }
 ],
 "perfil": [
  {
   "rol": "osv",
   "respuestas": {
    "op_moneda": "MXN"
   }
  },
  {
   "rol": "lau",
   "respuestas": {
    "op_moneda": "CAD",
    "mascota": "Fido"
   }
  }
 ],
 "viaje": [
  {
   "id": 1,
   "inicio": "2032-05-03",
   "fin": "2032-05-18",
   "tramos": [
    [
     "Roma",
     4
    ],
    [
     "Florencia",
     4
    ],
    [
     "Siena",
     1
    ],
    [
     "San Gimignano",
     1,
     "Siena"
    ],
    [
     "Venecia",
     6
    ]
   ]
  }
 ],
 "evidencias": [
  {
   "id": "ev-ej-bistro-plato_lau",
   "lugar_id": "ej-bistro",
   "campo": "plato_lau",
   "valor": {
    "nombre": "Risotto ai funghi"
   },
   "fragmento": "Risotto ai funghi",
   "fuente_url": "https://example.org/bistro/carta",
   "tipo_fuente": "web_oficial",
   "verificado": "2026-12-01T00:00:00Z",
   "caduca": "2032-04-30T00:00:00Z"
  },
  {
   "id": "ev-ej-bistro-plato_osv",
   "lugar_id": "ej-bistro",
   "campo": "plato_osv",
   "valor": {
    "nombre": "Tagliata di manzo"
   },
   "fragmento": "Tagliata",
   "fuente_url": "https://example.org/bistro/carta",
   "tipo_fuente": "web_oficial",
   "verificado": "2026-12-01T00:00:00Z",
   "caduca": "2032-04-30T00:00:00Z"
  },
  {
   "id": "ev-ej-bistro-alerta:pecera",
   "lugar_id": "ej-bistro",
   "campo": "alerta:pecera",
   "valor": {
    "valor": "no",
    "base": "carta"
   },
   "fragmento": "La carta no tiene mariscos vivos.",
   "fuente_url": "https://example.org/bistro/carta",
   "tipo_fuente": "web_oficial",
   "verificado": "2026-12-01T00:00:00Z",
   "caduca": "2032-04-30T00:00:00Z"
  },
  {
   "id": "ev-ej-bistro-horario",
   "lugar_id": "ej-bistro",
   "campo": "horario",
   "valor": {
    "texto": "12:30-15:00 y 19:00-23:00; lunes cerrado; los miércoles cerrado al mediodía (solo cena)",
    "dias_cerrado": [
     1
    ],
    "cierres_servicio": [
     {
      "dia": 3,
      "servicio": "almuerzo"
     }
    ]
   },
   "fragmento": "los miércoles cerrado al mediodía",
   "fuente_url": "https://example.org/bistro",
   "tipo_fuente": "web_oficial",
   "verificado": "2026-12-01T00:00:00Z",
   "caduca": "2032-04-30T00:00:00Z"
  },
  {
   "id": "ev-ej-bistro-confianza",
   "lugar_id": "ej-bistro",
   "campo": "confianza",
   "valor": {
    "confianza": "alta",
    "comidas": [
     "almuerzo",
     "cena"
    ]
   },
   "fragmento": "Confianza alta",
   "fuente_url": "https://example.org/bistro",
   "tipo_fuente": "web_oficial",
   "verificado": "2026-12-01T00:00:00Z",
   "caduca": "2032-04-30T00:00:00Z"
  },
  {
   "id": "ev-ej-osteria-plato_lau",
   "lugar_id": "ej-osteria",
   "campo": "plato_lau",
   "valor": {
    "nombre": "Cacio e pepe; carciofi alla romana (evitar la parmigiana: lleva guanciale)"
   },
   "fragmento": "Cacio e pepe",
   "fuente_url": "https://example.org/osteria/carta",
   "tipo_fuente": "web_oficial",
   "verificado": "2026-12-01T00:00:00Z",
   "caduca": "2032-04-30T00:00:00Z"
  },
  {
   "id": "ev-ej-osteria-plato_osv",
   "lugar_id": "ej-osteria",
   "campo": "plato_osv",
   "valor": {
    "nombre": "Abbacchio a scottadito; coda alla vaccinara"
   },
   "fragmento": "Abbacchio",
   "fuente_url": "https://example.org/osteria/carta",
   "tipo_fuente": "web_oficial",
   "verificado": "2026-12-01T00:00:00Z",
   "caduca": "2032-04-30T00:00:00Z"
  },
  {
   "id": "ev-ej-osteria-alerta:pecera",
   "lugar_id": "ej-osteria",
   "campo": "alerta:pecera",
   "valor": {
    "valor": "no",
    "base": "foto"
   },
   "fragmento": "La foto de la sala no muestra pecera (ejemplo).",
   "fuente_url": "https://example.org/osteria/sala",
   "tipo_fuente": "web_oficial",
   "verificado": "2026-12-01T00:00:00Z",
   "caduca": "2032-04-30T00:00:00Z"
  },
  {
   "id": "ev-ej-osteria-horario",
   "lugar_id": "ej-osteria",
   "campo": "horario",
   "valor": {
    "texto": "12:30-15:00 y 19:00-23:00; cierra domingo",
    "dias_cerrado": [
     0
    ]
   },
   "fragmento": "12:30-15:00",
   "fuente_url": "https://example.org/osteria",
   "tipo_fuente": "web_oficial",
   "verificado": "2026-12-01T00:00:00Z",
   "caduca": "2032-04-30T00:00:00Z"
  },
  {
   "id": "ev-ej-osteria-aval",
   "lugar_id": "ej-osteria",
   "campo": "aval",
   "valor": {
    "guia": "Guía de ejemplo",
    "distincion": "trattoria recomendada",
    "anio": 2026
   },
   "fragmento": "recomendada",
   "fuente_url": "https://example.org/guia",
   "tipo_fuente": "web_oficial",
   "verificado": "2026-12-01T00:00:00Z",
   "caduca": "2032-04-30T00:00:00Z"
  },
  {
   "id": "ev-ej-osteria-confianza",
   "lugar_id": "ej-osteria",
   "campo": "confianza",
   "valor": {
    "confianza": "alta",
    "comidas": [
     "almuerzo",
     "cena"
    ]
   },
   "fragmento": "Confianza alta",
   "fuente_url": "https://example.org/osteria",
   "tipo_fuente": "web_oficial",
   "verificado": "2026-12-01T00:00:00Z",
   "caduca": "2032-04-30T00:00:00Z"
  },
  {
   "id": "ev-ej-trattoria-plato_lau",
   "lugar_id": "ej-trattoria",
   "campo": "plato_lau",
   "valor": {
    "nombre": "Gnocchi al pomodoro"
   },
   "fragmento": "Gnocchi",
   "fuente_url": "https://example.org/trattoria/carta",
   "tipo_fuente": "web_oficial",
   "verificado": "2026-12-01T00:00:00Z",
   "caduca": "2032-04-30T00:00:00Z"
  },
  {
   "id": "ev-ej-trattoria-plato_osv",
   "lugar_id": "ej-trattoria",
   "campo": "plato_osv",
   "valor": {
    "nombre": "Saltimbocca alla romana"
   },
   "fragmento": "Saltimbocca",
   "fuente_url": "https://example.org/trattoria/carta",
   "tipo_fuente": "web_oficial",
   "verificado": "2026-12-01T00:00:00Z",
   "caduca": "2032-04-30T00:00:00Z"
  },
  {
   "id": "ev-ej-trattoria-alerta:pecera",
   "lugar_id": "ej-trattoria",
   "campo": "alerta:pecera",
   "valor": {
    "valor": "no",
    "base": "inferido"
   },
   "fragmento": "Inferido: trattoria de carnes; no hay foto de sala.",
   "fuente_url": "https://example.org/trattoria",
   "tipo_fuente": "web_oficial",
   "verificado": "2026-12-01T00:00:00Z",
   "caduca": "2032-04-30T00:00:00Z"
  },
  {
   "id": "ev-ej-trattoria-confianza",
   "lugar_id": "ej-trattoria",
   "campo": "confianza",
   "valor": {
    "confianza": "media",
    "comidas": [
     "cena"
    ]
   },
   "fragmento": "Confianza media",
   "fuente_url": "https://example.org/trattoria",
   "tipo_fuente": "web_oficial",
   "verificado": "2026-12-01T00:00:00Z",
   "caduca": "2032-04-30T00:00:00Z"
  },
  {
   "id": "ev-ej-vineria-plato_lau",
   "lugar_id": "ej-vineria",
   "campo": "plato_lau",
   "valor": {
    "nombre": "Ribollita; pici all'aglione"
   },
   "fragmento": "Ribollita",
   "fuente_url": "https://example.org/vineria/carta",
   "tipo_fuente": "web_oficial",
   "verificado": "2026-12-01T00:00:00Z",
   "caduca": "2032-04-30T00:00:00Z"
  },
  {
   "id": "ev-ej-vineria-plato_osv",
   "lugar_id": "ej-vineria",
   "campo": "plato_osv",
   "valor": {
    "nombre": "Bistecca alla fiorentina"
   },
   "fragmento": "Bistecca",
   "fuente_url": "https://example.org/vineria/carta",
   "tipo_fuente": "web_oficial",
   "verificado": "2026-12-01T00:00:00Z",
   "caduca": "2032-04-30T00:00:00Z"
  },
  {
   "id": "ev-ej-vineria-alerta:pecera",
   "lugar_id": "ej-vineria",
   "campo": "alerta:pecera",
   "valor": {
    "valor": "no",
    "base": "carta"
   },
   "fragmento": "Carta sin mariscos.",
   "fuente_url": "https://example.org/vineria/carta",
   "tipo_fuente": "web_oficial",
   "verificado": "2026-12-01T00:00:00Z",
   "caduca": "2032-04-30T00:00:00Z"
  },
  {
   "id": "ev-ej-vineria-horario",
   "lugar_id": "ej-vineria",
   "campo": "horario",
   "valor": {
    "texto": "12:00-15:00 y 19:00-22:30; cierra lunes",
    "dias_cerrado": [
     1
    ]
   },
   "fragmento": "12:00-15:00",
   "fuente_url": "https://example.org/vineria",
   "tipo_fuente": "web_oficial",
   "verificado": "2026-12-01T00:00:00Z",
   "caduca": "2032-04-30T00:00:00Z"
  },
  {
   "id": "ev-ej-vineria-confianza",
   "lugar_id": "ej-vineria",
   "campo": "confianza",
   "valor": {
    "confianza": "alta",
    "comidas": [
     "almuerzo",
     "cena"
    ]
   },
   "fragmento": "Confianza alta",
   "fuente_url": "https://example.org/vineria",
   "tipo_fuente": "web_oficial",
   "verificado": "2026-12-01T00:00:00Z",
   "caduca": "2032-04-30T00:00:00Z"
  },
  {
   "id": "ev-ej-osteria-cita",
   "lugar_id": "ej-osteria",
   "campo": "horario",
   "valor": {
    "tipo": "cita"
   },
   "fragmento": "Los lunes abrimos a las 19:00",
   "fuente_url": "https://example.org/resena",
   "tipo_fuente": "resena",
   "verificado": "2026-12-08T00:00:00Z",
   "caduca": "2032-04-30T00:00:00Z"
  }
 ],
 "recomendaciones": [
  {
   "id": "eur-palazzo-civilta-italiana",
   "nombre": "Palazzo della Civiltà Italiana (EUR)",
   "ciudad": "Roma",
   "lat": 41.8353,
   "lng": 12.4663,
   "tipo": "arquitectura",
   "para": "osv",
   "dur_min": 60,
   "reserva": false,
   "cierra": null,
   "precio_eur": 0,
   "abierto_mayo_2032": true,
   "nota": {
    "en": "Exterior viewable anytime; interior only for events or Fendi archive by appointment.",
    "es": "Se ve por fuera a cualquier hora; el interior solo en eventos o en el archivo de Fendi con cita."
   },
   "fuente": "https://www.turismoroma.it/en/places/palace-italian-civilization",
   "foto": "https://upload.wikimedia.org/wikipedia/commons/thumb/8/84/Palazzo_della_Civilt%C3%A0_Italiana_a_EUR_Roma.jpg/960px-Palazzo_della_Civilt%C3%A0_Italiana_a_EUR_Roma.jpg",
   "foto_autor": "Alberti1492",
   "foto_licencia": "CC BY-SA 4.0",
   "foto_pagina": "https://commons.wikimedia.org/wiki/File:Palazzo_della_Civilt%C3%A0_Italiana_a_EUR_Roma.jpg",
   "para_lau": {
    "en": "Rationalist icon: white arches; Teo's pick.",
    "es": "Ícono racionalista; plan de Teo."
   },
   "para_osv": {
    "en": "Rationalist icon: white arches; Teo's pick.",
    "es": "Ícono racionalista: arcos blancos; plan de Teo."
   },
   "criterios": {
    "fit_lau": 2,
    "fit_osv": 3,
    "singularidad": 3,
    "esfuerzo": 3,
    "foto": 3,
    "mayo_2032": 3,
    "total": 2.75
   },
   "por_que": {
    "en": "Rationalist icon that looks like a de Chirico painting; free and open-air.",
    "es": "Ícono racionalista que parece cuadro de De Chirico; gratis y al aire libre."
   },
   "compra_oficial": null,
   "compra_nota": {
    "en": "Seen from outside, no ticket.",
    "es": "Se ve por fuera, sin boleto."
   },
   "dias_cerrado": [],
   "verificado": null
  },
  {
   "id": "pantheon",
   "nombre": "Pantheon",
   "ciudad": "Roma",
   "lat": 41.8986,
   "lng": 12.4769,
   "tipo": "arquitectura",
   "para": "lau",
   "dur_min": 30,
   "reserva": false,
   "cierra": null,
   "precio_eur": 7,
   "abierto_mayo_2032": true,
   "nota": {
    "en": "Open daily; state ticket EUR 7 via Musei Italiani (per ministry page). Free first Sunday of the month; tickets go on sale mid previous month.",
    "es": "Abre diario; boleto estatal de 7 EUR en Musei Italiani (según la página del ministerio). Gratis el primer domingo del mes; los boletos salen a la venta a mediados del mes anterior."
   },
   "fuente": "https://cultura.gov.it/luogo/pantheon",
   "foto": "https://upload.wikimedia.org/wikipedia/commons/thumb/9/92/Light_from_the_Pantheon_oculus%2C_Rome_%281%29.jpg/960px-Light_from_the_Pantheon_oculus%2C_Rome_%281%29.jpg",
   "foto_autor": "Quentin Lowagie / Klow",
   "foto_licencia": "CC BY 4.0",
   "foto_pagina": "https://commons.wikimedia.org/wiki/File:Light_from_the_Pantheon_oculus,_Rome_(1).jpg",
   "para_lau": {
    "en": "Worth a stop if you are nearby.",
    "es": "Vale la pena si están cerca."
   },
   "para_osv": {
    "en": "Worth a stop if you are nearby.",
    "es": "Vale la pena si están cerca."
   },
   "criterios": {
    "fit_lau": 3,
    "fit_osv": 2,
    "singularidad": 3,
    "esfuerzo": 2,
    "foto": 3,
    "mayo_2032": 3,
    "total": 2.65
   },
   "por_que": {
    "en": "The oculus dome is the best look-up shot in Rome and takes thirty minutes.",
    "es": "El domo con óculo es la mejor foto hacia arriba de Roma y toma media hora."
   },
   "compra_oficial": {
    "url": "https://www.museiitaliani.it/musei/33f77159-0acd-40c4-8524-701f33aae108",
    "como": {
     "en": "State ticket on Musei Italiani (PagoPA payment); on sale from mid previous month; do not buy from resellers.",
     "es": "Boleto estatal en Musei Italiani (pago PagoPA); a la venta desde mediados del mes anterior; no compres con revendedores."
    }
   },
   "compra_nota": {
    "en": "State ticket on Musei Italiani (PagoPA payment); on sale from mid previous month; do not buy from resellers.",
    "es": "Boleto estatal en Musei Italiani (pago PagoPA); a la venta desde mediados del mes anterior; no compres con revendedores."
   },
   "dias_cerrado": [],
   "verificado": null
  },
  {
   "id": "giardino-bardini",
   "nombre": "Giardino Bardini",
   "ciudad": "Florencia",
   "lat": 43.7647,
   "lng": 11.2606,
   "tipo": "jardin",
   "para": "lau",
   "dur_min": 90,
   "reserva": false,
   "cierra": "First and last Monday of the month",
   "precio_eur": 10,
   "abierto_mayo_2032": true,
   "nota": {
    "en": "Closed 1st and last Monday monthly (May 2032: 3 and 31); EUR 10 garden only. Hours reported 10-18 or 19:30.",
    "es": "Cierra el primer y el último lunes de cada mes (mayo de 2032: 3 y 31); 10 EUR solo el jardín. Se reporta horario de 10 a 18 o 19:30."
   },
   "fuente": "https://www.italia.it/it/toscana/firenze/giardino-bardini",
   "foto": "https://upload.wikimedia.org/wikipedia/commons/thumb/1/1b/Firenze_-_Florence_-_Giardino_Bardini_-_April_2010_08.jpg/960px-Firenze_-_Florence_-_Giardino_Bardini_-_April_2010_08.jpg",
   "foto_autor": "Txllxt TxllxT",
   "foto_licencia": "CC BY-SA 4.0",
   "foto_pagina": "https://commons.wikimedia.org/wiki/File:Firenze_-_Florence_-_Giardino_Bardini_-_April_2010_08.jpg",
   "para_lau": {
    "en": "Worth a stop if you are nearby.",
    "es": "Vale la pena si están cerca."
   },
   "para_osv": {
    "en": "Worth a stop if you are nearby.",
    "es": "Vale la pena si están cerca."
   },
   "criterios": {
    "fit_lau": 3,
    "fit_osv": 2,
    "singularidad": 2,
    "esfuerzo": 2,
    "foto": 3,
    "mayo_2032": 3,
    "total": 2.45
   },
   "por_que": {
    "en": "Terraced garden with wisteria and a Florence skyline at golden hour.",
    "es": "Jardín en terrazas con glicinias y la vista de Florencia en hora dorada."
   },
   "compra_oficial": {
    "url": "https://villabardini.vivaticket.it/",
    "como": {
     "en": "Buy online; closed the first and last Monday of the month.",
     "es": "Compra en línea; cierra el primer y último lunes del mes."
    }
   },
   "compra_nota": {
    "en": "Buy online; closed the first and last Monday of the month.",
    "es": "Compra en línea; cierra el primer y último lunes del mes."
   },
   "dias_cerrado": [],
   "verificado": null,
   "cierra_txt": {
    "en": "the first and last Monday of the month",
    "es": "el primer y el último lunes del mes"
   }
  },
  {
   "id": "peggy-guggenheim",
   "nombre": "Peggy Guggenheim Collection",
   "ciudad": "Venecia",
   "lat": 45.4306,
   "lng": 12.3314,
   "tipo": "arte",
   "para": "ambos",
   "dur_min": 120,
   "reserva": true,
   "cierra": "Tuesdays",
   "precio_eur": 16,
   "abierto_mayo_2032": true,
   "nota": {
    "en": "Closed Tuesdays (May 18), 10-18, ticket office to 17:00. Price sources 15 to 17.",
    "es": "Cierra los martes (18 de mayo), 10-18, taquilla hasta las 17:00. Las fuentes dan 15 a 17 EUR."
   },
   "fuente": "https://www.guggenheim-venice.it/en/visit/",
   "foto": "https://upload.wikimedia.org/wikipedia/commons/thumb/c/ca/Palazzo_Venier_dei_Leoni_%28Peggy_Guggenheim_Collection%29%2C_Venice_%2837100733803%29.jpg/960px-Palazzo_Venier_dei_Leoni_%28Peggy_Guggenheim_Collection%29%2C_Venice_%2837100733803%29.jpg",
   "foto_autor": "Dimitris Kamaras from Athens, Greece",
   "foto_licencia": "CC BY 2.0",
   "foto_pagina": "https://commons.wikimedia.org/wiki/File:Palazzo_Venier_dei_Leoni_(Peggy_Guggenheim_Collection),_Venice_(37100733803).jpg",
   "para_lau": {
    "en": "Worth a stop if you are nearby.",
    "es": "Vale la pena si están cerca."
   },
   "para_osv": {
    "en": "Worth a stop if you are nearby.",
    "es": "Vale la pena si están cerca."
   },
   "criterios": {
    "fit_lau": 3,
    "fit_osv": 3,
    "singularidad": 2,
    "esfuerzo": 2,
    "foto": 3,
    "mayo_2032": 3,
    "total": 2.7
   },
   "por_que": {
    "en": "Surrealism (Dalí, Magritte, Ernst) and modern design in a canal-side house.",
    "es": "Surrealismo (Dalí, Magritte, Ernst) y diseño moderno en una casa junto al canal."
   },
   "compra_oficial": {
    "url": "https://ticket.guggenheim-venice.it/en/",
    "como": {
     "en": "Timed ticket; closed Tuesdays.",
     "es": "Boleto con horario; cierra los martes."
    }
   },
   "compra_nota": {
    "en": "Timed ticket; closed Tuesdays.",
    "es": "Boleto con horario; cierra los martes."
   },
   "dias_cerrado": [
    "Tuesday"
   ],
   "verificado": null,
   "cierra_txt": {
    "en": "Tuesdays",
    "es": "martes"
   }
  }
 ],
 "por_confirmar": [
  {
   "id": "pc1",
   "tipo": "pago",
   "rol": "osv",
   "motivo": "Aviso del banco con el monto poco claro",
   "recorte": "Compra por 23,50 en un comercio de ejemplo",
   "propuesta": {
    "monto": 23.5,
    "moneda": "EUR",
    "comercio": "Comercio de ejemplo"
   },
   "creado": "2026-12-08T18:00:00Z",
   "estado": "pendiente"
  },
  {
   "id": "pc2",
   "tipo": "reserva",
   "rol": "lau",
   "motivo": "Confirmación de tren sin hora",
   "recorte": "Tren de ejemplo, asiento 4A",
   "propuesta": {
    "tabla": "traslados",
    "fila": {
     "de": "Roma",
     "a": "Florencia",
     "d": 7
    }
   },
   "creado": "2026-12-08T10:00:00Z",
   "estado": "pendiente"
  }
 ]
};
