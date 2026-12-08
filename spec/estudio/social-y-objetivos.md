# Social y objetivos (estudio para decidir, 8/12/2026)

Lo pediste así: «en hábitos podríamos agregar un social… la habilidad de hacer hábitos con alguien y hacer algo con
alguien sube la probabilidad de que termines haciendo todo eso… Capaz también podemos meter no solo hábitos, sino
objetivos. Mi objetivo es para este día poder hacer esto. Y eso lo metemos en las constelaciones… hay que verlas bien
para ver si meterlas». Es un estudio, no código: nada de esto está en la app ni en la galería.

## La respuesta corta

- **Objetivos, sí, y primero:** la evidencia más fuerte (un plan «cuándo, qué»: d = 0,65 en 94 estudios; 0,51 para comer
  más sano), sin servidor ni privacidad nueva. Uno por día, de lo que hacés y no de lo que pesás, como una luz aparte
  junto a la constelación de hoy, sin cambiarla.
- **Social, sí, chico y de a pocos:** con alguien se sostiene más (con amigos, 95 % terminó contra 76 %) y apoyar sirve
  casi tanto como competir. Ver el cielo del otro y mandarle un destello, nada más.
- **Lo que no:** el ranking (también el «por constancia» de la spec), «tengo más hábitos que vos», las rachas compartidas,
  el chat y mostrar comida, peso o cuerpo: en Moss los hábitos los marca uno, comparar cuerpo y comida hace daño y quien
  queda abajo se siente peor sin moverse más. Primero O1 (chico), después S1 (compartir tu cielo como imagen, chico) y,
  si querés, S2 (un compañero, grande). Moss es de pago: lo social sirve más para quedarse que para traer gente.

## Lo que ya hay en Moss

- **La spec** ([`especificacion.md`](../especificacion.md), «Social»): «una parte chica»: ver el cielo de un amigo, un
  ranking por porcentaje de constancia, sus hábitos si los muestra y un destello cuando completa el día. Está en
  «Después», y [`ascent.md`](../ascent.md) (punto 7) dice que antes hay que decidir si los amigos salen de Ascent o de
  una lista propia de Moss. Ascent sí tiene lo social: amigos (`public.friendships`), un ranking de fuerza y rachas.
- **La mecánica** dice «nunca castiga», sin rachas ni vidas ni multiplicadores; «Tu mes» (`src/dominio/estadisticas.ts`)
  es «sin rachas: todo suma, y faltar un día no le resta nada a nada».
- **Lo pendiente** (`src/dominio/pendientes.ts`): hasta 6 cosas para mañana, de hasta 60 letras, que vuelven a la mañana
  en un aviso y en Inicio. Queda en el teléfono. Es casi un «objetivo del día» ya hecho.
- **Un trastorno de la alimentación** (`cuidados.ts`, caso `tca`, D9): números ocultos, sin pesarse, sin peso meta y
  pasarse se ve como cumplido. Moss ya asume que contar puede hacer daño.
- **La revisión** ([`revision.md`](../revision.md)): hoy Moss contesta «No» a contenido de usuarios, redes sociales y
  mensajes, y «None» a concursos porque «no hay competencia entre personas». Los avisos son locales: no hay push.
- **El vínculo con código** (`supabase/moss/0014_codigo_de_vinculo.sql`) ya resuelve unir dos cuentas por un código:
  sirve de molde para invitar a alguien.

## 1. Social

### Lo que dice la evidencia

