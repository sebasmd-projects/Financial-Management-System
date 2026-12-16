# language: es
@regression @empty @as-vacio @readonly
Característica: Estados vacíos de cada pantalla (cuenta nueva con 2FA y sin datos)
  Para que una persona que acaba de entrar no vea errores ni pantallas rotas
  como usuario nuevo con la verificación en dos pasos activada
  quiero que cada pantalla explique que está vacía y cómo empezar

  Esquema del escenario: <pantalla> vacía: título, mensaje, sin errores, sin desbordes y accesible
    Dado que abro la pantalla "<pantalla>"
    Entonces veo el título "<titulo>"
    Y veo el texto "<mensaje>"
    Y no hay errores del servidor ni de la página
    Y no aparece el aviso genérico de error
    Y la pantalla no desborda en horizontal
    Y axe no encuentra violaciones graves ni críticas

    @smoke @responsive
    Ejemplos: Áreas principales
      | pantalla    | titulo                   | mensaje                         |
      | Resumen     | Resumen financiero       | Tu resumen está vacío           |
      | Movimientos | Historial de movimientos | Aún no hay movimientos          |
      | Cuentas     | Cuentas y tarjetas       | Aún no tienes cuentas           |
      | Tarjetas    | Tarjetas de crédito      | Aún no tienes tarjetas          |
      | Gastos fijos| Gastos fijos             | Aún no tienes gastos fijos      |
      | Créditos    | Créditos y obligaciones  | No tienes créditos registrados  |
      | Presupuestos| Presupuestos             | Aún no tienes presupuestos      |
      | Objetivos   | Objetivos                | Aún no tienes metas aquí        |
      | Informes    | Informes y estadísticas  | Informes y estadísticas         |

    Ejemplos: Movimientos y cuentas
      | pantalla        | titulo                  | mensaje                        |
      | Ingresos        | Ingresos                | Aún no hay movimientos         |
      | Egresos         | Egresos                 | Aún no hay movimientos         |
      | Transferencias  | Transferencias          | Aún no hay movimientos         |
      | Por revisar     | Por revisar             | No hay nada por revisar        |
      | Compartidos     | Compartidos             | Nadie te debe ni le debes      |
      | Bancos          | Bancos                  | Aún no tienes cuentas          |
      | Efectivo        | Efectivo                | Aún no tienes cuentas          |
      | Débito          | Cuentas de débito       | Sin tarjetas débito            |
      | Extractos       | Extractos               | Aún no tienes tarjetas         |
      | Importar        | Importar extracto       | Primero necesitas una cuenta   |
      | Hogar           | Hogares                 | No estás en ningún hogar       |
      | Invitaciones    | Invitaciones a hogares  | No tienes invitaciones pendientes |

    Ejemplos: Pagos, créditos y plan
      | pantalla          | titulo                  | mensaje                        |
      | Suscripciones     | Suscripciones           | Sin suscripciones              |
      | Calendario        | Calendario financiero   | Calendario financiero          |
      | Nueva recurrencia | Nueva recurrencia       | Primero crea una cuenta        |
      | Cuotas            | Cuotas                  | No hay cuotas en esta vista    |
      | Intereses         | Intereses               | Sin intereses en este periodo  |
      | Amortizaciones    | Amortizaciones          | No tienes créditos registrados |
      | Deudas            | Deudas personales       | Nadie te debe por ahora        |
      | Ahorro            | Ahorro                  | Aún no tienes metas aquí       |
      | Indicadores       | Indicadores             | Capacidad de ahorro            |

    Ejemplos: Informes y simuladores
      | pantalla                        | titulo                          | mensaje                          |
      | Estadísticas                    | Estadísticas                    | Estadísticas de gasto            |
      | Proyecciones                    | Proyecciones                    | Liquidez con gasto variable      |
      | Comparar escenarios             | Comparar escenarios             | Aún no tienes escenarios         |
      | Independencia                   | Independencia financiera        | Calcular                         |
      | Patrimonio                      | Patrimonio                      | Aún no hay activos ni deudas     |
      | Simulador de amortización       | Simulador de amortización       | Capital inicial                  |
      | Simulador de tasas              | Simulador de tasas              | Convención                       |
      | Simulador de abono extra        | Simulador de abono extra        | Abono extra                      |
      | Comparador de créditos          | Comparador de créditos          | Agregar una alternativa          |
      | Simulador de compra con tarjeta | Simulador de compra con tarjeta | No tienes tarjetas registradas   |
      | Simulador de pagos              | Simulador de pagos              | ¿Qué quieres simular?            |

    Ejemplos: Perfil, avisos y configuración
      | pantalla        | titulo                       | mensaje                           |
      | Notificaciones  | Notificaciones               | Sin notificaciones                |
      | Perfil          | Perfil y seguridad           | Zona de peligro                   |
      | Contrapartes    | Contrapartes                 | Todavía no tienes contrapartes    |
      | Monedas         | Monedas                      | Aún no hay tasas de ARS           |
      | Reglas          | Reglas                       | Aún no tienes reglas propias      |
      | Parámetros      | Parámetros Colombia          | GMF                               |
      | Auditoría       | Auditoría                    | Aún no hay cambios registrados    |
      | Papelera        | Papelera                     | La papelera está vacía            |
      | Conexiones      | Conexiones de correo         | Aún no conectas ningún banco      |
      | Autoconfirmación| Reglas de autoconfirmación   | Aún no tienes reglas de autoconfirmación |

    @known-bug-1
    Ejemplos: Configuración financiera (fallo conocido 1: las listas piden page_size=200 y la API responde 400 invalid_page)
      | pantalla     | titulo     | mensaje               |
      | Categorías   | Categorías | Categorías            |
      | Etiquetas    | Etiquetas  | Etiquetas             |

  @known-bug-1
  Esquema del escenario: <pantalla>: ninguna petición a la API falla con una cuenta vacía
    Dado que abro la pantalla "<pantalla>"
    Entonces ninguna petición a la API falla

    Ejemplos:
      | pantalla     |
      | Movimientos  |
      | Categorías   |
      | Etiquetas    |
