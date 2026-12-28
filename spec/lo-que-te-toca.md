# Lo que te toca a vos (al 28/12/2026)

Todo lo que no puedo hacer yo: aprobar, decidir, entrar con tus cuentas, tocar el iPhone y lo de Ascent.
Entre paréntesis, dónde está el detalle. Lo marcado «confirmá» puede estar hecho: no lo puedo ver desde acá.

Galería (versión 71, la última: desde el 2/12 ya no se usa; lo nuevo va directo a la app): https://claude.ai/artifact/FcsCWWmMgfzmJ7G6eVSNYr

## Más comidas y sus variantes (aprobado el 27/12, «Sí, arrancá»; hecho el 28/12)

Unas 740 comidas nuevas de cada país, en nueve archivos `alimentos/comidas-*.txt`, más unos 120 nombres regionales en lo
que ya estaba (cómo, en `spec/nutricion.md`, «Las comidas de cada país»). Un agente por región, otro por región que lo
revisó contra la tabla oficial del país y uno final sobre todo junto. La base pesa 22,0 MB (el tope es 24). También lo que
quedaba de la tanda anterior: «0 sugar» y «cero huevos», «un vaso de leche de 300 ml», «porotos» y «medialunas» con el
teléfono en inglés y el smoothie (en `spec/bugs.md`). Commiteado y subido; **te toca:** el sí para la actualización por
aire, que esta vez pesa más porque lleva la base entera.
- **Para mirar:** lo que anotaste en «Para mirar» de `spec/nutricion.md` (lo frito de masa, la sal de las recetas, el
  jamón crudo, «lomo» en España).

## «a slice of toast» en inglés (27/12, lo vio marketing)

En inglés, la app decía «a toast» (un brindis) en la frase de la presentación y en la ayuda de «Decir lo que comí»: ahora
dice «a slice of toast» (commiteado; llega con la próxima actualización por aire, con tu sí). **Te toca:** la descripción
en inglés de App Store Connect todavía dice «two scrambled eggs, a toast and a coffee with milk»; el texto nuevo está
en `spec/revision.md`. Se cambia con la próxima versión, o antes si me das el sí para hacerlo por la API.

## Los bugs, la parte 7 del vínculo (aprobada el 14/12, «Sí, arrancá»; hecha el 15/12)

Seis agentes recorrieron la app entera en la web, de 320 a 440 de ancho y en es y en, y el dominio con tests: 79
hallazgos. Arreglados 78 (afuera D11, los suplementos, para la próxima tanda de alimentos), revisados por un agente por
grupo (encontraron 33 más en lo arreglado, también arreglados) y por uno sobre todo junto. Lo más importante: «un café»
dicho ya no se anota como un vaso de 480 g; la línea del plan empieza el día del peso inicial y sus etiquetas no se pisan;
lo de después de entrenar sale de la misma lista que lo de antes, también sin merienda; «Para hoy» y los avisos no piden la
comida que no sueles hacer; un desayuno anotado tarde ya no mueve tu despertar (cada uno, en `spec/bugs.md`).
- **Por aire el 25/12** con tu «Sí, publicala» (el primer intento, el 15/12, no llegó a salir): build 8 (`ota-build8` beec285)
  production b38c1c16, preview 62a4acc3; 1.2 (`mejoras-1.1` 811b795) production 3a174400, preview 78a17cfb.
- **Decididas el 25/12** con tu «Sí, las dos» (en `spec/bugs.md`, «Cómo quedó»): C1, la energía de la noche de más de 6 h
  despertándote una hora antes, sigue baja, como en Ascent; D13, «una hamburguesa con papas» sin cadena son papas
  fritas, con la misma pregunta (también con un sándwich, un chivito o una milanesa). **D13 por aire el 27/12** con tu «Sí, publicala»: build 8
  (`ota-build8` 9e0c008) production 45d5c2a3, preview d31df2f9; 1.2 (`mejoras-1.1` 2d839fe) production 8611b2e9, preview 9dd07ebc.
- **Para mirar en el iPhone:** la tabla «Noche por noche» con la letra más grande; Perfil › Avisos con el desayuno «No
  suelo» (elegir la merienda y después volver a desayunar: el desayuno vuelve elegido); las diapositivas de Fuerza al
  instalar o borrar Ascent (nada salta).

## Los avisos de comida, la parte 6 del vínculo (aprobada el 30/11 y el 14/12, «Sí, arrancá»; por aire el 14/12)

El desayuno pregunta «¿Ya anotaste el desayuno?» 30 minutos después de despertarte; mientras Moss no sabe que te
despertaste, deja uno en silencio a tu hora de siempre (sin sonido, fuera del máximo). El almuerzo y la cena se corren con
tu despertar (hasta hora y media, de 5:00 a 23:45) y nunca preguntan antes de su hora; lo anotado desde un aviso va a la
hora de esa comida. El snack, solo si por la tarde te falta más de la mitad de la meta (hasta 300 kcal) y no anotaste
snack ni cena. En el máximo, las comidas entran antes que los hábitos, y Perfil › Avisos trae «Automático» (de fábrica) y,
sin permiso, una línea que lo pide. Revisado dos veces por un agente (el plan y lo hecho, en
`spec/estudio/lista-del-vinculo.md`, «Parte 6»).
- **Por aire el 14/12** con tu «Sí, publicala»: build 8 (`ota-build8` 6288cc9) production e2ecafc3, preview 6bd8c005;
  1.2 (`mejoras-1.1` e1cb41a) production 12f9438a, preview a4fef4b6.
- **Para decidir:** si cenas a las 23:30 o más tarde, ya no hay «¿Ya anotaste la cena?» (antes preguntaba a esa hora,
  antes o justo al cenar). Lo dejé así para que nunca pregunte antes de que comas; si prefieres que pregunte igual, se cambia.
- La línea del permiso en Perfil › Avisos no se ve en la web (ahí siempre hay permiso): se mira en el iPhone.

## El error H, la búsqueda en los dos idiomas y la app en inglés (13/12/2026, por aire el 14/12, con la parte 4)

Lo pediste el 13/12 («arregla el error…»). Revisado por un agente (dos arreglos: «Para hoy» también dejó de pedir anotar,
y en inglés las palabras cortas mientras escribes).
- **El error H:** con un trastorno de la alimentación marcado, Moss no pide anotar las comidas: ni los avisos (de
  fábrica ni elegidos; su tarjeta sale de Perfil › Avisos) ni «No anotaste el almuerzo» en «Para hoy». Perfil ›
  Cuidados lo dice en «Deja de decirte» («Que anotes cada comida»). El horario de comidas, si lo prendiste, sigue.
- **Buscar en cualquier idioma:** con la app en español ya andaba («bacon» y «beacon» dan Panceta; «panceta», lo de
  español primero). Ahora también al revés: con la app en inglés, «pollo» da chicken (antes, un pescado), «huevo» Egg y
  «manzana» Apple. En inglés, con menos de cinco letras, lo que empieza así en inglés va antes («pan» da Pancakes y
  «col», Cola), y la palabra en español enseguida.
- **Lo que queda en español con la app en inglés:** recorrí las seis secciones en inglés tocando 40 botones de cada una
  y no apareció nada en español; los textos y los avisos están traducidos. Lo que sí queda: **lo que anotaste**, que
  guarda el nombre del idioma en que lo anotaste (si anotaste «Pechuga de pollo» y pasas a inglés, sigue así), y **los
  nombres de los widgets** en la lista para agregarlos («Hoy», «Anotar», «Agua», «Tu noche»), que van en la build.
  Lo primero se puede arreglar por aire: te lo pregunto aparte.

## Anotar en otra comida (lo pediste el 14/12; por aire el 14/12)

En el «+», debajo de «Agregar comida» (que sigue en la comida de la hora), «Anotar en otra comida ›» se despliega
con las otras comidas; tocar una abre la búsqueda en esa. 3 toques, los mismos que con las pastillas de arriba de la
búsqueda, pero a la vista. Revisado por un agente (arreglos: lo de abajo ya no rebota al desplegar, también en «Cómo
medir»; la fila llega a 44 pt; empieza plegado aunque abras el «+» enseguida). En un iPhone SE, con mucho en el «+»,
Medidas queda un poco más abajo y hay que deslizar. Para anotar el día entero de una vez sirve «Decir lo que comí»
(«de desayuno…, en el almuerzo…, de cena…»): cada cosa va a su comida.
- **Por aire el 14/12** con tu «si publicalo»: build 8 (`ota-build8` 04333ac) production 4b6d4987, preview b3d9e446;
  1.2 (`mejoras-1.1` 706d796) production 13d09791, preview 41abc579; comprobado en el paquete servido.

## El consejo del día, la parte 5 del vínculo (aprobada el 14/12, «Sí, arrancá»)

Al final de «Para hoy», en Inicio: un consejo general por día, marcado «Consejo general», solo si tu resumen lo hace útil
(la comida, el sueño o el peso; el plan, en `spec/estudio/lista-del-vinculo.md`, «Parte 5»). Si no aplica ninguno, no sale
nada. Programado, con sus tests y capturas web, y revisado por un agente. **Por aire el 14/12** (build 8: production 98af9c3f, preview b68d98ab; 1.2: production c12fdacd, preview dc42c1e7), junto con la pantalla de «hay una versión nueva», apagada.

## La pantalla de «hay una versión nueva» (lo pediste el 14/12)

Como en Clash Royale, hecha el 14/12 con tu «si armala» (apagada): después de la carga, el logo sube y aparecen «Hay una
versión nueva de Moss» y «Actualizar», que abre Moss en la App Store; no se puede entrar. Se prende con `PEDIR_VERSION`
en `src/lib/banderas.ts` (por ejemplo, «1.2.0»): las builds más viejas que esa la muestran, y una igual o más nueva no.
**Cuándo:** cuando la 1.2 esté en la App Store, la prendo en `ota-build8` y la publico por aire con tu sí: le llega a quien
tiene la build 8 la segunda vez que abre Moss (la primera la baja).

## La parte 4 del vínculo, Ascent (lo de Moss, por aire el 14/12/2026)

Lo aprobaste el 13/12 («arranca»). En spec/estudio/lista-del-vinculo.md, «Parte 4». En Fuerza:
- **Los números que ya veías:** la fuerza estimada cuenta las repeticiones que te sobraban, hasta 10 en total (llegar al
  fallo con el mismo peso ya no la sube); el plazo de una meta, solo hasta 12 semanas («A más de 12 semanas: … Una meta
  intermedia sí se puede estimar») y su plan, también; sin los números de Craven ni «200 a 385 kcal» (queda «puede darte más hambre»).
- **Próxima vez** (Tus músculos, al tocar un músculo): «La última vez, 72,5 kg × 9: busca 10»; al tope de tu rutina dos
  veces con el mismo peso, el peso siguiente (también 12 al fallo con tope 10; una serie más liviana al final o una semana
  de descarga no cuentan); con la noche corta o el músculo cargado, «Hoy: repite…»; sin repeticiones, «Sin información
  suficiente». El plan de cada meta sigue la misma regla: una semana más en el tope antes de subir.
- **Tus ejercicios** (Más de tu entrenamiento): «Sube entre 4,1 y 4,7 % por mes» y, si venía subiendo y se frena, «; se
  está frenando» (con 18 semanas de sesiones: del 1/1 a fines de abril no aparece, porque Moss trae de Ascent las del año).
- **Un estancado** muestra una sola cosa: «Prueba cambiar solo esto: volver a unas 7 series duras de pecho por semana,
  como cuando subía». Las demás razones siguen en «Por qué puedes estar estancado». Con un cuidado que le pone tope a la
  proteína (el riñón, los cálculos), la proteína no aparece como razón ni como lo que aleja una meta.
- **Después de una pausa** de 2 semanas o más, la meta y su plan empiezan más ligero (−5 %, y −10 % desde 4 semanas):
  «Después de 3 semanas sin hacerlo, empieza más ligero: ajusta con la primera serie». Si con el redondeo de la barra el
  peso queda igual (20 a 25 kg), no lo dice.
- **Revisada por tres agentes** (unos 20 arreglos: entre ellos, 80×10 con 2 en reserva ya cuenta para la fuerza
  estimada, que antes salía de la entrada en calor, y el plan y «Próxima vez» ya no dicen cosas distintas).
