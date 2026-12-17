# language: es
@regression @create @as-crea
Característica: Presupuestos (con categorías) y aportes a metas
  Para controlar el gasto
  como persona con categorías creadas
  quiero crear tres presupuestos y aportar a una meta

  Esquema del escenario: Presupuesto de <categoria> por <limite>
    Dado que abro la pantalla "Presupuestos"
    Cuando abro el formulario "Nuevo presupuesto"
    Y completo los campos "Categoría=<categoria>; Límite=<limite>"
    Y guardo con "Crear|Guardar"
    Entonces la API confirma la creación
    Y veo "<categoria>" en la lista
    Y no hay errores del servidor ni de la página

    Ejemplos:
      | categoria  | limite  |
      | Mercado    | 600000  |
      | Transporte | 250000  |
      | Salud      | 150000  |

  Escenario: Aportar a una meta
    Dado que abro la pantalla "Ahorro"
    Cuando pulso "Aportar" en la fila "Vacaciones Prueba"
    Y completo los campos "Monto=200000"
    Y guardo con "Aportar|Guardar|Crear"
    Entonces la API confirma el cambio
    Y no hay errores del servidor ni de la página
