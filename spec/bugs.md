# La búsqueda de bugs (23/11/2026)

Lo pediste el 23/11: una búsqueda de bugs, que casi no habíamos hecho. Cinco revisores leyeron el código por áreas
(comida y metas; almacén y sincronización; sueño, avisos y widgets; suscripción, entrada y Perfil; las pantallas) y
corrieron código para confirmar lo que podían, sin tocar el repo. Salieron 44 hallazgos; los que se repetían entre
revisores van una vez.

**Cómo leerlo.** «Confirmado» es que se reprodujo corriendo el código; «verificado» es que lo revisé yo además del
revisor; «leído» es que sale de leer el código y nada lo maneja. Antes de arreglar cada uno se escribe su test, que
tiene que fallar primero.

Dos que ya estaban arreglados ese día, antes de la búsqueda: la hora de acostarse de «Sugerencias para hoy» salía
corrida 18 horas (04:25 en vez de 22:25: el periodo de melatonina cuenta desde las 18), y en inglés decía «Sets of 8 a
12 reps» (el dominio devolvía el texto en español). Salieron por aire el 23/11.

## Tanda A: lo que más se nota (arreglada el 23/11, con tu sí, y por aire)

**Estado:** los 15 arreglados, cada uno con su test que fallaba antes (2003 tests en total). Lo que quedó:
- **El aviso «Elige tu plan» (3)** sigue llevando a Perfil: para mostrar los planes a quien todavía tiene el regalo hace
  falta algo visual (un «Ahora no» en la pantalla de pago, o «Elegir un plan» en Tu suscripción). Va primero a la galería.
- **Cuando Moss se entera tarde del despertar (9)**, más de 2 h después, la deuda y pesarse ya no desaparecen: guardan su
  lugar sin sonar. Por eso «¿Desayunas hoy?» sale 20 minutos más tarde que antes en ese caso. Para que salga enseguida
  hay que guardar el despertar que se conocía al saberlo (almacén y programar), para otra tanda.
- **Una siesta de un día sin noche en Salud (6)** ya no es la noche, pero esa siesta todavía no suma a la deuda.
- **La medida sin número (12)**: «filete de merluza» ahora se lee como 1 filete de merluza, igual que «un filete de
  merluza».
- **Con la suscripción vigente y el regalo (3)**, el acceso es el de la suscripción: no ve la bienvenida de los 3 meses.
- Nuevo, que ya pasaba: un hábito marcado antes de su hora deja de atrasar a los demás, pero cuando pasa su hora vuelve
  a atrasarlos, y un aviso puede sonar dos veces (leer a las 13:30, marcado a las 13:00: el almuerzo a las 13:45 y otra
  vez a las 13:50). Se arregla con la hora en que se marcó, que programar ya tiene. Va a la tanda B.
- Nuevo, menor: `faltaParaEstimar` (progreso.ts) no mira si el control alcanza, igual que Inicio antes.

1. **En iOS, los avisos de hoy desaparecen de la pantalla bloqueada** (verificado). Al reprogramar (al abrir Moss o
   en la tarea de fondo), `sacarLosQueYaNoDicenNada` (`src/recordatorios/programar.ts:281`) toma la fecha del aviso en
   milisegundos, pero iOS la da en segundos (`NotificationRecords.swift:445` de expo-notifications): cae en 1970, es
   «de otro día» y se borra. Solo se salvan los de comida, que llevan su día. Arreglo: que todos lleven `dia` en
   `data`, y leer la fecha en segundos si es chica.
2. **«Tus respuestas» pierde la grasa y cambia la meta sola** (verificado y confirmado). Si la grasa salió de la
   figura o de la cinta, al guardar cualquier cosa (por ejemplo, la hora de despertarte desde Avisos) queda en «no sé»
   y la meta se rehace sin ella: 2440 → 2690 kcal en el caso probado (`src/secciones/entrada/respuestas.ts:313`).
   Arreglo: guardar el porcentaje como «dicho».
3. **El regalo tapa una suscripción vigente** (confirmado). `acceso()` (`src/dominio/premium.ts:33`) devuelve
   «regalo» antes de mirar la suscripción: igual suena «Tu regalo termina», los avisos se cortan al vencer el regalo y
   Tu suscripción esconde el plan y «Administrar». Y el aviso «Elige tu plan» lleva a Perfil, donde no hay ningún plan.
   Arreglo: la suscripción vigente primero; la hoja del regalo con «Elegir un plan».
4. **Sin conexión, quien renovó queda afuera al volver a la app** (leído). La espera a los precios para decidir «sin
   conexión» solo se hace al arrancar (`src/lib/premium.ts:163-180`); al volver de fondo, con la mensual renovada y en
   un avión, sale la pantalla de pago. Arreglo: la misma espera al volver.
5. **El corte del regalo se compara en UTC** (confirmado). Una cuenta creada en Uruguay el 13/11 a las 21:30 ya es
   del 14/11 en UTC y queda sin regalo (`premium.ts:66`). Arreglo: comparar a la hora de Uruguay. (El corte en el
   14/11 lo decidiste el 22/11: quien se anotó entre el 14 y el 22/11 con la 1.0 ve la pantalla de pago.)
6. **Una siesta en Salud se vuelve «la noche»** (confirmado). Con el anillo cargando de noche y una siesta de 40 min,
   la noche del día es la siesta: le gana a la de Moss aunque la hayas confirmado, el periodo se corre a la 01:07 y la
   deuda suma el tope (`src/dominio/sueno.ts:270`, `sinReloj.ts:506`, `src/salud/nocheSinReloj.ts:83`). Arreglo: lo
   de Salud que no es una noche (despertar pasado el mediodía o menos de 3 h) no le gana a la de Moss.
7. **Noche partida en el reloj más otra fuente continua: gana la peor** (confirmado). Apple Watch en dos tramos y
   Sleep Cycle de corrido: queda Sleep Cycle aunque elegiste el reloj (`sueno.ts:271`). Arreglo: sumar lo de cada
   fuente antes de comparar, y respetar la elegida.
8. **Un aviso adelantado vuelve a sonar** (confirmado). Si un aviso se corrió «un rato antes» por otro y ese otro se
   marca, al reprogramar vuelve a su hora y suena dos veces (`src/dominio/avisos.ts:366` y `:539`).
