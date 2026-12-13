# Changuito inteligente · Minería de datos sobre las ventas de un almacén

Proyecto de **Minería de Datos** (3.er año, Tecnicatura Superior en Ciencia de Datos e Inteligencia Artificial). Analiza un año de ventas de un almacén de barrio con la metodología **CRISP-DM** para responder tres preguntas:

- **¿Qué se compra junto?** Reglas de asociación con Apriori y un recomendador del tipo «los que llevan esto también llevan…».
- **¿Quiénes compran?** Segmentación de clientes con RFM, detección de atípicos y K-means.
- **¿Cuándo se vende?** Mapa de calor por día y hora, y ventas por mes.

> **Los datos son simulados.** El «Almacén Los Cardones» no existe. La simulación incluye a propósito tipos de cliente, combos y errores de carga, así que se puede comprobar si los algoritmos encuentran lo que se sabe que está. El notebook también funciona con datos reales (ver más abajo).

## Qué hay en el repositorio

```
mineria-ventas/
├── index.html                  tablero web «Changuito inteligente» (para GitHub Pages)
├── config.json                 dirección para el QR y segundos hasta la demo del modo expo
├── css/estilos.css
├── js/
│   ├── app.js                  dibuja el tablero con los resultados del notebook
│   ├── red.js                  red de productos que se compran juntos (simulación de fuerzas)
│   ├── expo.js                 modo expo: pantalla completa, demo sola y QR
│   └── qr.js                   generador de códigos QR sin librerías
├── datos/
│   ├── generar_datos.py        simulación (semilla fija: siempre los mismos datos)
│   ├── ventas_crudas.csv       113.791 filas de caja, con errores a propósito
│   ├── productos.csv           catálogo de 58 productos
│   └── segmentos_reales.csv    tipo real de cada cliente (la «respuesta correcta»)
├── notebook/
│   └── mineria_ventas.ipynb    todo el análisis, ya ejecutado
├── resultados/
│   ├── tablero.json            lo que lee la web
│   ├── clientes_segmentados.csv
│   └── reglas_asociacion.csv
├── INFORME.md                  informe CRISP-DM con los resultados
├── requirements.txt
└── README.md
```

## Cómo correr el notebook

