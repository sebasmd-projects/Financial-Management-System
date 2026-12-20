# language: es
@regression @empty
Característica: Que no haya datos nunca es un error
  Para no ver «No pudimos completar la acción» cuando solo falta información
  como persona con una cuenta nueva (o con datos de todo tipo)
  quiero que cada pantalla muestre su estado vacío con el paso siguiente, y que un error de verdad diga qué falló

  @as-vacio @readonly @local-only @smoke
  Escenario: Cuenta vacía: ninguna pantalla pide algo que falla ni muestra un aviso de error
    Cuando recorro todas las pantallas sin parámetros
    Entonces ninguna pantalla falla ni muestra un aviso de error

  @as-vacio @readonly @local-only
  Esquema del escenario: Cuenta vacía: Créditos › Cuotas con el estado «<estado>» muestra el vacío con su acción de agregar
    Dado que abro la pantalla "Cuotas"
    Cuando elijo el filtro "<estado>"
    Entonces veo el texto "No hay cuotas en esta vista"
    Y veo el texto "Agregar crédito"
    Y no hay ningún aviso de error en la página
    Y ninguna petición a la API falla

    Ejemplos:
      | estado   |
      | Por pagar  |
      | Vencidas |
      | Pagadas  |
      | Todas    |

  @as-demo @demo-data @readonly @local-only
  Escenario: Con datos (préstamos y una compra a cuotas con tarjeta) la lista de Cuotas carga en todos los estados
    Dado que abro la pantalla "Cuotas"
    Entonces veo el texto "Tarjeta Demo Uno"
    Y no hay ningún aviso de error en la página
    Y ninguna petición a la API falla

  @as-demo @demo-data @readonly @local-only
  Escenario: Con datos: ninguna pantalla pide algo que falla ni muestra un aviso de error
    Cuando recorro todas las pantallas sin parámetros
    Entonces ninguna pantalla falla ni muestra un aviso de error
