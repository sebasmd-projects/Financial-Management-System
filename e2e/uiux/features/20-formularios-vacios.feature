# language: es
@regression @empty-forms @as-vacio
Característica: Formularios con datos vacíos (combinaciones de entradas)
  Para no guardar basura ni asustar con errores genéricos
  como usuario con la cuenta vacía
  quiero ver errores claros por campo y que no se guarde nada si el formulario es inválido

  Esquema del escenario: <formulario>: todo vacío
    Dado que abro la pantalla "<pantalla>"
    Cuando abro el formulario "<abrir>"
    Y intento guardar con "<guardar>"
    Entonces el envío queda bloqueado o veo errores en los campos
    Y el formulario sigue abierto
    Y no se guardó nada
    Y no aparece el aviso genérico de error
    Y no hay errores del servidor ni de la página

    Ejemplos: Formularios que validan en el cliente
      | formulario    | pantalla     | abrir                          | guardar         |
      | Cuenta        | Cuentas      | Agregar cuenta                 | Crear cuenta    |
      | Tarjeta       | Cuentas      | Agrega(r)? (tu primera )?tarjeta | Crear\|Guardar |
      | Crédito       | Créditos     | Agregar crédito                | Crear\|Guardar  |
      | Deuda         | Deudas       | Agregar deuda                  | Crear\|Guardar  |
      | Presupuesto   | Presupuestos | Nuevo presupuesto              | Crear\|Guardar  |
      | Meta          | Objetivos    | Nueva meta                     | Crear\|Guardar  |
      | Regla de aviso| Reglas       | Nueva regla                    | Crear\|Guardar  |
      | Escenario     | Comparar escenarios | Nuevo escenario         | Crear\|Guardar  |
      | Hogar         | Hogar        | Crear hogar                    | Crear\|Guardar  |
      | Autoconfirmación | Autoconfirmación | Nueva regla              | Crear\|Guardar  |
      | Contraparte   | Contrapartes | Agregar contraparte            | Guardar         |

    @known-bug-1
    Ejemplos: Configuración (fallo conocido 1)
      | formulario | pantalla   | abrir              | guardar |
      | Categoría  | Categorías | Agregar categoría  | Guardar |
      | Etiqueta   | Etiquetas  | Agregar etiqueta   | Guardar |

  Esquema del escenario: <formulario>: solo espacios en el campo obligatorio
    Dado que abro la pantalla "<pantalla>"
    Cuando abro el formulario "<abrir>"
    Y completo "<nombre>" con "     "
    Y intento guardar con "<guardar>"
    Entonces el envío queda bloqueado o veo errores en los campos
    Y no se guardó nada
    Y no aparece el aviso genérico de error

    Ejemplos:
      | formulario    | pantalla     | abrir                          | nombre            | guardar        |
      | Cuenta        | Cuentas      | Agregar cuenta                 | Nombre            | Crear cuenta   |
      | Tarjeta       | Cuentas      | Agrega(r)? (tu primera )?tarjeta | Nombre          | Crear\|Guardar |
      | Crédito       | Créditos     | Agregar crédito                | Nombre            | Crear\|Guardar |
      | Deuda         | Deudas       | Agregar deuda                  | Persona           | Crear\|Guardar |
      | Meta          | Objetivos    | Nueva meta                     | Nombre de la meta | Crear\|Guardar |
      | Regla de aviso| Reglas       | Nueva regla                    | Nombre de la regla| Crear\|Guardar |
      | Escenario     | Comparar escenarios | Nuevo escenario         | Nombre            | Crear\|Guardar |
      | Hogar         | Hogar        | Crear hogar                    | Nombre del hogar  | Crear\|Guardar |
      | Contraparte   | Contrapartes | Agregar contraparte            | Nombre            | Guardar        |

  Esquema del escenario: <formulario>: obligatorio vacío con opcionales llenos
    Dado que abro la pantalla "<pantalla>"
    Cuando abro el formulario "<abrir>"
    Y completo "<opcional>" con "<valor>"
    Y dejo "<nombre>" vacío
    Y intento guardar con "<guardar>"
    Entonces el envío queda bloqueado o veo errores en los campos
    Y el campo "<opcional>" no está marcado como inválido
    Y no se guardó nada
    Y no aparece el aviso genérico de error

    Ejemplos:
      | formulario | pantalla     | abrir                            | nombre            | opcional                       | valor     | guardar        |
      | Cuenta     | Cuentas      | Agregar cuenta                   | Nombre            | Últimos 4 dígitos              | 1234      | Crear cuenta   |
      | Tarjeta    | Cuentas      | Agrega(r)? (tu primera )?tarjeta | Nombre            | Últimos 4 dígitos              | 4321      | Crear\|Guardar |
      | Crédito    | Créditos     | Agregar crédito                  | Nombre            | Seguro mensual                 | 10000     | Crear\|Guardar |
      | Deuda      | Deudas       | Agregar deuda                    | Persona           | Nota                           | Sin prisa | Crear\|Guardar |
      | Meta       | Objetivos    | Nueva meta                       | Nombre de la meta | Aporte mensual planeado        | 50000     | Crear\|Guardar |
      | Regla      | Reglas       | Nueva regla                      | Nombre de la regla| Título del aviso               | Aviso     | Crear\|Guardar |
      | Escenario  | Comparar escenarios | Nuevo escenario           | Nombre            | Nota                           | Una nota  | Crear\|Guardar |

  @ux
  Esquema del escenario: <formulario>: el error se anuncia bien y el foco va al primer error
    Dado que abro la pantalla "<pantalla>"
    Cuando abro el formulario "<abrir>"
    Y intento guardar con "<guardar>"
    Entonces cada campo con error explica el problema con un mensaje asociado
    Y el foco está en el primer campo con error

    Ejemplos:
      | formulario  | pantalla     | abrir                            | guardar        |
      | Cuenta      | Cuentas      | Agregar cuenta                   | Crear cuenta   |
      | Tarjeta     | Cuentas      | Agrega(r)? (tu primera )?tarjeta | Crear\|Guardar |
      | Crédito     | Créditos     | Agregar crédito                  | Crear\|Guardar |
      | Deuda       | Deudas       | Agregar deuda                    | Crear\|Guardar |
      | Presupuesto | Presupuestos | Nuevo presupuesto                | Crear\|Guardar |
      | Meta        | Objetivos    | Nueva meta                       | Crear\|Guardar |

  @responsive @ux
  Esquema del escenario: <formulario>: el formulario cabe y se puede cerrar en móvil y escritorio
    Dado que abro la pantalla "<pantalla>"
    Cuando abro el formulario "<abrir>"
    Entonces el formulario cabe en la pantalla
    Y axe no encuentra violaciones graves ni críticas
    Y el diálogo tiene un nombre accesible y cierra con Escape

    Ejemplos:
      | formulario | pantalla     | abrir                            |
      | Cuenta     | Cuentas      | Agregar cuenta                   |
      | Tarjeta    | Cuentas      | Agrega(r)? (tu primera )?tarjeta |
      | Crédito    | Créditos     | Agregar crédito                  |
      | Deuda      | Deudas       | Agregar deuda                    |
      | Meta       | Objetivos    | Nueva meta                       |
