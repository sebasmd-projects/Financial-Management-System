# language: es
@regression @household @create @as-crea
Característica: Hogares: crear tres, invitar con datos vacíos y con datos válidos
  Para compartir finanzas con mi familia con llave propia
  como persona con la cuenta lista
  quiero crear hogares y enviar invitaciones validadas

  Esquema del escenario: Hogar «<nombre>»
    Dado que abro la pantalla "Hogar"
    Cuando abro el formulario "Crear hogar"
    Y completo los campos "Nombre del hogar=<nombre>"
    Y guardo con "Crear|Guardar"
    Entonces la API confirma la creación
    Y veo "<nombre>" en la lista
    Y no hay errores del servidor ni de la página

    Ejemplos:
      | nombre         |
      | Hogar Casa     |
      | Hogar Pareja   |
      | Hogar Viaje    |

  Esquema del escenario: Invitación inválida: <caso>
    Dado que abro la pantalla "Hogar"
    Cuando pulso "Abrir Hogar Casa" en la fila "Hogar Casa"
    Y completo los campos "Correo=<correo>"
    Y intento guardar con "Enviar invitación"
    Entonces el envío queda bloqueado o veo errores en los campos
    Y no se guardó nada
    Y no aparece el aviso genérico de error
    Y no hay errores del servidor ni de la página

    Ejemplos:
      | caso                 | correo            |
      | correo vacío         |                   |
      | con espacios         | a b@c.test        |
      | sin arroba           | sin-arroba        |