9. **«¿Desayunas hoy?» a cualquier hora, y la madrugada como despertar** (confirmado). Si Moss se entera del
   despertar a las 16, el desayuno suena a las 16:02; sin hora de siempre, abrir Moss a las 00:30 cuenta como
   despertarse; y si el despertar de Salud llega tarde, se pierde el desayuno y se liberan lugares del máximo
   (`src/dominio/sigueElDespertar.ts:124-148` y `:229`).
10. **La hora de acostarse del widget, Energía y la línea de entrenar no es la del aviso** sin periodo (confirmado):
    22:45 contra 23:45 despertando a las 9 (`src/widgets/index.ts:232`, `src/secciones/sueno/datosDeEnergia.ts:110`,
    `src/secciones/comida/entreno.ts:54`). Arreglo: `suenoDelDia` en los tres.
11. **Las porciones con fracción se multiplican mal** (verificado y confirmado). «1/2 litro» por dos dice «2 1/2
    litros», y «2/3 cup» igual: 12 porciones en español y 67 en inglés, más lo que llega de etiquetas de EE. UU. y
    Open Food Facts (`src/comida/porciones.ts:202`).
12. **Decir lo que comí junta dos alimentos con «y media»** (confirmado). «Dos huevos y media palta» queda como
    «huevo palta» × 2,5; «kilo y medio de asado», sin cantidad (`src/comida/frase.ts:124`, `:149`;
    `recetaDeTexto.ts:279`). No cambia nada de cómo se ve: solo cómo se entiende.
13. **Inicio y Todo lo de hoy ignoran el ritmo elegido en Progreso** (confirmado, lo encontraron dos revisores). Con
    un plazo elegido, Inicio dice «En camino» y Progreso «Más lento»; Todo lo de hoy muestra el ritmo del cuestionario
    (`src/secciones/persona.ts:139`, `TodoLoDeHoy.tsx:75`).
14. **Inicio dice que el control está listo cuando no** (confirmado): con dos pesadas a menos de seis días, el control
    no puede ajustar y Inicio dice «Ya tiene lo que necesita» (`src/secciones/inicio/Control.tsx:24`).
15. **Una meta de 0 g en un macro** (confirmado, dos revisores): las barras y los anillos dan NaN o se llenan mal
    (`Inicio.tsx:314`, `:348`, `Comida.tsx:413`).

## Tanda B: la sincronización (arreglada el 23/11, con tu sí)

**Estado:** del 16 al 24 arreglados, cada uno con su test que fallaba antes (2027 tests en total), y también el aviso
doble que encontró la tanda A (un hábito marcado antes de su hora): en una simulación de 20.000 días al azar, de 1.256
con algún aviso doble a ninguno. La migración `0018_borrados.sql` (la marca de «Borrar mis datos») está probada en la
base local y **aplicada en la real el 23/11, con tu sí** (comprobado solo leyendo: la tabla con RLS, que la app la
lee y no la escribe, y que «Borrar mis datos» deja la marca y «Borrar la cuenta» la quita). Cómo quedó:
- **16:** con sesión, la entrada espera hasta 8 s a que baje lo de la cuenta; si llega su perfil, quedan el suyo, sus
  metas y sus hábitos. Si no llega, el perfil del cuestionario se guarda con la hora más vieja: cuando llegue el de la
  cuenta, gana ese. Esos segundos no muestran nada nuevo.
- **17:** cada teléfono lee la marca antes de subir nada; si es posterior a la que había cuando conoció la cuenta,
  olvida lo suyo y vuelve a bajar de cero. El que borró no olvida dos veces. Las fotos de las comidas de ese teléfono no
  se borran.
- **18:** el peso de Salud lleva la hora en que te pesaste, y la noche estimada no pisa la cara ni lo confirmado.
- **19:** al cambiar algo, su hora es la de ahora o la anterior más un milisegundo, la mayor.
- **20, 21, 24a:** salir o borrar reintenta si falla la base; una vuelta colgada no sube después de salir; lo bajado se
  da por bajado solo si se guardó.
- **22:** los nombres se recortan a lo que acepta la base (200 y 120 letras) y la noche se edita hasta 18 h.
- **23:** solo «Cerrar sesión» y «Borrar la cuenta» son salir; una sesión que se corta sola no borra nada, y cerrar
  sesión con cambios sin subir avisa. Queda sin resolver cómo volver a entrar desde Perfil en ese caso (es visual: va a
  la galería).
- **24b:** con la misma hora gana lo que baja, como en el servidor.
- **24c:** con dos lecturas de la cuenta a la vez, el regalo ya está al terminar la primera.
- Nuevo, para la tanda C: las comidas tienen el mismo aviso doble que los hábitos. Una cena anotada antes de su aviso
  «sin anotar» vuelve a atrasar a otros cuando llega su hora (287 de 20.000 días con hábitos de después de cenar). Se
  arregla igual, con la hora en que se anotó.

16. **Si la primera bajada se atrasa, el cuestionario pisa el perfil y la meta de la cuenta** (confirmado). Teléfono
    nuevo, la red tarda, contestas el cuestionario y después llega la cuenta: el perfil nuevo gana por más nuevo y
    sube sin estilo, peso meta ni día del control; el gasto medido se pierde y los hábitos de ejemplo se suman
    (`src/secciones/entrada/Entrada.tsx:235`, `src/almacen/almacen.ts:665`). Arreglo: con sesión, esperar la primera
    bajada antes de guardar el cuestionario.
17. **«Borrar mis datos» no llega a los otros teléfonos** (leído). El otro teléfono no se entera y, con el próximo
    cambio, vuelve a subir lo borrado. Arreglo: una marca de «borrado» en la cuenta que cada teléfono lee al bajar.
    **Lleva una migración: se aplica con tu sí.**
18. **Lo automático le gana a lo que hiciste a mano en el otro teléfono** (confirmado): el peso de Salud se estampa
    con la hora de ahora y le gana al que anotaste a mano; la noche re-estimada pierde la cara que diste
    (`almacen.ts:1250`, `nocheSinReloj.ts:93`). Arreglo: la hora de la muestra de Salud.
19. **Con un reloj adelantado, borrar no le gana a la versión de ese teléfono** (confirmado). Arreglo: al cambiar
    algo, su hora es la de ahora o la anterior más un milisegundo, la mayor.
20. **Si falla la base al salir o borrar, Moss queda sin datos hasta cerrarla** (confirmado; una línea en
    `almacen.ts:1064`).
