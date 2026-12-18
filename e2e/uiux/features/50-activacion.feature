# language: es
@regression @activation @as-nuevo
Característica: Activación de Finanzas (cuenta con 2FA que aún no activó el gestor financiero)
  Para empezar a usar Finanzas con mis datos cifrados
  como persona recién registrada con la verificación en dos pasos
  quiero aceptar los términos y activar la app

  Escenario: Sin aceptar los términos no se puede activar
    Dado que abro la pantalla "Resumen"
    Entonces veo en la página "Activa tus finanzas"
    Y veo en la página "Verificación en dos pasos lista."
    Y el botón "Activar Finanzas" está deshabilitado
    Y axe no encuentra violaciones graves ni críticas
    Y la pantalla no desborda en horizontal

  Escenario: Aceptar y activar lleva al resumen vacío
    Dado que abro la pantalla "Resumen"
    Cuando marco la casilla "Leí y acepto los términos"
    Entonces el botón "Activar Finanzas" está habilitado
    Cuando pulso el botón "Activar Finanzas"
    Entonces la página muestra el resumen
    Y veo el título "Resumen financiero"
    Y no hay errores del servidor ni de la página
