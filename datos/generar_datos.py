"""Genera un año de ventas SIMULADAS de un almacén de barrio ficticio («Almacén Los Cardones»).

Los patrones se ponen a propósito para que el notebook pueda comprobar si los algoritmos
los descubren solos:
  · cinco tipos de cliente (familias, vecinos de todos los días, estudiantes, ocasionales y
    revendedores), cada uno con su frecuencia, tamaño de compra, horarios y productos;
  · «misiones» de compra que arman combos (mate, desayuno, fideos, asado, pizza...);
  · horario de comercio del norte argentino: mañana, siesta cerrada y tarde;
  · estacionalidad: enero y julio más flojos, junio y diciembre más fuertes.

También mete errores típicos de un sistema de caja real para practicar la limpieza:
filas duplicadas, precios y medios de pago vacíos, categorías mal escritas, espacios de más,
devoluciones con cantidad negativa, cantidades absurdas y fechas imposibles.

Uso:  python generar_datos.py            (escribe los CSV en la misma carpeta)
"""
import os
import numpy as np
import pandas as pd

SEMILLA = 2025
INICIO, FIN = pd.Timestamp('2025-01-01'), pd.Timestamp('2025-12-31')

# (producto, categoría, precio en pesos; precios simulados y fijos durante el año)
PRODUCTOS = [
    ('Yerba mate 1 kg', 'Almacén', 4800), ('Azúcar 1 kg', 'Almacén', 1300), ('Fideos secos 500 g', 'Almacén', 1100),
    ('Arroz 1 kg', 'Almacén', 1600), ('Harina 1 kg', 'Almacén', 900), ('Aceite de girasol 1,5 L', 'Almacén', 3200),
    ('Puré de tomate', 'Almacén', 800), ('Salsa lista', 'Almacén', 1200), ('Queso rallado 150 g', 'Almacén', 2400),
    ('Galletitas de agua', 'Almacén', 1000), ('Galletitas dulces', 'Almacén', 1300), ('Mermelada', 'Almacén', 1800),
    ('Dulce de leche 400 g', 'Almacén', 2200), ('Café instantáneo', 'Almacén', 3500), ('Té x 25', 'Almacén', 900),
    ('Pan francés 1 kg', 'Panadería', 2600), ('Facturas x 6', 'Panadería', 3000), ('Bizcochos', 'Panadería', 1500),
    ('Prepizza', 'Panadería', 1800),
    ('Leche 1 L', 'Lácteos', 1400), ('Yogur bebible 1 L', 'Lácteos', 2300), ('Queso cremoso 1 kg', 'Lácteos', 8500),
    ('Manteca 200 g', 'Lácteos', 2300), ('Huevos x 12', 'Lácteos', 3600),
    ('Jamón cocido 200 g', 'Fiambrería', 2800), ('Salame 200 g', 'Fiambrería', 3200), ('Mortadela 200 g', 'Fiambrería', 1700),
    ('Carne picada 1 kg', 'Carnicería', 8500), ('Milanesas 1 kg', 'Carnicería', 9800), ('Pollo entero', 'Carnicería', 7000),
    ('Chorizos 1 kg', 'Carnicería', 7500), ('Carbón 4 kg', 'Carnicería', 4500),
    ('Papas 1 kg', 'Verdulería', 900), ('Cebolla 1 kg', 'Verdulería', 800), ('Tomate 1 kg', 'Verdulería', 2200),
    ('Lechuga', 'Verdulería', 1200), ('Banana 1 kg', 'Verdulería', 1900), ('Manzana 1 kg', 'Verdulería', 2400),
    ('Limón 1 kg', 'Verdulería', 1500),
    ('Gaseosa cola 2,25 L', 'Bebidas', 3300), ('Agua mineral 2 L', 'Bebidas', 1300), ('Jugo en polvo', 'Bebidas', 400),
    ('Soda 2 L', 'Bebidas', 1100),
    ('Alfajor', 'Kiosco', 900), ('Papas fritas 150 g', 'Kiosco', 2100), ('Chicles', 'Kiosco', 500),
    ('Chocolate 100 g', 'Kiosco', 2300), ('Turrón', 'Kiosco', 400),
    ('Lavandina 1 L', 'Limpieza', 900), ('Detergente 500 ml', 'Limpieza', 1500), ('Jabón en polvo 800 g', 'Limpieza', 4200),
    ('Papel higiénico x 4', 'Limpieza', 2600), ('Esponja', 'Limpieza', 700),
    ('Pañales x 30', 'Bebé e higiene', 14000), ('Toallitas húmedas', 'Bebé e higiene', 2800), ('Shampoo', 'Bebé e higiene', 3600),
    ('Jabón de tocador', 'Bebé e higiene', 900), ('Pasta dental', 'Bebé e higiene', 1800),
]
CATALOGO = pd.DataFrame(PRODUCTOS, columns=['producto', 'categoria', 'precio'])
PRECIO = dict(zip(CATALOGO.producto, CATALOGO.precio))
CATEGORIA = dict(zip(CATALOGO.producto, CATALOGO.categoria))