21. **Una vuelta colgada sube después de salir** (confirmado): puede caerle a la cuenta que entra después, o después
    de «Borrar mis datos» (`src/almacen/sincronizar.ts:66`, `:107`).
22. **Lo que la base rechaza se da por subido** (leído): nombres de Open Food Facts de más de 200 letras, o una noche
    editada a más de 18 h, quedan solo en ese teléfono (`src/almacen/remoto.ts:35`).
23. **Una sesión que se corta sola se toma como «Cerrar sesión»** (leído): sale la pantalla de pago y, si después
    tocas «Cerrar sesión», se borra lo que no se subió (`src/almacen/index.ts:138`, `cuenta.ts:272`).
24. Menores: si falla guardar lo bajado, no se vuelve a bajar (`almacen.ts:484`); los empates de hora se resuelven
    distinto en el servidor y en el teléfono (`0001_esquema.sql:23`, `mezclar.ts:29`); dos lecturas a la vez de la
    cuenta pueden mostrar un instante la pantalla de pago (`premium.ts:149`).

## Tanda C: chicos (arreglada el 25/11, con tu sí)

**Estado:** del 25 al 34 arreglados, cada uno con su test donde se pudo (2050 tests en total), más el aviso doble
de las comidas que encontró la tanda B y `faltaParaEstimar`. Cómo quedó:
- **25:** con el sistema imperial, la tarjeta «Esto dice Salud» del cuestionario y la altura de Todo lo de hoy van en
  pies, pulgadas y libras, y la sección de Ascent dice los pesos en libras (redondeados como en Ascent) y guarda la meta
  en kilos. «Hoy podrías levantar unos {kg} kg» pasó a «cerca de», que sirve para las dos unidades.
- **26:** la semana entre dos meses dice «26 oct – 1 nov» (en inglés «Oct 26 – Nov 1»).
- **27:** una porción que se llamaba por su peso («30 g») cambia de nombre con los gramos nuevos.
- **28:** Todo lo de hoy ya no se encoge de golpe al cerrarse.
- **29:** volver a tocar el mismo objetivo no borra el ritmo elegido.
- **30:** los CSV exportados se borran al cerrar sesión o borrar.
- **31:** «cuatro empanadas, dos de carne y dos de jamón» son cuatro.
- **32:** una etiqueta con porción de 0 g es como si no tuviera porción.
- **33:** el widget Anotar cambia de comida a la media hora del teléfono.
- **34:** tocar la entrada de Ascent usa el estado de ahora.
- **El aviso doble de las comidas:** la misma regla que los hábitos, con la hora en que se anotó cada comida. En la
  simulación de la tanda B, de 287 días con algún aviso doble a 0; con comidas a cualquier hora, de 176 a 2. Esos 2
  son de hábitos: unas luces que sonaron un rato antes por un hábito que después se marcó antes de su hora.
- **faltaParaEstimar:** la misma regla que Inicio. Con el tramo corto no pide nada del control; sin la recta, una
  pesada más.

25. Con el sistema imperial: la tarjeta «Esto dice Salud» del cuestionario y la altura de Todo lo de hoy en cm y kg
    (`Preguntas.tsx:339`, `TodoLoDeHoy.tsx:66`); los pesos de Ascent siempre en kg (`Vinculada.tsx`, varias líneas;
    puede ser decisión tuya).
26. Una semana entre dos meses dice «26 – 1 nov» (`Comida.tsx:509`).
27. Cambiar los gramos de la porción de un alimento tuyo sin nombre deja «30 g = 40 g» (`hoja.ts:131`).
28. Cerrar Todo lo de hoy encoge la hoja de golpe (`TodoLoDeHoy.tsx:34`).
29. Volver a tocar el mismo objetivo en el cuestionario borra el ritmo elegido (`respuestas.ts:187`).
30. Los CSV exportados quedan en el teléfono al borrar la cuenta (`cuenta.ts:55`).
31. «Cuatro empanadas, dos de carne y dos de jamón» anota 8 (`frase.ts:480`).
32. Una etiqueta con porción de 0 g da infinito (no llega a guardarse; `etiqueta.ts:178`).
33. El widget Anotar alinea las medias horas en UTC (en Nepal, 15 min tarde; `src/widgets/anotar.ts:37`).
34. `alAbrir` de Ascent queda viejo: vibra de más al tocar la entrada (`Secciones.tsx:230`).

## La segunda búsqueda (25/11/2026, lo pediste antes de ir al gimnasio)

Ocho revisores más, en lo que la primera no cubrió: los widgets y la tarea de fondo, registrar comida, Salud y la
noche, los avisos en el teléfono, la entrada y Perfil, los textos, Progreso e Inicio, y los hábitos. Unos 75
hallazgos. Pediste que lo armara y lo hiciera de una, así que se arregla todo lo claro, cada cosa con su test, y por
aire. Queda afuera lo que es para decidir, lo que pide una migración, lo visual nuevo (va a la galería) y lo que pide
la próxima build.

**Tanda D (en siete grupos, sin compartir archivos; arreglada el 25/11, cada una con su test, y por aire):**
- **Metas y Progreso:** subir con fecha sin tope (metas de miles de kcal); el embarazo que nunca suma el extra; Cuidados
  que guarda la meta sin su regla; «Tus respuestas» que no suelta el ritmo de Progreso; el reparto y «A mano» que
  pierden la fecha; el plazo por fecha que Progreso recalcula y la meta no; tocar el mismo objetivo que borra el plazo;
  Inicio y Progreso con reglas distintas («En camino» y «Más lento»); el control y la llegada sin los pesos de Ascent;
  el objetivo fijado después de la entrada que nunca llega al mantenimiento; la regla del ritmo que guarda al
  desplazar; el balance corrido en «Más datos»; «0 kg» sin pesadas; la fecha del primer día.
- **La entrada:** el trastorno de la alimentación que no oculta los números ni saca el peso meta; «Esto dice Salud»
  con valores de fábrica; la fecha del plan que no es la de la meta (cuidados y el piso); el peso meta y el plan en kg
  con el sistema imperial; la proteína que no es la de la meta con cuidados; el día del partido que queda.
- **Los avisos:** «Si voy muy bajo en algo» prendido aunque Perfil dice apagado; el tope de 64 de iOS (el del regalo
  se perdía); sin noches, la mañana a hora fija; «Voy directo al almuerzo» con Moss cerrada; al anotar, que salgan
  también los que ya no dicen nada; un nombre fijo para cada aviso (para que en la próxima build el widget pueda
  sacarlo).
