# language: es
@regression @notes @as-crea
Característica: Notas y datos adicionales de un ítem (con campos sensibles)
  Para guardar referencias junto a una deuda
  como persona con deudas creadas
  quiero añadir notas y datos (texto, dirección web, clave) y ver los sensibles ocultos hasta pedirlos

  Escenario: Guardar sin notas y sin datos (sublista vacía) no produce errores
    Dado que abro la pantalla "Deudas"
    Cuando pulso "^Notas y datos" en la fila "Ana Prueba"
    Y pulso "Editar notas y datos" en la fila "Ana Prueba"
    Y guardo con "Guardar"
    Entonces no aparece el aviso genérico de error
    Y no hay errores del servidor ni de la página
    Y ninguna petición a la API falla

  Esquema del escenario: Dato adicional inválido: <caso>
    Dado que abro la pantalla "Deudas"
    Cuando completo los campos "Debo=sí"
    Y pulso "^Notas y datos" en la fila "Luis Prueba"
    Y pulso "Editar notas y datos" en la fila "Luis Prueba"
    Y pulso "Agregar un dato" en el formulario
    Y completo los campos "<datos>"
    Y intento guardar con "Guardar"
    Entonces el envío queda bloqueado o veo errores en los campos
    Y no aparece el aviso genérico de error
    Y no hay errores del servidor ni de la página

    Ejemplos:
      | caso                           | datos                                                              |
      | nombre y valor vacíos          | Nombre del dato=; Valor=                                           |
      | solo espacios                  | Nombre del dato=    ; Valor=                                      |
      | valor vacío con nombre         | Nombre del dato=Referencia; Valor=                                 |
      | nombre vacío con valor         | Nombre del dato=; Valor=algo                                       |
      | dirección web que no es https  | Tipo=Dirección web (https); Nombre del dato=Portal; Valor=ftp://no |

  Esquema del escenario: Nota con dato «<nombre>» (<tipo>) en la deuda de <persona>
    Dado que abro la pantalla "Deudas"
    Cuando completo los campos "<filtro>=sí"
    Y pulso "^Notas y datos" en la fila "<persona>"
    Y pulso "Editar notas y datos" en la fila "<persona>"
    Y completo los campos "Notas=<nota>"
    Y pulso "Agregar un dato" en el formulario
    Y completo los campos "Tipo=<tipo>; Nombre del dato=<nombre>; Valor=<valor>"
    Y guardo con "Guardar"
    Entonces la API confirma el cambio
    Y veo "<nota>" en la lista
    Y veo "<nombre>" en la lista

    Ejemplos:
      | filtro   | persona      | nota                  | tipo                    | nombre         | valor                  |
      | Me deben | Ana Prueba   | Acuerdo verbal        | Texto                   | Acuerdo        | Se paga en enero       |
      | Debo     | Luis Prueba  | Ver el contrato       | Dirección web (https)   | Contrato       | https://example.test/c |
      | Me deben | Marta Prueba | Clave del portal      | Clave o secreto         | PIN del portal | 1234-prueba            |

  Escenario: El dato sensible se ve oculto y aparece al pedirlo
    Dado que abro la pantalla "Deudas"
    Cuando pulso "^Notas y datos" en la fila "Marta Prueba"
    Entonces el valor de "Marta Prueba" se ve oculto
    Cuando pulso "Mostrar PIN del portal" en la fila "Marta Prueba"
    Y confirmo mi identidad con la contraseña de prueba si me lo piden
    Entonces veo "1234-prueba" en la lista