| Lo que se cree | Veredicto | La evidencia |
|---|---|---|
| Hacerlo con alguien ayuda a sostenerlo | **Se sostiene** | Wing y Jeffery 1999 (ensayo, 166 personas, bajar de peso): con amigos y apoyo, 95 % terminó contra 76 % solos, y 66 % mantuvo lo bajado contra 24 % [1]. Carr 2019 (metaanálisis, 59 estudios): de a dos se mueve más que solo, g = 0,20, más con metas compartidas y entre amigos [2] |
| Un juego con lo social sube lo que se hace | **Se sostiene, chico y se gasta** | STEP UP (Patel 2019, 602 adultos con sobrepeso, 24 semanas): contra el control, competir +920 pasos por día, apoyo +689, colaborar +637; 12 semanas después del juego, solo la competencia seguía (+569) [3]. Mazeas 2022 (16 ensayos): g = 0,42 durante, 0,15 a las ~14 semanas [4] |
| Lo que más sirve es competir | **A medias** | En STEP UP, sí, pero en pasos medidos por un aparato, con 71 % de hombres [3]. Un ranking no cambia la motivación y quien queda abajo se evalúa peor (Harsora 2026, 1.510 personas) [5]; uno de cada cinco quedó con poca motivación al ver su lugar [6] |
| «Demostrar que tengo más hábitos que otro» / el ranking por constancia | **Cae, para Moss** | Los hábitos de Moss los marca uno: un ranking premia marcar sin hacer o tener menos hábitos (es razonamiento, no un estudio). Compararse con otros va con estar peor con el propio cuerpo, más en mujeres (Myers y Crowther 2009, 156 estudios) [7]. Contar calorías va con más preocupación por la comida (Simpson y Mazzeo 2017) [8], y de 105 personas con un trastorno alimentario que usaban MyFitnessPal, 73 % dijo que la app empeoraba su trastorno (Levinson 2017) [9] |
| Mostrarle tu avance a otro ayuda | **Se sostiene, con un cuidado** | Anotar el avance ayuda (d = 0,40) y más si se cuenta en público (Harkin 2016, 138 estudios) [10]; las metas públicas o de grupo funcionan mejor (Epton 2017) [11]. Pero contar *quién querés ser* y que otros lo noten puede dar la sensación de ya haberlo logrado y bajar el esfuerzo (Gollwitzer 2009) [12] |
| Las rachas compartidas enganchan | **Cae, para Moss** | Duolingo dice que con una racha compartida se completa 22 % más la lección del día [13] (dato de la empresa, no un ensayo). Cortar una racha baja las ganas de seguir, más si uno se culpa (Silverman y Barasch 2023) [14], y Moss no tiene rachas a propósito |
| Que el otro pague si fallas (Habitica) | **Cae** | En Habitica, los diarios sin hacer de uno le pegan a todo el grupo [15]. Choca con «nunca castiga» |
| «El 95 % lo logra con un compañero» | **Sin fuente** | No aparece en ningún estudio. Lo más parecido que existe es otra cosa: el 95 % que *terminó el tratamiento* en Wing y Jeffery [1] |

Una comunidad dentro de una app para bajar de peso trae gente que quiere estar por debajo de su peso: 6,8 % de 18.601
personas en un estudio de una de esas comunidades (Eikey 2017) [16]. Un muro o un chat en Moss lo heredaría.

### Cómo lo hacen otras

- **Apple Fitness:** compartir la actividad (calorías, minutos de ejercicio, pasos y entrenamientos, cifrado de punta a
  punta si los dos tienen iOS 18) y competencias de 7 días por los anillos, hasta 600 puntos por día; se puede ocultar
  la tuya o sacar a alguien [17][18]. Moss no le ganaría en eso.
- **Strava:** cada actividad es para todos, para quien te sigue o solo para ti [19].
- **Duolingo:** rachas con hasta 5 amigos que se siguen entre ellos, con un empujón al que no hizo la lección [13], y
  ligas semanales con desconocidos de hábitos parecidos [20].
- **Habitica:** grupos y misiones con castigo compartido [15]. **Finch:** a los amigos se les mandan abrazos, choques
  de manos o «buenas vibras» que se eligen de una lista [29]. **Streaks:** compartir un hábito con un amigo o un
  familiar que también la usa, para que te aliente [21].
- **MacroFactor:** nada social adentro; su comunidad está en Facebook y Reddit [22]. **MyFitnessPal:** amigos que
  intercambian el diario de comida, fotos, metas y logros [23]: justo lo que Moss no debería mostrar.

La lección: las de hábitos que cuidan a la persona (Finch, Streaks) hacen lo social de a pocos, con apoyo y sin texto
libre; la app de comida más parecida a Moss no lo tiene.

### Lo que nunca ve otra persona