- **El sueño y Salud:** con el iPhone bloqueado, Salud volvía vacía y borraba lo leído (lo encontraron dos revisores);
  Sleep Cycle o AutoSleep dejaban Sueño sin deuda ni periodo; la energía con noches que «no cuentan»; con el corte a
  las 5 o 6, la noche de ayer a la mañana; Todo lo de hoy que dice «estimado» con la noche confirmada.
- **La comida:** «pan» era el panettone en Uruguay y Decir lo recordaba; el buscador sin plurales («melones», «panes»);
  los atajos de un toque con valores viejos; la foto que quedaba sin anotar con «Buscarlo»; corregir lo anotado de una
  receta editada; pegar una receta que ignora lo que rinde; «un cuarto de pollo» de 25 g; los ml que se ven como g; la
  comida que sale de franjas fijas y no de tus horas; «7 h 05 min».
- **Los widgets:** el «Sí» que tapaba la noche del reloj con «Confirmada»; Hoy y Anotar con calorías aunque los números
  estén ocultos; «260 kcal» pasada la meta (sin el «+»); la comida de 0 kcal que se veía sin anotar; «8 h 00 min».
- **Los textos:** «8 semanas» fijo en los estancados; el idioma del teléfono cuando el primero no es español ni inglés;
  plurales («1 elegidos», «Rinde 1 porciones», «en 2 a 2 semanas»); «y isquios»; «Saca una foto» → «Toma una foto»;
  VoiceOver sin las cifras; «Puedes dejarla fuera» sin forma de hacerlo; «8 h 0 min».

**Después, en el almacén** (el mismo archivo que las metas; arreglado el 25/11 y por aire, y lo mismo para el gimnasio
automático de Ascent, que también volvía a prender lo que apagabas a mano): los pasos de anoche que nunca encienden la estrella de
ayer; apagar a mano una estrella de Salud que se vuelve a prender; «Registrar todas las comidas» que pide el desayuno
aunque digas «No suelo»; lo de Salud de la madrugada en el día siguiente; el agua anotada en Moss que no enciende «Agua
2 L»; «Dormir 7 h» sin reloj; la comida anotada para un día sin abrir Moss; tu universo que no se actualiza al cambiar
un día pasado; «Tu mes» que cuenta hoy antes de que termine; copiar a hoy que deja la sugerencia del plan (y «Comí
esto» anota las dos); la estimación que pisa una hora recién corregida; «Tardo en dormirme» que le gana a lo
confirmado en otro teléfono. Y a quien ya le había quedado que «pan» es el panettone, Moss se lo olvida al abrir.

**Para decidir:**
- **Las horas en 12 h** (EE. UU., México, Colombia): todo sale en 24 h aunque el iPhone use 12 h. Son unas 150
  frases y dos funciones de hora; se puede hacer, pero cambia cómo se ve en todos lados.
- **Los separadores de miles y decimales por país** (en México «1.850 kcal» se lee 1,85).
- **Sleep Cycle y AutoSleep:** se tratan como si no hubiera noche (Moss estima y gana lo confirmado). La otra opción es
  darles confianza media, como pide el nivel 2 de `spec/aparatos.md`.
- **En Uruguay, «crema» da primero «Crema volteada» y «queso», «Queso untable».**

**Para la galería:** los widgets mejores (aprobados el 25/11 y en la app). El widget del agua sin meta, elegir un plan durante el
regalo y volver a entrar si se corta la sesión: en la galería 63 para aprobar (escenarios `agua-sin-meta`,
`plan-en-el-regalo` y `volver-a-entrar`). Al armar el último apareció un bug, **arreglado el 26/11** con su test: con
los datos de otra cuenta en el teléfono, cerrar sesión borraba lo que no había subido sin avisar (la vuelta no subía y no
fallaba); ahora lo pendiente después de la vuelta avisa, como sin sesión.

**Para más adelante:**
- **La zona horaria de cada noche:** de viaje, las noches anteriores se ven en la hora de ahora. Pide guardar la zona
  de cada muestra.
- **Dejar fuera una noche cortada:** pide una marca en la noche, con migración.
- **El agua en onzas, el embarazo y pesarse antes y después de entrenar en libras**, con el sistema imperial.
- ~~**Lo que se toca en un widget**~~: arreglado el 3/12 para la build 1.2, con un parche de `expo-widgets` (spec/widgets.md).
- **Lo anotado en otro teléfono con Moss cerrada:** que la tarea de fondo baje la cuenta antes de programar.
- **Los atajos con valores viejos, en lo que falta:** «Copiar de ayer» y lo de la base (que cambia solo con una base
  nueva) siguen con lo que valían al anotarlo; corregir algo que espera en la comida que se arma, si la receta cambió.
- **«Dormir 7 h» con Sleep Cycle o AutoSleep y sin noche de Moss** sigue contando la de Salud: va con la decisión de
  arriba.
- ~~**Detalles del inglés**~~: arreglados el 26/11 («%» sin espacio en inglés, también en los cuatro que se armaban en el
  código, comillas inglesas, «centimeter» y «gray»).

## Para decidir (no son bugs)

- **La siesta:** «Sugerencias para hoy» dice «una siesta de 30 minutos»; el estudio de la noche
  (`spec/estudio/priorizar-cada-noche.md`) y otro texto de Moss dicen de 10 a 20. Propuesta: 20 en todos lados (es
  compartido con Ascent).
- **Las luces:** el aviso suena 90 minutos antes de acostarte y el consenso de Brown 2022 dice 3 h (D2, abierta).
- **El aviso de las gafas** dice que «pueden ayudar» sin decir que la evidencia es poca, y el de bajar el ritmo
  habla de «pantallas brillantes» cuando lo que pesa es lo que te acelera.

## Lo que se revisó y está bien

Las cuentas de las metas, el control semanal, el ritmo y el plan por etapas; el plan de comidas; la grasa con cinta;
el corte de las 4 y el cambio de hora; el lector de etiquetas (Mercosur, EE. UU. y la UE, con kJ, sal y dos columnas);
los números con coma; las migraciones de SQLite y las piezas de cada tabla que sincroniza; el margen de 60 s y la
paginación; la conversión desde las 18 en todo Sueño, Inicio, Perfil, el widget y los avisos; el último día del
regalo y su aviso; el reembolso y la compra pendiente; las claves de las listas; y que no quede texto en español
armado en el código fuera de `src/textos`.