# Misiones de compra: cada una suma productos con su probabilidad (así nacen los combos).
MISIONES = {
    'desayuno': [('Pan francés 1 kg', .75), ('Facturas x 6', .45), ('Leche 1 L', .55), ('Manteca 200 g', .2), ('Dulce de leche 400 g', .2), ('Café instantáneo', .08)],
    'mate': [('Yerba mate 1 kg', .85), ('Azúcar 1 kg', .55), ('Galletitas de agua', .35), ('Bizcochos', .3), ('Facturas x 6', .12)],
    'fideos': [('Fideos secos 500 g', .85), ('Salsa lista', .45), ('Puré de tomate', .35), ('Queso rallado 150 g', .5), ('Pan francés 1 kg', .25)],
    'milanesas': [('Milanesas 1 kg', .9), ('Papas 1 kg', .6), ('Huevos x 12', .3), ('Limón 1 kg', .25), ('Lechuga', .3), ('Tomate 1 kg', .35)],
    'asado': [('Chorizos 1 kg', .8), ('Carbón 4 kg', .6), ('Pan francés 1 kg', .6), ('Gaseosa cola 2,25 L', .55), ('Tomate 1 kg', .35), ('Lechuga', .35), ('Soda 2 L', .3)],
    'pizza': [('Prepizza', .9), ('Queso cremoso 1 kg', .6), ('Puré de tomate', .45), ('Gaseosa cola 2,25 L', .4)],
    'snack': [('Gaseosa cola 2,25 L', .45), ('Papas fritas 150 g', .4), ('Alfajor', .45), ('Chocolate 100 g', .2), ('Chicles', .2), ('Agua mineral 2 L', .2)],
    'limpieza': [('Lavandina 1 L', .6), ('Detergente 500 ml', .5), ('Jabón en polvo 800 g', .4), ('Papel higiénico x 4', .5), ('Esponja', .25)],
    'bebe': [('Pañales x 30', .9), ('Toallitas húmedas', .7), ('Leche 1 L', .3), ('Jabón de tocador', .2)],
    'merienda': [('Leche 1 L', .4), ('Galletitas dulces', .5), ('Yogur bebible 1 L', .35), ('Bizcochos', .25), ('Banana 1 kg', .3)],
    'fiambre': [('Jamón cocido 200 g', .6), ('Queso cremoso 1 kg', .45), ('Pan francés 1 kg', .6), ('Salame 200 g', .3), ('Mortadela 200 g', .3)],
}
SURTIDO = ['Arroz 1 kg', 'Harina 1 kg', 'Aceite de girasol 1,5 L', 'Cebolla 1 kg', 'Papas 1 kg', 'Manzana 1 kg', 'Banana 1 kg',
           'Huevos x 12', 'Carne picada 1 kg', 'Pollo entero', 'Té x 25', 'Mermelada', 'Jugo en polvo', 'Shampoo', 'Pasta dental',
           'Agua mineral 2 L', 'Tomate 1 kg', 'Galletitas dulces', 'Leche 1 L', 'Soda 2 L']