Nada de la comida (lo que comiste, calorías, macros, fotos), nada del peso, las medidas, la grasa ni el plan, nada de
los cuidados ni del sueño ni de la energía, y nada de Ascent. Tampoco los nombres de los hábitos si la persona no los
elige uno por uno: un hábito puede decir «tomar la medicación». Lo único que sale es su cielo: qué constelación es,
cuántas de sus estrellas encendió y si el día se completó.

### Tres formas, de la más chica a la más grande

**S1 · Compartir tu cielo** (chico). Tu constelación de hoy o tu universo como imagen, con la hoja de compartir del
iPhone, como las recetas (D12). Sin cuenta del otro, sin servidor y sin números. No es un compañero: no hay evidencia de
que una imagen ayude a sostener nada, pero es lo único que trae gente sin pagar publicidad.
- Toca: un botón en Hábitos, una foto del lienzo de Skia, los textos en `es.json` y `en.json`.
- No cambia la etiqueta de privacidad ni las respuestas de edad.

**S2 · Un compañero** (grande). De a dos (o hasta 5), por invitación con un código o un enlace. Cada uno ve en chico el
cielo de hoy del otro (su constelación y cuántas estrellas encendió) y le puede mandar un destello, una reacción fija
sin texto, que se ve al abrir Moss. Si uno falta, al otro no le pasa nada.
- Supabase: `moss.companeros` (los dos, desde, hasta, la hora del cambio y `recibido`) y `moss.destellos`, con su
  trigger, RLS, su regla en `mezclar.ts`, sus filas en `remoto.ts` y su comprobación en `verificar-supabase.mjs`; una
  función `moss.cielo_del_companero()` que lee `moss.dias` y `moss.periodos` solo si el par existe, como las de Ascent.
- Borrar la cuenta (`moss-borrar-cuenta`) corta el par; exportar lo incluye; Perfil suma «Compañeros» con invitar y
  «Dejar de compartir», que también bloquea.
- Marcar sigue siendo instantáneo: lo del otro llega con la sincronización de siempre, fuera del toque.
- App Store: una lista de amigos es «Contacts» en la etiqueta (Apple lo define como «social graph») [24]; la política
  y los términos de `docs/` cambian. Sin texto libre ni imágenes entre personas, las respuestas de contenido de
  usuarios y mensajes pueden seguir en «No»; igual conviene cumplir la guía 1.2 (reportar, bloquear y un contacto
  publicado) [25]. Invitar va con la hoja de compartir, nunca leyendo los contactos del teléfono [25].
- Un destello al momento pediría push (APNs y una función en el servidor): Moss hoy solo tiene avisos locales.

**S3 · Un objetivo juntos** (grande, sobre S2 y O2). El par elige un objetivo de la semana de lo que hacen («caminar 4
días»), y lo que cumple cada uno suma a una sola luz que ven los dos. Suma, no compara. Las metas de grupo y
compartidas rinden más [2][11], aunque en STEP UP colaborar no duró después del juego [3].
- Toca: lo de S2, lo de O2 y una tabla más, `moss.objetivos_compartidos`.

### Lo que decidís vos (social)

1. ¿Sacamos de la spec el ranking por constancia? (recomendado: sí)
2. ¿Hacemos S1, compartir tu cielo como imagen? (recomendado: sí, después de O1)
3. ¿S2 va a la lista, o lo social queda en «Después» hasta ver O1 y S1 en uso?
4. Si va S2: ¿de a dos, o grupos de hasta 5?
5. ¿El otro ve solo tus luces (recomendado) o también los nombres de los hábitos que elijas uno por uno?
6. ¿Los compañeros salen de Moss, con su código (recomendado: anda sin Ascent), o de los amigos de Ascent con `CON_ASCENT`?
7. ¿El destello se ve al abrir Moss (recomendado) o llega como aviso al momento, con push?
8. Con un trastorno de la alimentación marcado, ¿lo social se ofrece igual, o se ofrece sin los hábitos de comida en
   lo que ve el otro?
9. ¿La invitación lleva un código de oferta de Apple para que el otro pruebe gratis?

## 2. Objetivos

### Lo que dice la evidencia

