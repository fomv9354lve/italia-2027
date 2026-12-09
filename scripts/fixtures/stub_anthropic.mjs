// Sustituto de npm:@anthropic-ai/sdk: las respuestas las pone la prueba en globalThis.__anthropic(cuerpo).
// Como el SDK real, el constructor sin ANTHROPIC_API_KEY lanza (así una función que lo construya al cargar sin llave falla en las pruebas igual que en Deno).
export default class Anthropic {
  constructor(o = {}) {
    if (!o.apiKey && !globalThis.Deno?.env?.get?.('ANTHROPIC_API_KEY')) throw new Error('The ANTHROPIC_API_KEY environment variable is missing or empty');
    this.beta = { messages: { create: b => globalThis.__anthropic(b) } }; this.messages = this.beta.messages;
  }
}