**En Google Colab (lo más fácil).** Abrí [colab.research.google.com](https://colab.research.google.com), elegí *Archivo → Subir notebook* y subí `notebook/mineria_ventas.ipynb`. Después, *Entorno de ejecución → Ejecutar todas*. Si no encuentra los CSV, los genera solo con la misma simulación y llega a los mismos resultados.

Cuando el repo esté en tu GitHub, también lo podés abrir directo con este enlace (cambiá `TU_USUARIO`):
`https://colab.research.google.com/github/TU_USUARIO/mineria-ventas/blob/main/notebook/mineria_ventas.ipynb`

**En tu compu.**

```bash
pip install -r requirements.txt
jupyter notebook notebook/mineria_ventas.ipynb
```

Para volver a generar los datos: `python datos/generar_datos.py`.

## Cómo ver el tablero

El tablero lee `resultados/tablero.json`, así que **no se abre con doble clic** (el navegador bloquea esa lectura). Hay dos formas:

- **En tu compu:** en la carpeta del proyecto, corré `python -m http.server` y abrí <http://localhost:8000>.
- **En internet con GitHub Pages:** subí el repo a tu cuenta (todos los archivos pesan menos de 25 MB, así que sirve *Add file → Upload files*). Después, en *Settings → Pages*, elegí *Deploy from a branch*, rama `main` y carpeta `/ (root)`. En un par de minutos queda en `https://TU_USUARIO.github.io/mineria-ventas/`.

Cada vez que corrés el notebook se actualiza `resultados/tablero.json` y, con eso, el tablero.

## Modo expo

El botón **Modo expo** (arriba a la derecha, en compu) pone el tablero en pantalla completa y con letra más grande. Si nadie toca la pantalla durante 40 segundos, arranca una demo sola: carga ejemplos en el changuito y recorre los hallazgos. Cualquier toque o tecla la frena, y Esc sale del modo.

En una esquina aparece un **QR para abrir el tablero en el celu**. En GitHub Pages usa solo la dirección de la página; en otro lado, escribila en `config.json`:

```json
{ "urlPublica": "https://TU_USUARIO.github.io/mineria-ventas/", "segundosDemo": 40 }
```

Para probar la demo sin esperar, abrí la página con `?demo` al final de la dirección.

## Usar datos reales

Por ejemplo, en las Prácticas Profesionalizantes, con permiso del comercio.

1. Prepará un CSV con estas columnas: `ticket_id`, `fecha_hora`, `cliente_id` (vacío si la compra no tiene cliente identificado), `producto`, `categoria`, `cantidad`, `precio_unitario` y `medio_pago`.
2. **Anonimizá a los clientes:** solo un código (C001, C002…), sin nombres, DNI ni teléfonos.
3. Reemplazá `datos/ventas_crudas.csv` y **borrá** `productos.csv` y `segmentos_reales.csv`. El notebook se da cuenta solo de que los datos son reales: arma el catálogo con los mismos datos, analiza el año con más registros y saltea las comparaciones con la «respuesta correcta», que no existe. El tablero va a decir «Datos reales».
4. En el notebook, cambiá `COMERCIO` (celda de carga) y, si tus categorías se llaman distinto, `CAT_KIOSCO` y `CAT_CARNE` (celda de segmentación).
5. Reescribí los textos con conclusiones y las acciones por segmento (`ACCIONES`): están escritos para el almacén simulado.

## Técnicas que usa

| Técnica | Para qué |
|---|---|
| Diagnóstico de calidad y bitácora de limpieza | Duplicados, vacíos, categorías mal escritas, devoluciones y errores de tipeo |
| RFM (recencia, frecuencia, monto) | Clasificación clásica de clientes por valor |
| Detección de atípicos por salto natural | Separar a los revendedores antes de agrupar |
| K-means, con codo y silueta para elegir k | Segmentos de clientes |
| Ward, mezcla gaussiana y DBSCAN | Comparar métodos de clustering |
| PCA | Ver los clientes en 2D |
| Árbol de decisión | Explicar los segmentos con reglas simples |
| Apriori (programado a mano) | Reglas de asociación: soporte, confianza y lift |
| ARI y estabilidad | Evaluar contra la realidad simulada y entre corridas |

## Para la expo (3 minutos)

1. **El problema (30 s):** «Un almacén quiere vender más sin gastar en publicidad. ¿Qué nos dicen sus tickets?»
2. **Los datos (30 s):** 113.791 filas sucias de un año; mostrá la tabla de limpieza («Cómo se hizo»).
3. **Demo (1 min):** preguntale a quien te escucha qué compra siempre, buscalo en la góndola y mostrá las etiquetas que aparecen. Los botones Mate, Asado y Bebé son ejemplos rápidos. Si tenés el QR configurado, que lo prueben en su celu.
4. **Hallazgos (45 s):** el mapa de calor (la mañana manda; la siesta, cerrada), las tarjetas de cliente (las familias son menos de un cuarto de los clientes, pero dejan el 42% de las ventas) y la red de productos: cada grupo de rótulos es una «misión de compra» (limpieza, asado, picada, mate).
5. **Evaluación (15 s):** «Como la simulación es mía, sé la respuesta correcta: Apriori encontró los 8 combos y los segmentos coinciden casi exactamente con los tipos de cliente (ARI 0,98; 1 sería idéntico).»

**Preguntas que te pueden hacer**

- *¿Qué es el lift?* Cuántas veces más aparecen dos productos juntos que si fuera casualidad. Lift 1 = no hay relación.
- *¿Cómo elegiste la cantidad de grupos?* Probé de 2 a 8 y me quedé con la de mejor silueta (k = 4). Después lo comparé con otros tres métodos: Ward y mezcla gaussiana dan casi la misma partición.
- *¿Por qué datos simulados?* Porque con datos reales no se sabe la respuesta correcta y no se puede comprobar si el método acierta. Además, los datos de clientes reales son privados.
- *¿Por qué separaste a los revendedores?* Compran 30 unidades de cada producto: con K-means juntos, habrían arrastrado los centros de los grupos.

---

Proyecto educativo. El almacén, sus clientes y sus ventas son ficticios.