# El recorrido de usuario nuevo (30/11/2026)

Lo pediste el 30/11: «Fíjate que los nuevos usuarios no se les encuentre nada bugueado… que les aparezca todo el texto,
todas las animaciones… y fíjate con cualquier tamaño de teléfono». Tres agentes, sin tocar el repo: la entrada hasta el
pago, el primer día en cada sección (los dos en la app web, con el pago prendido como en producción, de 320×568 a
440×956, en español e inglés) y el código que la web no muestra. Nada se probó en un iPhone.

**Cómo leerlo.** «Verificado» es que además lo comprobé yo en el código; «reproducido», que lo reprodujo un agente en la
web (en el iPhone es seguro por el código, salvo que diga otra cosa); «leído», que sale solo del código. **Estado: nada
arreglado, espera tu sí.** **Al 3/12/2026 (lo pediste el 2/12: «tengo mucho miedo que se vean bugs cuando entras por primera
vez y tenés que pagar»): arreglados 1, 3 a 13 y 15 a 20, por cinco agentes con sus archivos, revisados juntos y
comprobados en la web a 320 y 393 (la letra grande, simulada en el navegador; nada en un iPhone).** Quedan:
- ~~**2**~~ arreglado el 3/12 (lo decidiste: «sin números»): con diálisis o embarazada antes de los 18, el final de la
  entrada no muestra calorías ni macros; dice que Moss no calcula tus metas, que las pongas en Progreso › Metas › «A mano»
  y que hasta entonces usa una meta general.
- ~~**14**~~ arreglado el 3/12 (lo pediste: «sumalos»): los curados aceptan alias «en:rice», solo para buscar en inglés.
  «rice», «milk», «eggs», «beef», «tea», «pasta», «cereal», «chocolate», «ice cream», «salad» y «sandwich» dan primero lo
  básico, como en español; «bread», «cheese», «chicken», «tuna», «beans», «fish» y «ham» ya daban algo básico (pan
  blanco, cheddar, pechuga…). «Pasta» en español daba la de maní: ahora, los fideos. Quedan «cake» (da «Rice cakes») y
  «tortilla», que en inglés no tienen un básico claro.
- **La primera apertura**: con la build de ahora, quien instala hace la entrada con el código de la build. Al abrir, Moss
  igual se recarga en los primeros 6 segundos si ya bajó la actualización (ahora con el fondo de Moss, sin la ruedita
  blanca), pero si tarda más, los arreglos le llegan recién al salir de la entrada. La build nueva los trae de entrada.
- En el pago, con la letra muy grande, el precio de cada plan se corta («USD…»), y la bienvenida del regalo y «Mira lo
  nuevo» no se deslizan (visto por el agente del pago, sin arreglar).

## La primera apertura no usa las actualizaciones por aire (verificado)

`app.json` no define `fallbackToCacheTimeout`, así que vale 0: Moss arranca con lo que trae la build y baja la OTA
aparte (`AppLoaderTask.swift`). `src/lib/actualizaciones.ts` la aplica si llega antes de 6 segundos, cuando Moss va al
fondo o en el próximo arranque. La build de la tienda (la 8) es del 21/11: **quien instala hoy puede hacer toda la
entrada y el pago sin los arreglos posteriores.** Por ejemplo, en esa build «Empezar» queda apagado si falta el precio
del plan elegido y hay conexión (`Premium.tsx:358` de `0ac2fd7`). **Se arregla solo con una build nueva.** La 10
(1.1.1), sin mandar, es del 26/11 y tampoco los tiene todos. La lista de abajo va por aire, pero para esa primera
sesión también necesita la build.

## U1: lo más serio

1. **Con Reducir movimiento, el cielo queda negro** (verificado; lo encontraron dos agentes): en la primera frase, hasta
   tocar la estrella, y en Hábitos al elegir los primeros hábitos o crear uno. El cuadro se duerme antes de marcar que
   el fondo está listo, y `avivar()` no hace nada con Reducir movimiento (`Cielo.tsx:412`, `escena.ts:380`). Arreglo: no
   dormirse hasta que el fondo esté listo; uno de los agentes lo probó en el navegador.
2. **Con diálisis, la meta que se ve no es la que se guarda** (verificado): se ven 2.400 kcal y se guardan 2.520,
   después de decir «Moss no calcula tus metas». El resultado usa `metaDeAhora` y al guardar va `meta: null`
   (`respuestas.ts:227` y `:351`, `almacen.ts:1308`). Por el código, también embarazada antes de los 18 (no probado).
   Qué mostrar en vez de los números es decisión tuya (abajo).
3. **Con un cuidado marcado, Progreso contradice a Cuidados** (el keto, verificado; lo demás, reproducido): deja elegir
   keto aunque diga «Sin keto» (`Progreso.tsx:540`); el control sale «En curso» con embarazo, donde está en pausa, y con
   diálisis (`persona.ts:178`); invita a medir la grasa con embarazo y con un trastorno de la alimentación
   (`Progreso.tsx:310` y `:440`); y, con un trastorno de la alimentación, la pantalla Metas muestra los números ocultos
   (`:518`).
4. **En la introducción, el texto se encima con el dibujo** (verificado en las capturas a 320): a 320 de ancho, con la
   letra normal, «Comida de verdad» y «Comida y sueño, juntos» (y apenas «Tu sueño, también» en 320×568). Con un paso
   más de letra, «juntos» también a 375 y, en inglés, a 393. El dibujo va a una parte fija del alto, sin mirar cuánto
   ocupa el encabezado (`INTRO` en `guion.ts:288`). Arreglo: medir el encabezado y usar ese valor también en el camino
   de la estrella. En 320×568 «juntos» además necesita el encabezado más chico y una línea menos.
5. **Con la letra muy grande de accesibilidad hay pantallas sin salida** (posiciones medidas; salir de «Tienes 7 días
   gratis» cerrando Moss, leído): ahí, recién pagado, «Seguir» queda fuera y no se desliza (`Premium.tsx:465`); tampoco
   se llega a los botones de cuidados (`Preguntas.tsx:520`), a Restaurar y los enlaces del pago (`Premium.tsx:410`), ni
   al «+» de la duración en «¿Cuándo entrenas?» (`Preguntas.tsx:729`).
