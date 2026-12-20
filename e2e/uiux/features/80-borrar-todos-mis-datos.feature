# language: es
@regression @erase @as-crea
Característica: Borrar todos mis datos de Finanzas
  Para poder empezar de cero cuando quiero
  como persona con cuentas, movimientos y hasta un reembolso
  quiero borrar todo de punta a punta, que me diga qué hace falta (confirmar que soy yo) y que no falle (si hace falta, pide confirmar que soy yo)

  Escenario: Con datos (incluido un reembolso) pide la frase y mi identidad, borra y vuelve a ofrecer la activación
    Dado que tengo un gasto con su reembolso registrado
    Y que abro la pantalla "Perfil"
    Cuando pulso el botón "Borrar todos mis datos de Finanzas"
    Entonces veo el texto "Es inmediato e irreversible"
    Y el botón "Borrar todo definitivamente" está deshabilitado
    Cuando escribo la frase de confirmación "borrar mis finanzas"
    Y pulso el botón "Borrar todo definitivamente"
    Cuando confirmo mi identidad con la contraseña de prueba si me lo piden
    Entonces veo el texto "Activar Finanzas"
    Y no hay errores del servidor ni de la página
    Y no aparece el aviso genérico de error
