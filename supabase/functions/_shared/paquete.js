// Configuración del asistente del servidor (zona, moneda, textos con el país, regla de comida, qué tablas se leen).
// Aquí no van fechas, nombres ni datos del itinerario.
export const PAQUETE = {
  zona: 'Europe/Rome',
  zona_casa: 'America/Mexico_City', // solo si la app no manda la fecha ni la zona de quien pregunta y el viaje no está en curso
  moneda: 'EUR',
  monedas: ['EUR', 'MXN', 'CAD', 'USD'],
  monto_max: 100000,
  // Tablas opcionales que se leen para el chat. Las privadas del organizador no se leen NUNCA, para nadie: no hay forma de encenderlas aquí.
  lee: { slots: true, presupuesto: true },
  hoy: 'HOY', // cómo se rotula la fecha real en el contexto
  hora_ahora: 'HORA LOCAL DE ROMA AHORA',
  hora_de: ['Italy time', 'hora de Italia'],
  hoy_en: 'TODAY (the HOY line)',
  hora_en: 'local Rome time',
  app: (rango) => 'You are the assistant for Insieme, the travel app of a couple (osv and lau) in Italy' + rango + '. ',
  reglas_comida: 'lau is vegetarian (eats cheese and eggs); osv wants meat or seafood in 2 of every 3 meals.',
  frase_comida: (reglas) => 'The trip\'s saved food rules are: ' + reglas + ' They are trip rules, not profile answers: when you rely on one, say it comes from the trip\'s saved food rules. ',
  frase_carne: ' Never say the meat or seafood rule (2 of 3 meals) is met or missed unless the context lists the meals. ',
  ticket: 'You extract data from purchase receipts, mostly from Italy. Italian amounts use a decimal comma.',
  ticket_monedas: 'EUR, MXN, CAD or USD',
  correo: 'You read travel confirmation emails (hotels, Trenitalia, Italo, flights, TheFork, museums).',
};