- **Por aire el 14/12** con tu «Sí, publicalas», junto con el error H y la búsqueda: build 8 (`ota-build8` aeaf8bf)
  production 93b4bd39, preview 8d716213; 1.2 (`mejoras-1.1` 80ba85e) production e2083e41, preview 1448a49c; comprobado
  en el paquete servido. La sesión de Ascent recibió su parte y te muestra su plan antes de copiar.
- **Para decidir:** si Ascent trae prendidos de fábrica las repeticiones y el RIR en las cuentas nuevas (sin ellos no hay
  «busca 9», cuánto subes ni la cosa para cambiar).

## El código de 50 % los primeros 3 meses (lo pediste el 13/12, para el video)

Pendiente, al final de la tanda: falta que entres a Apple (la sesión venció) y los detalles que te pregunto.

## Las vitaminas y los minerales del día (por aire el 12/12/2026)

Lo aprobaste el 11/12 («Sí, arrancá»): en «Todo lo de hoy», al tocar las calorías en Inicio, debajo de la tabla, las
cuatro que más llevas con su % del día y «Ver todo», por grupos, con la fibra, los azúcares, las saturadas y el sodio.
Si algo de lo anotado no las trae, una línea lo dice («Sale de 4 de tus 5 alimentos de hoy…»). Con un cuidado, su
referencia y lo que pide mirar primero (en el embarazo, el folato, el hierro y la cafeína). Con los números ocultos no
están. Inicio no cambia y anotar no suma toques. Revisada por un agente (un arreglo: lo escaneado con solo grasas o
cafeína no cuenta como «trae vitaminas»).
- **Por aire el 12/12** con tu «Sí, publicalas»: build 8 (`ota-build8` 22deab7) production b31870cf, preview c2b24cd0;
  1.2 (`mejoras-1.1` 7d7cb7d) production 4d8666a6, preview fc1f21e3. Comprobado en lo que sirve EAS.
- **Probalo en el iPhone:** anotar algo, tocar las calorías en Inicio y «Ver todo».
- **Lo que queda como está:** el sodio, la fibra y las saturadas van sin %, también con un cuidado que les pone tope
  (la presión, el riñón, el colesterol); la ventana de cada alimento sigue sin las referencias del cuidado.

## El código MOSS50 (lo pediste el 14/12; falta crearlo)

Para el video: **MOSS50** en la **mensual**, como elegiste el 14/12: primero la semana gratis de siempre y después 3 meses
a la mitad (US$ 4,99, y en cada país el equivalente de Apple), y después el precio normal. Para quien nunca se suscribió y
para quien la dejó, 25.000 canjes, sin vencimiento. El anual queda sin código (un código sirve para un solo plan). Lo crea
`asc3/codigo50-crear.cjs` (sin `--crear`, solo muestra la mitad en cada país contra el precio de hoy). **Falta:** entrar a
Apple con `entrar.cjs`. El 14/12 no dejó: el primer intento dio contraseña incorrecta y los dos siguientes los frenó Apple
(-900007, por los intentos seguidos); quedamos en probar en un rato. Enlace, cuando exista:
https://apps.apple.com/redeem?ctx=offercodes&id=6828034537&code=MOSS50

## El código MOSS14 (creado el 11/12/2026)

Lo pediste el 11/12 («si hacelo», con MOSS14, 2 semanas, solo nuevos, sin sumar la prueba de 7 días y 25.000 canjes).
- **MOSS14**, en la suscripción **mensual**: 2 semanas gratis y después el precio mensual; solo para quien nunca se
  suscribió; en lugar de la prueba de 7 días (14 días en total, no 21); 25.000 canjes, sin vencimiento. Enlace para
  canjear: https://apps.apple.com/redeem?ctx=offercodes&id=6828034537&code=MOSS14 (también se escribe en App Store ›
  tu foto › Canjear tarjeta o código).
- **En el plan anual no puede ser el mismo:** Apple no deja repetir un código en dos ofertas de la app. La oferta
  anual («MOSS14 anual») quedó sin códigos y la apagué el 11/12, como dijiste («Apagarla»). Quien canjea MOSS14
  puede pasarse al anual después, desde Tu suscripción.
- **Probalo** con un Apple ID que nunca se haya suscrito a Moss (el tuyo tiene el regalo).

## Comer alrededor del entreno, la parte 3 del vínculo (por aire el 11/12/2026)

La aprobaste el 11/12 («Sí, arrancá»): los puntos 8, 13, 14 y lo de después del 15, con los errores C y D
(spec/estudio/lista-del-vinculo.md, «Parte 3»). Una sola regla para comer antes en Comida, el aviso y la energía (sesión
larga y 3 horas o más sin comer, con una idea de lo que sueles comer; el aviso viene activado y suena solo si aplica);
«Entrenamiento intenso» arriba de «Para hoy»; «Tomo creatina» y «¿Te pesaste antes y después?» en Perfil ›
Entrenamiento; lo de después en Comida solo si entrenaste de verdad (el aviso de después sigue como en la 1.1: al
terminar la sesión prevista, porque se programa antes); y en Fuerza, tu hora de acostarte de esta noche. La energía ya
no baja por lo que falta anotar hoy. Revisada por un agente por parte, uno final y tres sobre los arreglos.
- **Por aire el 11/12** con tu «Sí, publicá la parte 3»: build 8 (`ota-build8` 327a752) production 0c2c0ce4, preview
  4c402861; 1.2 (`mejoras-1.1` 1fdd8af) production ae555413, preview aea54b31. Comprobado en lo que sirve EAS.
- **Probala en el iPhone:** Perfil › Entrenamiento (la creatina con su hábito y el pesaje); un día con sesión larga y
  el almuerzo temprano, Comida y el aviso; ir al gimnasio antes de tu hora, marcar «Entrenar» y que Comida muestre lo de
  después enseguida; y después de entrenar, Fuerza con tu hora de acostarte (en la web no se ve).
- **Lo que queda como está:** la fecha de la creatina no sincroniza (queda en el teléfono); una comida que cae en el
  viaje al gimnasio cuenta como comida de antes; con un solo dato (solo el sueño o solo la comida), tu energía llega
  a suficiente, no a alta. El aviso de después no suena si entrenaste antes de tu hora, y si el reloj anotó una sesión
  prevista de la mañana y marcas «Entrenar» al ir al gimnasio temprano, los avisos de la noche siguen (Comida no).

## Dormir, la parte 2 del vínculo (por aire el 10/12/2026)

La aprobaste el 10/12 («Sí, arrancá»): los puntos 1, 3, 9 y 12 con el error A (spec/estudio/lista-del-vinculo.md,
«Parte 2: Dormir»; las reglas, en spec/sueno.md). La hora de acostarte ya no se adelanta sola: sale de tu despertar de
mañana y lo que necesitas, y nunca más de 15 minutos antes que la noche anterior. La tarjeta del periodo solo informa;
«Tu horario» está en «Esta noche», dentro de «Más» de la deuda; el despertador de Moss cuenta en todos lados; y van las
líneas de dormir para el músculo y de entrenar cerca de la cama. Revisada por un agente por parte y uno final.
- **Por aire el 10/12** con tu «Sí, publicala»: build 8 (`ota-build8` f00a703) production f067ba70, preview 3661d5fa;
  1.2 (`mejoras-1.1` 93283be) production 2303a00a, preview 7a388d2e.
- **Probala en el iPhone:** «Tu horario» con «Despertarme», y si tienes el despertador de Moss, que la hora de
  acostarte salga de él. Puede pasar que el periodo empiece después de tu hora de acostarte (si venías durmiéndote
  tarde): es a propósito, la hora se adelanta de a 15 minutos por noche.

## El de siempre, primero al buscar (por aire el 9/12/2026)

Lo pediste el 9/12: al buscar algo general («puré de papa», «bife de carne», «papas fritas»), arriba el de siempre y abajo
los tipos y las marcas. Hecho en `buscar.ts` y en los nombres de la base (spec/nutricion.md, «El de siempre, primero»):
de unas 350 búsquedas en cinco países, 337 dan el de siempre primero y las otras, algo con sentido. Dos agentes lo
revisaron; lo que encontraron está arreglado: al pegar una receta los ingredientes van en crudo salvo que la línea diga
cómo vienen, y en «decir lo que comí» «ensalada», «sopa», «pollo», «carne» y «pescado» siguen preguntando cuál (D36).
Lo que puede notarse: «matambre» o «pollo» dan primero lo cocido, así que quien pesa en crudo elige el crudo (está segundo
o tercero, y después Moss lo recuerda). Con tu «Sí, publicalo» del 9/12: por aire en la build 8 (`ota-build8` 065e0bd:
production 7771440f, preview 58aedb33) y en la 1.2 (`mejoras-1.1` 7fdf061: production d4a6777e, preview d638eb5c).

## Cada sesión del día por separado (en la base y por aire el 9/12/2026)

Lo aprobaste el 9/12 («Sí, separalas»). Ascent guarda cada sesión aparte, pero `moss.ascent_sesiones` juntaba las de un
mismo día: el inicio más temprano y la suma de los minutos. La 0024 manda también cada sesión con su hora y lo que duró,
y la app (`mejoras-1.1` b8176db, `ota-build8` 56b20cb), con dos en un día, toma cada una por separado para los avisos y
lo de antes y después de entrenar; «terminaste» es el final de la última. Lo de antes sigue igual: la app que no la conoce
anda como siempre, y la app nueva sin la 0024 también. Con tu «Sí, las dos» del 9/12: la 0024 aplicada en la base real y por aire en la build 8 (production 11c8bf06,
preview 85bfb345) y en la 1.2 (production 486383c2, preview 68d3e956).
La fatiga por músculo no cambia: cuenta por días y junta las sesiones de un mismo día, igual que Ascent
(`musculosEnSesiones` en su nucleo/semanaMuscular.ts); separarlas la haría contar un día más que en Ascent.

## Los grupos finos de Ascent (por aire el 9/12/2026)

Lo pidió la sesión de Ascent: su tanda B (la aprobaste el 8/12) parte «brazos» en bíceps y tríceps y «piernas» en
cuádriceps, isquiotibiales, glúteos, aductores y gemelos, y suma 151 ejercicios. Moss ya los entiende (`mejoras-1.1`
d4bc0c7, `ota-build8` 5f6763f): cada uno cuenta como su grupo de siempre y, para un ejercicio que Moss no tiene, da su
músculo (gemelos → pantorrillas). Con su catálogo por músculo (9/12: `mejoras-1.1` 97dfa63, `ota-build8` b02bcd5), los
135 ejercicios de fuerza nuevos cuentan con sus músculos exactos, los que ayudan y si son multiarticulares. Por aire el 9/12 con tu «Sí, publicalo»: build 8 (`ota-build8` b02bcd5) production 728492d5, preview 4d793c2f; 1.2 (d542edd)
production 65dac958, preview 21fd422e. Ascent ya hizo lo suyo el 9/12: la migración 109 en producción (su
`test:conexion`, 81 de 81) y su OTA a la build 7 (iOS 09e93955) y a la 10 (iOS 4f667ac4). Desde ahí `ejercicios.grupo`
devuelve los 12 grupos finos y su catálogo no cambió (`catalogoMuscular.json`, igual al de Moss); en Moss no hay nada
que cambiar: lo de Ascent se lee solo en `grupoDe` y `finoDe` (`conAscent.ts`), que ya los entienden.

Queda para decidir: el selector de metas de Moss sigue con los 103 de siempre en 7 grupos (los nuevos salen una vez
hechos, con el nombre en español de su base); igualarlo al de Ascent (263, 12 grupos, nombres en inglés) es otra tanda.
Y `expo-doctor` pide versiones nuevas de Expo (react-native-screens 4.31 y parches): van con la próxima build, porque cambian la huella.

## La tanda del 8/12/2026 (por aire el 8/12/2026)

Lo pediste el 8/12 y lo aprobaste («Sí, arrancá»). Revisado por agentes en cada parte y en todo junto, con los tests, los
tipos, el lint, expo-doctor, el export y capturas de la app en la web. **Por aire el 8/12, con tu sí** (EAS sirve a cada
build la nueva):
- la build 8, desde `ota-build8` (commit d6329dd, huella 27c0c152): production `4d56649f`, preview `bb1e85b5`;
- la 1.2, desde `mejoras-1.1` (commit f9bd3e1, huella 3c51efd3): production `e9d84d1d`, preview `805ea6aa`.

