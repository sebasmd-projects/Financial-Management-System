# language: es
@regression @edit-delete @as-crea
Característica: Editar, eliminar y restaurar desde la Papelera
  Para corregir errores sin perder nada
  como persona con datos creados
  quiero editar uno, eliminar otro y recuperarlo de la Papelera

  Escenario: Editar el nombre de una cuenta desde su menú de acciones
    Dado que abro la pantalla "Cuentas"
    Cuando elijo la acción "Editar" de la fila "Ahorros Casa"
    Y completo los campos "Nombre=Ahorros Casa Editada"
    Y guardo con "Guardar"
    Entonces la API confirma el cambio
    Y veo "Ahorros Casa Editada" en la lista

  Escenario: Eliminar una cuenta, verla en la Papelera y restaurarla
    Dado que abro la pantalla "Cuentas"
    Cuando elijo la acción "Eliminar" de la fila "Billetera Digital"
    Y confirmo con "eliminar"
    Entonces ya no veo "Billetera Digital" en la lista
    Y veo "Billetera Digital" en la Papelera
    Cuando restauro "Billetera Digital" desde la Papelera
    Y abro la pantalla "Cuentas"
    Entonces veo "Billetera Digital" en la lista

  Escenario: Editar la nota de una deuda
    Dado que abro la pantalla "Deudas"
    Cuando completo los campos "Debo=sí"
    Y pulso "Editar" en la fila "Luis Prueba"
    Y completo los campos "Nota=Acordado por teléfono"
    Y guardo con "Guardar|Crear"
    Entonces la API confirma el cambio
    Y veo "Acordado por teléfono" en la lista

  Escenario: Eliminar una deuda y restaurarla
    Dado que abro la pantalla "Deudas"
    Cuando pulso "Eliminar" en la fila "Marta Prueba"
    Y confirmo con "eliminar"
    Entonces ya no veo "Marta Prueba" en la lista
    Cuando restauro "Marta Prueba" desde la Papelera
    Y abro la pantalla "Deudas"
    Entonces veo "Marta Prueba" en la lista

  Escenario: Editar una contraparte
    Dado que abro la pantalla "Contrapartes"
    Cuando pulso "Editar Tienda Uno" en la fila "Tienda Uno"
    Y completo los campos "Nombre=Tienda Uno Editada"
    Y guardo con "Guardar"
    Entonces la API confirma el cambio
    Y veo "Tienda Uno Editada" en la lista

  Escenario: Eliminar una contraparte y restaurarla
    Dado que abro la pantalla "Contrapartes"
    Cuando pulso "Eliminar Tienda Dos" en la fila "Tienda Dos"
    Y confirmo con "eliminar"
    Entonces ya no veo "Tienda Dos" en la lista
    Cuando restauro "Tienda Dos" desde la Papelera
    Y abro la pantalla "Contrapartes"
    Entonces veo "Tienda Dos" en la lista

  Escenario: Eliminar una tarjeta y restaurarla
    Dado que abro la pantalla "Tarjetas"
    Cuando elijo la acción "Eliminar" de la fila "Tarjeta Tres"
    Y confirmo con "eliminar"
    Entonces ya no veo "Tarjeta Tres" en la lista
    Cuando restauro "Tarjeta Tres" desde la Papelera
    Y abro la pantalla "Tarjetas"
    Entonces veo "Tarjeta Tres" en la lista

  Escenario: Eliminar un crédito y restaurarlo
    Dado que abro la pantalla "Créditos"
    Cuando elijo la acción "Eliminar" de la fila "Crédito Casa"
    Y confirmo con "eliminar"
    Entonces ya no veo "Crédito Casa" en la lista
    Cuando restauro "Crédito Casa" desde la Papelera
    Y abro la pantalla "Créditos"
    Entonces veo "Crédito Casa" en la lista