6. **«Conectar Salud», en Sueño, no hace nada si ya se pidió en la entrada** (verificado en el código; que iOS no
   repita su hoja, sin ver en un iPhone; `LaNoche.tsx:353`). Arreglo: si ya se pidió, decirlo y abrir Salud, como Perfil.
7. **La actualización que llega rápido recarga con una pantalla blanca y una ruedita azul** (leído en expo-updates), y
   otra ya bajada puede recargar Moss si sales mientras pagas (`actualizaciones.ts:34` y `:46`). Arreglo: fondo del color
   de Moss, sin la ruedita, y no recargar durante la entrada ni el pago.

## U2: se nota en algunos casos

8. Al elegir una fecha para la meta, «Viable» y el ritmo se salen de la pantalla: a 320, y a 375 con la letra más grande
   (reproducido; `Preguntas.tsx:899`).
9. Femenino › Embarazo › volver y elegir Masculino deja el embarazo marcado sin que se vea. La cuenta lo ignora, pero
   saltea la pregunta de la grasa (reproducido; que se guarde al terminar, leído; `Preguntas.tsx:318`,
   `respuestas.ts:157`).
10. Dos toques rápidos en «Seguir» saltean una pregunta (reproducido en la web; en el iPhone es probable con Reducir
    movimiento; `Entrada.tsx:311`).
11. El deslizador del peso meta recibe NaN si hay un solo valor posible, y en libras el rango puede quedar al revés
    (reproducido; qué hace el NaN en iOS, sin saber; el rango al revés, con un script; `piezas.tsx:38`,
    `Preguntas.tsx:166`).
12. «Usar el iPhone», en Sueño, dice «Listo» aunque se niegue el permiso (verificado en el código; `LaNoche.tsx:375`).
13. Con la cuenta sin contestar, el final de la entrada parece colgado hasta 8 segundos (leído; `Entrada.tsx:366`).
14. **En inglés, lo básico sale muy abajo al buscar comida:** con «rice», el arroz blanco cocido es el 15.º; parecido
    con «milk», «bread», «cheese» y «chicken» (reproducido con la base real). Los ejemplos revisados solo tienen alias
    en español: hay que sumarlos en inglés (cambia el formato de `genericos.txt` y la base).
15. Dos avisos de Hábitos se cortan en todos los iPhone (medido; `comunes.tsx:132`).
16. «Afternoon snack» sale cortado en las sugerencias a 375, y «Almuerzo» queda en «A…» a 320 (reproducido;
    `Comida.tsx:803`).
17. El globito «Toca una estrella…» tapa parte de Tu universo (reproducido; `Interfaz.tsx:236`).

## U3: pantallas de 320 de ancho y letra grande

18. A 320: «A qué hora», en Perfil › Entrenamiento, con una letra por renglón (`Perfil.tsx:813`); el domingo, cortado en
    las filas de días (`tarjetas.tsx:244`), y la fila de «¿Cuándo entrenas?» pasa el margen (`piezas.tsx:364`); las
    opciones «0 …», «15 …» del margen para dormirte (`tarjetas.tsx:137`); palabras partidas en Perfil y, con Ascent
    instalada, en Progreso; los nombres del ritmo que se pisan (`Regla.tsx:126`); «Con Ascent» fuera de la pantalla; las
    horas largas sobre el arco, los vitales cortados y las horas pegadas del horario, en Sueño; «Carbo…» en Todo lo de
    hoy; «CARBOHIDRATOS» casi ilegible en «juntos» y el pago, probablemente cortado en Inicio y Comida; el chip del
    trastorno de la alimentación (probable en el iPhone); y la estrella que toca una letra en «Tus datos son tuyos».
19. Con la letra grande (XXL o XXXL): «Tu suscripció/n» en Perfil y el peso cortado, «Progres/o» con Ascent instalada, y
    «0 L» pegado al borde en el «+» (visto en capturas).
20. En el error de la cuenta, el botón de Apple sube de golpe (reproducido con la web modificada; `Entrada.tsx:778`). Con
    precios muy largos, a 320, el texto pisa la línea de los días. Los nombres de los hábitos de comida pisan el borde de
    su aro (probable en el iPhone; `plano.ts`). Una receta de un ingrediente dice «sus 1 ingredientes» (leído).

## Para decidir

- **La build nueva**, con todo esto adentro, para la primera apertura. Pide tu sesión de Apple.
- **Diálisis, y embarazada antes de los 18:** qué mostrar al final. Propuesta: sin números, con «pon a mano las metas de
  tu equipo»; va a la galería primero.
- **Embarazada:** el resultado dice «Mantener tus 74,5 kg».
- **Trastorno de la alimentación:** el resultado muestra las calorías en grande (se ocultan después, D9), e Inicio
  sigue ofreciendo «Anotar mi peso» aunque Cuidados diga que Moss deja de pedirlo. Falta definir también «A mano», en
  Metas.
- **La hora en inglés:** Moss usa siempre 24 horas, también en EE. UU.

## Lo que está bien

Los textos (3.654 claves: sin claves ni parámetros que falten en lo que se pudo comprobar, sin voseo ni idiomas
mezclados), los 24 cortes a mitad de la entrada que retoman bien, los toques rápidos en el pago (una sola pantalla) y en
las secciones, la primera comida, los primeros hábitos, 20.000 respuestas al azar sin NaN en las cuentas (el de la 11
está en el deslizador) y, desde 375 de ancho con la letra normal, las seis secciones, sin nada tapado ni fuera de la
pantalla. No se pudo probar lo que pide un iPhone: Apple, Salud, la compra, VoiceOver, el teclado, los permisos, los
widgets ni el rendimiento.

# La búsqueda de la parte 7 (14/12/2026)

Lo pediste con el plan de la parte 7 del vínculo («Sí, arrancá»; `spec/estudio/lista-del-vinculo.md`, «Parte 7»). Seis
agentes, sin tocar el repo, en la app web (con el pago prendido como en producción) de 320×568 a 440×956, en es-UY y
en-US, y con tests del dominio: alguien nuevo (A), Progreso (B), Sueño (C), Comida (D), Inicio y los avisos (E) y lo
visual (F). 79 hallazgos, ninguno que rompa la entrada ni deje sin salida. Los repetidos entre agentes van una vez.
Gravedad: **alta**, **media** o baja (sin marca). **Estado (15/12/2026): arreglados 78**, todos menos D11; cómo quedó,
al final de esta parte.