**Mirá en tu iPhone,** después de cerrar y abrir Moss dos veces (la base de alimentos se vuelve a copiar la primera
vez): buscar «oreo blancas» y «patitas»; Hábitos › «Avisos», abajo a la derecha; Crear alimento › «Armar con
ingredientes» y después «Tus alimentos» en la hoja de agregar; Perfil › Entrenamiento › «Cuánto dura, aprox.».

Lo que trae:
- **Más comida** ([spec/nutricion.md](nutricion.md), «El barrido del 8/12/2026»): unas 125 búsquedas arregladas, 4
  genéricos, 10 platos y 21 productos nuevos. **Mirá** las aproximaciones (el fernet, la brótola, el vermut…).
- **La búsqueda:** «oreo blancas» da las Oreo Golden, «patitas» las patitas de pollo y, con el teléfono en español,
  «chicken breast» la pechuga.
- **Un alimento con sus ingredientes:** Crear alimento › «Armar con ingredientes», y «Tus alimentos» al final de la hoja
  de agregar (lo llamé así, como en Guardadas, y no «Mis alimentos»: la app habla de tú).
- **Los avisos en Hábitos:** «Avisos», abajo a la derecha, abre la hoja de avisos con tus hábitos arriba; tocar uno abre
  su editor. La hoja sube desde abajo, como todas, y no crece desde el botón.
- **Cuánto dura, aprox.:** con un «+» para otra duración, de a 5 minutos (de 15 a 180, como en Tus respuestas).
- **El vínculo, del lado de Moss** ([spec/ascent.md](ascent.md)): con Ascent vinculada, los avisos y qué comer antes y
  después siguen tus sesiones de verdad; `moss://meta?ejercicio=` y el reloj de la fatiga como en Ascent. Ya le avisé
  a la sesión de Ascent.
- **Lo que encontró la revisión final, ya arreglado:** crear un ingrediente nuevo mientras armabas un alimento borraba
  lo armado; con resultados que solo se parecen (todas las palabras menos una), «Crear alimento» sigue debajo; una receta
  vieja de un plato no muestra dos porciones; la campanita no tapa el aviso del cielo.

**Social y objetivos** ([spec/estudio/social-y-objetivos.md](estudio/social-y-objetivos.md)): el estudio está, para que
decidas. En corto: el objetivo de hoy primero (lo que más evidencia tiene), como una luz aparte junto a la constelación;
lo social, chico (compartir tu cielo; después, si querés, un compañero que ve tus luces y te manda un destello), sin
ranking ni comparar comida o cuerpo. Las 15 preguntas están al final de cada parte, en «Lo que decidís vos».

**La alarma de Moss que no suena.** Revisé el código del despertador (AlarmKit, iOS 26) y no encontré un error seguro.
Lo que más se parece, en los foros de Apple: alarmas que muestran todo solo con el teléfono bloqueado, que no suenan con
el teléfono en uso o con una app abierta de costado. Una posible causa nuestra (la extensión de widgets no declara la
Actividad en vivo de la alarma) pide build nueva. Para seguir, contame: qué día y a qué hora falló, si en Sueño › Afinar
el despertador estaba prendido con esa hora y esos días (de fábrica, de lunes a viernes), si el iPhone estaba bloqueado,
y qué versión de iOS tienes. Y una prueba: poner el despertador 2 minutos adelante, una vez bloqueado y otra con el
teléfono en la mano.

## Las marcas de todos lados (por aire el 5/12/2026)

Lo pediste («esas cosas tienen que estar»: las Oreo, las galletitas Oreo) y lo aprobaste («Sí, arrancá»). **Por aire el
5/12, con tu sí**, revisado en el paquete que sirve EAS (la base nueva y su versión, `8c6cfcf5ff`):
- la build 8, desde `ota-build8` (commit 51e1c08, huella 27c0c152): production `7d215c0e`, preview `3e54583a`;
- la 1.2, desde `mejoras-1.1` (commit bb6e224, huella 3c51efd3): production `6dc9b6bc`, preview `4b9e1631`.

Lo que trae ([spec/nutricion.md](nutricion.md), «Las marcas de todos lados»):
- **227 productos de marcas globales curados a mano** (Oreo, Coca-Cola, Doritos, Kit Kat, Kellogg's, Nutella, M&M's…).
- **Unos 6.200 de los mercados grandes de afuera** (Estados Unidos, España, México, Chile y Colombia), de Open Food Facts.
- **Escribir una marca la pone primero:** «coca cola» es la Coca-Cola, «oreo» las Oreo, «merengadas» las galletitas.
- **Los nombres que faltaban:** manteca de maní, criollos, merengadas, m&m, las cervezas de cada país.
- La base pasa de 15,6 a 20,9 MB: el teléfono la copia otra vez al abrir Moss la primera vez después de la OTA.

**Mirá en tu iPhone,** después de la OTA (cerrar y abrir Moss dos veces): buscar «oreo», «coca cola», «pilsen» y
«merengadas», y escanear algo de marca. Un favorito que nunca anotaste de una Oreo, una Coca-Cola o unas Ruffles de
antes puede no aparecer más (lo anotado sigue igual): volvé a marcarlo.

## La build 1.2 (en revisión de Apple desde el 5/12/2026)

**Mandada a revisión el 5/12 a las 12:17 de Uruguay, con tu sí** («Mandala a revisión»): envío `b936fca1`, la 1.2.0 con
la build 11, esperando revisión. Si Apple la aprueba, queda lista y **sale cuando la publiques** (lanzamiento manual).
**Cuando salga:** las OTA dejan de salir de `ota-build8` y vuelven a `mejoras-1.1`, y en `herramientas/verificar-huella.mjs`
la huella pasa a ser la de la build 11 (3c51efd3).

La aprobaste el 3/12 («Sí, arrancá»). Va primero a TestFlight, para que la pruebes en tu iPhone, y después a revisión
con la ficha nueva de la 1.1.1 (el nombre, las palabras clave y las notas sin «sigue gratis»). Lo que trae; lo demás que
pedía build ya estaba en la build 8, la 1.1.0 de tu iPhone (los widgets Hoy, Anotar y Agua, y abrir Correo y Salud):
- **Los parches de Expo** (expo 58.1.1 y otros doce).
- **El teclado que baja siguiendo al dedo** en las hojas, y la hoja lo acompaña cuadro a cuadro.
- **Las acciones rápidas del ícono:** mantener apretado Moss → Anotar comida, Escanear un código, Agua y Registrar peso
  (este no aparece con el cuidado de trastornos de la alimentación).
- **Tocar una comida en el widget Hoy saca sus avisos de ese día** sin abrir Moss («¿Desayunas hoy?», la hora de esa
  comida y las de antes, los de entrenar y, con el desayuno, pesarse).
- **La suscripción:** un código de oferta gratis cuenta como prueba (avisa antes del primer cobro) y canjear con dos
  toques abre la hoja una vez.
- **Con la letra más grande:** el precio de cada plan no se corta, «¡Felicidades!» no se parte y la bienvenida del
  regalo se desliza.

**Las OTA, desde ahora:** la 1.2 cambia la huella. Hasta que esté en la tienda, lo que se publique para tu iPhone (la
build 8) sale de la rama `ota-build8` y no de `mejoras-1.1`.

**Hecho el 5/12:** la build 11 está en TestFlight para tu grupo interno (Team (Expo)), y la versión 1.2.0 está en App
Store Connect con la build 11, el nombre, el subtítulo, las palabras clave y las novedades en los tres idiomas, y las seis
capturas. El lanzamiento es manual: aprobada, sale cuando la publiques. En las notas para quien revisa, «las cuentas de
antes siguen gratis» pasó a ser «tienen sus 3 primeros meses de regalo» ([spec/revision.md](revision.md), «f»).

**Te toca:** instalar la 1.2 desde TestFlight y probar en tu iPhone el teclado (escribir en el buscador y en el peso y
bajarlo deslizando), las acciones rápidas con Moss cerrada del todo y abierta, tocar una comida en el widget Hoy antes de
su aviso, Accesibilidad › Texto más grande en la bienvenida y el pago, y las marcas (llegan por aire). Si algo falla, se
arregla por aire si es JavaScript; si es nativo, hay que sacarla de revisión y armar otra build.

**En la web, sin arreglar (ya estaba antes):** tocar «Registrar» en el peso de Progreso cierra la app en la web
(«No handler for tag»: un gesto que ya no está). En el iPhone no pasa, porque ahí se ignora.

## El sueño: la madrugada y los pasos 3 y 4 (3/12/2026, en production)

Por aire en `production` (grupo d076ba87), con tu sí. Desde esta, lo que se publica sale de `mejoras-1.1`: la rama
`ota/cuerpo-y-fuerza` ya no hace falta.
- **Un despertar de madrugada**, en vez de «¿Te volviste a dormir?»: si agarras el teléfono 4 horas o más después de
  dejarlo y a más de una hora del final, Moss da por hecho que volviste a dormirte y la noche sigue siendo una sola, pero
  resta lo que lo usaste más tu margen y un cuarto de hora (media hora con el margen de fábrica). A quien vuelve a dormirse
  lo deja casi exacto; a quien en realidad se levantó le sigue sumando unas 2 horas, y esa mañana Moss pregunta las horas.
  Las noches de antes no cambian ([spec/sueno.md](sueno.md), «Un despertar de madrugada»).
- **Pasos 3 y 4:** las primeras noches usan los horarios del cuestionario, que solo pueden adelantar las horas, y quien se
  duerme antes de las 0:00 ya no pierde sus noches cortas. Dos casos empeoran, y en los dos pregunta.

**Mirá en tu iPhone** (cerrar y abrir Moss dos veces): la mañana después de agarrar el teléfono de madrugada, en Sueño,
«Dejaste el teléfono a las…» y lo dormido.

## Lo que pediste el 2/12 mirando la app (en production)

- **Hábitos** (grupo c0292f03): en el editor, «Ascent» como forma de cumplirse; con todos los días, el descanso de hasta
  dos días seguidos también cuenta. **Te toca:** abrir tu hábito «Entrenar» (mantener apretada su estrella) y elegir
  «Ascent»: hoy es a mano, por eso no se prendió. «Registrar todas las comidas» vuelve al editor. Un hábito a mano puede
  ser «de la noche» (para «Escribir»): a la mañana, hasta el mediodía, aparece «Anoche» arriba de Hábitos para marcarlo.
- **Fuerza rehecha, macros con más color y la barra nueva** (grupo 1005cc29): tus metas arriba (anillo, lo que sigue y el
  plan completo), tus músculos con «Para esta semana», los kilos que mueves por semana, tu año por semanas y los
  fatigados abajo; lo demás, en «Más de tu entrenamiento» (`spec/progreso.md`, «Cuerpo y Fuerza»). **Mirá en tu iPhone:**
  tocar un día de tu año, el plan completo de una meta y cómo se ven los colores nuevos.
- **Tu peso en Ascent:** publicado por la sesión de Ascent el 3/12 (su main 29c6778, la web y la OTA a la tienda): con la
  cuenta vinculada, Stats › Peso, Anotar peso y las medallas usan tu peso de Moss, y un solo DOTS en todos lados (también
  el ranking de amigos). **Mirá en tu iPhone**, en Ascent, Stats › Peso.
- **Usuario nuevo y pago** (grupo a4e1bf2f, 3/12): arreglados 1, 3 a 13 y 15 a 20 de la lista del 30/11
  (`spec/bugs.md`, «El recorrido de usuario nuevo»), revisados juntos y probados en la web a 320 y 393. **Te toca:**
  - **2**, hecho como elegiste el 3/12: sin números, con dónde ponerlas a mano.
  - **14**, hecho el 3/12 y en production (grupo 6851071d): «rice», «milk», «eggs» y lo básico salen primero en inglés.
  - **«Carbos»**, decidido el 3/12: queda así. A 320 de ancho, o con letra grande, «Carbohidratos» no entra y dice
    «Carbos» (en inglés, «Carbs»).
  - **La build nueva**: quien instala hace la entrada con el código de la build. Al abrir, Moss se recarga sola en los
    primeros 6 segundos si ya bajó la actualización; si tarda más, los arreglos le llegan al terminar la entrada. Una build
    nueva los trae desde el principio (y los 13 paquetes pendientes). Pide tu sesión de Apple.

