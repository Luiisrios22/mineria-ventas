# Minería de datos sobre las ventas de un almacén

**Materia:** Minería de Datos · Tecnicatura Superior en Ciencia de Datos e Inteligencia Artificial
**Alumno/a:** ________________________ **Docente:** ________________________ **Fecha:** ____________

> Los datos son **simulados**: el «Almacén Los Cardones» es ficticio. La simulación (`datos/generar_datos.py`) incluye a propósito tipos de cliente, combos de productos, horarios y errores de carga, lo que permite comprobar si los métodos encuentran patrones que se sabe que existen.

## Resumen

Se analizaron 113.791 registros de caja de 2025 siguiendo CRISP-DM. Tras una limpieza documentada en 7 pasos quedaron 112.821 filas útiles. El 62% de los tickets ocurre de mañana y el pico es el sábado a las 9. La segmentación encontró 4 grupos con K-means más un grupo de revendedores detectado como atípico, con silueta 0,52 y un ARI de 0,98 contra los tipos de cliente simulados. Apriori encontró 855 reglas y recuperó los 8 combos simulados. Los resultados se publicaron en un tablero web con un recomendador.

## 1. Comprensión del negocio

El almacén quiere vender más sin publicidad masiva. Preguntas y técnicas:

| Pregunta | Técnica | Uso |
|---|---|---|
| ¿Qué tipos de cliente hay? | RFM + K-means | Promociones por segmento |
| ¿Qué se compra junto? | Reglas de asociación (Apriori) | Combos, góndola, recomendaciones |
| ¿Cuándo se vende? | Exploración por día y hora | Turnos y reposición |

**Criterio de éxito:** grupos separados (silueta > 0,25) y estables, y reglas con lift > 1,5 aplicables al negocio.

## 2. Comprensión de los datos

Cada fila es un producto dentro de un ticket: `ticket_id`, `fecha_hora`, `cliente_id` (solo con tarjeta del almacén), `producto`, `categoria`, `cantidad`, `precio_unitario` y `medio_pago`. Hay 113.791 filas, 58 productos en 10 categorías y 360 clientes con tarjeta.

| Problema de calidad | Filas |
|---|---|
| Filas duplicadas exactas | 564 |
| Fechas vacías o imposibles | 22 |
| Precio vacío | 342 |
| Medio de pago vacío | 566 |
| Categorías escritas distinto | 37 |
| Productos con espacios de más | 1.140 |
| Cantidades negativas (devoluciones) | 339 |
| Cantidades de 99 o más | 46 |
| Tickets sin cliente (compra sin tarjeta) | 13.662 |

La fila de categorías no cuenta filas sino formas de escribir distintas: los datos traen 47 maneras de escribir 10 categorías. Las cantidades 12, 24, 36 y 48 se repiten mucho (compras por mayor), mientras que 99, 100 y 111 aparecen sueltas: son errores de tipeo.

## 3. Preparación de los datos

| Paso | Filas antes | Filas después | Detalle |
|---|---|---|---|
| Quitar duplicados exactos | 113.791 | 113.227 | doble registro en la caja |
| Quitar fechas vacías o fuera de 2025 | 113.227 | 113.205 | no se puede saber cuándo fue la venta |
| Unificar categorías y sacar espacios | 113.205 | 113.205 | 47 variantes → 10 categorías |
| Completar precios vacíos con el catálogo | 113.205 | 113.205 | 339 precios completados |
| Medio de pago vacío → «Sin dato» | 113.205 | 113.205 | no se inventa el dato |
| Separar devoluciones | 113.205 | 112.866 | 339 devoluciones se analizan aparte |
| Quitar cantidades absurdas (99 o más) | 112.866 | 112.821 | error de tipeo: el valor real se desconoce |

Variables derivadas: importe (cantidad × precio), mes, día de la semana, hora, compra de tarde y de fin de semana. Por cliente: recencia, frecuencia, monto, ticket promedio, unidades por producto, proporción de compras de tarde y de fin de semana (suavizadas para clientes con pocas compras) y peso de kiosco/bebidas y de carnicería en su gasto.

## 4. Modelado

### 4.1 Exploración

- El 62% de los tickets son de mañana; el pico es el sábado a las 9 y, de tarde, a las 19.
- De 14 a 17 no hay ventas (siesta) y el domingo solo se vende a la mañana.
- El mejor mes fue diciembre ($44,5 M) y el más flojo, septiembre ($33,2 M).
- Ventas del año: $452.017.200 en 27.155 tickets, con un ticket promedio de $16.646. El 15,3% de los tickets son sin tarjeta.

### 4.2 Segmentación de clientes

- **RFM clásico** (puntajes 1 a 5 por quintiles): 72 «En riesgo», 72 «Perdidos», 61 «Leales», 56 «Grandes compradores», 51 «Nuevos u ocasionales», 48 «Campeones».
- **Atípicos:** las unidades por producto tienen un salto enorme. El corte en 6,74 unidades separa a 10 clientes que compran packs de 12 a 48 unidades: revendedores. Se analizan aparte.
- **K-means** sobre 7 variables estandarizadas (logaritmo en las de cola larga). Se probó de 2 a 8 grupos y la silueta máxima fue con k = 4 (0,515).
- **Árbol de decisión** de 3 niveles para explicar los grupos: 97% de acierto en validación cruzada.

