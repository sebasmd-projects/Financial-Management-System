# language: es
@smoke @regression @readonly @as-demo
Característica: Humo de las pantallas principales (solo lectura)
  Para saber en minutos que la app sirve lo esencial
  como propietario de las finanzas
  quiero abrir cada área y ver su título sin errores

  @responsive
  Esquema del escenario: <pantalla> abre sin errores en español
    Dado que abro la pantalla "<pantalla>"
    Entonces veo el título "<titulo>"
    Y no hay errores del servidor ni de la página
    Y la pantalla no desborda en horizontal

    Ejemplos:
      | pantalla    | titulo                  |
      | Resumen     | Resumen financiero      |
      | Movimientos | Historial de movimientos |
      | Cuentas     | Cuentas y tarjetas      |