## La deuda, explicada (2/12/2026, galería 70)

**Aprobada, en la app y en production desde el 2/12** (con tu sí; grupo b154eb50-…). La galería 71 ya muestra Sueño así. La cuenta no cambia: cambia cómo se explica en Sueño. «Cómo se calcula» trae un ejemplo (por qué 7 noches de 1 hora no dan 7 horas), por qué pesan más las
noches recientes, cuatro estudios con su enlace (releídos el 2/12) y qué tan precisa es, diciendo que el tope de 1 hora por
noche larga y los tramos son reglas de Moss y no datos medidos. Debajo del número dice «En tus últimas 2 semanas», y la
noche elegida en el gráfico dice que es esa noche ([spec/sueno.md](sueno.md), «La deuda, explicada»).

## Cuerpo y Fuerza, y la voz (1 y 2/12/2026)

**En `production`** desde el 2/12, con tu sí (grupo `b3d89062-e97c-427b-805b-1c495ca5474f`, huella 27c0c152). Antes estuvo
solo en `preview`, que tu iPhone no escucha: tienes la build de la tienda, y la única `telefono` es la 1.0.0 del 29/10, con
otra huella. Salió de la rama local `ota/cuerpo-y-fuerza`, sin los pasos 3 y 4 del sueño (salieron el 3/12, arriba de
todo). Lo que trae:
- **Progreso en dos partes, Cuerpo y Fuerza** (galería 69), con el fondo de tu rango de Ascent en Fuerza y, sin vincular,
  las tres diapositivas. Se desliza de Comida a Cuerpo, a Fuerza (o sus diapositivas) y a Sueño, y al revés. La sección de
  Ascent se queda y se abre desde Fuerza, con «Tus músculos, tus metas y tu año». Cómo quedó:
  [spec/progreso.md](progreso.md), «Cuerpo y Fuerza».
- **La voz da tiempo para pensar:** deja de escuchar 3 segundos después de la última palabra (8 para empezar, 3 minutos
  como tope), y no en cualquier pausa ([spec/registrar-rapido.md](registrar-rapido.md), arriba de todo).
- Lo encontraron cuatro revisiones con agentes y quedó arreglado; las reglas cambiaron un poco y están con sus números en
  [spec/estudio/lista-del-vinculo.md](estudio/lista-del-vinculo.md), «Parte 1».

**Te toca:**
- **Probar en tu iPhone** (cerrar y abrir Moss dos veces para que tome la actualización):
  - **Deslizar en Progreso:** de Cuerpo a Fuerza y a Sueño, y de vuelta; también rápido, y volviendo sin levantar el dedo.
    Con la web no se puede saber cómo se siente un dedo de verdad.
  - **La voz:** decir varias cosas con pausas para pensar, una corrección («dos huevos… no, tres») y una pausa después de la
    cantidad («doscientos… gramos de pollo»). Contame si en alguna pausa se pierde, se repite o se corta antes de tiempo, y si
    sigue escuchando más de un minuto.
- **Para decidir, cuando quieras:** mandarle a Ascent si marcaste un trastorno de la alimentación, para que su sección sea
  tan cuidadosa como la de Moss. Es un dato de salud: sin tu sí, no se manda, y la sección de Ascent se queda en Moss.
- **Anotado para la búsqueda de errores (no es de esta parte):** con un trastorno de la alimentación marcado, el «+»
  sigue mostrando «Registrar peso» con tu peso de hoy.

## La tanda del 27 y 28/11/2026

Por aire en `production` y `preview` (huella 27c0c152, commit 25671b8), con las migraciones 0020, 0021 y 0022
aplicadas con tu sí:
- Los precios: la pantalla de pago ya no entra gratis ni corta el acceso mientras tardan los precios o Apple, y va
  después del cuestionario; «¿Tienes un código?» abre el canje de Apple.
- Las metas de fuerza de Ascent: kilos en total, una por ejercicio, borrar, el tope y los errores.
- Los hábitos de comida («Llegar a tus macros», las calorías según tu objetivo), la X de las hojas que se desliza y
  los nombres que ya no se cortan.
- La voz: el micrófono sin el momento apagado, «un batido de:» con la lista y guardar lo dicho como receta con nombre.
- Los avisos que llegan sin poder leer Salud (D45) y el aviso de la noche con el texto nuevo. El título largo queda
  así (lo decidiste el 28/11), aunque en la pantalla bloqueada se corte antes de la hora.

**Te toca:**
- Cerrar y abrir Moss dos veces para que tome la OTA.
- Aprobar en la galería las propuestas nuevas del 27 y 28/11 (siguen en la 69; dónde vive Ascent ya lo elegiste): Ascent A, B y C, «¿Por qué no estás mejorando?», «En qué se
  basa Moss» con dibujos, «¿Por qué?» dentro de Ascent, los avisos a la vista y tu plan de sueño, «¿Tienes un código?»,
  la animación al abrir (elegí una de tres), decir lo que comí y el pago mientras cargan los precios.
- Decidir: sumar a la privacidad (docs/ y el sitio) dos líneas sobre lo mínimo de tus noches que queda en el teléfono;
  guardar también la hora en que terminó el entreno de hoy; sumar a la base creatina, colágeno, caseína y matcha.
- Los parches de Expo que pedía expo-doctor: en la build 1.2 (arriba de todo).
- En espera, como dijiste: la build 10 (1.1.1) y su ficha, y el póster (piden tu sesión de Apple). El código de oferta
  ya está: MOSS14, desde el 11/12 (arriba de todo).

### Después, el mismo 28/11: el pago, la deuda y los despertares

Por aire en `production` y `preview`, con la migración 0023 aplicada con tu sí:
- La pantalla de pago ya no aparece un segundo al abrir Moss, y «Tareas para mañana» (commit 293d34f, salió antes).
- La deuda cuenta todas las noches que estima Moss, también las poco seguras, y lo que falta suma entero (dormir de
  más descuenta hasta una hora por noche).
- Agarrar el teléfono a la noche es un despertar y ya no corta la noche: resta lo que lo usaste más tu margen (15 min);
  un toque de hasta 5 minutos, lo usado más 5. Las noches estimadas de los últimos días se rehicieron con la regla
  nueva (unos 3 días: lo más viejo queda como estaba).
- Los avisos como los de Rise: «Es hora de ponerte las gafas», «Llegó el momento de relajarte» (con el tramo hasta
  acostarte), «Evita entrenar fuerte de noche» y «Tareas para mañana».

**Te toca:**
- «Anoche, con tus despertares»: la aprobaste el 28/11 y está por aire (commit 2e1a27d), tal cual la galería, con
  «Dejaste el teléfono a las…» y «agarraste». Sin «Te levantaste y caminaste un poco»: el despertar guardado no dice si
  diste pasos. «No tocaste el teléfono en toda la noche» sale solo desde la noche del 29/11. Mirala en el iPhone: el
  brillo del corte y el hilo durazno solo se vieron en la web.
- Para decidir (lo encontró el revisor): cambiar el margen de ida y vuelta (de 15 a 60 y de nuevo a 15) puede perder
  un despertar cerca de la mañana; el hábito «Dormir» y lo que va a Ascent siguen sin contar las noches poco seguras.

### El vínculo, por partes (30/11/2026, a la noche)

Ya elegiste de la lista. Lo que va, lo que no, cómo lo querés y el orden de las partes están en
[spec/estudio/lista-del-vinculo.md](estudio/lista-del-vinculo.md), «Lo que elegiste».

**Te toca:**
- **Parte 1, «Cuerpo y Fuerza»:** programada y en `preview` (arriba de todo). Si te acordás de lo que ibas a decir, se
  suma. Después sigue la parte 2 (dormir).
- Para los avisos (parte 6): mandar las capturas de Perfil › Avisos (con «Más avisos» abierto) y de Ajustes ›
  Notificaciones › Moss, sin cambiar nada, y decir si llegan «Tu deuda de sueño» y «Tu periodo de melatonina».
- Decir si la energía que ya está en la app se queda y si el recordatorio del 14 es de la creatina o del agua.
- **La hora de acostarse se adelanta sola** (error A): se corrige en la parte 2. Hasta entonces, conviene no usarla para
  ir acostándose cada vez más temprano.

### El 30/11/2026: el sueño y el recorrido de usuario nuevo

Pediste dejar el pasado y que a quien entra ahora le funcione bien. Aprobaste el plan del sueño:
- **Paso 1, por aire en `production` y `preview`** (commit cba05de): si un uso del teléfono a la madrugada puede haber
  sido levantarte, la noche no queda con confianza alta y Moss pregunta. Corrige lo que empeoré el 28/11. Quien va al
  baño con el teléfono pasadas las 4 horas dormidas va a ver la pregunta más seguido.
- **Paso 2, descartado el 3/12:** no querías «¿Te volviste a dormir?» (galería 67). En su lugar, la madrugada, en
  production (arriba de todo).
- **Pasos 3 y 4, en production desde el 3/12** (arriba de todo).
- **Paso 5, hecho:** la simulación queda como test fijo (`sinReloj.simulacion.test.ts`).
- **El recorrido de usuario nuevo** (spec/bugs.md, al final): arreglado el 3/12 (arriba de todo).

**Te toca:**
- **Decidir la build nueva.** Quien instala abre por primera vez el código de la build de la tienda (21/11), sin las
  actualizaciones por aire. La 10 (26/11) tampoco tiene todo: haría falta una nueva, con tu sesión de Apple.
- Decidir: qué mostrar con diálisis (propuesta: sin números), el texto del resultado en el embarazo, los números y el
  peso con un trastorno de la alimentación, y la hora de 12 horas en inglés.

## 0. El lanzamiento y la 1.1 (desde el 14/11/2026): dónde quedé

Apple aprobó la 1.0 (build 6). Pediste subir todo lo que va por aire y armar la 1.1 para revisión.

Hecho:
- **La noche de tu anillo (21/11, aprobada en la galería 55 y por aire en las dos builds):** siempre hay una noche. Con
  un reloj o un anillo, Moss ya no espera hasta las 14 sin nada: estima con el teléfono desde temprano, dice de cuál
  aparato espera la suya (sin la pregunta de la hora) y, cuando la del aparato llega a Salud (con Da Rings, al
  sincronizar su app), se queda con esa. **Te toca:** mañana a la mañana, sin abrir Da Rings, mirar Sueño; después abrir
  Da Rings, volver a Moss y ver que la noche cambia a la del anillo.
- **La sección de músculos rehecha para quien entra por primera vez (19/11, publicada en Moss):** Para hoy, el
  cuerpo de frente o de espalda con su lista, qué hacer en cada franja, los kilos de la próxima vez y el reloj.
  **Te toca:** mirarla en el iPhone y decir si se entiende; queda para más adelante preguntar si buscas
  músculo o fuerza (cambia las repeticiones). El 20/11 salió por aire en las dos builds el texto de los carbohidratos,
  el mismo que usa Ascent. Ascent publicó su copia el 20/11, con tu sí en su chat (por aire en sus builds 7 y 10).
  Lo único distinto: Ascent no muestra la hora de acostarte; para eso hace falta una migración de Moss y tu sí.
- **La sección de músculos, igual en Moss y en Ascent (19/11):** publicada por aire en las dos builds de Moss
  (huellas fc0d415b y 13eb29e0, production y preview) y en las de Ascent. Migraciones 0016 (metas de fuerza y RIR)
  y 0017 (cuánto bajas y tu experiencia) aplicadas; la privacidad publicada al día. **Te toca:** cerrar y abrir Moss
  vinculada dos veces (para que tome la OTA y suba el resumen), prender «Registrar RIR» en los Ajustes de Ascent si
  quieres que «sube el peso» use las repeticiones de sobra, y mirarla en el iPhone: no se probó en uno de verdad.
- Migraciones 0010, 0011 y 0012 aplicadas en la base real (14/11); los permisos de las funciones nuevas, revisados
  en solo lectura. La prueba de borrado en producción (`herramientas/probar-borrado-en-produccion.sql`) no se
  corrió: escribe y deshace, y el CLI pide tu sí con `--yes`.
- OTA publicada en `production` y en `preview` (huella fc0d415b, commit 71cc553): todo lo de `mejoras-1.1`.
  La suscripción sigue apagada (`EXPO_PUBLIC_PREMIUM_SALE` no está en EAS) y Ascent también.