| Lo que se cree | Veredicto | La evidencia |
|---|---|---|
| Un plan «cuándo, qué» ayuda a cumplir | **Se sostiene** | Gollwitzer y Sheeran 2006 (94 pruebas, más de 8.000 personas): d = 0,65 sobre solo querer hacerlo [26]. Con la comida, Adriaanse 2011 (23 estudios): d = 0,51 para comer más sano y 0,29 para comer menos de lo que no conviene [27] |
| Ponerse una meta ayuda | **Se sostiene** | Epton 2017: d = 0,34, más si es difícil, pública o de grupo [11] |
| Mejor metas de lo que hacés que del resultado | **Se sostiene** | Anotar lo que hacés cambia lo que hacés, no el resultado; anotar el resultado, al revés (Harkin 2016) [10]. El peso de un día no se elige: Moss ya usa la tendencia |
| Faltar un día lo arruina | **Cae** | Un día salteado casi no cambió el hábito; muchos sí (Lally 2010: 66 días de promedio, de 18 a 254) [28] |
| Uno solo por día | **Es una convención** | No hay ensayo que compare uno contra tres. Uno es lo que encaja con «cada toque cuenta» y con la luz aparte |

Lo que nunca es un objetivo que Moss proponga: kilos, calorías, «no comer» o «comer menos de». Con un trastorno de la
alimentación, Moss no propone objetivos de comida; lo que la persona escribe es suyo y Moss no lo juzga.

### Cómo entra en el cielo sin romper nada

La cantidad de hábitos de cada día define su constelación (`asignar()` en `constelaciones.ts`), y las siete forman tu
universo. Si el objetivo fuera una estrella más, la constelación de ese día cambiaría cada vez que hay o no objetivo, y
quedarían guardadas constelaciones de un solo día. Las opciones:

- **A · Una luz aparte, junto a la constelación de hoy** (recomendada): una estrella cálida fuera de las líneas, que se
  enciende al marcar el objetivo. Sin nombre ni historia: el texto se ve solo al tocarla. Si no se hizo, queda tenue y
  al otro día ya no está; no cuenta como «fallado» en ningún lado. El día completo sigue siendo de los hábitos.
- **B · Una estrella más de la constelación:** lo que dijiste («lo metemos en las constelaciones»), con el costo de
  arriba.
- **C · Un planeta:** es real y pasa entre las constelaciones, pero los planetas ya son de Ascent (su rango y su borde),
  y se confundiría.

### Tres formas, de la más chica a la más grande

**O1 · El de hoy, entre tus pendientes** (chico a mediano). En «Lo que hay que hacer hoy», tocar uno lo hace «el de
hoy»: sube primero y aparece en el cielo como la luz A. Marcarlo hecho la enciende. Queda en el teléfono, como lo
pendiente.
- Toca: `pendientes.ts` (un campo más y su test), `Pendientes.tsx` de Sueño y de Inicio, `src/cielo/` (`dia.ts`,
  `luces.ts` y `escena.ts`, para una luz más) y los textos. Lo mediano es el cielo.

**O2 · Tu objetivo de hoy, con su «cuándo»** (mediano). Desde el «+» o desde Hábitos: «Hoy quiero…» y «¿Cuándo?», el
plan «cuándo, qué». Moss puede proponer, sin mandar, lo que ya sabe de la persona: la proteína en el desayuno, caminar
después de comer o acostarse a su hora. Un aviso a la hora del «cuándo», si entra en el máximo del día.
- Toca: `src/dominio/objetivos.ts` con sus tests, el almacén (en el teléfono), `HojaMas.tsx`, `src/recordatorios/` y
  `avisos.ts`, el cielo de O1, `paraHoy.ts` y `loQueConviene.ts` para las propuestas, y los textos.
- Suma un toque solo a quien lo usa: nada cambia en el camino de anotar comida.

**O3 · Objetivos de más de un día** (grande). «Correr 5 km en marzo» partido en días. Se pisa con el plan de Progreso
y las metas de fuerza (`planDeLaMeta.ts`); no lo haría.

### Lo que decidís vos (objetivos)

