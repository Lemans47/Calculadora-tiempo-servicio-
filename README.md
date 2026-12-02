# Calculadora DAN 121 — Tiempos de servicio

Calculadora de **Tiempo de Vuelo (TV)**, **Período de Servicio de Vuelo (PSV)** de tripulantes de vuelo, según la DAN 121 (Ed. 3, Enm. 7, abril 2025), secciones 121.1 y 121.605 (a) y (b).

## Publicar en Vercel

Es un sitio estático, sin compilación:

1. En [vercel.com/new](https://vercel.com/new) importa este repositorio de GitHub.
2. Framework Preset: **Other**. Deja vacíos Build Command y Output Directory.
3. Pulsa **Deploy**. Cada push a la rama de producción vuelve a publicar.

`vercel.json` define las cabeceras del service worker y del manifest.

## Instalar como app (pantalla completa)

- **iPhone / iPad (Safari):** Compartir → *Agregar a pantalla de inicio*. Se abre sin barras del navegador.
- **Android (Chrome):** aparece el botón *Instalar app* en la página (o menú ⋮ → *Instalar app*). Se abre a pantalla completa.

Una vez abierta, funciona sin conexión. Los datos del formulario quedan guardados en el teléfono hasta que pulses *Borrar datos*.

## Uso

Abre la app (o `index.html` en el navegador). Ingresa la fecha, la hora de presentación, los tramos con sus horas de calzos y el término del PSV. Las horas son correlativas: si una hora es menor que la anterior se asume el día siguiente.

La app calcula un PSV a la vez: no guarda un registro de servicios ni calcula acumulados de varios días. *Borrar datos* deja el formulario en blanco.

## Qué verifica

| Control | Límite | Referencia |
|---|---|---|
| PSV según tripulación | 2 pilotos 12 h · 3 pilotos 18 h · 4 pilotos 20 h | 121.605(b)(1)(i) |
| Extensión (solo 2 pilotos) | 14 h con contingencia y ≥2 vuelos; no si se inició entre 21:00 y 06:00 ni si toca ese período (restricción nocturna 12 h) | 121.605(a)(8), (b)(1)(i), (b)(1)(iii) |
| Servicio previo + PSV | ≤ límite del PSV | 121.605(b)(1)(vii) |
| TV por PSV | 2 pilotos 8 h · 3 pilotos 12 h · 4 pilotos 16 h; con 2 pilotos y tripulación mínima, −30 min por aterrizaje sobre 5 | 121.605(b)(1)(i), (b)(2)(ii) |
| Período nocturno | porcentaje del período 21:00–06:00 cubierto por el PSV (informativo) | 121.605(b)(1)(v) |
| Período de Descanso según el PSV | Tabla PSV–PD (7 h o menos → 10 h … 19 h → 22 h); un PSV que pasa de la hora exacta usa la fila siguiente | Tabla PSV–PD |

Los criterios de interpretación están detallados al final de la página. No incluye límites de tripulantes de cabina ni disposiciones del Código del Trabajo. Es una herramienta de apoyo: verifica siempre con el texto vigente y con tu operador.

## Desarrollo

La lógica está en `calc.js` (sin dependencias). Pruebas:

```
node --test test/calc.test.js
```
