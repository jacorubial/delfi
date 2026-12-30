// Pegá acá los dos datos de tu proyecto de Supabase (ver GUIA.md).
// La clave "anon" / "publishable" es pública a propósito: lo que protege las fotos son las reglas de base.sql.
// NUNCA pegues acá la clave "service_role" / "secret".
window.CONFIG = {
  url: 'https://gulaagxuttempjupbfli.supabase.co',
  clave: 'sb_publishable_4YxKdhTzgYxf0SjTLUmP1Q_7eBQqoJF',
  funcion: 'swift-processor', // la función que manda los avisos
  partida: '2026-12-29', vuelta: '2027-01-22', // cuenta regresiva; el día de vuelta se puede cambiar desde las tres rayitas
  dominio: 'album-delfi.app',
  pista: 'el día que nos vimos y empezó todo bien por primera vez', // la ve cualquiera que abra el link. No escribas acá la contraseña.
  // navidad: true  -> sacale las barras del principio para dejar los adornos navideños siempre (solos, van del 1/12 al 6/1)
};