| Segmento | Clientes | % ventas | Compra cada | Ticket promedio | Horario | Se distinguen por |
|---|---|---|---|---|---|---|
| Vecinos de todos los días | 120 (33,3%) | 25,1% | 3,6 días | $7.867 | mañana | Fiambrería, Panadería |
| Ocasionales | 57 (15,8%) | 0,9% | 91,2 días | $13.280 | mañana | Limpieza, Kiosco |
| Familias de compra grande | 81 (22,5%) | 42,0% | 8,5 días | $47.334 | mañana | Limpieza, Bebé e higiene |
| Estudiantes y jóvenes | 92 (25,6%) | 11,5% | 6,9 días | $8.601 | tarde | Kiosco, Bebidas |
| Revendedores | 10 (2,8%) | 20,6% | 8,7 días | $187.821 | mañana | Kiosco, Bebidas |

### 4.3 Reglas de asociación

Apriori programado a mano (el notebook lo compara con la librería `mlxtend` cuando está instalada, como en Colab) sobre 26.695 tickets, sin las compras por mayor. Soporte mínimo 1%; reglas con confianza ≥ 25% y lift ≥ 1,2: 855.

| Combo | Soporte | Confianza | Lift |
|---|---|---|---|
| Toallitas húmedas → Pañales x 30 | 1,8% | 89% | 35,9 |
| Limón 1 kg → Milanesas 1 kg | 1,1% | 93% | 25,1 |
| Detergente 500 ml → Lavandina 1 L | 1,6% | 63% | 20,5 |
| Papel higiénico x 4 → Jabón en polvo 800 g | 1,1% | 40% | 19,6 |
| Carbón 4 kg → Chorizos 1 kg | 3,2% | 84% | 17,1 |
| Salame 200 g → Jamón cocido 200 g | 1,7% | 64% | 11,6 |

## 5. Evaluación

| Método | Grupos | Sin asignar | Silueta | Davies-Bouldin | ARI vs. realidad |
|---|---|---|---|---|---|
| K-means (k=4) | 4 | 0 | 0,515 | 0,827 | 0,982 |
| Jerárquico Ward (k=4) | 4 | 0 | 0,515 | 0,834 | 0,981 |
| Mezcla gaussiana (k=4) | 4 | 0 | 0,515 | 0,834 | 0,981 |
| DBSCAN (eps=1,3) | 5 | 41 | 0,544 | 0,780 | 0,921 |

- K-means, Ward y mezcla gaussiana llegan a casi la misma partición. DBSCAN tiene mejor silueta porque deja afuera a los clientes que no encajan («sin asignar»), así que no es comparable directamente.
- **Estabilidad:** con 10 semillas distintas, K-means repite la misma partición (ARI promedio 1,000).
- **Contra la realidad simulada:** ARI de 0,982 para la segmentación completa, y 8 de 8 combos simulados encontrados.
- **Limitaciones:** datos simulados con precios fijos; los tickets sin tarjeta no entran en la segmentación; los nombres de los grupos se asignan por su rasgo más fuerte; y como las familias compran de todo, aparecen reglas entre productos sin relación directa (el lift puede venir del tipo de cliente y no del producto).

## 6. Despliegue

Los resultados se exportan a `resultados/` y alimentan el tablero web **Changuito inteligente** (`index.html`), que incluye un recomendador: el usuario arma un changuito y ve qué suelen llevar también los clientes, con la confianza y el lift de cada regla.

Recomendaciones para el almacén:

- **Vecinos de todos los días**: Tarjeta de puntos por frecuencia y pan recién horneado a las 8 y a las 19.
- **Ocasionales**: Mensaje de «te extrañamos» con un cupón para volver.
- **Familias de compra grande**: Combo asado de fin de semana y descuento con débito los sábados a la mañana.
- **Estudiantes y jóvenes**: Promo snack + gaseosa de 19 a 21 y pago con QR.
- **Revendedores**: Lista de precios por mayor y pedido anticipado por WhatsApp.
- **Combos:** toallitas + pañales, limón + milanesas, detergente + lavandina, papel + jabón, juntos en la góndola o con precio de combo.
- **Horarios:** reforzar la atención y la reposición de pan a las 9 y a las 19.

## 7. Conclusiones

Las técnicas clásicas de minería de datos recuperaron los patrones del negocio: cuándo se vende, cinco tipos de cliente con reglas explicables y los combos que se compran juntos. El paso siguiente es aplicarlo a ventas reales de un comercio (por ejemplo, en las Prácticas Profesionalizantes), sumar la inflación al análisis de montos y medir si las promociones cambian el comportamiento de cada segmento.

## Anexo: cómo reproducirlo

1. `python datos/generar_datos.py` (opcional: los CSV ya están en `datos/`).
2. Abrir `notebook/mineria_ventas.ipynb` en Google Colab o Jupyter y ejecutar todo.
3. Servir la carpeta (`python -m http.server`) y abrir `index.html` para ver el tablero.