1. ¿Arrancamos por O1? (recomendado: sí)
2. ¿El objetivo va como luz aparte (A, recomendado), como estrella de la constelación (B) o como planeta (C)?
3. ¿Encenderlo suma luz al cielo, como un hábito, o solo brilla esa luz? (recomendado: solo brilla)
4. ¿Uno por día (recomendado) o hasta tres?
5. ¿Moss propone objetivos (O2) o solo los escribe la persona?
6. ¿Queda solo en el teléfono, como lo pendiente (recomendado), o sincroniza con la cuenta?

## 3. Lo práctico

- **La privacidad.** Hoy todo es tuyo: local primero y tu cuenta en el esquema `moss`. O1, O2 y S1 no cambian eso. S2
  es lo primero de Moss que pone datos de una persona en el teléfono de otra: el consentimiento tiene que ser de los
  dos, por invitación aceptada, y dejar de compartir tiene que borrar lo que el otro veía.
- **Apple.** La guía 1.2 pide, si hay contenido entre usuarios, filtrar, reportar con respuesta a tiempo, bloquear y
  un contacto publicado [25]. Lo que viene de Salud se trata como con Ascent: un uso nuevo, con permiso explícito
  ([`revision.md`](../revision.md), 5.1.2 y 5.1.3); por prudencia, del hábito de pasos sale la estrella encendida, no
  los pasos.
- **El precio.** Con USD 9,99 por mes o 39,99 por año y Family Sharing apagado ([`suscripcion.md`](../suscripcion.md)),
  invitar a alguien es pedirle que pague. No hay ensayo que diga que lo social trae suscriptores; el dato de Duolingo
  es de uso, en una app gratis [13]. Lo que sí está medido es que con otro más gente termina [1]: sirve para quedarse,
  no para llegar. Para llegar, S1 y, si querés, un código de oferta con la invitación (uno por persona).
- **Moss es Moss.** S2 con su propio código anda sin Ascent y sin `CON_ASCENT`; usar los amigos de Ascent ataría lo
  social al vínculo, que hoy está apagado.

## Fuentes

Lo leído es el resumen salvo donde se dice otra cosa; donde no se pudo abrir el resumen, se dice de dónde sale el dato.

1. Wing RR, Jeffery RW. 1999. *Benefits of recruiting participants with friends and increasing social support for
   weight loss and maintenance.* J Consult Clin Psychol 67(1):132-8. https://doi.org/10.1037/0022-006X.67.1.132
   (resumen; quién venía con amigos lo eligió cada uno, no fue al azar).
2. Carr RM y otros. 2019. *Dyadic interventions to promote physical activity and reduce sedentary behaviour:
   systematic review and meta-analysis.* Health Psychol Rev 13(1):91-109. https://doi.org/10.1080/17437199.2018.1532312
3. Patel MS y otros. 2019. *Effectiveness of behaviorally designed gamification interventions with social incentives
   for increasing physical activity among overweight and obese adults across the United States: the STEP UP randomized
   clinical trial.* JAMA Intern Med 179(12):1624-32. https://doi.org/10.1001/jamainternmed.2019.3505
4. Mazeas A y otros. 2022. *Evaluating the effectiveness of gamification on physical activity: systematic review and
   meta-analysis of randomized controlled trials.* J Med Internet Res 24(1):e26779. https://doi.org/10.2196/26779
5. Harsora R y otros (con Arigo D). 2026. *Leaderboards and their effects on motivation across rankings.* J Med
   Internet Res 28:e85823. https://doi.org/10.2196/85823
6. Edenne N y otros (con Arigo D). 2026. *Perceptions of physical activity leaderboards: a mixed methods analysis
   across two studies.* Digital Health 12. https://doi.org/10.1177/20552076261490728
7. Myers TA, Crowther JH. 2009. *Social comparison as a predictor of body dissatisfaction: a meta-analytic review.*
   J Abnorm Psychol 118(4):683-98. https://doi.org/10.1037/a0016763
8. Simpson CC, Mazzeo SE. 2017. *Calorie counting and fitness tracking technology: associations with eating disorder
   symptomatology.* Eat Behav 26:89-92. https://doi.org/10.1016/j.eatbeh.2017.02.002
9. Levinson CA, Fewell L, Brosof LC. 2017. *My Fitness Pal calorie tracker usage in the eating disorders.* Eat Behav
   27:14-16. https://doi.org/10.1016/j.eatbeh.2017.08.003
