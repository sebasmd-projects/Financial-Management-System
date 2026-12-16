# language: es
@regression @create @as-crea
Característica: Altas por la interfaz: cuentas, tarjetas, créditos y deudas
  Para llevar mis finanzas
  como persona con la cuenta recién creada
  quiero crear al menos tres de cada cosa y ver que aparecen con sus importes

  Esquema del escenario: Cuenta «<nombre>» (<tipo>)
    Dado que abro la pantalla "Cuentas"
    Cuando abro el formulario "Agregar cuenta"
    Y completo los campos "Nombre=<nombre>; Tipo=<tipo>; Saldo inicial=<saldo>"
    Y guardo con "Crear cuenta"
    Entonces la API confirma la creación
    Y veo "<nombre>" en la lista
    Y veo la fila "<nombre>" con "<mostrado>"
    Y no hay errores del servidor ni de la página
    Y axe no encuentra violaciones graves ni críticas

    Ejemplos:
      | nombre             | tipo             | saldo   | mostrado   |
      | Cuenta Corriente 1 | Cuenta corriente | 1500000 | $1.500.000 |
      | Ahorros Casa       | Cuenta de ahorros| 820000  | $820.000   |
      | Billetera Digital  | Billetera        | 50000   | $50.000    |

    @known-bug-3
    Ejemplos: Efectivo (fallo conocido 3: la cuenta de efectivo pide datos de cuenta)
      | nombre         | tipo     | saldo  | mostrado |
      | Caja Efectivo  | Efectivo | 200000 | $200.000 |

  Esquema del escenario: Tarjeta «<nombre>»
    Dado que abro la pantalla "Tarjetas"
    Cuando abro el formulario "Agrega(r)? (tu primera )?tarjeta"
    Y completo los campos "Nombre=<nombre>; Cupo total=<cupo>; Día de corte=<corte>; Día de pago=<pago>; Tipo de tasa=<tipo>; Tasa (%)=<tasa>"
    Y guardo con "Crear|Guardar"
    Entonces la API confirma la creación
    Y veo "<nombre>" en la lista
    Y no hay errores del servidor ni de la página

    Ejemplos:
      | nombre        | cupo    | corte | pago | tipo     | tasa |
      | Tarjeta Uno   | 3000000 | 10    | 25   | Fija     | 28,5 |
      | Tarjeta Dos   | 1500000 | 5     | 20   | Fija     | 30   |
      | Tarjeta Tres  | 800000  | 28    | 12   | Variable | 26   |

  Esquema del escenario: Crédito «<nombre>»
    Dado que abro la pantalla "Créditos"
    Cuando abro el formulario "Agregar crédito"
    Y completo los campos "Nombre=<nombre>; Capital inicial=<capital>; Tasa (%)=<tasa>; Plazo (cuotas)=<plazo>; Fecha de desembolso=<desembolso>; Primer vencimiento=<vence>"
    Y guardo con "Crear|Guardar"
    Entonces la API confirma la creación
    Y veo "<nombre>" en la lista
    Y no hay errores del servidor ni de la página

    Ejemplos:
      | nombre          | capital  | tasa | plazo | desembolso | vence      |
      | Crédito Moto    | 6000000  | 18   | 24    | 2026-12-01 | 2027-01-01 |
      | Crédito Estudio | 3000000  | 15,5 | 12    | 2026-11-15 | 2026-12-15 |
      | Crédito Casa    | 20000000 | 12   | 120   | 2026-12-10 | 2027-01-10 |

  Esquema del escenario: Deuda personal con «<persona>»
    Dado que abro la pantalla "Deudas"
    Cuando abro el formulario "Agregar deuda"
    Y completo los campos "Tipo=<tipo>; Persona=<persona>; Monto=<monto>; Fecha acordada=<fecha>"
    Y guardo con "Crear|Guardar"
    Entonces la API confirma la creación
    Y veo "<persona>" en la lista
    Y no hay errores del servidor ni de la página

    Ejemplos:
      | tipo      | persona    | monto  | fecha      |
      | Me deben  | Ana Prueba | 300000 | 2026-12-01 |
      | Debo      | Luis Prueba| 120000 | 2026-12-05 |
      | Me deben  | Marta Prueba | 75000| 2026-12-10 |