- La privacidad publicada (`condezuzu/moss-app`, 2c4980f) ya tiene el párrafo de la comunidad.

- La 1.1 en el código (4d3a85e): versión 1.1.0, los widgets nuevos, `mailto` y `x-apple-health`, `expo-asset` y los
  parches de Expo (expo-doctor 20 de 20). Cambia la huella: lo que vaya por aire a la build 6 sale de la rama
  `ota-build6` (b6eedba). Build de simulador para probar lo nativo: https://expo.dev/accounts/condeag/projects/moss/builds/88c13371-bd59-4fb0-838a-c0a456726ba2

- App Privacy: «Customer Support» vinculado y publicado (14/11).
- La suscripción en App Store Connect: grupo «Moss» (22579299), `uy.moss.suscripcion.anual` (6834829982) y
  `.mensual` (6834829839), sin Family Sharing, textos en en-US, es-MX y es-ES, precio en los 174 países de la app
  (los equivalentes de Apple a 39,99 y 9,99 USD) y la prueba gratis de una semana en cada país. Scripts en
  `C:Usersaguscasc3` (`suscripcion-a.cjs` y `suscripcion-b.cjs`, que se pueden volver a correr). Falta la captura
  de la pantalla de pago para cada producto (Review Information).
- El corte de la suscripción: `EXPO_PUBLIC_PREMIUM_SALE=2026-11-14` en EAS (production y preview): las cuentas
  creadas antes del 14/11 quedan gratis. Se cambia por OTA a la 1.1. Una OTA a la build 6 con esa variable no
  muestra la pantalla de pago (no tiene StoreKit) y Moss sigue abierta.
- La build de simulador de la 1.1 compiló bien. La build `store` 1.1.0 (7) está subida a App Store Connect (14/11).
- La versión 1.1.0 en App Store Connect: novedades en los tres idiomas, la descripción y el texto promocional de pago
  (spec/revision.md «d»), las notas para quien revisa de «f» sin nombrar Ascent y las seis capturas de tú
  (capturas/tienda/1320x2868) en es-MX, es-ES y en-US. Scripts: `version-11.cjs`, `ficha-11.cjs` y `capturas-11.cjs`.

- La build 7 asignada a la versión 1.1, y la captura de la pantalla de pago (la de la galería, en inglés, a
  1320×2868) en los dos productos (`revision-11.cjs`). Los productos siguen en *Missing Metadata* al 14/11 aunque
  tienen textos, precios, prueba, países y captura: o Apple recalcula más tarde o espera el Paid Apps Agreement.
  Mirá qué dice la página de cada producto.

- Lo visual de la galería, por aire a la build 6 (16/11, rama `visual-ota`, juntada con `mejoras-1.1`): Inicio, Progreso,
  Sueño, el «+», el cuestionario con Cuidados y «Tus respuestas», Perfil, la foto de la comida y los avisos que siguen
  tu despertar (aprobados en la galería 49). Detalle y lo que quedó afuera en spec/ota-visual.md. Lo que vaya por aire a la
  build 6 sale de `visual-ota`; la build 7 (1.1) no lo tiene adentro: le llega por OTA de `mejoras-1.1` cuando salga.

- El sueño, rehecho (17/11, lo pediste porque Moss te daba 16 h 30 de deuda y Rise 4 h): la tanda 1 está publicada por
  aire en la build 6 (`visual-ota`, 5f3958f) y en la build 7 (`mejoras-1.1`, huella 13eb29e0): la noche sin reloj con un solo
  margen de 15 min, el final de la noche, las noches largas, la deuda con pesos como los de Rise, las últimas cuatro semanas
  rehechas, la tarjeta con el número y Baja / Media / Alta, la necesidad editable, y los textos en español neutro y sin
  «a la cama». La investigación está en spec/estudio (rise.md, deuda-y-melatonina.md, auditoria-del-sueno.md).
- La tanda 2 del sueño, aprobada en la galería 50 y publicada por aire en las dos builds (17/11; `visual-ota` cc423b4): tu
  periodo de melatonina en Sueño con «¿Qué es?», los avisos con el título que dice qué hacer y una sola cuenta de la
  noche, «Lo que hay que hacer hoy» (la nota, el aviso de la mañana y la lista en Inicio), la guía para conectar relojes
  y anillos, y el máximo de avisos que sube solo con los extras. Solo en el iPhone se puede probar: los botones del
  aviso, que el aviso de la noche abra la nota con Moss cerrada y que la lista llegue sin abrir Moss.
- Para comprobar el sueño: pasame de Rise la hora de dormirte y despertarte de 3 o 4 noches y tu necesidad, y lo comparo.
  Desde la tanda 3, Sueño › Deuda › «Más» muestra la deuda noche por noche: con eso se compara directo.
- La tanda 3 (17/11, a la noche; lo pediste porque veías la app «vieja»): todo lo que faltaba y no pide build, por aire a
  las dos builds (`visual-ota` 3fe40d4, `mejoras-1.1` bc263a3). Las actualizaciones ahora se buscan al abrir y al volver
  (`src/lib/actualizaciones.ts`); la primera vez hay que cerrar y abrir Moss dos veces. Qué entró, qué no y por qué:
  spec/ota-visual.md, «Tanda 3». Para decidir:
  - Elegir un ritmo o una fecha en Progreso cambia la meta desde hoy (con topes). ¿Así, o solo guardarlo?
  - Las lunitas de la semana en Comida van con el aro grueso de la galería (parece un accidente de su CSS).
  - «Copiar el día» sigue en Comida (la galería lo hace desde mantener apretado).
  - Los márgenes de toda la app (20 a los lados y el título 16 pt más abajo que la galería) y el peso sin decimal fijo
    fuera de Progreso («75 kg» y no «75,0 kg»).
  - Separar «avisarme a esa hora» de «mis horas de comer»: cinco preguntas en spec/ota-visual.md.
- La tanda 4 (18/11): publicada en las dos builds (`visual-ota` 9da8f89, `mejoras-1.1` 64508a1) y la galería 53: la noche en dos
  tramos, el periodo desde las 19, los entrenamientos de Salud, los avisos como sugerencias (el café según el periodo),
  decir varias comidas, 11 cadenas nuevas, las figuras de la grasa, «Cuando llegues» con cinco opciones y Moss que lo
  aplica solo al llegar. Para decidir:
  - Ascent: PRENDIDA por aire el 18/11 en las dos builds (`visual-ota` 78da627, `mejoras-1.1` f348af5), con la sección de abajo de
    Hábitos; la nueva, arriba de Progreso, sigue para aprobar. La privacidad y los términos publicados ya nombran a Ascent
    (18/11, `condezuzu/moss-app` 7a8d1c2; sin la suscripción). App Privacy, revisado el 18/11 (`asc3/privacidad-leer.cjs`):
    ya cubre lo de Ascent (Fitness, Health, User ID, Name y Email, vinculados y para la app) y no cambia.
- La tanda 5 (18/11, tarde; aprobaste el plan): publicada en las dos builds (`visual-ota` 70f191c, `mejoras-1.1` 362e07f) y la
  galería 54. Qué entró: spec/ota-visual.md, «Tanda 5». Decidido: el café sube el máximo uno; una sola lista de horas de comer
  (responde las cinco preguntas de la tanda 3); la base en España; las lunitas, «Copiar el día», el peso y los márgenes; la
  calidad del sueño queda como está (ya es el criterio de la National Sleep Foundation, Ohayon 2017); el ritmo o la fecha
  siguen moviendo la meta. Para decidir:
  - Ascent arriba de Progreso: APROBADA el 18/11 y publicada por aire en las dos builds (`visual-ota` 7f72585). Probala en el
    iPhone (el gesto, el fondo, vinculada). La rutina, el umbral de estancamiento y la racha para el rango llegan desde el
    18/11: migración 0013 (`moss.ascent_rutina`, `moss.ascent_ajustes`) aplicada con tu sí y publicada en las dos builds
    (`visual-ota` 06c4b94). Queda `moss.recuperacion`, para cuando Ascent la lea.
  - La «caña» es el único alimento sin marca que dice en qué países va (España), para que salga con 200 ml de entrada sin
    quitarle «caña» al destilado en Uruguay. ¿Así, o como un nombre más de la cerveza (con la lata de 355 ml de entrada)?

- Ascent en Progreso, rehecha como Sueño (19/11, directo a la app, por aire en las dos builds: `visual-ota` 43c408d): tu semana con la carga de cada músculo, antes y después de entrenar, tu noche en corto, y el cuerpo de tu rango igual al de Ascent. Probala en el iPhone.
- La 0015 (19/11, lo aprobaste): Ascent lee de Moss el día, las semanas, el objetivo y el año. Moss sube el sueño, la deuda, la energía y las metas solo vinculada; al desvincular se borran. La privacidad publicada lo dice (`condezuzu/moss-app`, 19/11). Aplicada y por aire en las dos builds (`visual-ota` 808c654).

**El regalo pasa a ser de 3 meses (lo pediste y lo aprobaste el 22/11), ya en la app:** quien ya tenía cuenta ve una vez
«¡Felicidades!», con sus 3 meses gratis y hasta qué día, y «Mira lo nuevo», un pase de seis capturas de la app de verdad
(`assets/novedades`). En Perfil, «Regalo hasta el…», y desde ahí, lo nuevo otra vez. Moss avisa dos días antes del último
día. Los términos ya lo dicen, publicados el 22/11 (`condezuzu/moss-app` 6bf5306). **El corte pasó al 23/11 el 24/11** (estaba en el 14/11 y dejaba
afuera a tus amigos y a tu viejo, aunque los términos dicen «antes de que Moss fuera de pago»): el regalo termina el
23/2/2027 para las seis cuentas, por aire (production df2389bb, preview fce2d1c1). **Salió por aire el 23/11** (abajo, «La 1.1 publicada»).

**La 1.1 publicada (23/11/2026).** Apple aprobó la 1.1.0 con la build 8 y las dos suscripciones antes de que llegáramos a
sacarla de revisión, así que el camino A ya no hizo falta: la versión salió el 23/11 a las 12:12 de Uruguay, y la página de
la App Store muestra «Moss yearly» USD 39,99 y «Moss monthly» USD 9,99. Lo que vino después de la build 8 (los alimentos y
el regalo de 3 meses) salió por aire el mismo día a `production` y `preview` (grupos 48946e2b y 0321b599, commit b4c6cef,
huella 27c0c152), revisado en el paquete que sirve EAS. La build 9 (EAS 922735a3) tiene la misma huella y quedó sin mandar:
sirve para la próxima versión. **Ojo:** las notas de la 1.1 en la tienda dicen «si ya tenías cuenta, sigue gratis»; ya no
se pueden cambiar, se corrigen en las de la próxima versión. **Te toca:** abrir Moss dos veces (la primera baja la
actualización) y ver la bienvenida; probar el pago con alguien que tenga otro Apple ID (empieza los 7 días gratis y cancela
en Ajustes antes de que terminen): con tu cuenta no se puede, es de regalo.

**Más alimentos (lo pediste el 22/11): 2.786 nuevos**, de 4.859 curados a 7.645, lo saludable primero: panes, granos, pastas,
galletas y snacks, verduras, tubérculos, frutas y jugos, legumbres y frutos secos, aves, pescados, carnes, huevos y lácteos;
después dulces, golosinas y postres, bebidas y alcohol, sopas y salsas, sándwiches y pizza, platos del mundo, y grasas,
especias y suplementos. Cada uno con su nombre en cada país (spec/nutricion.md, «Las variantes»). Al buscar salen después
de lo de siempre: «pan» da primero el blanco y el integral. Salieron por aire el 23/11 con la 1.1. La base pesa 14,9 MB
(subí el tope a 16).
**Te toca:** probar la búsqueda en el iPhone.