# Horario de cada misión: (hora desde, hora hasta) en horario de comercio
FRANJA = {'desayuno': [(8, 10.5)], 'mate': [(8, 12), (17, 19.5)], 'fideos': [(10.5, 13.5), (19, 21.5)],
          'milanesas': [(10, 13.5), (19, 21.5)], 'asado': [(9, 13)], 'pizza': [(19, 21.5)], 'snack': [(17, 21.5), (12, 13.5)],
          'limpieza': [(9, 13), (17, 20)], 'bebe': [(9, 13), (17, 21)], 'merienda': [(17, 19.5)], 'fiambre': [(11, 13.5), (19.5, 21.5)],
          'reposicion': [(8.5, 13.5), (17, 21.5)]}

# Tipos de cliente (la «verdad» que después se usa solo para evaluar)
SEGMENTOS = {
    'Familias de compra grande': dict(n=80, visitas=(36, 56), misiones=(2, 3), extra=(4, 9), finde=.45,
        mix={'asado': .16, 'fideos': .16, 'milanesas': .16, 'limpieza': .14, 'bebe': .1, 'desayuno': .08, 'mate': .1, 'merienda': .1},
        pago={'Débito': .45, 'Efectivo': .25, 'QR / transferencia': .2, 'Crédito': .1}),
    'Vecinos de todos los días': dict(n=120, visitas=(70, 130), misiones=(1, 1), extra=(0, 1), finde=.2,
        mix={'desayuno': .45, 'mate': .25, 'fiambre': .15, 'merienda': .15},
        pago={'Efectivo': .55, 'QR / transferencia': .3, 'Débito': .15}),
    'Estudiantes y jóvenes': dict(n=90, visitas=(40, 80), misiones=(1, 1), extra=(0, 2), finde=.25,
        mix={'snack': .4, 'pizza': .2, 'fideos': .25, 'mate': .15},
        pago={'QR / transferencia': .6, 'Efectivo': .25, 'Débito': .15}),
    'Ocasionales': dict(n=60, visitas=(2, 9), misiones=(1, 2), extra=(1, 3), finde=.35,
        mix={'reposicion': .3, 'snack': .15, 'fideos': .15, 'limpieza': .15, 'mate': .1, 'desayuno': .15},
        pago={'Efectivo': .4, 'Débito': .3, 'QR / transferencia': .3}),
    'Revendedores': dict(n=10, visitas=(38, 52), misiones=(0, 0), extra=(0, 0), finde=0,
        mix={}, pago={'QR / transferencia': .7, 'Efectivo': .3}),
}
ANONIMOS = dict(tickets=4200, mix={'snack': .2, 'desayuno': .2, 'mate': .15, 'fideos': .15, 'fiambre': .1, 'reposicion': .1, 'pizza': .05, 'limpieza': .05},
                pago={'Efectivo': .5, 'QR / transferencia': .3, 'Débito': .2})
PESO_MES = np.array([.85, .9, 1, 1, 1, 1.08, .92, 1, 1, 1, 1.05, 1.3])   # enero a diciembre


def elegir(rng, pesos):
    claves = list(pesos)
    p = np.array([pesos[k] for k in claves], dtype=float)
    return claves[rng.choice(len(claves), p=p / p.sum())]


def fecha_al_azar(rng, finde, desde=INICIO, hasta=FIN):
    """Elige un día con estacionalidad por mes y preferencia (o no) por el fin de semana."""
    dias = pd.date_range(desde, hasta, freq='D')
    peso = PESO_MES[dias.month - 1] * np.where(dias.dayofweek >= 5, finde * 2.5 + .1, 1 - finde)
    peso = peso * np.where(dias.dayofweek == 6, .55, 1)                     # el domingo abre medio día
    return dias[rng.choice(len(dias), p=peso / peso.sum())]


