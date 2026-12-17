# language: es
@regression @import-export @as-crea
Característica: Importar un extracto y exportar mis datos
  Para traer mis movimientos y llevarme mis datos
  como persona con cuentas creadas
  quiero que importar sin archivo se explique y que exportar funcione

  Escenario: Sin elegir un archivo, «Analizar archivo» queda deshabilitado
    Dado que abro la pantalla "Importar"
    Entonces el botón "Analizar archivo" está deshabilitado
    Y no aparece el aviso genérico de error
    Y no hay errores del servidor ni de la página
    Y axe no encuentra violaciones graves ni críticas

  Escenario: Exportar mis datos pide el archivo sin errores
    Dado que abro la pantalla "Perfil"
    Cuando pulso el botón "Exportar mis datos"
    Entonces no aparece el aviso genérico de error
    Y no hay errores del servidor ni de la página