**Grupo 1, la entrada, el pago y los primeros hábitos:**
- A1 **media**: con el riñón, los tres niveles de proteína dan 60 g; con diálisis muestra gramos que Moss no calcula.
- A2 **media**: con un trastorno de la alimentación, los primeros hábitos traen «Llegar a la proteína» y «a tus macros».
- A3 **media**: keto y después un cuidado que la saca: marca «Equilibrada» con el texto de keto, y guarda keto.
- A4 **media**: en libras, el peso meta es 188 lb en la pregunta y 189 lb después (dos redondeos).
- A5 **media**: Partidos y Choques arrancan a la misma hora, y «dos sesiones» cuando son tres.
- A7: «de 3 a 5 para empezar» sin tope. A8: la fecha de la meta llega a un tope y el «−» sigue activo.
- A9/F11: «Recomendada» toca los bordes de su píldora a 320. A10: «USD / 39,99» partido a 320.
- A11: en «Tienes 7 días gratis», la nota de los avisos hace saltar lo demás. A13: «unless you canceled».
- A14: «Water 2 L» con el sistema imperial. A12: «Sample» y «Example» para lo mismo.
- F1 **media**: «CARBOHI…» cortado en «Comida y sueño, juntos» a 320 (volvió el U3 18). F10: en el pago a 320, la
  tarjeta de ejemplo queda cortada sin un fundido que diga que hay más.

**Grupo 2, Inicio, los avisos y Perfil:**
- E1 **media**: a quien no suele desayunar (o dijo «Voy directo al almuerzo»), «Para hoy» le dice «No anotaste el desayuno».
- E2 **media**: a quien no suele desayunar, con las comidas elegidas en Perfil › Avisos, «¿Ya anotaste el desayuno?» suena.
- E3 **media en la web**: las filas de «Para hoy» se salen de la tarjeta y tapan «Personalizar Inicio» (las capturas de la
  tienda salen de la web).
- E4 **media**: con solo el teléfono, el despertar es la primera vez que abres Moss, y corre el almuerzo y la cena hasta
  1 h 30 aunque ya anotaste el desayuno.
- C8: el despertador de una vez vuelve a contar una semana después (en la hora de acostarte de ese día).
- E5: la proteína que falta y el snack de la tarde, a 20 minutos, con la misma idea. E6: con un trastorno de la
  alimentación y los números prendidos, el reparto del desayuno dice las kcal.
- E7: con un trastorno de la alimentación, «Para hoy» vacío invita a anotar. E8/A6: con ese cuidado, el primer día de
  Inicio muestra el peso, «Anotar mi peso» y tres chips de macros vacíos.
- E9: el consejo del día puede cambiar en el día si iOS cierra Moss.
- F3 **media**: a 320, la fecha de Inicio se parte en dos renglones con el botón de la energía.
- F7: en Perfil › Entrenamiento a 320, «¿Te pesaste antes y después?» con las dos filas desalineadas. F9: el valor de las
  filas de Perfil cambia sin fundido de salida.

**Grupo 3, Sueño y la barra:**
- C1 **media**: la energía dice «dormiste poco» y «con 6 h o menos» después de 7 h 50, si te despertaste antes que siempre.
- C2: «a las 01:00» en los textos de la energía. C3: «antes de las 01:15» en la última comida.
- C4/F8: «Esta noche» apretada en una columna a 320. C5/F4: «Weigh/t» y «Mon/14» en «Noche por noche» a 320.
- C6/F2 **media**: «Despertarm/e» en Tu horario a 320 (y con la letra más grande, en todos).
- C7: «10:0012:00» encimados en el eje del horario. C9: de madrugada, «Empieza a las 23:08» de algo que ya pasó.
- C10: «Tu energía · esta noche» con una frase de «hoy». F6: la píldora de la pestaña es más angosta que «Progreso» a 320.

**Grupo 4, decir y buscar:**
- D1 **alta**: «un café», «un té» o «un latte» dichos se anotan con 360 a 480 g (y la cafeína, con eso).
- D2 **media**: «ice cream cone» y «cucurucho» dan primero el cono vacío, de 4 g.
- D8 **media**: con la app en inglés, los plurales en español dan otra cosa primero («manzanas», Apple fritters).
- D9 **media**: «mac and cheese» dicho se parte en «Chili mac» y «Cheddar».
- D12: «una coca de 500 ml» y «un termo de mate» no se entienden. D13: «un big mac con papas» anota una papa hervida.
- D15: «0 g de arroz» anota una fila de 0 kcal. D16: en inglés, curados y USDA con el mismo nombre. D17: mientras se
  escribe, una variante antes de lo básico («arro», Arroz yamaní).

**Grupo 5, Comida y comer alrededor del entreno:**
- D3 **media**: lo de después de entrenar no cuenta el snack anotado antes y cuenta una merienda que no se come.
- D4 **media**: una merienda anotada justo después de entrenar no cuenta como la de después.
- D5 **media**: si el entrenamiento termina después de la cena de siempre, no hay línea de después.
- D6 **media**: la semana (y el mes, el día 1) dice «Sin registros» con lo de hoy anotado.
- D7 **media**: «Tu desayuno de siempre» se ofrece (y se anota de un toque en el «+») aunque ya esté anotado.
- D10 **media**: en el «+» a 393, «Tu almuerzo de siempre» sale cortado y sin las kcal.
- D14: en la ventana del alimento, con 0 o vacío, «Sumar» anota la cantidad anterior. D18: a 320, las cantidades de la
  línea del día se cortan. D19: en inglés a 393, la quinta pastilla de comida queda cortada. F5: a 320, el texto del
  buscador no entra.

**Grupo 6, Progreso:**
- B1 **alta**: al cambiar el peso meta o el objetivo, la línea del plan empieza en la fecha vieja con el peso de hoy.
- B2 **alta a 320 en inglés**: las etiquetas de la línea del plan se pisan («175.182.7»).
- B3 **media**: en libras, el paso dice 171 lb y el título 171,1 lb. B4 **media**: en libras, el plan de la meta de fuerza
  sube de a 5 lb y «Próxima vez» de a 2,5; el párrafo, en kg. B5 **media**: «menos de 150 g por semana» en libras.