def hora_al_azar(rng, mision, domingo):
    franjas = FRANJA[mision]
    if domingo:                                                             # domingo: 9 a 13
        franjas = [(max(a, 9), min(b, 13)) for a, b in franjas if a < 13] or [(9, 13)]
    a, b = franjas[rng.integers(len(franjas))]
    h = rng.uniform(a, b)
    return int(h), int((h % 1) * 60)


def armar_canasta(rng, misiones, extra, cantidad_extra=0.15):
    items = {}
    for m in misiones:
        if m == 'reposicion':
            for p in rng.choice(SURTIDO, size=rng.integers(2, 5), replace=False):
                items[p] = 1
            continue
        for producto, prob in MISIONES[m]:
            if rng.random() < prob:
                items[producto] = 1
    for p in rng.choice(SURTIDO, size=extra, replace=False) if extra else []:
        items.setdefault(p, 1)
    for p in items:                                                          # a veces se llevan 2 o 3
        if rng.random() < cantidad_extra:
            items[p] = int(rng.integers(2, 4))
    return items


def simular(semilla=SEMILLA):
    rng = np.random.default_rng(semilla)
    filas, verdad, nro = [], [], 0
    nro_cliente = 0

    def ticket(cliente, fecha, mision_hora, canasta, pago):
        nonlocal nro
        nro += 1
        h, mi = hora_al_azar(rng, mision_hora, fecha.dayofweek == 6)
        cuando = fecha + pd.Timedelta(hours=h, minutes=mi)
        for producto, cant in canasta.items():
            filas.append((f'T{nro:06d}', cuando, cliente, producto, CATEGORIA[producto], cant, PRECIO[producto], pago))

    for segmento, cfg in SEGMENTOS.items():
        for _ in range(cfg['n']):
            nro_cliente += 1
            cliente = f'C{nro_cliente:04d}'
            verdad.append((cliente, segmento))
            visitas = int(rng.integers(*cfg['visitas']) if cfg['visitas'][0] < cfg['visitas'][1] else cfg['visitas'][0])
            visitas = max(1, int(round(visitas * rng.lognormal(0, .3))))      # cada cliente es un poco distinto
            desde, hasta = INICIO, FIN
            if segmento == 'Ocasionales' and rng.random() < .5:              # la mitad dejó de venir
                hasta = INICIO + pd.Timedelta(days=int(rng.integers(60, 240)))
            elif rng.random() < .08:                                         # algunos clientes se van a mitad de año
                hasta = INICIO + pd.Timedelta(days=int(rng.integers(150, 300)))
            pago_habitual = elegir(rng, cfg['pago'])
            for _ in range(visitas):
                fecha = fecha_al_azar(rng, cfg['finde'], desde, hasta)
                pago = pago_habitual if rng.random() < .75 else elegir(rng, cfg['pago'])
                if segmento == 'Revendedores':                               # compran por mayor para su kiosco
                    canasta = {p: int(rng.choice([12, 24, 36, 48])) for p in rng.choice(
                        ['Alfajor', 'Gaseosa cola 2,25 L', 'Chicles', 'Papas fritas 150 g', 'Turrón', 'Agua mineral 2 L', 'Chocolate 100 g'],
                        size=int(rng.integers(3, 6)), replace=False)}
                    ticket(cliente, fecha, 'reposicion', canasta, pago)
                    continue
                n_mis = int(rng.integers(cfg['misiones'][0], cfg['misiones'][1] + 1))
                misiones = [elegir(rng, cfg['mix']) for _ in range(max(1, n_mis))]
                if rng.random() < .12:                                       # a veces compran «como otro tipo de cliente»
                    misiones = [elegir(rng, ANONIMOS['mix'])]
                if fecha.dayofweek >= 5 and segmento == 'Familias de compra grande' and rng.random() < .45:
                    misiones[0] = 'asado'                                    # fin de semana: asado
                canasta = armar_canasta(rng, misiones, int(rng.integers(cfg['extra'][0], cfg['extra'][1] + 1)),
                                        .3 if segmento == 'Familias de compra grande' else .1)
                if canasta:
                    ticket(cliente, fecha, misiones[0], canasta, pago)

    for _ in range(ANONIMOS['tickets']):                                     # compras sin tarjeta de cliente
        fecha = fecha_al_azar(rng, .3)
        mision = elegir(rng, ANONIMOS['mix'])
        canasta = armar_canasta(rng, [mision], int(rng.integers(0, 3)))
        if canasta:
            ticket(None, fecha, mision, canasta, elegir(rng, ANONIMOS['pago']))

    df = pd.DataFrame(filas, columns=['ticket_id', 'fecha_hora', 'cliente_id', 'producto', 'categoria', 'cantidad', 'precio_unitario', 'medio_pago'])
    df = df.sort_values(['fecha_hora', 'ticket_id']).reset_index(drop=True)
    return ensuciar(df, rng), pd.DataFrame(verdad, columns=['cliente_id', 'segmento_real'])


