# Canadá en febrero · 2027

Itinerario visual de Quebec, Ottawa, Mont-Tremblant y Montreal para febrero de 2027: recorridos por día, transportes, fotografías de lugares, propuestas gastronómicas y presupuesto interactivo en MXN/CAD.

**Sitio:** https://kerife.github.io/canada-2027/

El Hôtel Château Bellevue está reservado del 13 al 17 de febrero de 2027 para dos adultos. El total de las cuatro noches es CAD 1,494.63 con impuestos. Las dos noches de Ottawa y las seis de Montreal siguen pendientes. Los horarios de invierno y la apertura de los senderos se revisan antes de salir.

## Uso

Abrir `index.html` en un navegador o visitar el sitio. Las fotografías, estilos, tipografías y calculadora están integrados: no requiere instalación, base de datos ni servicios de pago. Los enlaces a proveedores necesitan conexión. Al volver o recargar la misma pestaña, la calculadora recupera los importes si el navegador permite el almacenamiento temporal. Para llevar las cantidades elegidas a otro dispositivo, guarden el presupuesto en PDF.

## Archivos

- `index.html`: sitio completo y portátil.
- `.nojekyll`: permite servir directamente los archivos estáticos.
- `CREDITS.md`: procedencia de fotografías y tipografías.
- `PUBLICATION.md`: configuración, actualización y comprobación de GitHub Pages.

Este repositorio contiene únicamente la versión destinada a publicación. No incluye documentos de vuelos, comprobantes de reserva ni archivos privados de planificación.

## Actualizar

1. Preparar y comprobar la nueva versión del HTML.
2. Reemplazar `index.html` en la rama `main`, conservando ese nombre.
3. Actualizar los créditos si cambian las fotografías.
4. Guardar el cambio y esperar que finalice el despliegue de Pages en la pestaña Actions.
5. Abrir el enlace público y comprobar navegación, imágenes y presupuesto.

Para revertir, recuperar `index.html` de una revisión anterior y guardarlo en un nuevo cambio de `main`.

## Créditos

Ver [CREDITS.md](CREDITS.md). Cada imagen tiene su propia atribución y licencia, enlazadas en el listado. Las fuentes incluyen sus avisos dentro del HTML.

## Guía del 13 al 25 de febrero de 2027

Cuatro noches en Quebec, dos en Ottawa y seis en Montreal. La sección de hospedaje permite comparar nueve escenarios para dos, entre ellos cuatro alojamientos del Viejo Quebec. En HI Québec se pueden comparar las cuatro noches juntas con la primera noche por separado. Muestra el total con impuestos, el canal que ofrece cada tarifa y los plazos de cancelación. Las dos combinaciones principales enlazan las tres habitaciones por ciudad y fecha. La consulta del 15 de diciembre situó la combinación Le Voyageur, ByWard Blue Inn y Le Roberval en CAD 1,792.33 para doce noches. Con la habitación privada con baño y desayuno de HI Québec en el casco histórico, el total era CAD 1,869.81. Cambiar sólo ByWard por Alt Hotel Ottawa Downtown costaba CAD 213.53 más y permitía cancelar el día 17 antes de las 16:00 de Ottawa.

El lunes 15 se propone Montmorency si hay visibilidad y el parque abre el mirador elegido. En la entrada baja P1 se ve la caída de frente. El autobús 800 llega cerca de la entrada alta P3, para la vista lateral de la Baronne o el puente. Si el parque reabre el martes 16, pueden mover allí su única visita, volver al centro para almorzar y llegar al hockey. La calculadora permite trasladar ese gasto al martes. La calculadora permite comparar la clase de Tremblant del martes 23 con Stoneham el lunes 15 en lugar de la catarata, o el martes 16 antes del hockey. Esquiar en Stoneham deja libre el 23 en Montreal. La agenda protege el Super Bowl el 14 y el aniversario el 22. Desde la portada se llega a los requisitos de entrada y al verificador oficial de las eTA. Al final de la página se puede descargar el HTML para el viaje o imprimir el presupuesto elegido. El presupuesto también compara los tres tramos interurbanos en VIA con la combinación Orléans, VIA y Maheux.

## Construcción y pruebas

Las fuentes del sitio están en `src/`. Ejecutar `npm run build` para generar el HTML y `npm test` para comprobar las vistas por día y lista, navegación por teclado, presupuesto, accesibilidad y lectura sin conexión. La suite abre un servidor temporal local. Las pruebas de paridad con la edición histórica de noviembre permanecen disponibles con `npm run test:noviembre` en su revisión correspondiente.

La documentación visual histórica sigue en `docs/`. La publicación de cada edición se verifica contra la respuesta pública de GitHub Pages.