**Lo que pediste el 23/11 mirándola en el iPhone, por aire el mismo día** (production e0c5396d y preview fa193e51, commit
f1b1f7a, huella 27c0c152, revisado en el paquete): la bienvenida dice «Usaste Moss durante su desarrollo. Como regalo, te
daremos 3 meses completamente gratis» y la diapositiva de los músculos, «según lo que registras». En Ascent, «Sugerencias
para hoy» va justo arriba de «Esta semana», sin el entrenamiento si ya entrenaste, con los macros en que enfocarte y cuántas
horas dormir y a qué hora acostarte; «Al día» en lugar de «Va bien»; los fatigados con «faltan 2 días»; y las últimas
marcas de todos los ejercicios, con piernas, pecho y espalda primero y en negrita (spec/musculos-compartido.md, «Cambiada
el 23/11/2026»). De paso, dos bugs que ya estaban: la hora de acostarse de las sugerencias salía corrida 18 horas, y en
inglés decía «Sets of 8 a 12 reps». A la sesión de Ascent le pasé el orden, los textos y qué copiar; **Ascent la publicó por aire el 23/11 con tu sí** (su main
30b3128, builds 7 y 10). **Te toca:** mirarla en el iPhone (abrir Moss dos veces). Las metas de Ascent («cómo llegar»)
esperan que elijas A o B en su galería (sección 27).

La suscripción: **mandada a revisión el 21/11/2026** (lo pediste, sin build de prueba).
- **Qué se mandó:** la versión 1.1.0 con la build 8, las dos suscripciones (anual y mensual) y su grupo, todo en un
  solo envío. Al 21/11 Apple los tiene en *Waiting for Review*. La publicación quedó **manual**.
- **La build 8** trae adentro todo lo de `mejoras-1.1` (la 7 traía la app del 14/11 y recién se actualizaba al segundo
  arranque) y los paquetes de Expo al día. Huella nueva: `27c0c152`. Las OTA de la 1.1 salen de `mejoras-1.1` para
  esa huella; las de la build 6, de `visual-ota`. La build 7 nunca salió y ya no recibe nada.
- **Los términos y la privacidad con la suscripción** están publicados (`condezuzu/moss-app`, 21/11), y también los
  datos de Open Food Facts que enlaza Créditos, que faltaban en el sitio.
- **A los dos productos les faltaba el precio de China continental**, que Apple exige aunque no se venda ahí: ya está
  (spec/suscripcion.md, 3 y «Cómo se mandó»).
- **El Small Business Program ya está:** Apple se queda el 15 % (de 39,99 te quedan 33,99 en EE. UU.).
- **Sin probar:** la compra de verdad con Apple no la probó nadie. Tu cuenta es de antes del corte y no ve la pantalla
  de pago (spec/suscripcion.md, 7); la pantalla se probó en la web, con la tienda de mentira. Si algo falla, lo
  encuentra quien revisa.

Falta (vos):
1. Esperar a Apple. Si la rechaza, pasame lo que diga el Resolution Center.
2. Cuando la apruebe: decidir el corte. Hoy es el 14/11: quien se haya anotado después, con la 1.0, vería la pantalla
   de pago al actualizar. Si querés regalarle Moss a todos los que se anotaron durante la 1.0, se cambia
   `EXPO_PUBLIC_PREMIUM_SALE` al día en que la publiques y sale una OTA. Antes de la aprobación no: quien revisa
   tiene que ver la pantalla de pago.
3. Tocar «Release This Version» en App Store Connect.
4. Conviene que un abogado mire los términos de la suscripción (Uruguay y la UE, el derecho a arrepentirse).

## 1. Ahora (no espera a nada)

### Ya en tu iPhone

**Los widgets mejores (aprobados el 25/11), por aire en las dos builds** (commit a68e1c5; preview 6eae28d0 y, después de
que los miraste en la build `telefono`, production 10db1ac0; spec/widgets.md, «Los widgets mejores»): Hoy limpio en los
tres tamaños, con la semana en el grande; Tu noche con la hora de acostarte y cuánto falta, de a 5 minutos, y a la
mañana lo dormido con la deuda en una palabra. Quedaron como en la galería: los últimos 7 días (no de lunes a domingo) y
sin el snack en la lista. Quien ya tiene un widget lo ve nuevo al abrir Moss después de la actualización. Para ver la
noche sin abrir Moss hace falta la próxima build (spec/estudio/widgets-y-noche.md).

### Lo del 26/11

