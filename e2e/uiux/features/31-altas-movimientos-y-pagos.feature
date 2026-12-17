# language: es
@regression @create @as-crea
Característica: Altas por la interfaz: movimientos, recurrencias, metas, contrapartes
  Para registrar el día a día
  como persona con cuentas creadas
  quiero crear tres movimientos (ingreso, egreso, transferencia), tres recurrencias, tres metas y tres contrapartes

  Esquema del escenario: Movimiento de tipo «<tipo>»: <descripcion>
    Dado que abro la pantalla "Nuevo movimiento"
    Cuando completo los campos "<datos>"
    Y pulso "Más detalles" en el formulario
    Y completo los campos "Descripción=<descripcion>"
    Y guardo con "Guardar"
    Entonces la API confirma la creación
    Cuando abro la pantalla "Movimientos"
    Entonces veo "<descripcion>" en la lista
    Y no hay errores del servidor ni de la página

    Ejemplos:
      | tipo    | descripcion     | datos                                                          |
      | ingreso | Pago de nómina  | Ingreso=sí; Monto=3200000; Cuenta Corriente 1=sí               |
      | egreso  | Mercado semanal | Egreso=sí; Monto=185000; Cuenta Corriente 1=sí                 |

  Escenario: Movimiento de tipo «transferencia»: Recarga de billetera
    Dado que abro la pantalla "Nuevo movimiento"
    Cuando completo los campos "Transferencia=sí; Monto=100000; Desde:Cuenta Corriente 1=sí; Hacia:Billetera Digital=sí"
    Y pulso "Más detalles" en el formulario
    Y completo los campos "Descripción=Recarga de billetera"
    Y guardo con "Guardar"
    Entonces la API confirma la creación
    Cuando abro la pantalla "Transferencias"
    Entonces veo "Recarga de billetera" en la lista
    Y no hay errores del servidor ni de la página

  Escenario: Un retiro de efectivo es una transferencia al efectivo, no un gasto
    Dado que abro la pantalla "Nuevo movimiento"
    Cuando completo los campos "Transferencia=sí; Monto=150000; Desde:Cuenta Corriente 1=sí; Hacia:Caja Efectivo=sí"
    Y pulso "Más detalles" en el formulario
    Y completo los campos "Descripción=Retiro de cajero"
    Y guardo con "Guardar"
    Entonces la API confirma la creación
    Cuando abro la pantalla "Transferencias"
    Entonces veo "Retiro de cajero" en la lista
    Cuando abro la pantalla "Egresos"
    Entonces ya no veo "Retiro de cajero" en la lista
    Cuando abro la pantalla "Cuentas"
    Entonces el importe de la fila "Caja Efectivo" está entre 349000 y 351000 pesos

  Esquema del escenario: Recurrencia «<nombre>» (<tipo>)
    Dado que abro la pantalla "Nueva recurrencia"
    Cuando completo los campos "Tipo=<tipo>; Nombre=<nombre>; Monto esperado=<monto>; <cuenta>=Cuenta Corriente 1; Frecuencia=<frecuencia>; Empieza=<inicio>"
    Y guardo con "Crear recurrencia"
    Entonces la API confirma la creación
    Y no hay errores del servidor ni de la página

    Ejemplos:
      | nombre           | tipo         | cuenta         | monto   | frecuencia | inicio     |
      | Arriendo Prueba  | Gasto fijo   | Se paga desde  | 900000  | Mensual    | 2026-12-05 |
      | Netflix Prueba   | Suscripción  | Se paga desde  | 24900   | Mensual    | 2026-12-10 |
      | Salario Prueba   | Ingreso      | Entra a        | 3200000 | Quincenal  | 2026-12-15 |

  Esquema del escenario: Meta «<nombre>»
    Dado que abro la pantalla "Objetivos"
    Cuando abro el formulario "Nueva meta"
    Y completo los campos "Nombre de la meta=<nombre>; Tipo de meta=<tipo>; Objetivo=<objetivo>"
    Y guardo con "Crear|Guardar"
    Entonces la API confirma la creación
    Cuando abro la pantalla "<lista>"
    Entonces veo "<nombre>" en la lista
    Y no hay errores del servidor ni de la página

    Ejemplos: las metas de ahorro salen en «Ahorro» y las mayores en «Objetivos»
      | nombre            | tipo                | objetivo | lista     |
      | Vacaciones Prueba | Vacaciones          | 5000000  | Ahorro    |
      | Fondo Prueba      | Fondo de emergencia | 10000000 | Ahorro    |
      | Moto Prueba       | Comprar vehículo    | 8000000  | Objetivos |

  Esquema del escenario: Contraparte «<nombre>»
    Dado que abro la pantalla "Contrapartes"
    Cuando abro el formulario "Agregar contraparte"
    Y completo los campos "Nombre=<nombre>"
    Y guardo con "Guardar"
    Entonces la API confirma la creación
    Y veo "<nombre>" en la lista

    Ejemplos:
      | nombre        |
      | Tienda Uno    |
      | Tienda Dos    |
      | Tienda Tres   |

  Esquema del escenario: Categoría «<nombre>» y etiqueta (Configuración)
    Dado que abro la pantalla "Categorías"
    Cuando abro el formulario "Agregar categoría"
    Y completo los campos "Nombre=<nombre>"
    Y guardo con "Guardar"
    Entonces la API confirma la creación
    Y no aparece el aviso genérico de error
    Y veo "<nombre>" en la lista

    Ejemplos:
      | nombre           |
      | Mercado          |
      | Transporte       |
      | Salud            |
