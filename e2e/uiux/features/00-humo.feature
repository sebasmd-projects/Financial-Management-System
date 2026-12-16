# language: es
@smoke @regression @as-demo
Característica: Humo de las pantallas principales
  Para saber en minutos que la app sirve lo esencial
  como propietario de las finanzas
  quiero abrir cada área y ver su título sin errores

  @readonly @responsive
  Esquema del escenario: <pantalla> abre sin errores
    Dado que abro la pantalla "<pantalla>"
    Entonces veo el título "<titulo>"
    Y no hay errores del servidor ni de la página
    Y la pantalla no desborda en horizontal
    Y axe no encuentra violaciones graves ni críticas

    Ejemplos:
      | pantalla       | titulo                   |
      | Resumen        | Resumen financiero       |
      | Movimientos    | Historial de movimientos |
      | Cuentas        | Cuentas y tarjetas       |
      | Gastos fijos   | Gastos fijos             |
      | Calendario     | Calendario financiero    |
      | Créditos       | Créditos y obligaciones  |
      | Deudas         | Deudas personales        |
      | Presupuestos   | Presupuestos             |
      | Objetivos      | Objetivos                |
      | Informes       | Informes y estadísticas  |
      | Notificaciones | Notificaciones           |
      | Perfil         | Perfil y seguridad       |
      | Papelera       | Papelera                 |

  @readonly
  Escenario: Ninguna petición a la API falla en el Resumen
    Dado que abro la pantalla "Resumen"
    Entonces ninguna petición a la API falla

  @demo-data
  Esquema del escenario: Los datos sembrados aparecen en <pantalla>: <texto>
    Dado que abro la pantalla "<pantalla>"
    Entonces veo el texto "<texto>"

    Ejemplos:
      | pantalla    | texto               |
      | Cuentas     | Cuenta Demo Ahorros |
      | Cuentas     | Tarjeta Demo Uno    |
      | Cuentas     | Crédito Demo Moto   |
      | Movimientos | Mercado semanal demo|
      | Deudas      | Ana Demo            |
      | Objetivos   | Moto Demo           |
      | Ahorro      | Vacaciones Demo     |