def ensuciar(df, rng):
    """Agrega los errores típicos de un sistema de caja."""
    df = df.copy()
    df['fecha_hora'] = df['fecha_hora'].dt.strftime('%Y-%m-%d %H:%M')
    n = len(df)
    idx = lambda frac: rng.choice(n, size=max(1, int(n * frac)), replace=False)
    df['precio_unitario'] = df['precio_unitario'].astype(float)
    df.loc[idx(.003), 'precio_unitario'] = np.nan                            # precios vacíos
    df.loc[idx(.005), 'medio_pago'] = np.nan                                 # medio de pago vacío
    variantes = [str.lower, str.upper, lambda s: s + ' ', lambda s: s.replace('á', 'a').replace('é', 'e').replace('í', 'i')]
    i = idx(.03)                                                             # categorías mal escritas
    df.loc[i, 'categoria'] = [variantes[k % 4](c) for k, c in enumerate(df.loc[i, 'categoria'])]
    i = idx(.01)                                                             # espacios de más en el producto
    df.loc[i, 'producto'] = ['  ' + p + ' ' for p in df.loc[i, 'producto']]
    i = idx(.0004)                                                           # cantidades absurdas (error de tipeo)
    df.loc[i, 'cantidad'] = rng.choice([100, 99, 111], size=len(i))
    i = idx(.0002)                                                           # fechas imposibles
    df.loc[i, 'fecha_hora'] = rng.choice(['2052-05-14 10:20', '1900-01-01 00:00', ''], size=len(i))
    devol = df.sample(frac=.003, random_state=7).copy()                      # devoluciones: cantidad negativa
    devol['cantidad'] = -devol['cantidad']
    devol['ticket_id'] = ['D' + t[1:] for t in devol['ticket_id']]
    dup = df.sample(frac=.005, random_state=11)                              # filas duplicadas
    df = pd.concat([df, devol, dup]).sort_values(['fecha_hora', 'ticket_id'], kind='stable').reset_index(drop=True)
    return df


if __name__ == '__main__':
    carpeta = os.path.dirname(os.path.abspath(__file__))
    ventas, verdad = simular()
    ventas.to_csv(os.path.join(carpeta, 'ventas_crudas.csv'), index=False)
    CATALOGO.to_csv(os.path.join(carpeta, 'productos.csv'), index=False)
    verdad.to_csv(os.path.join(carpeta, 'segmentos_reales.csv'), index=False)
    print(f'{len(ventas):,} filas · {ventas.ticket_id.nunique():,} tickets · {verdad.shape[0]} clientes con tarjeta')
