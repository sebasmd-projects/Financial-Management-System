# language: es
@regression @sync @as-crea
Característica: Conexiones de correo con bancos (sin servidores reales)
  Para que el gestor financiero proponga movimientos desde los avisos de mi banco
  como persona con cuentas bancarias
  quiero crear conexiones por reenvío con distintos correos y ver los errores si falta algo

  Escenario: Conectar sin elegir nada muestra errores por campo y no guarda
    Dado que abro la pantalla "Conexiones"
    Cuando abro el formulario "Conectar un banco"
    Y intento guardar con "Crear la dirección"
    Entonces el envío queda bloqueado o veo errores en los campos
    Y cada campo con error explica el problema con un mensaje asociado
    Y no se guardó nada
    Y no hay errores del servidor ni de la página

  Escenario: Elegir solo el banco, sin cuenta, no guarda
    Dado que abro la pantalla "Conexiones"
    Cuando abro el formulario "Conectar un banco"
    Y completo los campos "Banco=Bancolombia; Nombre de la conexión=Solo banco"
    Y intento guardar con "Crear la dirección"
    Entonces el envío queda bloqueado o veo errores en los campos
    Y no se guardó nada

  Escenario: IMAP sin datos ni confirmación no guarda
    Dado que abro la pantalla "Conexiones"
    Cuando abro el formulario "Conectar un banco"
    Y completo los campos "IMAP con contraseña de aplicación=sí; Banco=Bancolombia; Cuenta de este banco=Cuenta Corriente 1"
    Y intento guardar con "Probar y conectar"
    Entonces el envío queda bloqueado o veo errores en los campos
    Y no se guardó nada
    Y no hay errores del servidor ni de la página

  Esquema del escenario: Conexión por reenvío «<nombre>» con <correo>
    Dado que abro la pantalla "Conexiones"
    Cuando abro el formulario "Conectar un banco"
    Y completo los campos "Banco=Bancolombia; Cuenta de este banco=<cuenta>; <correo>=sí; Nombre de la conexión=<nombre>"
    Y guardo con "Crear la dirección"
    Entonces la API confirma la creación
    Cuando abro la pantalla "Conexiones"
    Entonces veo "<nombre>" en la lista
    Y no hay errores del servidor ni de la página

    Ejemplos:
      | nombre           | correo      | cuenta             |
      | Conexión Gmail   | Gmail       | Cuenta Corriente 1 |
      | Conexión Outlook | Outlook.com | Ahorros Casa       |
      | Conexión Otro    | Otro correo | Billetera Digital  |
