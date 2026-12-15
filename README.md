# Canadá en febrero · 2027

Itinerario visual de Quebec, Ottawa, Mont-Tremblant y Montreal para febrero de 2027: recorridos por día, transportes, fotografías de lugares, propuestas gastronómicas y presupuesto interactivo en MXN/CAD.

**Sitio:** https://kerife.github.io/canada-2027/

Es una propuesta de viaje en revisión, no una reserva ni una cotización vigente. Horarios, precios, clima y disponibilidad requieren confirmación con cada proveedor.

## Uso

Abrir `index.html` en un navegador o visitar el sitio. Las fotografías, estilos, tipografías y calculadora están integrados: no requiere instalación, base de datos ni servicios de pago. Los enlaces a proveedores necesitan conexión. Las elecciones de presupuesto se restablecen al recargar y no se comparten entre dispositivos.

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

Ver [CREDITS.md](CREDITS.md). Las imágenes de terceros conservan sus derechos; no se les atribuye una licencia libre. Las fuentes incluyen sus avisos dentro del HTML.

## Guía del 13 al 25 de febrero de 2027

Cuatro noches en Quebec, dos en Ottawa y seis en Montreal. La guía compara las habitaciones por estancia completa para dos, indica qué tarifa admite cancelación y conserva la fecha de consulta. El 15 propone el paseo alto de Montmorency sujeto al acceso invernal. La calculadora permite comparar el esquí en Stoneham el 15 con Tremblant el 23. El 22 queda dedicado al aniversario, con una cena anunciada por el festival entre las opciones.

## Construcción y pruebas

Las fuentes del sitio están en `src/`. Ejecutar `npm run build` para generar el HTML y `npm test` para comprobar las vistas por día y lista, navegación por teclado, presupuesto, accesibilidad y lectura sin conexión. La suite abre un servidor temporal local. Las pruebas de paridad con la edición histórica de noviembre permanecen disponibles con `npm run test:noviembre` en su revisión correspondiente.

La documentación visual histórica sigue en `docs/`. La publicación de cada edición se verifica contra la respuesta pública de GitHub Pages.