**El vínculo con Ascent, revisado** (lo pediste el 26/11; spec/estudio/vinculo-ascent.md y el informe para compartir,
https://claude.ai/artifact/ACnkHK4EjUC5PqkTarHE1N, privado hasta que lo compartas). Arreglado y por aire en las dos builds
(commit 510207b; preview aa6fe9e9, production 33b86d70), y el arreglo de cerrar sesión con los datos de otra cuenta (commit 6d23daa; preview 207effc1, production 4bf5c3ce): el titular de hoy usa la misma fatiga en días que Tus músculos
(antes usaba una cuenta refutada y se contradecían), la energía ya no supone que entrenas todos los días y «una serie
menos» sale solo con el músculo cargado. **Te toca:**
- ~~**La migración 0019**~~ (las sesiones copiadas de Ascent, su migración 103): aplicada en la base real el 26/11, con tu sí,
  y comprobada (la función tiene la marca, security definer y search_path vacío).
- **Prender «Registrar RIR» en Ascent:** sin eso, la fatiga es un número fijo (2 días para todo músculo entrenado).
- Decidir si sumar «¿Cómo te sientes para entrenar?» (antes) y cuánto costó la sesión de 1 a 10 (después).

**La 1.1.1, solo de ficha** (la propuesta de la sesión de anuncios, que aprobaste): «Moss: Macros & Sleep Debt» / «Moss:
macros y deuda de sueño», «Calorie tracker & weight trend» / «Contador de calorías y peso» y las palabras clave nuevas
(store.config.json), con las novedades corregidas (los 3 meses de regalo). La build 9 era 1.1.0 y Apple no la deja en
una versión 1.1.1: hice la build 10 (EAS 192478ff), con la misma huella, que trae además **pedir la reseña** de la App
Store en un buen momento (el día completo o el séptimo día con comida; después, cada 120 días; app-intents/Resena.swift).
**Te toca:** entrar a Apple (`node C:\Users\agusc\asc3\entrar.cjs`); después yo subo la build 10, cargo la ficha
(`node C:\Users\agusc\asc3\ficha-111.cjs`) y, con tu sí, la mando a revisión.

**La build 10 queda sin subir:** la 1.2 (arriba de todo) la reemplaza, con la reseña adentro y la misma ficha.

### Aprobar en la galería

La app no cambia hasta que digas. Sección 1.1, salvo que diga otra.

**Del 26/11** (galería 64, arriba de todo en «Lo nuevo, para aprobar»)
- **Las metas de fuerza, como la A que elegiste en la galería de Ascent** (`ascent-metas`): «Hoy levantarías 82,5 kg · Llegas
  entre febrero y abril», «Cómo llegar» (ritmo, series, veces, sueño y proteína, cada una ✓, ↑ o todavía no se sabe) y
  «Próxima vez». La cuenta es `comoLlegar`, compartida con Ascent (su 18d6a0a, copiada tal cual). Preguntas: tres textos
  difieren de Ascent («8 series de pecho», «Apunta a 1,6» contra «Llegar a 1,6 puede ayudar», «Dormir más» contra «Dormir
  8 h»): ¿igualamos? ¿El ritmo para abajo o al más cercano? ¿«Todavía no se sabe» con aro punteado o sin nada? Ya por
  aire: «Hoy levantarías» redondea para abajo (production 076b8719, preview 377b106b).
- **Por qué bajaste** (`ascent-bajada`): «Bajó un 6 %» cuando las últimas 4 sesiones de un ejercicio quedan más de un 4 %
  por debajo de las 8 de antes, con «Por qué puede ser» y «Qué cambiar». Preguntas: ¿«Qué cambiar» también en Razones de
  estancamiento? ¿Mirar todos los ejercicios o solo los de «Tu fuerza»?
- **Cómo fue tu sesión** (`ascent-sesion`): una palabra (Buena, Como siempre, Dura o Floja) con sus datos, sin puntaje.
  Preguntas: ¿está bien debajo de «Tu último entreno»? ¿«Como siempre» en una línea? ¿«Floja» y «Flat» sirven?
- **En qué se basa Moss, rehecho** (`base-nueva`, junto al de ahora): la respuesta arriba, sellos de confianza, cada área
  como una pregunta y las fuentes plegadas. Preguntas: ¿«Sólido» también para las guías? ¿Sumar lo de Ascent cuando se
  apruebe?
- **El widget Agua sin meta** (`agua-sin-meta`), **elegir un plan durante el regalo** (`plan-en-el-regalo`) y **volver a
  entrar si se corta la sesión** (`volver-a-entrar`). Preguntas: ¿suscribirse en cualquier momento del regalo o solo cerca
  del final? Con otra cuenta de Apple, ¿qué debería pasar? (hoy no sincroniza). ¿«Ya está todo abierto» se cambia?

**Del 23/11** (galería 59, el primer grupo)
- **Las estrellas de Hábitos sin nombre:** el primer toque muestra el de esa estrella, arriba o abajo y siempre entero; el segundo marca el hábito. El globito de la primera vez lo explica (escenario `tocar`).
- **Inicio sobre el cielo estrellado:** el velo de Inicio baja de 0,8 a 0,45 (escenario `inicio`).
- **«Picos de energía:»** con sus horas, arriba de la curva, en lugar de «Tu mejor momento» y «Otro pico» (escenario `energia`).
- **«Qué priorizar cada noche»,** abajo de todo en Sueño: 17 puntos de lo que más ayuda a lo que menos, con su explicación, la hora de hoy y en qué se basa (spec/estudio/priorizar-cada-noche.md; escenario `priorizar`).

**La búsqueda de bugs (23/11):** 34 hallazgos en spec/bugs.md, en tres tandas. **La tanda A está arreglada y por aire** (production ff4d611f, preview e1243622, commit 46cafd9, huella 27c0c152), con un test por arreglo. **La tanda B también, por aire el 23/11** (production 711452ae, preview a6c82501, commit 402c885). La migración 0018 (la marca de «Borrar mis datos») quedó aplicada en la base real el 23/11, con tu sí. **La tanda C también, por aire el 25/11** (production bcb8f213, preview 42045ae8, commit 59954e2): las tres tandas están arregladas. **La segunda búsqueda (25/11, mientras estabas en el gimnasio):** unos 75 hallazgos más; la tanda D y lo del almacén, arreglados con sus tests y por aire el 25/11 (production d5e80bf9, preview 4e6f0295, commit 891c8ff), junto con los avisos nuevos (de fábrica, solo la deuda al despertarte, el periodo de melatonina una hora antes y las comidas que no anotaste; lo demás, en Perfil › Avisos). Lo que es para decidir está en spec/bugs.md (las horas en 12 h, los separadores por país, Sleep Cycle y AutoSleep, «crema» y «queso» en Uruguay). **Te toca:** lo de «Para decidir» (la siesta de 20 o 30 minutos, las luces) y cómo elegir un plan con el regalo (un «Ahora no» en la pantalla de pago o «Elegir un plan» en Tu suscripción, para la galería).

**Del 9/11**
- **La base de la comunidad:** el sello «Verificado por la comunidad», en oro, y «¿De dónde sale esto?» con cuántas personas lo cargaron (escenario `ventana`, la barra de proteína de maní). Ya está programado: si no te gusta, se cambia antes de la OTA (spec/nutricion.md, «La base de la comunidad»).

**Del 5/11**
- **Ascent, como si Progreso siguiera para arriba:** llegas abajo, a lo principal, con «Volver a Progreso» y la flecha para abajo; subiendo, el resto. Detrás, de fondo como las estrellas, el polvo estelar (una nube que gira despacio, propia) o el cuerpo de tu rango, más tenue. Progreso baja pegado a Ascent (spec/ascent.md, «Ascent en Progreso»).
- **Tus músculos, dibujados de nuevo:** cada músculo con su forma y su definición (el abdomen en seis, ya no un rectángulo) (spec/ascent.md, «El cuerpo dibujado»).
- **Tu energía, de tu día y no del gimnasio:** sin Ascent, nada de entrenar; con la curva del día (tu mejor momento, el bajón y otro pico); con Ascent, la capa del gimnasio. Y la invitación de Ascent como pregunta, que vuelve a las 4 horas después de «Ahora no» (spec/entreno.md 5.13; spec/ascent.md «Que se encuentre»).
- **Sueño con la deuda arriba:** compacta y del tamaño de la tira de los días, con «Esta noche», y «Más» para desplegarla; después la noche, tu energía y los días (spec/sueno.md, «Qué tiene la sección»).
- **Tu energía, en Sueño y según la hora:** vive en Sueño; en Inicio, un botón redondo arriba a la derecha con la batería, que abre un globo con lo básico y «Más en Sueño»; en «Más», de qué días sale cada parte; lo de hoy aparte de lo de estos días, medido contra lo que sueles llevar a esa hora; lo que dice al despertar, de día, antes y después de entrenar y a la noche; la tira de tu día. Baja va arriba de todo; suficiente y alta, debajo de los macros, con «Más». Vinculada, dice «con Ascent» (spec/entreno.md 5.13; escenario `energia`).
- **La deuda de sueño** en una palabra, con «Esta noche» (a qué hora a la cama y la última comida), y «Necesito dormir» en Perfil › Avisos (spec/sueno.md, «Las cuentas»).
- **Cuidados (D44):** marcar cuál en el cuestionario y en Perfil, con «Cómo cambia tu dieta» y el consentimiento (spec/nutricion.md «Cuidados de salud»; escenario `cuidados`).
- **«En qué se basa Moss»,** abajo de todo en Perfil (spec/estudio.md; escenario `base`).
- **Progreso con su margen:** el ritmo con rango, la fecha como rango y «Todavía no se sabe» (spec/progreso.md; escenarios `progreso` y `plazo`).
- **Ascent sin porcentaje:** el titular, «Lo que decide hoy», tu último entreno, el cuerpo, la fuerza con su tendencia, las marcas sin probabilidad, el estancamiento por tendencia y los 112 ejercicios de Ascent. Sueño muestra el mismo titular (spec/ascent.md «Ascent en Progreso»; galería 7, escenario `ascent`).
- **Ascent con tu rango:** el color y el cuerpo de cada rango, el título «Ascent» con la frase nueva y el logo igual al ícono (spec/ascent.md «Cómo se ve»; escenario `ascent-rangos`).
- **El cuestionario:** el nuevo, como MacroFactor; «Dieta» con la carnívora; cuándo conviene cada reparto y cada proteína; sin la frase de «Más de 3 años»; el viaje que no suma; Perfil › Tus respuestas (spec/nutricion.md «El cuestionario nuevo»; escenarios `cuestionario` y `entrada`).
- **Las hojas que bajan arrastrando y el teclado que no tapa:** ya están en la app; se prueban con la build `dev` (sección 6).

**Del 3 y 4/11**
- **Según el deporte:** «Para hoy» y la línea de Sueño; la tarjeta de la energía baja; «Mañana juegas» y «Tu carrera es pasado mañana» en la pantalla bloqueada; la hora del partido y Perfil › Entrenamiento (spec/entreno.md 5.12; galería 1.2, escenario `deporte`).

**Del 2/11**
- **La suscripción (D40):** la entrada completa, la pantalla de pago del 5/11 («Siempre hay una versión mejor de ti», sin nombrar la IA, con los macros), sus estados y Tu suscripción (spec/suscripcion.md; escenario `suscripcion`).
- **Ascent arriba de Progreso:** se entra arrastrando para abajo, con la entrada arriba a la derecha (spec/ascent.md «Cómo se llega»; escenario `ascent-senal`).
- **Progreso más simple:** el control en una línea, tu plan por etapas con «Cambiar el plan», la grasa en el medio y «Más datos» (spec/progreso.md).
- **Inicio:** «Para hoy» abajo, el control debajo de la luna desde dos días antes, la luna con relieve y sin el musgo (escenario `inicio`).
- **Cómo ver las calorías:** luna, anillo, arco, barra o anillos de los macros, en «Todo lo de hoy». Responde D25 (escenario `kcal`).
- **Los avisos como RISE:** comer antes y después de entrenar contando el viaje, el café, la última comida, entrenar tarde, las luces y la recuperación (spec/avisos.md; escenarios `avisos` y `bloqueo`).
- **Sueño:** con auroras y más color (el arco de la noche, la deuda con sus barras, la calidad en anillo, el horario y los vitales), y sin noches o con pocas (escenarios `sueno` y `sueno-vacio`).
- **El «+»:** tu comida de siempre de esta hora en un toque y lo que sueles comer a esta hora (spec/nutricion.md «Registrar»; escenario `mas`).
- **Perfil:** tu peso de hoy en la tarjeta, la suscripción a la vista, las conexiones arriba, los créditos, las tres hojas nuevas y «Conectar directo» (spec/aparatos.md; escenario `perfil`).
- **La foto de la comida:** «Sacar una foto», «¿Qué es?», «Anotar después» y «Tu día en fotos» (spec/nutricion.md «La foto de la comida»; escenario `foto`).

**De D39 (29 y 30/10)**
- El ritmo y el plazo en Progreso › Estrategia (D39 y D35; escenario `plazo`).
- Los gráficos de Progreso: el camino a la meta, 1 mes, 3 meses o todo, «Semana a semana» y cada medida (D39).
- Inicio el primer día, sin datos (D39; escenario `primerdia`).
- Tocar la luna: «Todo lo de hoy» (D39; escenario `todo`).

### Decisiones abiertas

Entre paréntesis, lo que recomienda el estudio o lo que está programado.

**La base de la comunidad (9/11)**
- Los umbrales (3 personas con código, 5 sin código, 10 %, 3 reportes, cuentas de más de 24 h): se cambian en `moss.comunidad_reglas` sin OTA.
- Las marcas globales del súper (Coca-Cola, Oreo, Heinz) quedan como uruguayas, porque toda la lista de marcas es del mercado de acá: en otro país salen más abajo. Open Food Facts trae los países de cada producto; usarlos pide rearmar la lista de marcas. ¿Lo hago?

**Lo del 5/11 que no está en un estudio**
- **Energía alta con déficit:** quien baja de peso y llega a sus calorías durmiendo bien ve «Energía alta» (lo pediste así). En sentido estricto, la energía óptima es comer cerca de lo que gastás: ¿queda así? (spec/entreno.md 5.13).
- **La carnívora:** si con esa dieta la meta pasa sola a keto; qué ideas le da «Si voy muy bajo en algo»; con dos alergias se queda sin desayunos; los nombres de sus comidas.

**Suscripción**
- La línea de la noche corta como ejemplo de la pantalla de pago (programado: dejarla) (spec/decisiones.md D40).

**Metas y gasto** (spec/estudio/metas.md §3.2)
- D1, el gasto de arranque: sentado 1,45, de pie 1,6 y trabajo físico 1,75, con su rango de ±10 % (propuesto).
- D2, el control con una ganancia según la calidad de los datos (Kalman), con su rango (propuesto); D3, si no va D2, mínimos más altos.
- D4, el agua del glucógeno al empezar una dieta: el control arranca 7 días después y Progreso no dice «adelantado» las dos primeras semanas (propuesto; va con D12 de Peso).
- D5, los días anotados a medias: preguntar «¿Anotaste todo ese día?» (propuesto, como MacroFactor).
- D6, sin saber la grasa: la proteína y la grasa mínima con el peso de un IMC de 30 (propuesto).
- D9, de 16 a 17 años: el gasto de NASEM para 14 a 18 y, bajando, solo suave o mantener (propuesto).
- D10, el agua como hábito propio, con las otras bebidas y la meta de EFSA por sexo (propuesto).
- D11, un piso por la energía disponible con 5 h o más de entreno por semana (propuesto).
- D12, sodio y saturadas como referencia, sin rojo (propuesto).
- D13, keto con carbohidratos netos y renombrar la «baja en carbohidratos» del 25 % (propuesto).
- D14, contar solo una parte del entreno con más de unas 7 h por semana (convención).
- D15, seguir con NASEM y decirlo (recomendado); D16, la densidad según la composición (baja prioridad).
- A2, el tope del ritmo con una fecha: 0,75 % o 1 % por semana (programado: 1 %).
- D7 va con Cuidados D11; D8, con el piso del peso meta (Peso D4).

**Peso y plan** (spec/estudio/progreso.md §3.2)
- D1, cómo se ve el ritmo con su rango: se decide al aprobar «Progreso con su margen» (propuesto: margen al 80 %).
- D2, el rango de la grasa: ±4 puntos cruzado con la RFM, o pasar a la RFM (recomendado ±4).
- D3, la cintura como la señal del cambio, arriba de la grasa (propuesto).
- D4, el piso del peso meta: IMC 20, desde los 65 IMC 23, de 16 a 17 por edad (propuesto; hoy 18,5).
- D5, con obesidad, «viable» hasta 0,75 % o 1 % sin pasar 1 kg (propuesto).
- D6, pausas de mantenimiento en planes de más de 16 semanas, como opción (propuesto).
- D7, cuántas pesadas: a diario de fábrica para adultos que bajan; semanal para cuidados, menores o quien lo pida (propuesto).
- D8, el ciclo menstrual: de Salud (un permiso nuevo, va con una build) o una llave en Perfil.
- D9, el peso de Ascent sin hora: con la mitad del peso, o solo si cae cerca de lo esperado.
- D10, planes largos: una primera etapa del 10 % (propuesto).
- D11, un Kalman para el ritmo: no hace falta.

**Sueño** (spec/estudio/sueno.md §3)
- D1, la continuidad de la calidad (recomendado: el cero de lo despierto en 45 min y sumar 15 al reloj).
- D2, las noches estimadas sin confirmar: con medio peso en la deuda y el horario (recomendado).
- D3, el SRI, solo con reloj y como tendencia tuya (propuesto).
- D4, «Descubrir lo que necesitas» en vacaciones, con reloj (propuesto).
- D5, «Tardo en dormirme» de 45 min o más: no adelantar la cama y una línea para consultarlo (propuesto).
- D6, hasta 10 h elegibles de 18 a 25 años (propuesto).
- D7, lo de la noche con umbral propio (propuesto).
- D8, el fin de semana en horas y sin culpa (propuesto).
- D9, lo que sobra: 1 a 1 hasta 2 h, o al 50 % (convención).
- D10, qué más se calibra en la prueba en sombra (propuesto).

**Avisos** (spec/estudio/momentos.md §5; spec/avisos.md «Para decidir»)
- D1, el corte del café: 9 h para un café (recomendado, es lo de hoy), 8 o 6, y quizá «Me afecta el café».
- D2, las luces: 90 minutos, como hoy, o 3 h, como el consenso (cae en la cena).
- D3, entrenar tarde: un límite de 2 h con «mejor 4» en el porqué (recomendado).
- D4: ~~la última comida~~ decidido el 5/11: 2 h antes de la cama, 3 con reflujo.
- D5, la proteína de después solo cuando hay que apurarse (propuesto).
- D6, el máximo de avisos de fábrica: 6 o 4, y si Moss propone apagar el que nunca abrís.
- D7, avisos nuevos: la luz de la mañana, la ducha tibia, la línea del alcohol en Sueño, el despertar parecido, «Anota lo pendiente».
- Si «Lo que conviene» se prende solo al cargar tu entreno o tu hora de dormir.
- Las horas de comer de los días de entreno: aprenderlas aparte o a mano.

**Entrenar y el deporte** (spec/entreno.md 5.12 y §7)
- La víspera y el día del partido, y los 2 días antes de una carrera larga: si la meta pasa a «sin déficit».
- Con keto o baja en carbohidratos, si se callan las reglas 1 a 3.
- Si la tarjeta de la energía baja adapta el texto según el sexo.
- De dónde sale la carga semanal y lo que corriste: Salud o Ascent.
- Con «sin déficit», lo de comer alrededor del entreno: apagado del todo (propuesto).
- La hora de entrenar a mano en Perfil, por día de la semana.
- La sesión prevista: 3 de 4 semanas (propuesto) o 2 de 4.
- El viaje en la línea de la comida: desde que sales o desde que empiezas.

**Ascent** (spec/estudio/ascent.md §3.3; spec/ascent.md)
- D1, D3 a D6 (sin porcentaje, el rendimiento en una línea, las marcas sin probabilidad, el estancamiento por tendencia, la fatiga en días): se deciden al aprobar la galería.
- D2, «¿Cómo te sientes para entrenar?» de 0 a 10: dónde va (en la sección, en Ascent al abrir la sesión o junto a las caras de la mañana). Suma un toque.
- D8, la proteína extra el día de entreno: queda o pasa a una meta fija.
- Si Moss lee la racha de Ascent para el color de tu rango.
- Las letras: las de Ascent o las de Moss.
- «Lunes: Pecho, Hombros, Tríceps» o con el grupo de Ascent («Brazos»).
- El aviso de la recuperación: su umbral de 70 hay que rehacerlo sin el porcentaje.

**Cuidados, D44** (spec/decisiones.md D44; spec/estudio/cuidados.md §10). La galería va como recomienda el estudio:
- D1, lo marcado solo en el iPhone; a la cuenta, solo `sin_deficit` y `control_en_pausa`.
- D2, la lista: 13 condiciones y «Otra», en seis grupos.
- D3, el embarazo: el control en pausa, el extra desde la semana 14, la banda sin juicios, antes de los 18 metas a mano.
- D4, la lactancia: sin déficit 6 semanas, después suave con piso de 1.800, la cafeína hasta 200 mg.
- D5, diabetes tipo 2 con insulina o «no sé»: hasta el ritmo recomendado y sin keto.
- D6, diabetes tipo 1: suave como mucho.
- D7, el riñón: sin déficit, 0,8 g/kg y, con diálisis, metas a mano.
- D8, los cálculos: proteína hasta 1 g/kg y 2,5 L de agua.
- D9, un trastorno de la alimentación: números ocultos, sin peso meta ni pesarse.
- D10, el medicamento para bajar de peso: 1,2 g/kg y piso de 1.800 en hombres.
- D11, «Otra»: proteína hasta 1,2, sin agua ni keto (va con Metas D7).
- D12, leer el embarazo de Salud: más adelante.
- D13, consejos de la sal y las saturadas en «Para hoy».
- D14, la clasificación por edad: *Medical or Treatment Information* pasa a «Infrequent» y sigue 16+.
- D15, exportar los cuidados en el CSV, con un aviso.

**Comida y la IA de fotos** (spec/estudio/fotos.md §3; spec/nutricion.md)
- Aportar a Open Food Facts lo que lee el escáner de etiqueta (D13; suma un toque).
- Preguntar el aceite del aderezo de las ensaladas (suma un toque).
- El margen de las etiquetas en «Cómo lo estima» (propuesto: «hasta un 20 %»).
- El título en «En qué se basa»: «Por qué no calculamos tu comida con una foto» (recomendado).
- Si algún día se prende «Reconocer (aproximado)»: que diga solo qué ve, la prueba de 50 platos antes y el modelo lo elegís vos.

**Las viejas** (spec/decisiones.md «Pendientes»; galería 13). La 1.0 salió así: confirmá si siguen pendientes o cerralas.
- D3, constelaciones repetidas; D4, el lema y su origen; D5, cuándo crece el cielo; D6, los nombres de los logros; D16, las seis secciones; D17, buscar desde el «+»; D19, el sueño; D20, los macros que tiemblan; D21 y D23.
- Galería 13: la luna nueva, lo secundario en el día, la revisión de la etiqueta, las metas en Progreso, el cielo de la entrada, las diapositivas, las tipografías, la aurora y la orientación.
- Lo del 21 y 22/10 que nunca se aprobó formalmente (spec/plan.md, etapas 5 a 7).

## 2. Cuando Apple apruebe la build 6

Mientras tanto: está en *Waiting for Review* desde el 5/11, y en App Store Connect está todo completo
(spec/revision.md «i»). Si el 12/11 sigue igual, escribile a App Review desde Contact Us (el estado de la
revisión) en vez de sacarla: volver a mandarla la pone al final de la fila.

1. Avisame. Hasta entonces no sale ninguna OTA a `production`.
2. Antes de lanzar, si no lo hiciste: Supabase en plan Pro (copias diarias) y el acuerdo de tratamiento de datos (DPA), que la política ya nombra (spec/revision.md «g», 1.8). Confirmá.
3. Si el CLI de Supabase pide entrar (`npx supabase login`) o la contraseña de la base, la ponés vos en una pestaña de Terminal. Con eso, y con tu sí (el CLI de Supabase ahora lo pide para escribir en la base real), yo aplico la 0010, la 0011 y la 0012 (la base de la comunidad), antes de cualquier OTA. Con la 0012, en App Privacy «Customer Support» pasa a vinculado (los reportes de la comunidad van con la cuenta; las propuestas ya entran en «Other User Content»), y del sitio publicado se cambia solo el párrafo de la comunidad en la privacidad (está en `docs/`).
4. Yo comparo la huella y publico la OTA en `production` y en `preview`.
5. Tocás «Release This Version» en App Store Connect (la publicación quedó manual). Mejor después de la OTA.
6. Probás en tu iPhone, en la de la tienda y en la `telefono`: sin voseo, el día que cambia a las 4, que las noches suban, las marcas, los widgets del cielo y de la noche, y lo del estudio (el control, «Todavía no se sabe», la deuda «aprox.»).
7. La UE no espera nada: ningún país marca que falte el estado de comerciante (6/11).

## 3. Para la próxima build

- Aprobar la suscripción en la galería y elegir el día de salida (`PREMIUM_SALE`): las cuentas de antes quedan gratis (spec/suscripcion.md «Para prenderlo»).
- Lo de App Store Connect para cobrar tiene que estar antes: sin el Paid Apps Agreement no anda ni el sandbox (sección 4).
- Que un abogado mire los términos y la privacidad de la suscripción (Uruguay y la UE, el derecho a arrepentirse).
- Si aprobás leer de Salud la grasa o el ciclo (Peso D8), va en esta build.
- Entrar a Apple cuando la build `store` lo pida (la primera, sin `--non-interactive`, por la extensión del filtro de Concentración).
- La prueba de sandbox en tu iPhone: empezar la prueba y cancelarla, cancelar en Ajustes, dejarla vencer y restaurar (spec/suscripcion.md, paso 7).
- La captura de la pantalla de pago para la Review Information (paso 5).
- Probar lo nuevo de la 1.2 (arriba de todo). Los widgets Hoy, Anotar y Agua ya están en la build 8.
- Las capturas de la ficha: hoy van tus cinco, en español, en los tres idiomas, con los textos de arriba de vos
  («Construí», «Dormí», «Seguí», «Comé»), que en España y México se leen como pasado. En la versión siguiente:
  de tú en español y en inglés en `en-US` (con la 1.0 en revisión no se pueden tocar; spec/revision.md «i»).
- Si Ascent 1.2.0 ya está en la tienda, prender Ascent (sección 5).
- Mandarla a revisión con los dos productos (paso 6).

## 4. App Store Connect y Apple Developer

- **El estado de comerciante de la UE (DSA)**, en Business: hoy no traba (6/11: Ascent se vende en la UE y
  ningún país de Moss marca que falte). Si cobrás con la suscripción, lo más probable es que Apple te pida
  declararte comerciante, con tu dirección, teléfono y correo a la vista en la ficha de la UE.
- **El dispositivo médico regulado** (App Information › App Store Regulations & Permits): está declarado (sin eso
  no se puede mandar), pero la API no lo muestra. Mirá que diga «No» en la UE, el Reino Unido y EE. UU. Confirmá.
- **El Paid Apps Agreement**, **la cuenta donde cobrar** y **los formularios de impuestos**: hechos, *Active* el 21/11.
- **El Small Business Program**, antes de la primera venta: 15 % en vez de 30 %.
- **El grupo «Moss» y sus dos productos** (`uy.moss.suscripcion.anual` a 39,99 y `.mensual` a 9,99, Family Sharing apagado, la prueba de 7 días). Los cargás vos o me pedís que los cargue por la API.
- **Los precios locales** en *View all Subscription pricing*.
- **La cuenta de prueba**, en Users and Access › Sandbox.
- Más adelante: el código de oferta de 2 semanas para la publicidad, y pedir Family Controls (D26).

## 5. Ascent

- Terminar y mandar Ascent 1.2.0 desde `moss-vinculo` (en la sesión de Ascent); después, juntarla en `main`.
- Aprobar en la galería de Ascent «Vincular con Moss» bien a la vista (hoy dice «Pronto»).
- Lo que Ascent recibe de Moss (sueño, comida, peso, objetivo) en su política, su App Privacy y sus notas.
- Su cuestionario de edad nuevo, si no lo contestó. Confirmá.
- Prender Ascent en Moss (`CON_ASCENT`) recién con Ascent 1.2.0 en la tienda, mejor en una actualización de la tienda, con la cuenta de demostración, el video y las notas (spec/revision.md «f»).
- Para esa revisión: re-sembrar la cuenta de demostración, probar vincular de las dos formas y grabar el video.
- Junto con prender Ascent (o la suscripción): publicar el sitio desde `docs/`, que trae las dos. Lo publicado el 6/11/2026 es el de la 1.0 y no las nombra (CLAUDE.md, «Sitio»).
- En el panel de Supabase: las claves nuevas antes de fin de 2026, el SMTP propio y el correo de contraseña de las dos apps. Confirmá.
- Los datos nuevos que Ascent le pasaría a Moss: la reserva o «al fallo», «Lo intenté y no salió» y la semana de puesta a punto.
- Sign in with Apple en Ascent, en pausa hasta elegir cómo saber de qué app es cada cuenta.

## 6. En el iPhone

- Las hojas que bajan arrastrando y el teclado, con la build `dev` (`npx expo start`): abrir el «+», la hoja de registrar o la ventana de un alimento y arrastrar para abajo desde arriba; escribir en un campo de número y ver que el teclado no lo tape.
- Los detalles del 6/11 (spec/detalles.md, «Lo que hay que probar en un iPhone»): escribir el peso o una medida y bajar el teclado deslizando (la hoja tiene que quedar), «Siguiente» y «Listo» arriba del teclado de números, mantener apretado un «−/+», tocar otra vez la pestaña y tocar la hora, un aviso tocado con una hoja de Perfil abierta, y VoiceOver, Reducir movimiento y el texto más grande.
- Lo aprobado el 9/11 (mismo lugar): en Comida, mantener apretado un alimento o una comida (copiar, mover, borrar) y deslizar para borrar, sin que se pelee con el scroll ni con el paso de sección; restar un vaso manteniendo apretado el agua; bajar una hoja con algo escrito (pregunta antes); la hoja para ayer y mañana; «Atrás» en el cuestionario; tirar para abajo en Sueño; los interruptores de Perfil.
- TestFlight: aceptar la invitación de agustinconde@icloud.com. Confirmá.
- El atajo «Moss: cargador»: armarlo en la build `telefono` y pasarme el enlace de iCloud (spec/sueno-sin-esfuerzo.md).
- Da Rings: ver si escribe el sueño en Salud (spec/aparatos.md).
- Las automatizaciones y el despertador, con Moss cerrada. Confirmá.
- Los widgets que van por OTA: los bordes, StandBy, el tintado y el transparente, el «hecho» y el «Sí».
- El sueño sin reloj: el permiso de Movimiento y la prueba contra un reloj o tu anillo. Confirmá.
- Si podés, en un iPad: la entrada con Apple, el cielo, el escáner y Salud.
- Medir el rendimiento: los cuadros por segundo del cielo y los toques de cada registro. Confirmá.
- La fluidez nueva (spec/fluidez.md), en un iPhone viejo con la build `telefono`: el cielo en baja, las hojas al abrir, cerrar y arrastrar, deslizar entre secciones y el «+» con el teclado en el peso.
- El escáner de etiquetas con 50 etiquetas uruguayas, y la voz con frases de 3 a 5 personas. Confirmá.

## 7. Otros pendientes chicos

- Revisar las cantidades de los 14 platos uruguayos (sobre todo la pascualina, la buseca y el postre chajá).
- El queso crema: el de EE. UU. o el europeo, y los otros 18 «para revisar» (spec/fuentes.md).
- El contacto del User-Agent de Open Food Facts: la dirección del sitio o tu correo.
- Los mails a los súper: GS1 Uruguay, El Dorado, Ta-Ta, GDU y Tienda Inglesa (spec/nutricion.md «El stock de los súper»).
- Con tu cuenta de Open Food Facts: la leche descremada Conaprole y la Oreo 354 g.
- Las conexiones directas: Oura y WHOOP por escrito, Garmin y registrar la app en Polar (spec/aparatos.md).
- Lo legal fuera de Apple: la URCDP, un representante en la UE y «My Health My Data» de Washington. Confirmá.
- Dos opciones abiertas: que el plan de comidas también persiga carbohidratos y grasas, y que «ocultar los números» también oculte el peso.
- Lo que quedó de la revisión de bugs del 3/11: U30, U11(b), los restos de la base de marcas y «anoche» con el corte en 5 o 6. Confirmá.