10. Harkin B y otros. 2016. *Does monitoring goal progress promote goal attainment? A meta-analysis of the experimental
    evidence.* Psychol Bull 142(2):198-229. https://eprints.whiterose.ac.uk/91437/ (resumen y nota de prensa de la APA).
11. Epton T, Currie S, Armitage CJ. 2017. *Unique effects of setting goals on behavior change: systematic review and
    meta-analysis.* J Consult Clin Psychol 85(12):1182-98. https://doi.org/10.1037/ccp0000260
12. Gollwitzer PM, Sheeran P, Michalski V, Seifert AE. 2009. *When intentions go public: does social reality widen
    the intention-behavior gap?* Psychol Sci 20(5):612-8. https://doi.org/10.1111/j.1467-9280.2009.02336.x
13. Duolingo. 2024. *Friend Streaks* (entrada del blog, entera). https://blog.duolingo.com/friend-streak/
14. Silverman J, Barasch A. 2023. *On or off track: how (broken) streaks affect consumer decisions.* J Consum Res
    49(6):1095-117. https://doi.org/10.1093/jcr/ucac029 (resumen y notas de las universidades).
15. Habitica. Preguntas frecuentes, «Can I pause my Dailies…» (el texto oficial, en su servidor de traducciones).
    https://translate.habitica.com/api/components/habitica/faq/monolingual_base/?format=api
16. Eikey EV y otros. 2017. *Desire to be underweight: exploratory study on a weight loss app community and user
    perceptions of the impact on disordered eating behaviors.* JMIR Mhealth Uhealth 5(10):e150.
    https://doi.org/10.2196/mhealth.6683
17. Apple. *Activity Sharing & Privacy* (entera). https://www.apple.com/legal/privacy/data/en/activity-sharing/
18. Apple. *Share your activity from Apple Watch* (guía de uso, entera). https://support.apple.com/guide/watch/apd68a69f5c7
19. Strava. *Activity privacy controls* (ayuda, entera). https://support.strava.com/hc/en-us/articles/216919377
20. Duolingo. *Duolingo leagues and leaderboards* (blog, entera). https://blog.duolingo.com/duolingo-leagues-leaderboards/
21. Streaks, en la App Store (descripción). https://apps.apple.com/us/app/streaks/id963034692
22. MacroFactor. *Join our communities* (ayuda, entera). https://help.macrofactorapp.com/en/articles/107-join-our-communities
23. MyFitnessPal. *Privacy Policy*, versión del 18/3/2025 (el párrafo de «Friends»). https://www.myfitnesspal.com/privacy-policy
24. Apple. *App privacy details on the App Store* (entera). https://developer.apple.com/app-store/app-privacy-details/
25. Apple. *App Review Guidelines*: 1.2, 5.1.1(iii), 5.1.2(v) y 5.1.3 (entera).
    https://developer.apple.com/app-store/review/guidelines/
26. Gollwitzer PM, Sheeran P. 2006. *Implementation intentions and goal achievement: a meta-analysis of effects and
    processes.* Adv Exp Soc Psychol 38:69-119. https://doi.org/10.1016/S0065-2601(06)38002-1 (la ficha del repositorio
    de Konstanz: https://kops.uni-konstanz.de/entities/publication/2e749bfb-8533-437c-8203-7e788c910c5f).
27. Adriaanse MA y otros. 2011. *Do implementation intentions help to eat a healthy diet? A systematic review and
    meta-analysis of the empirical evidence.* Appetite 56(1):183-93. https://doi.org/10.1016/j.appet.2010.10.012
28. Lally P, van Jaarsveld CHM, Potts HWW, Wardle J. 2010. *How are habits formed: modelling habit formation in the real
    world.* Eur J Soc Psychol 40(6):998-1009. https://doi.org/10.1002/ejsp.674 (no se pudo abrir: los números salen de
    la reseña de la British Psychological Society, https://bps.org.uk/research-digest/how-form-habit).
29. Finch. *Sending Good Vibes* (centro de ayuda). https://help.finchcare.com/hc/en-us/articles/37780369483533
    (no se pudo abrir: lo citado sale del fragmento de la página que mostró la búsqueda).