- B6 **media**: una meta de fuerza de más de 10 repeticiones cuenta como lograda enseguida.
- B7 **media**: las fechas del plan sin año, con la meta a más de un año. B8 **media**: «7 h 60» en Tu año.
- B9 **media**: el control «en una línea» se parte a 393 en inglés y a 320.
- B10: con la meta lejos, el gráfico del peso es una raya plana. B11: «La línea punteada es tu meta» sin línea punteada.
- B12: «un 23900 % más» al volver de una pausa. B13: «Kilos movidos» en libras. B14: hitos en libras como «180.8».
- B15: «¿No tienes Ascent?» con Ascent instalada. B16: la tarjeta Cintura con el estilo de Fuerza.

**Afuera:** D11, los suplementos que no se encuentran («multivitamínico», «vitamina d»): es contenido de la base, no un
bug; va con la próxima tanda de alimentos.

**Solo en la web (no son bugs del iPhone):** `adjustsFontSizeToFit` no anda («CARBOHIDRAT…», «Conectar Sa…»), el cielo
de Hábitos en blanco por los contextos de WebGL, el «−/+» que responde a `onPressIn`, «Tu cuenta» en el pago y el panel
de fps.

**Lo que se comprobó y está bien:** los 20 del 30/11 que se miraron no volvieron; la hora de acostarte no se adelanta
sola; una semana de avisos sin textos vacíos, sin avisos en el pasado ni ids repetidos; Cuerpo y Fuerza sin texto
cortado salvo B2 y B9; anotar en otra comida.

## Cómo quedó (15/12/2026)

Seis agentes arreglaron un grupo cada uno, con un test por cada regla. Después, un revisor por grupo leyó lo arreglado
y encontró 33 cosas más (2 altas, 10 medias, 21 bajas), que arregló el mismo agente; al final, un revisor sobre todo
junto. Lo que cambió en esa vuelta y conviene saber:

- **El despertar (E4, alta en la revisión):** una señal de verdad (Salud, el despertador, el atajo) nunca se mueve por lo
  anotado; el tope por la primera comida vale solo si de tu despertar se sabe que abriste Moss, y con la hora en que se
  anotó. Cuando el despertar no corre las comidas, el desayuno anotado las corre como antes de la parte 6.
- **«con papas» (D13, alta en la revisión):** solo suman las papas fritas solas de la cadena, del tamaño dicho; si la
  cadena no las vende solas (Il Mondo della Pizza, Don Peperone), la papa con su pregunta, como antes. La Cajita Feliz
  no suma otras.
- **Decir y buscar:** dos cosas con «y» se juntan solo si el plato se llama así en tu región («queso y dulce»); el tamaño
  dicho gana a la porción de siempre («un café grande», 600 g); el termo es una medida de 1 litro y no un nombre del
  mate; mientras escribes, lo básico gana solo con media palabra escrita de su nombre; de USDA se oculta solo lo que es
  el mismo alimento que el curado (a menos de 10 kcal o del 10 %).
- **La merienda:** si sueles merendar lo dice tu día del cuestionario mientras hay menos de 5 días anotados en dos
  semanas, y después lo anotado; igual en Comida, los avisos, «Para hoy» y la energía. Sin ninguna comida en las 4 h
  después de entrenar, «en cuanto puedas» va en el snack. Ver `spec/entreno.md`, 5.4.
- **Choques** (A5) pasó a martes y jueves a las 18:00: con Pesas no da días dobles.
- **B6, vuelto atrás:** Moss cuenta una meta de fuerza de más de 10 repeticiones igual que Ascent. Los dos editores no
  dejan pasar de 10; si algún día lo dejan, se cambia en las dos apps a la vez.

**Decididas el 25/12/2026 («Sí, las dos»):**
- **C1:** la noche de más de 6 h despertándote una hora antes ya no dice «6 h o menos» (tiene su texto), y la energía
  sigue **baja**, como en Ascent y en `spec/entreno.md` 5.13. Si algún día cambia, cambia en las dos apps.
- **D13:** sin cadena, las papas de un sándwich (también el sanguche y el bocadillo), una hamburguesa, un chivito o una
  milanesa son las papas fritas de la base, con la misma pregunta que la papa: «una hamburguesa con papas» es la
  hamburguesa y sus papas fritas. Las de otra cosa («un pancho con papas», «atún con papas») siguen siendo la papa.

**Queda para la próxima tanda de alimentos:** D11; «0 sugar yogurt» y «0 sugar red bull» no se encuentran, y «0 calorie
drink» trae una barra de granola (el buscador); «un vaso de leche de 300 ml»; «cero huevos» escrito con letras;
«porotos» y «medialunas» con la app en inglés; el smoothie de siempre es 1 vaso de 200 ml (99 kcal); y, de los primeros
resultados que cambiaron mientras escribes, tres para mirar: «panc» en Colombia (Pancakes antes que Panceta), «hel»
(Helado de vainilla antes que Helado de agua) y «gall» en México (dulces antes que saladas).

**Arreglado con «más comidas y sus variantes» (27/12/2026):** el 0 escrito con cifra también es el «zero» y el «cero» de
los nombres («0 sugar yogurt» es el yogur Zero Sugar, «0 sugar red bull» el Red Bull Sugarfree y «0 calorie drink» la
gaseosa sin azúcar); «cero huevos», con letras, es 0 huevos; con la medida dicha, el tamaño queda al final («un vaso de
leche de 300 ml» son 300 ml de leche); el de siempre también gana con el nombre de otro país, así en Estados Unidos
«porotos» son los porotos rojos y «medialunas» el croissant; y el smoothie de siempre es el vaso grande de 350 ml. Los
tres para mirar quedan como están, por la regla del 13/12 (lo genérico antes que lo de acá con un nombre más largo):
«panc» en Colombia da Pancakes (allá la panceta es «tocineta»), «hel» da Helado de vainilla (el «helado» genérico) y
«gall» en México, Galletas dulces (las «galletas» genéricas). D11 queda afuera. La revisión final (28/12) encontró que el nombre de otro país le ganaba al de acá («humitas» en Uruguay, «margaritas» en México): ahora gana solo si nada de acá se llama así. También que «papas» ya no daba Papa (con más de 500 resultados, bm25 la dejaba afuera) y que la marca nombrada enterraba lo genérico («club» en Estados Unidos): las dos, arregladas (en Colombia, «camote» da primero las tortillas Camote, una marca que Open Food Facts tiene mal: es el sabor; `herramientas/marcas.mjs` ya no la toma, y sale la próxima vez que se armen las marcas). Además, «zero coke» y «cero lactosa leche» ya no son cero de algo.
