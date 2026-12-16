# language: es
@regression @ux
Característica: Teclado, inglés y tema oscuro
  Para que cualquiera pueda usar la app
  como persona que usa teclado, inglés o tema oscuro
  quiero completar los formularios principales sin ratón y ver las pantallas bien en los dos idiomas y temas

  @as-crea @keyboard @create
  Escenario: Crear una cuenta solo con el teclado
    Dado que abro la pantalla "Cuentas"
    Cuando abro el formulario "Agregar cuenta" solo con el teclado
    Entonces el foco queda dentro del formulario
    Cuando completo con el teclado el campo "Nombre" con "Cuenta Teclado"
    Y envío el formulario con Enter desde el campo "Nombre"
    Entonces la API confirma la creación
    Y veo "Cuenta Teclado" en la lista

  @as-demo @smoke @readonly @responsive
  Esquema del escenario: <pantalla> en inglés
    Dado que abro la pantalla "<pantalla>" en "en"
    Entonces veo el título "<titulo>"
    Y no hay errores del servidor ni de la página
    Y la pantalla no desborda en horizontal
    Y axe no encuentra violaciones graves ni críticas

    Ejemplos:
      | pantalla    | titulo                 |
      | Resumen     | Financial summary      |
      | Cuentas     | Accounts and cards     |
      | Movimientos | Transaction history    |
      | Créditos    | Credit and obligations |
      | Presupuestos| Budgets                |
      | Informes    | Reports and statistics |

  @as-demo @dark @smoke @readonly @responsive
  Esquema del escenario: <pantalla> con tema oscuro
    Dado que abro la pantalla "<pantalla>"
    Entonces veo el título "<titulo>"
    Y axe no encuentra violaciones graves ni críticas
    Y la pantalla no desborda en horizontal

    Ejemplos:
      | pantalla    | titulo                   |
      | Resumen     | Resumen financiero       |
      | Cuentas     | Cuentas y tarjetas       |
      | Movimientos | Historial de movimientos |
