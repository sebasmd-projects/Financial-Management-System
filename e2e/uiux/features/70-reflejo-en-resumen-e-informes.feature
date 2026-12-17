# language: es
@regression @derived @as-crea
Característica: Lo creado se refleja en saldos, resumen, informes y exportación
  Para confiar en los números
  como persona que ya creó cuentas, movimientos, tarjetas y créditos
  quiero ver saldos derivados y que el resumen y los informes ya no estén vacíos

  Escenario: El saldo de la cuenta corriente se deriva de sus movimientos, el aporte a la meta y el 4x1000
    Dado que abro la pantalla "Cuentas"
    Entonces el importe de la fila "Cuenta Corriente 1" está entre 4063000 y 4063500 pesos

  Escenario: El resumen ya no está vacío
    Dado que abro la pantalla "Resumen"
    Entonces no veo el texto "Tu resumen está vacío"
    Y no hay errores del servidor ni de la página
    Y axe no encuentra violaciones graves ni críticas

  Escenario: El historial lista los tres movimientos
    Dado que abro la pantalla "Movimientos"
    Entonces veo "Pago de nómina" en la lista
    Y veo "Mercado semanal" en la lista
    Y veo "Recarga de billetera" en la lista

  Escenario: Ingresos y Egresos separan los movimientos
    Dado que abro la pantalla "Ingresos"
    Entonces veo "Pago de nómina" en la lista
    Y no veo el texto "Mercado semanal"
    Cuando abro la pantalla "Egresos"
    Entonces veo "Mercado semanal" en la lista
    Y no veo el texto "Pago de nómina"

  Escenario: Las estadísticas y el patrimonio abren con datos
    Dado que abro la pantalla "Patrimonio"
    Entonces no veo el texto "Aún no hay activos ni deudas registrados"
    Cuando abro la pantalla "Estadísticas"
    Entonces no hay errores del servidor ni de la página
    Y axe no encuentra violaciones graves ni críticas

  Escenario: Los créditos y tarjetas creados salen en Amortizaciones y Extractos
    Dado que abro la pantalla "Amortizaciones"
    Entonces veo "Crédito Moto" en la lista
    Cuando abro la pantalla "Extractos"
    Entonces veo "Tarjeta Uno" en la lista
