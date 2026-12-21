# language: es
@smoke @regression @as-demo
Característica: Descarga de la app Android
  Para instalar la app en el teléfono
  como persona con cuenta
  quiero una pantalla con el botón, la versión y los pasos, y que no aparezca si no hay nada publicado

  @readonly @responsive
  Escenario: Con un APK publicado, la pantalla ofrece la descarga, los datos y el QR
    Dado que hay un APK publicado
    Y que abro la pantalla "Descargar la app"
    Entonces veo el título "Finanzas para Android"
    Y el botón "Descargar para Android" apunta al APK
    Y veo el código QR de la página
    Y veo el texto "Android 8.0 (API 26) o superior"
    Y no hay errores del servidor ni de la página
    Y la pantalla no desborda en horizontal
    Y axe no encuentra violaciones graves ni críticas

  @readonly
  Escenario: Con un APK publicado, el menú de la cuenta lo ofrece
    Dado que hay un APK publicado
    Y que abro la pantalla "Resumen"
    Cuando abro el menú de la cuenta
    Entonces el menú de la cuenta ofrece "Descargar la app"

  @readonly
  Escenario: Sin APK publicado, la pantalla lo dice y no ofrece ninguna descarga
    Dado que no hay un APK publicado
    Y que abro la pantalla "Descargar la app"
    Entonces veo el texto "Aún no hay una versión para descargar"
    Y no hay ningún enlace de descarga del APK
    Y no hay errores del servidor ni de la página

  @readonly
  Escenario: Sin APK publicado, el menú de la cuenta no trae el elemento
    Dado que no hay un APK publicado
    Y que abro la pantalla "Resumen"
    Cuando abro el menú de la cuenta
    Entonces el menú de la cuenta no ofrece "Descargar la app"
