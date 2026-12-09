// Prueba las migraciones de Moss (supabase/moss/*.sql) en un Postgres local, sin tocar Supabase:
// PGlite es Postgres de verdad compilado a WebAssembly. Se arma lo mínimo de Supabase que usan
// (los roles, auth.users y auth.uid()) y se comprueba:
// - que solo tocan el esquema `moss` (el resto del proyecto es de Ascent): de `public` solo leen,
//   adentro de funciones security definer, sin escribir ni llamar funciones de Ascent;
// - que cada usuario ve y toca solo lo suyo (RLS), y que anon no ve nada;
// - que en un conflicto gana el cambio más nuevo y que la hora de llegada la pone la base;
// - que la semilla es la primera que llega, que los períodos se reemplazan enteros y que
//   «borrar mis datos» no toca a nadie más;
// - que lo comido (0002_comida.sql) sigue las mismas reglas, y que un borrado llega como una marca;
// - que las medidas del cuerpo y la estrategia del perfil (0003_progreso.sql) también;
// - que lo comido guarda si fue a ojo y que el catálogo lo lee cualquier usuario y no lo escribe
//   nadie desde la app (0004_medir.sql);
// - que las noches propias (la cara de la mañana y la hora sin reloj) siguen las mismas reglas
//   (0005_noches.sql), y que la ventana tranquila va solo con lo estimado, también cuando la build 6
//   sube una noche sin ella (0010_noches_quieto.sql y 0011_noches_quieto_build6.sql); y los despertares,
//   igual, sin que la versión que no los conoce los borre (0023_noches_despertares.sql);
// - que lo comido y el catálogo guardan los micronutrientes, y que las búsquedas sin resultado y
//   los reportes de errores se anotan sin usuario y no se leen desde la app (0006_alimentos.sql);
// - que lo armado por el plan guarda su opción y cómo comes va en el perfil (0007_plan.sql);
// - que tu nombre va en la fila del perfil con su propia hora: llega antes que el perfil sin
//   trabarlo, gana el más nuevo y «borrar mis datos» lo borra (0009_perfil.sql);
// - que borrar la cuenta de Moss (moss.borrar_cuenta, solo con la clave de servicio) y «borrar mis
//   datos» borran en cada tabla de Moss con usuario, y que borrar el usuario de Auth borra todo en
//   cascada;
// - que «borrar mis datos» deja su marca, que lee solo su dueño (0018_borrados.sql), y que con ella el
//   otro teléfono de la cuenta olvida lo suyo sin volver a subirlo;
// - que el teléfono baja el catálogo del servidor;
// - y la app de verdad (src/almacen) sincronizando varios teléfonos contra esta base, uno de
//   ellos con el repositorio SQLite del iPhone;
// - el vínculo con Ascent (0008_vinculo.sql), contra tablas de Ascent de mentira con las columnas
//   que lee: quién lo ve y quién lo escribe, vincular y volver a vincular, desvincular, que lo de
//   Ascent llega como lo cuenta Ascent y nunca lo de un tercero, el peso de las dos apps, la rutina y
//   los ajustes de Ascent (0013_ascent_rutina.sql), vincular desde Moss con un código de un uso
//   (0014_codigo_de_vinculo.sql), lo de Moss que lee Ascent (0015_moss_para_ascent.sql), las metas de fuerza y el RIR (0016_metas_de_fuerza.sql), cuánto bajas y tu experiencia (0017_baja_y_experiencia.sql), y la app (src/lib/ascentRemoto.ts) vinculando por la función
//   moss-vincular de verdad y pidiendo el código;
// - y las dos cuentas (D29), con moss-vincular y moss-borrar-cuenta de verdad: vincular con el mismo
//   correo y con correos distintos, borrar en Moss (solo de Moss, o la misma cuenta que Ascent),
//   borrar en Ascent (dos usuarios, o el mismo) y desvincular;
// - y la comida de la comunidad (0012_comunidad.sql): que nadie lee ni escribe las propuestas, los
//   reportes ni los umbrales desde la app; cuántas personas publican, con y sin código, con la mediana
//   y sin el raro; lo que se rechaza; el tope por día; las cuentas nuevas; ocultar con reportes y
//   volver a publicar; cambiar un umbral; y borrar los datos o la cuenta sin tocar lo publicado.
// Uso: npm run supabase:verificar   → sale con código 1 si algo falla.

import { readdirSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const carpeta = join(raiz, 'supabase/moss');
const migraciones = readdirSync(carpeta).filter((a) => a.endsWith('.sql')).sort();

let fallas = 0;
const bien = (texto) => console.log(`✓ ${texto}`);
const mal = (texto) => { fallas++; console.log(`✗ ${texto}`); };
const comprobar = (condicion, texto) => (condicion ? bien(texto) : mal(texto));

// ------------------------------------------------------------ 1. Solo el esquema moss
// Las migraciones crean y tocan solo cosas de `moss`. De Ascent (`public`) solo se lee, y solo adentro
// de una función security definer de Moss que revisa el vínculo (0008_vinculo.sql): nunca se escribe
// ni se llama una función de Ascent (spec/ascent.md, «Lo que hay que cuidar»).
const sinComentarios = (sql) => sql.replace(/--[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\$\$[\s\S]*?\$\$/g, (cuerpo) => cuerpo.replace(/'[^']*'/g, "''"));
const OTROS_ESQUEMAS = ['public', 'auth', 'storage', 'extensions', 'graphql', 'graphql_public', 'realtime', 'vault', 'net', 'cron', 'pgsodium', 'supabase_functions', 'supabase_migrations', 'pg_catalog', 'information_schema'];
/** Los cuerpos de las funciones security definer, con dónde empiezan y terminan en el texto. */
function cuerposDefiner(sql) {
  return [...sql.matchAll(/\bcreate\s+(?:or\s+replace\s+)?function\s+([\w.]+)([\s\S]*?)\bas\s+(\$\w*\$)([\s\S]*?)\3([^;]*)/gi)]
    .filter((m) => /\bsecurity\s+definer\b/i.test(m[2] + m[5]))
    .map((m) => {
      const desde = m.index + m[0].indexOf(m[3]) + m[3].length;
      return { nombre: m[1], cabeza: m[2] + m[5], cuerpo: m[4], desde, hasta: desde + m[4].length };
    });
}
/** Lo que un `x.y` puede tener adelante sin ser un esquema: alias de tablas y consultas, y la función que nombra sus parámetros. */
function nombresLocales(sql) {
  const nombres = new Set();
  const sumar = (patron) => { for (const m of sql.matchAll(patron)) nombres.add(m[1].toLowerCase()); };
  sumar(/\b(?:from|join)\s+(?:only\s+)?[a-z_][\w.]*\s+(?:as\s+)?([a-z_]\w*)/gi);
  sumar(/\b([a-z_]\w*)\s+as\s+(?:not\s+)?(?:materialized\s+)?\(/gi);
  sumar(/\)\s+(?:with\s+ordinality\s+)?(?:as\s+)?([a-z_]\w*)/gi);
  sumar(/\bfunction\s+[a-z_]\w*\.([a-z_]\w*)\s*\(/gi);
  // El alias de la tabla de un upsert: «insert into moss.x as r».
  sumar(/\binto\s+[a-z_][\w.]*\s+as\s+([a-z_]\w*)/gi);
  return nombres;
}
for (const archivo of migraciones) {
  const sql = sinComentarios(readFileSync(join(carpeta, archivo), 'utf8'));
  const definer = cuerposDefiner(sql);
  const locales = nombresLocales(sql);
  const ajenos = [];
  const publicAfuera = [];
  for (const m of sql.matchAll(/\b([a-z_][a-z0-9_]*)\.([a-z_][a-z0-9_]*)\b/gi)) {
    const [esquema, nombre] = [m[1].toLowerCase(), m[2].toLowerCase()];
    // new, old y excluded son la fila que llega, la que estaba y la propuesta en un upsert.
    // extensions.gen_random_bytes es pgcrypto, como viene en Supabase (0014_codigo_de_vinculo.sql).
    if (esquema === 'moss' || ['new', 'old', 'excluded'].includes(esquema) || (esquema === 'auth' && ['users', 'uid'].includes(nombre))
      || (esquema === 'extensions' && nombre === 'gen_random_bytes')) continue;
    if (esquema === 'public') {
      if (!definer.some((f) => m.index >= f.desde && m.index < f.hasta)) publicAfuera.push(m[0]);
      continue;
    }
    if (OTROS_ESQUEMAS.includes(esquema) || !locales.has(esquema)) ajenos.push(m[0]);
  }
  comprobar(!ajenos.length, `${archivo}: solo nombra objetos de moss (y auth.users, auth.uid, extensions.gen_random_bytes)${ajenos.length ? ': ' + [...new Set(ajenos)].join(', ') : ''}`);
  const escriben = definer.filter((f) => /\bpublic\./i.test(f.cuerpo)
    && (/\b(?:insert\s+into|update|delete\s+from|truncate(?:\s+table)?|merge\s+into|alter\s+\w+|drop\s+\w+|create\s+(?:or\s+replace\s+)?\w+|lock(?:\s+table)?)\s+(?:only\s+)?public\./i.test(f.cuerpo)
      || /\bpublic\.\w+\s*\(/i.test(f.cuerpo) || /\bfor\s+(?:no\s+key\s+)?(?:update|share)\b/i.test(f.cuerpo)));
  comprobar(!/\bschema\s+public\b/i.test(sql) && !publicAfuera.length && !escriben.length,
    `${archivo}: de public solo lee, adentro de funciones security definer, sin escribir ni llamar funciones de Ascent${publicAfuera.length ? `: afuera, ${[...new Set(publicAfuera)].join(', ')}` : ''}${escriben.length ? `: ${escriben.map((f) => f.nombre).join(', ')}` : ''}`);
  const sinRuta = definer.filter((f) => !/\bset\s+search_path\s*=\s*''/i.test(f.cabeza));
  comprobar(!sinRuta.length, `${archivo}: cada función security definer fija search_path = ''${sinRuta.length ? `: ${sinRuta.map((f) => f.nombre).join(', ')}` : ''}`);
}

// ------------------------------------------------------------ 2. Lo mínimo de Supabase
// pgcrypto en el esquema extensions, como en Supabase.
const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(`
  create schema extensions;
  create extension pgcrypto schema extensions;
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  -- created_at, como en Supabase: la comunidad (0012_comunidad.sql) solo cuenta las cuentas con cierta antigüedad.
  create table auth.users (id uuid primary key, created_at timestamptz default now());
  -- Solo para el Auth de mentira de la sección 8: las migraciones no la nombran.
  create table auth.identities (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users (id) on delete cascade, provider text not null);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant usage on schema auth to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated, service_role;
`);
// Lo de Ascent que leen 0008_vinculo.sql y 0013_ascent_rutina.sql, solo con las columnas que leen, como
// en su schema.sql (versión 102): cada alta crea un perfil sin nombre de usuario (on_auth_user_created),
// y desde Moss no se lee nada directo, sin las funciones del vínculo.
await db.exec(`
  create table public.profiles (
    id uuid primary key references auth.users (id) on delete cascade, username text, racha_actual int not null default 0,
    umbral_estancamiento int not null default 6 check (umbral_estancamiento in (2, 3, 6, 8)));
  create table public.logs (
    id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles (id) on delete cascade,
    fecha date not null, es_descanso boolean not null default false, unique (user_id, fecha));
  create table public.sesiones (
    id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles (id) on delete cascade,
    log_id uuid not null references public.logs (id) on delete cascade, inicio timestamptz not null default now(), fin timestamptz,
    estado text not null default 'corriendo', series int not null default 0, bloques jsonb not null default '[]',
    copiada boolean not null default false);
  create table public.ejercicios (id text primary key, nombre text not null, grupo text not null, creado_por uuid references public.profiles (id) on delete cascade);
  create table public.rutinas (
    id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles (id) on delete cascade,
    nombre text not null, activa boolean not null default false, dias jsonb not null, creada timestamptz not null default now());
  create unique index rutinas_una_activa on public.rutinas (user_id) where activa;
  create table public.prs (
    id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles (id) on delete cascade,
    ejercicio text not null references public.ejercicios (id), peso numeric(6, 2) not null, reps int not null,
    es_real boolean not null default false, fecha date not null, creado timestamptz not null default now());
  create table public.weights (
    id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles (id) on delete cascade,
    fecha date not null, valor numeric(5, 2) not null, unique (user_id, fecha));
  create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
  begin
    insert into public.profiles (id) values (new.id);
    return new;
  end;
  $$;
  create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
  alter table public.profiles enable row level security;
  alter table public.logs enable row level security;
  alter table public.sesiones enable row level security;
  alter table public.ejercicios enable row level security;
  alter table public.prs enable row level security;
  alter table public.weights enable row level security;
  alter table public.rutinas enable row level security;
  grant usage on schema public to anon, authenticated, service_role;
`);
for (const archivo of migraciones) {
  try {
    await db.exec(readFileSync(join(carpeta, archivo), 'utf8'));
    bien(`${archivo}: corre en Postgres ${(await db.query('show server_version')).rows[0].server_version}`);
  } catch (error) {
    mal(`${archivo}: no corre: ${error.message}`);
    process.exit(1);
  }
}

const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
const C = '00000000-0000-4000-8000-00000000000c';
await db.exec(`insert into auth.users (id) values ('${A}'), ('${B}'), ('${C}')`);

// Una consulta con la sesión de alguien, como la haría la app con su token: cada una en su
// transacción, como en PostgREST (y así now() es la hora de ese pedido).
function como(usuario, sql, parametros = []) {
  return db.transaction(async (tx) => {
    await tx.exec(`set local role ${usuario === 'anon' ? 'anon' : 'authenticated'}`);
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [usuario === 'anon' ? '' : usuario]);
    return tx.query(sql, parametros);
  });
}
async function falla(usuario, sql, parametros) {
  try {
    await como(usuario, sql, parametros);
    return false;
  } catch {
    return true;
  }
}

// ------------------------------------------------------------ 3. Cada uno ve lo suyo
await como(A, `insert into moss.habitos (id, nombre, icono, dias, fuente, orden, desde) values ('meditar', 'Meditar', 'figure.mind.and.body', '{0,1,2,3,4,5,6}', '{"tipo":"manual"}', 0, '2026-10-19')`);
await como(A, `insert into moss.marcas (habito, dia, hecho, momento, origen) values ('meditar', '2026-10-21', true, '2026-10-21T10:00:00Z', 'toque')`);
await como(A, `insert into moss.dias (clave, constelacion, habitos, hechos, luz, completo) values ('2026-10-21', 'lyra', '{meditar}', '{meditar}', 3, true)`);
await como(B, `insert into moss.habitos (id, nombre, icono, dias, fuente, orden, desde) values ('leer', 'Leer', 'book', '{1,2,3,4,5}', '{"tipo":"manual"}', 0, '2026-10-19')`);

comprobar((await como(A, 'select id from moss.habitos')).rows.map((f) => f.id).join() === 'meditar', 'cada usuario ve solo sus hábitos');
comprobar((await como(B, 'select * from moss.marcas')).rows.length === 0, 'nadie ve las marcas de otro');
comprobar((await como(B, `update moss.habitos set nombre = 'x' where id = 'meditar'`)).affectedRows === 0, 'nadie cambia los hábitos de otro');
comprobar(await falla(B, `insert into moss.habitos (usuario, id, nombre, icono, dias, fuente, orden, desde) values ('${A}', 'intruso', 'x', 'x', '{1}', '{}', 0, '2026-10-19')`), 'nadie escribe a nombre de otro');
comprobar(await falla('anon', 'select * from moss.habitos'), 'sin sesión no se ve nada');
comprobar((await como(A, 'select usuario from moss.marcas')).rows[0]?.usuario === A, 'el usuario lo pone la base, no la app');

await como(A, `insert into moss.registros (id, dia, comida, momento, fuente, ref, nombre, cantidad, kcal, proteina, carbohidratos, grasas, fibra, actualizado)
  values ('r1', '2026-10-21', 'cena', '2026-10-21T22:00:00Z', 'base', '1105314', 'Banana', '{"porcion":"1 mediana","gramosPorcion":118,"veces":1}', 105, 1.3, 27, 0.4, 3.1, '2026-10-21T22:00:00Z')`);
await como(B, `insert into moss.registros (id, dia, comida, momento, fuente, nombre, kcal, proteina, carbohidratos, grasas) values ('r1', '2026-10-21', 'snack', '2026-10-21T10:00:00Z', 'rapida', 'Alfajor', 250, 3, 35, 11)`);
comprobar((await como(B, 'select nombre from moss.registros')).rows.map((f) => f.nombre).join() === 'Alfajor', 'lo comido: cada uno ve solo lo suyo, aunque los ids coincidan');
comprobar(await falla(A, `insert into moss.registros (id, dia, comida, momento, fuente, nombre, kcal, proteina, carbohidratos, grasas) values ('r2', '2026-10-21', 'cena', now(), 'rapida', 'x', -5, 0, 0, 0)`), 'lo comido no acepta valores negativos');
comprobar(await falla(A, `insert into moss.propios (id, nombre, codigo, por_100g) values ('p1', 'Galletas', 'abc', '{}')`), 'un código de barras son solo dígitos');
comprobar(await falla('anon', 'select * from moss.registros'), 'sin sesión no se ve nada de lo comido');

// ------------------------------------------------------------ 4. Gana el cambio más nuevo
const subirMarca = (hecho, momento, recibido = null) => como(A, `
  insert into moss.marcas (habito, dia, hecho, momento, origen, recibido) values ('meditar', '2026-10-21', $1, $2, 'toque', coalesce($3, now()))
  on conflict (usuario, habito, dia) do update set hecho = excluded.hecho, momento = excluded.momento, origen = excluded.origen, recibido = excluded.recibido`, [hecho, momento, recibido]);
const marcaDeA = async () => (await como(A, 'select hecho, recibido from moss.marcas')).rows[0];
const antes = await marcaDeA();
await subirMarca(false, '2026-10-21T09:00:00Z');
comprobar((await marcaDeA()).hecho === true, 'una marca más vieja no pisa a una más nueva');
comprobar((await marcaDeA()).recibido.getTime() === antes.recibido.getTime(), 'y tampoco cambia la hora en que llegó');
await subirMarca(false, '2026-10-21T11:00:00Z', '2000-01-01T00:00:00Z');
const despues = await marcaDeA();
comprobar(despues.hecho === false, 'una marca más nueva sí');
comprobar(despues.recibido > antes.recibido, 'la hora de llegada la pone la base, aunque la app mande otra');

const subirMeta = (kcal, momento) => como(A, `
  insert into moss.metas (desde, kcal, proteina, carbohidratos, grasas, gasto, motivo, momento) values ('2026-10-21', $1, 119, 387, 83, 2770, 'manual', $2)
  on conflict (usuario, desde) do update set kcal = excluded.kcal, momento = excluded.momento`, [kcal, momento]);
await subirMeta(2770, '2026-10-21T10:00:00Z');
await subirMeta(2500, '2026-10-21T09:00:00Z');
comprobar((await como(A, 'select kcal from moss.metas')).rows[0].kcal === 2770, 'con las metas, igual: gana la más nueva');

const subirRegistro = (kcal, borrado, actualizado) => como(A, `
  insert into moss.registros (id, dia, comida, momento, fuente, nombre, kcal, proteina, carbohidratos, grasas, borrado, actualizado)
  values ('r1', '2026-10-21', 'cena', '2026-10-21T22:00:00Z', 'base', 'Banana', $1, 1, 27, 0.4, $2, $3)
  on conflict (usuario, id) do update set kcal = excluded.kcal, borrado = excluded.borrado, actualizado = excluded.actualizado`, [kcal, borrado, actualizado]);
await subirRegistro(210, false, '2026-10-21T21:00:00Z');
comprobar((await como(A, `select kcal from moss.registros where id = 'r1'`)).rows[0].kcal === 105, 'con lo comido, una corrección más vieja no pisa');
await subirRegistro(105, true, '2026-10-21T23:00:00Z');
comprobar((await como(A, `select borrado from moss.registros where id = 'r1'`)).rows[0].borrado === true, 'y un borrado más nuevo gana: queda la marca, la fila no se va');

// Las medidas del cuerpo y la estrategia (0003_progreso.sql): lo mismo que lo demás.
await como(A, `insert into moss.medidas (fecha, cintura, cuello, actualizado) values ('2026-10-21', 85.5, 38, '2026-10-21T08:00:00Z')`);
comprobar((await como(B, 'select * from moss.medidas')).rows.length === 0, 'las medidas: nadie ve las de otro');
comprobar(await falla(A, `insert into moss.medidas (fecha, cintura) values ('2026-10-20', 8.5)`), 'las medidas: fuera de lo posible no entran');
const subirMedidas = (cintura, borrado, actualizado) => como(A, `
  insert into moss.medidas (fecha, cintura, borrado, actualizado) values ('2026-10-21', $1, $2, $3)
  on conflict (usuario, fecha) do update set cintura = excluded.cintura, borrado = excluded.borrado, actualizado = excluded.actualizado`, [cintura, borrado, actualizado]);
await subirMedidas(90, false, '2026-10-21T07:00:00Z');
comprobar(Number((await como(A, `select cintura from moss.medidas`)).rows[0].cintura) === 85.5, 'las medidas: una más vieja no pisa');
await subirMedidas(85.5, true, '2026-10-21T09:00:00Z');
comprobar((await como(A, `select borrado from moss.medidas`)).rows[0].borrado === true, 'las medidas: un borrado más nuevo gana y queda la marca');
comprobar(
  await falla(A, `insert into moss.perfiles (nacimiento, sexo, altura_cm, actividad, objetivo, ritmo, dia_del_control) values (1990, 'm', 178, 'algo', 'bajar', 'suave', 7)`)
    && await falla(A, `insert into moss.perfiles (nacimiento, sexo, altura_cm, actividad, objetivo, ritmo, estilo) values (1990, 'm', 178, 'algo', 'bajar', 'suave', 'paleo')`),
  'la estrategia: el día del control va de 0 a 6 y el reparto es uno de los cuatro',
);
comprobar(!(await falla(A, `insert into moss.metas (desde, kcal, proteina, carbohidratos, grasas, gasto, motivo, momento) values ('2026-10-22', 2600, 150, 320, 78, 3000, 'objetivo', now())`)),
  'las metas aceptan el motivo «objetivo» (un cambio de la estrategia)');

// Las noches propias (0005_noches.sql): la cara de la mañana y la hora del sueño sin reloj.
await como(A, `insert into moss.noches (fecha, cara, actualizado) values ('2026-10-21', 4, '2026-10-21T08:00:00Z')`);
comprobar((await como(B, 'select * from moss.noches')).rows.length === 0, 'las noches: nadie ve las de otro');
comprobar(
  await falla(A, `insert into moss.noches (fecha, cara) values ('2026-10-20', 6)`)
    && await falla(A, `insert into moss.noches (fecha, dormirse) values ('2026-10-19', '2026-10-19T03:00:00Z')`)
    && await falla(A, `insert into moss.noches (fecha, dormirse, despertar, origen, confianza) values ('2026-10-18', '2026-10-18T03:00:00Z', '2026-10-18T03:20:00Z', 'confirmada', 'media')`)
    && await falla(A, `insert into moss.noches (fecha, dormirse, despertar, origen, confianza) values ('2026-10-17', '2026-10-17T03:00:00Z', '2026-10-17T11:00:00Z', 'adivinada', 'media')`)
    && await falla(A, `insert into moss.noches (fecha, dormirse, despertar, origen, confianza, estimada_dormirse) values ('2026-10-16', '2026-10-16T03:00:00Z', '2026-10-16T11:00:00Z', 'estimada', 'media', '2026-10-16T03:00:00Z')`)
    && await falla(A, `insert into moss.noches (fecha, cara, estimada_dormirse, estimada_despertar) values ('2026-10-15', 3, '2026-10-15T03:00:00Z', '2026-10-15T11:00:00Z')`),
  'las noches: la cara va de 1 a 5, las dos horas van juntas con su origen, una noche dura de 1 a 18 horas, y lo estimado va con sus dos horas y con la hora de la noche',
);
// La ventana tranquila (0010_noches_quieto.sql): las dos juntas, solo con lo estimado y en orden.
const conVentana = (fecha, desde, hasta, estimada = true) => como(A, `insert into moss.noches (fecha, dormirse, despertar, origen, confianza${estimada ? ', estimada_dormirse, estimada_despertar' : ''}, quieto_desde, quieto_hasta)
  values ('${fecha}', '${fecha}T03:00:00Z', '${fecha}T11:00:00Z', 'estimada', 'media'${estimada ? `, '${fecha}T03:00:00Z', '${fecha}T11:00:00Z'` : ''}, ${desde ? `'${desde}'` : 'null'}, ${hasta ? `'${hasta}'` : 'null'})`);
comprobar(
  await falla(A, `insert into moss.noches (fecha, dormirse, despertar, origen, confianza, estimada_dormirse, estimada_despertar, quieto_desde) values ('2026-10-14', '2026-10-14T03:00:00Z', '2026-10-14T11:00:00Z', 'estimada', 'media', '2026-10-14T03:00:00Z', '2026-10-14T11:00:00Z', '2026-10-14T02:30:00Z')`)
    && await falla(A, `insert into moss.noches (fecha, dormirse, despertar, origen, confianza, quieto_desde, quieto_hasta) values ('2026-10-13', '2026-10-13T03:00:00Z', '2026-10-13T11:00:00Z', 'confirmada', 'media', '2026-10-13T02:30:00Z', '2026-10-13T11:20:00Z')`)
    && await conVentana('2026-10-12', '2026-10-12T11:20:00Z', '2026-10-12T02:30:00Z').then(() => false, () => true)
    && await conVentana('2026-10-11', '2026-10-11T02:30:00Z', '2026-10-11T11:20:00Z').then(() => true, () => false),
  'la ventana tranquila de una noche: las dos horas juntas, solo con lo estimado y la primera antes que la última',
);
// La build 6 no conoce la ventana (0011_noches_quieto_build6.sql): su upsert no la nombra, así que sobre una noche
// que otro teléfono subió con la suya, la deja como estaba.
const conVentanaDeOtro = (fecha) => como(A, `insert into moss.noches (fecha, dormirse, despertar, origen, confianza, estimada_dormirse, estimada_despertar, quieto_desde, quieto_hasta, actualizado)
  values ('${fecha}', '${fecha}T03:00:00Z', '${fecha}T11:00:00Z', 'estimada', 'media', '${fecha}T03:00:00Z', '${fecha}T11:00:00Z', '${fecha}T02:30:00Z', '${fecha}T11:20:00Z', '${fecha}T11:30:00Z')`);
const deLaBuild6 = (fecha, conLoEstimado) => como(A, `
  insert into moss.noches (fecha, cara, dormirse, despertar, origen, confianza, estimada_dormirse, estimada_despertar, borrado, actualizado)
  values ('${fecha}', 4, ${conLoEstimado ? `'${fecha}T03:00:00Z', '${fecha}T11:00:00Z', 'confirmada', 'media', '${fecha}T03:00:00Z', '${fecha}T11:00:00Z'` : 'null, null, null, null, null, null'}, false, '${fecha}T11:35:00Z')
  on conflict (usuario, fecha) do update set cara = excluded.cara, dormirse = excluded.dormirse, despertar = excluded.despertar, origen = excluded.origen,
    confianza = excluded.confianza, estimada_dormirse = excluded.estimada_dormirse, estimada_despertar = excluded.estimada_despertar,
    borrado = excluded.borrado, actualizado = excluded.actualizado`).then(() => true, () => false);
await conVentanaDeOtro('2026-10-10');
await conVentanaDeOtro('2026-10-09');
const soloLaCara = await deLaBuild6('2026-10-10', false);
const confirmada = await deLaBuild6('2026-10-09', true);
const [sinVentana, conVentanaTodavia] = (await como(A, `select cara, quieto_desde from moss.noches where fecha in ('2026-10-10', '2026-10-09') order by fecha desc`)).rows;
comprobar(
  soloLaCara && confirmada && Number(sinVentana?.cara) === 4 && sinVentana.quieto_desde === null
    && Number(conVentanaTodavia?.cara) === 4 && conVentanaTodavia.quieto_desde !== null,
  'la build 6 sube solo la cara sobre una noche con ventana: se guarda y la ventana se va con lo estimado (si confirma lo estimado, queda)',
);
// Los despertares (0023_noches_despertares.sql): una lista con sus dos horas en orden, solo con lo estimado.
const conDespertares = (fecha, despertares, estimada = true) => como(A, `insert into moss.noches (fecha, dormirse, despertar, origen, confianza${estimada ? ', estimada_dormirse, estimada_despertar' : ''}, despertares, actualizado)
  values ('${fecha}', '${fecha}T03:00:00Z', '${fecha}T11:00:00Z', 'estimada', 'media'${estimada ? `, '${fecha}T03:00:00Z', '${fecha}T11:00:00Z'` : ''}, $1::jsonb, '${fecha}T11:30:00Z')`, [JSON.stringify(despertares)]).then(() => true, () => false);
const unDespertar = (fecha) => [{ desde: `${fecha}T06:00:00Z`, hasta: `${fecha}T06:20:00Z` }];
comprobar(
  await conDespertares('2026-10-08', unDespertar('2026-10-08'))
    && !(await conDespertares('2026-10-07', unDespertar('2026-10-07'), false))
    && !(await conDespertares('2026-10-07', [{ desde: '2026-10-07T06:20:00Z', hasta: '2026-10-07T06:00:00Z' }]))
    && !(await conDespertares('2026-10-07', { desde: '2026-10-07T06:00:00Z', hasta: '2026-10-07T06:20:00Z' }))
    && !(await conDespertares('2026-10-07', [{ desde: '2026-10-07T06:00:00Z' }]))
    && !(await conDespertares('2026-10-07', Array.from({ length: 49 }, () => unDespertar('2026-10-07')[0]))),
  'los despertares de una noche: una lista, cada uno con sus dos horas y la primera antes, solo con lo estimado',
);
// La versión de antes no los conoce: su upsert no los nombra, así que quedan; si sube la noche sin lo estimado, se van con él.
await conDespertares('2026-10-07', unDespertar('2026-10-07'));
const confirmadaDeAntes = await deLaBuild6('2026-10-08', true);
const soloLaCaraDeAntes = await deLaBuild6('2026-10-07', false);
const [conLosDespertares, sinLosDespertares] = (await como(A, `select cara, despertares from moss.noches where fecha in ('2026-10-08', '2026-10-07') order by fecha desc`)).rows;
comprobar(
  confirmadaDeAntes && soloLaCaraDeAntes && Number(conLosDespertares?.cara) === 4 && JSON.stringify(conLosDespertares.despertares) === JSON.stringify(unDespertar('2026-10-08'))
    && Number(sinLosDespertares?.cara) === 4 && sinLosDespertares.despertares === null,
  'la versión que no conoce los despertares no los borra al subir una noche; si la sube sin lo estimado, se van con él',
);
// Las de prueba se van: lo que sigue cuenta las noches de A.
await como(A, `delete from moss.noches where fecha in ('2026-10-11', '2026-10-10', '2026-10-09', '2026-10-08', '2026-10-07')`);
const subirNoche = (cara, dormirse, despertar, origen, actualizado) => como(A, `
  insert into moss.noches (fecha, cara, dormirse, despertar, origen, confianza, actualizado) values ('2026-10-21', $1, $2, $3, $4, case when $4::text is null then null else 'media' end, $5)
  on conflict (usuario, fecha) do update set cara = excluded.cara, dormirse = excluded.dormirse, despertar = excluded.despertar,
    origen = excluded.origen, confianza = excluded.confianza, actualizado = excluded.actualizado`, [cara, dormirse, despertar, origen, actualizado]);
await subirNoche(2, null, null, null, '2026-10-21T07:00:00Z');
comprobar(Number((await como(A, 'select cara from moss.noches')).rows[0].cara) === 4, 'las noches: una más vieja no pisa');
await subirNoche(4, '2026-10-21T03:30:00Z', '2026-10-21T11:10:00Z', 'confirmada', '2026-10-21T09:00:00Z');
comprobar((await como(A, 'select origen from moss.noches')).rows[0].origen === 'confirmada', 'las noches: la hora confirmada, más nueva, gana');

// Pesado o a ojo, y el catálogo del servidor (0004_medir.sql).
await como(A, `insert into moss.registros (id, dia, comida, momento, fuente, nombre, kcal, proteina, carbohidratos, grasas, estimado) values ('r3', '2026-10-22', 'almuerzo', now(), 'base', 'Arroz', 260, 5, 57, 0.6, true)`);
comprobar(
  (await como(A, `select estimado from moss.registros where id = 'r3'`)).rows[0].estimado === true
    && (await como(A, `select estimado from moss.registros where id = 'r1'`)).rows[0].estimado === false,
  'lo comido guarda si fue a ojo, y de fábrica es pesado',
);
comprobar(
  !(await falla(A, `insert into moss.propios (id, nombre, por_100g, origen) values ('p-off', 'Leche', '{"kcal":61}', 'off')`))
    && await falla(A, `insert into moss.propios (id, nombre, por_100g, origen) values ('p-x', 'Leche', '{"kcal":61}', 'internet')`),
  'lo propio dice de dónde salen sus valores: Open Food Facts, la etiqueta o a mano',
);
await como(A, `delete from moss.propios where id = 'p-off'`);
await como(A, `delete from moss.registros where id = 'r3'`);
/** Lo que hace Moss con la clave de servicio, que no pasa por RLS. */
const comoServicio = (sql, parametros = []) => db.transaction(async (tx) => {
  await tx.exec('set local role service_role');
  return tx.query(sql, parametros);
});
await comoServicio(`insert into moss.catalogo (id, nombre_es, nombre_en, kcal, proteina, carbohidratos, grasas, codigos, porciones, densidad, actualizado)
  values (-200001, 'Leche entera', 'Whole milk', 61, 3.1, 4.8, 3.2, '{7730000000001}', '[{"es":"1 vaso","en":"1 glass","gramos":206}]', 1.03, '2000-01-01')`);
comprobar(
  (await como(A, 'select nombre_es from moss.catalogo')).rows.length === 1 && (await como(B, 'select nombre_es from moss.catalogo')).rows.length === 1
    && await falla('anon', 'select * from moss.catalogo'),
  'el catálogo lo lee cualquier usuario con sesión; sin sesión, nada',
);
comprobar(
  await falla(A, `insert into moss.catalogo (id, nombre_es, nombre_en, kcal, proteina, carbohidratos, grasas) values (-200002, 'x', 'x', 1, 0, 0, 0)`)
    && await falla(A, 'update moss.catalogo set kcal = 0') && await falla('anon', 'delete from moss.catalogo'),
  'el catálogo no lo escribe nadie desde la app',
);
comprobar((await como(A, 'select actualizado from moss.catalogo')).rows[0].actualizado.getFullYear() > 2000, 'la hora del cambio del catálogo la pone la base, para bajar lo nuevo');
let codigoMalo = false;
try { await comoServicio(`insert into moss.catalogo (id, nombre_es, nombre_en, kcal, proteina, carbohidratos, grasas, codigos) values (-200003, 'x', 'x', 1, 0, 0, 0, '{77a3}')`); } catch { codigoMalo = true; }
comprobar(codigoMalo, 'los códigos del catálogo son solo dígitos');

// Los micronutrientes, las búsquedas sin resultado y los reportes (0006_alimentos.sql).
await como(A, `insert into moss.registros (id, dia, comida, momento, fuente, nombre, kcal, proteina, carbohidratos, grasas, micros) values ('r4', '2026-10-22', 'desayuno', now(), 'base', 'Leche', 122, 6.4, 9.6, 6.6, '{"calcio": 246}')`);
comprobar((await como(A, `select micros from moss.registros where id = 'r4'`)).rows[0].micros.calcio === 246, 'lo comido guarda sus micronutrientes');
comprobar(
  await falla(A, `insert into moss.registros (id, dia, comida, momento, fuente, nombre, kcal, proteina, carbohidratos, grasas, micros) values ('r5', '2026-10-22', 'cena', now(), 'base', 'x', 1, 0, 0, 0, '[1, 2]')`),
  'los micronutrientes de lo comido son un objeto',
);
await como(A, `delete from moss.registros where id = 'r4'`);
await comoServicio(`update moss.catalogo set micros = '{"calcio": 123}', verificado = '2026-10-22', segunda = 'cnf:61' where id = -200001`);
const leche = (await como(B, 'select micros, verificado, segunda from moss.catalogo')).rows[0];
comprobar(leche.micros.calcio === 123 && leche.segunda === 'cnf:61' && leche.verificado !== null, 'el catálogo trae los micronutrientes y si está verificado');
let verificadoSolo = false;
try { await comoServicio(`update moss.catalogo set segunda = null where id = -200001`); } catch { verificadoSolo = true; }
comprobar(verificadoSolo, 'lo verificado del catálogo dice siempre con qué');
await como(A, `select moss.anotar_busqueda_vacia('  Chivito AL pan ', 'es', 'uy')`);
await como(B, `select moss.anotar_busqueda_vacia('chivito al pan', 'es', 'UY')`);
const vacias = (await comoServicio('select * from moss.busquedas_vacias')).rows;
comprobar(
  vacias.length === 1 && vacias[0].veces === 2 && vacias[0].texto === 'chivito al pan' && vacias[0].region === 'UY' && !('usuario' in vacias[0]),
  'las búsquedas sin resultado: en minúsculas, sin usuario, y la misma del mismo día suma una vez',
);
comprobar(
  await falla(A, `select moss.anotar_busqueda_vacia('x', 'es')`) && await falla(A, `select moss.anotar_busqueda_vacia('pan', 'fr')`),
  'una búsqueda sin resultado tiene al menos dos letras y el idioma de la app',
);
comprobar(
  await falla('anon', `select moss.anotar_busqueda_vacia('pan', 'es')`) && await falla(A, 'select * from moss.busquedas_vacias')
    && await falla(A, `insert into moss.busquedas_vacias (texto, idioma) values ('pan', 'es')`),
  'sin sesión no se anota ninguna búsqueda, y desde la app no se leen ni se escriben directo',
);
await como(A, `select moss.reportar_alimento(-5001, null, 'Arroz con leche', 'valores', '  Tiene más azúcar  ', 'abc123')`);
const reportes = (await comoServicio('select * from moss.reportes')).rows;
comprobar(
  reportes.length === 1 && reportes[0].nota === 'Tiene más azúcar' && String(reportes[0].alimento) === '-5001' && reportes[0].motivo === 'valores' && !('usuario' in reportes[0]),
  'un reporte guarda qué alimento, qué está mal y la nota, sin usuario',
);
comprobar(
  await falla(A, `select moss.reportar_alimento(null, null, 'x', 'valores')`) && await falla(A, `select moss.reportar_alimento(1, null, 'x', 'me cae mal')`)
    && await falla(A, `select moss.reportar_alimento(null, '12ab', 'x', 'otro')`),
  'un reporte dice de qué alimento es (su número o su código) y qué está mal, con un motivo conocido',
);
comprobar(
  await falla('anon', `select moss.reportar_alimento(1, null, 'x', 'otro')`) && await falla(A, 'select * from moss.reportes'),
  'sin sesión no se reporta, y nadie lee los reportes desde la app',
);

// ------------------------------------------------------------ 5. Semilla, períodos y borrar
const semilla = async (usuario, valor) => (await como(usuario, 'select moss.poner_semilla($1) as s', [valor])).rows[0].s;
comprobar((await semilla(B, 'primera')) === 'primera', 'la primera semilla queda');
comprobar((await semilla(B, 'segunda')) === 'primera', 'la segunda no la pisa: se devuelve la de la cuenta');
await como(B, `insert into moss.perfiles (nacimiento, sexo, altura_cm, actividad, objetivo, ritmo, actualizado) values (1990, 'm', 178, 'algo', 'mantener', 'recomendado', '2026-10-01T10:00:00Z')
  on conflict (usuario) do update set nacimiento = excluded.nacimiento, sexo = excluded.sexo, altura_cm = excluded.altura_cm, actividad = excluded.actividad,
  objetivo = excluded.objetivo, ritmo = excluded.ritmo, actualizado = excluded.actualizado`);
const perfilDeB = (await como(B, 'select nacimiento, semilla from moss.perfiles')).rows[0];
comprobar(perfilDeB.nacimiento === 1990 && perfilDeB.semilla === 'primera', 'el perfil llega después de la semilla, aunque se haya contestado antes, y la conserva');
const semana = (altos, extra) => falla(B, `update moss.perfiles set semana_altos = ${altos}, semana_extra = ${extra}, actualizado = now()`);
comprobar(
  await semana(`'{6,0}'`, 'null') && await semana(`'{7}'`, 300) && await semana(`'{6}'`, 250) && await semana(`'{0,1,2,3,4,5,6}'`, 200)
    && !(await semana(`'{6,0}'`, 300)) && !(await semana('null', 'null')),
  'repartir la semana: los días van de 0 a 6 (no todos), el extra es 200, 300 o 500, y van los dos o ninguno',
);

// El plan de comidas (0007_plan.sql): lo armado guarda su opción, y cómo comes va en el perfil.
await como(B, `update moss.perfiles set comer = '{"dieta": "vegana", "comidas": 3}', actualizado = now()`);
comprobar((await como(B, 'select comer from moss.perfiles')).rows[0].comer.dieta === 'vegana', 'cómo comes queda en el perfil');
comprobar(await falla(B, `update moss.perfiles set comer = '["vegana"]', actualizado = now()`), 'cómo comes es un objeto');
await como(B, `insert into moss.registros (id, dia, comida, momento, fuente, nombre, kcal, proteina, carbohidratos, grasas, planificado, plan) values ('p1', '2026-10-23', 'cena', now(), 'base', 'Pollo', 300, 40, 0, 12, true, 'pollo-arroz')`);
comprobar((await como(B, `select plan from moss.registros where id = 'p1'`)).rows[0].plan === 'pollo-arroz', 'lo armado guarda la opción de la que sale');
comprobar(await falla(B, `update moss.registros set plan = '', actualizado = now() where id = 'p1'`), 'la opción de lo armado no va vacía');
await como(B, `delete from moss.registros where id = 'p1'`);

const periodos = (lista) => como(A, 'select moss.poner_periodos($1::jsonb)', [JSON.stringify(lista)]);
await como(B, `select moss.poner_periodos('[{"dia":1,"desde":"2026-10-19","constelacion":"sagitta","cantidad":4}]'::jsonb)`);
await periodos([{ dia: 3, desde: '2026-10-19', hasta: '2026-10-21', constelacion: 'lyra', cantidad: 6 }, { dia: 3, desde: '2026-10-22', constelacion: 'crater', cantidad: 6 }]);
await periodos([{ dia: 3, desde: '2026-10-19', constelacion: 'lyra', cantidad: 6 }]);
comprobar((await como(A, 'select * from moss.periodos')).rows.length === 1, 'los períodos se reemplazan enteros');
comprobar((await como(B, 'select * from moss.periodos')).rows.length === 1, 'reemplazar los propios no toca los de otro');

await como(A, `insert into moss.pesos (fecha, kg, origen, momento) values ('2026-10-21', 74.5, 'manual', now())`);
await como(B, 'select moss.borrar_mis_datos()');
const marcaDeB = async () => (await como(B, 'select extract(epoch from en) as s from moss.borrados')).rows;
const primeraMarca = await marcaDeB();
comprobar((await como(A, 'select * from moss.habitos')).rows.length === 1, '«borrar mis datos» no toca a nadie más');
comprobar((await como(B, 'select * from moss.habitos')).rows.length === 0, '«borrar mis datos» borra lo propio');
comprobar((await como(B, 'select * from moss.registros')).rows.length === 0 && (await como(A, 'select * from moss.registros')).rows.length === 1, '«borrar mis datos» también borra lo comido, y solo lo propio');
await como(B, `insert into moss.medidas (fecha, cuello) values ('2026-10-21', 34)`);
await como(B, `insert into moss.noches (fecha, cara) values ('2026-10-21', 3)`);
await como(B, 'select moss.borrar_mis_datos()');
comprobar((await como(B, 'select * from moss.medidas')).rows.length === 0 && (await como(A, 'select * from moss.medidas')).rows.length === 1, '«borrar mis datos» también borra las medidas, y solo las propias');
comprobar((await como(B, 'select * from moss.noches')).rows.length === 0 && (await como(A, 'select * from moss.noches')).rows.length === 1, '«borrar mis datos» también borra las noches, y solo las propias');
comprobar(await falla('anon', 'select moss.borrar_mis_datos()'), 'sin sesión no se puede borrar nada');
// La marca de «borrar mis datos» (0018_borrados.sql): con la hora del último borrado, para que se enteren los otros teléfonos.
const segundaMarca = await marcaDeB();
comprobar(
  primeraMarca.length === 1 && segundaMarca.length === 1 && Number(segundaMarca[0].s) > Number(primeraMarca[0].s)
    && (await como(A, 'select * from moss.borrados')).rows.length === 0 && await falla('anon', 'select * from moss.borrados')
    && await falla(B, `insert into moss.borrados (usuario, en) values ('${B}', now())`) && await falla(B, 'update moss.borrados set en = now()')
    && await falla(B, 'delete from moss.borrados'),
  '«borrar mis datos» deja su marca con la hora del último borrado; la lee solo su dueño y nadie la escribe ni la borra desde la app',
);

// Tu nombre (0009_perfil.sql): en la fila del perfil, con su propia hora. Una cuenta solo para esto.
const E = '00000000-0000-4000-8000-00000000000e';
await db.exec(`insert into auth.users (id) values ('${E}')`);
const ponerNombre = (usuario, valor, cuando) => como(usuario, 'select moss.poner_nombre($1, $2)', [valor, cuando]);
const filaDeE = async () => (await como(E, 'select nombre, nombre_actualizado, actualizado, nacimiento, recibido from moss.perfiles')).rows[0];
await ponerNombre(E, 'Agustín Conde', new Date(0).toISOString());
const conApple = await filaDeE();
await como(E, `insert into moss.perfiles (nacimiento, sexo, altura_cm, actividad, objetivo, ritmo, actualizado) values (1990, 'm', 178, 'algo', 'mantener', 'recomendado', '2026-10-01T10:00:00Z')
  on conflict (usuario) do update set nacimiento = excluded.nacimiento, sexo = excluded.sexo, altura_cm = excluded.altura_cm, actividad = excluded.actividad,
  objetivo = excluded.objetivo, ritmo = excluded.ritmo, actualizado = excluded.actualizado`);
const conPerfil = await filaDeE();
comprobar(
  conApple.nombre === 'Agustín Conde' && conApple.actualizado.getTime() === 0 && conPerfil.nacimiento === 1990 && conPerfil.nombre === 'Agustín Conde',
  'tu nombre llega antes que el perfil sin trabarlo, y el perfil no lo borra',
);
await ponerNombre(E, 'Agus', '2026-10-02T10:00:00Z');
const masNuevo = await filaDeE();
await ponerNombre(E, 'Viejo', '2026-10-01T10:00:00Z');
comprobar(
  masNuevo.nombre === 'Agus' && masNuevo.recibido > conPerfil.recibido && (await filaDeE()).nombre === 'Agus'
    && masNuevo.actualizado.getTime() === conPerfil.actualizado.getTime(),
  'tu nombre: gana el más nuevo y avisa que cambió (recibido), sin mover la hora del perfil',
);
await ponerNombre(E, '   ', '2026-10-03T10:00:00Z');
const sinNombre = await filaDeE();
await ponerNombre(E, 'x'.repeat(70), '2026-10-04T10:00:00Z');
comprobar(
  sinNombre.nombre === null && sinNombre.nombre_actualizado.toISOString() === '2026-10-03T10:00:00.000Z' && (await filaDeE()).nombre.length === 60,
  'tu nombre: vacío lo borra con su hora (así llega a los otros teléfonos), y no pasa de 60 letras',
);
comprobar(
  (await como(A, `select * from moss.perfiles where nombre = '${'x'.repeat(60)}'`)).rows.length === 0 && await falla('anon', `select moss.poner_nombre('x', now())`)
    && await falla(E, `update moss.perfiles set nombre = '', nombre_actualizado = now()`),
  'tu nombre: nadie más lo ve, sin sesión no se pone y nunca queda vacío (sin nombre, null)',
);
await como(E, 'select moss.borrar_mis_datos()');
comprobar((await como(E, 'select * from moss.perfiles')).rows.length === 0, '«borrar mis datos» también borra tu nombre');

// ------------------------------------------------------------ 6. Borrar la cuenta de Moss
// Las tablas de Moss que son de alguien (con `usuario`), leídas de la base: así una tabla nueva que
// falte en borrar_cuenta o en borrar_mis_datos salta acá.
const tablasConUsuario = (await db.query(`select table_name as t from information_schema.columns
  where table_schema = 'moss' and column_name = 'usuario' order by 1`)).rows.map((f) => f.t);
const definicion = async (firma) => (await db.query(`select pg_get_functiondef($1::regprocedure) as d`, [firma])).rows[0].d;
for (const firma of ['moss.borrar_cuenta(uuid)', 'moss.borrar_mis_datos()']) {
  const texto = await definicion(firma);
  // «Borrar mis datos» no borra su marca: la deja (0018_borrados.sql).
  const faltan = tablasConUsuario.filter((t) => !(firma === 'moss.borrar_mis_datos()' && t === 'borrados') && !new RegExp(`delete from moss\\.${t}\\b`).test(texto));
  comprobar(!faltan.length && tablasConUsuario.length >= 15, `${firma} borra en cada tabla de Moss con usuario (${tablasConUsuario.length})${faltan.length ? `: faltan ${faltan.join(', ')}` : ''}`);
}
/** Cuántas filas de Moss tiene una cuenta, en todas las tablas con usuario y en el vínculo. */
async function filasDeMoss(usuario) {
  let n = 0;
  for (const t of tablasConUsuario) n += Number((await db.query(`select count(*) as n from moss.${t} where usuario = $1`, [usuario])).rows[0].n);
  return n;
}
/** Una fila en cada cosa que se anota en Moss, con la sesión de esa cuenta. */
async function llenarMoss(usuario) {
  await como(usuario, `insert into moss.habitos (id, nombre, icono, dias, fuente, orden, desde) values ('leer', 'Leer', 'book', '{1,2,3,4,5}', '{"tipo":"manual"}', 0, '2026-10-19')`);
  await como(usuario, `insert into moss.marcas (habito, dia, hecho, momento, origen) values ('leer', '2026-10-21', true, '2026-10-21T10:00:00Z', 'toque')`);
  await como(usuario, `insert into moss.registros (id, dia, comida, momento, fuente, nombre, kcal, proteina, carbohidratos, grasas) values ('r1', '2026-10-21', 'snack', '2026-10-21T10:00:00Z', 'rapida', 'Alfajor', 250, 3, 35, 11)`);
  await como(usuario, `insert into moss.pesos (fecha, kg, origen, momento) values ('2026-10-21', 70, 'manual', now())`);
  await como(usuario, `insert into moss.medidas (fecha, cuello) values ('2026-10-21', 34)`);
  await como(usuario, `insert into moss.noches (fecha, cara) values ('2026-10-21', 3)`);
  await como(usuario, `select moss.poner_nombre('Alguien', now())`);
}

comprobar(
  await falla('anon', `select moss.borrar_cuenta('${B}')`) && await falla(B, `select moss.borrar_cuenta('${B}')`) && await falla(B, `select moss.borrar_cuenta('${A}')`)
    && (await comoServicio('select moss.borrar_cuenta(null)').then(() => false, (e) => e.message === 'pedido')),
  'borrar la cuenta de Moss: solo con la clave de servicio (la función moss-borrar-cuenta, que revisa la sesión), nunca desde la app ni sin cuenta',
);
// Una cuenta solo para esto: las otras siguen en uso más abajo.
const D = '00000000-0000-4000-8000-00000000000d';
await db.exec(`insert into auth.users (id) values ('${D}')`);
await llenarMoss(D);
const deAAntes = await filasDeMoss(A);
const llena = await filasDeMoss(D);
await comoServicio('select moss.borrar_cuenta($1)', [D]);
const cuentas = (await db.query('select id from auth.users order by id')).rows.map((f) => f.id);
comprobar(
  llena >= 7 && (await filasDeMoss(D)) === 0 && (await filasDeMoss(A)) === deAAntes && [A, B, C, D].every((x) => cuentas.includes(x)),
  'borrar la cuenta de Moss borra todo lo de Moss de esa cuenta y nada de otra; el usuario de Auth lo decide la función, no la base',
);
await db.exec(`delete from auth.users where id = '${A}'`);
const quedan = (await db.query(`select (select count(*) from moss.habitos) + (select count(*) from moss.marcas) + (select count(*) from moss.dias)
  + (select count(*) from moss.periodos) + (select count(*) from moss.metas) + (select count(*) from moss.pesos)
  + (select count(*) from moss.registros) + (select count(*) from moss.recetas) + (select count(*) from moss.propios)
  + (select count(*) from moss.favoritos) + (select count(*) from moss.agua) + (select count(*) from moss.medidas) + (select count(*) from moss.noches) as n`)).rows[0].n;
comprobar(Number(quedan) === 0, 'borrar la cuenta borra todo en cascada');

// ------------------------------------------------------------ 7. La app contra esta base
// El código de la app es TypeScript con `@/` e imports sin extensión: Node lo corre si se le dice
// dónde está cada archivo. expo-sqlite es del teléfono: acá va sobre el SQLite de Node.
registerHooks({
  resolve(especificador, contexto, siguiente) {
    if (especificador === 'expo-sqlite') especificador = pathToFileURL(join(raiz, 'herramientas/expo-sqlite-node.mjs')).href;
    if (especificador === '@react-native-async-storage/async-storage') especificador = pathToFileURL(join(raiz, 'herramientas/async-storage-node.mjs')).href;
    // src/lib/supabase.ts, que usa src/lib/ascentRemoto.ts: el cliente no se crea (va uno de mentira), pero se importa.
    if (especificador === 'react-native') return { url: 'data:text/javascript,export const AppState = { addEventListener() {} };', shortCircuit: true };
    if (especificador === 'react-native-url-polyfill/auto') return { url: 'data:text/javascript,', shortCircuit: true };
    if (especificador.startsWith('@/')) especificador = pathToFileURL(join(raiz, 'src', especificador.slice(2))).href;
    if (/^(\.|file:)/.test(especificador) && !/\.[a-z]+$/i.test(especificador)) {
      for (const final of ['.ts', '/index.ts']) {
        try {
          return siguiente(especificador + final, contexto);
        } catch {
          // Probar con el siguiente.
        }
      }
    }
    return siguiente(especificador, contexto);
  },
});
const { crearAlmacen } = await import('../src/almacen/almacen.ts');
const { repositorioEnMemoria, sinCambios } = await import('../src/almacen/repositorio.ts');
const { repositorioSQLite } = await import('../src/almacen/sqlite.ts');
const { crearSincronizador } = await import('../src/almacen/sincronizar.ts');
const { remotoSupabase } = await import('../src/almacen/remoto.ts');
const { mismosPeriodos } = await import('../src/dominio/constelaciones.ts');
const { aguaDelDia, delDia, itemRapido } = await import('../src/dominio/registros.ts');
const catalogo = JSON.parse(readFileSync(join(raiz, 'src/datos/constelaciones.json'), 'utf8')).constelaciones;

// Un Supabase de mentira sobre esta base: lo justo de supabase-js que usa src/almacen/remoto.ts,
// traducido a SQL como lo hace PostgREST, con la sesión del usuario.
function clienteDe(usuario) {
  const respuesta = (promesa) => promesa.then((data) => ({ data, error: null }), (error) => ({ data: null, error: { message: error.message } }));
  return {
    from(tabla) {
      return {
        select() {
          const donde = [];
          const valores = [];
          const orden = [];
          let pagina = '';
          const consulta = {
            gt: (columna, valor) => (valores.push(valor), donde.push(`${columna} > $${valores.length}`), consulta),
            gte: (columna, valor) => (valores.push(valor), donde.push(`${columna} >= $${valores.length}`), consulta),
            order: (columna) => (orden.push(columna), consulta),
            range: (desde, hasta) => ((pagina = ` limit ${hasta - desde + 1} offset ${desde}`), consulta),
            then: (bien, mal) => respuesta(como(usuario,
              `select to_jsonb(t) as fila from moss.${tabla} t${donde.length ? ` where ${donde.join(' and ')}` : ''}${orden.length ? ` order by ${orden.join(', ')}` : ''}${pagina}`,
              valores).then((r) => r.rows.map((f) => f.fila))).then(bien, mal),
          };
          return consulta;
        },
        upsert(filas, { onConflict, ignoreDuplicates = false }) {
          const lista = Array.isArray(filas) ? filas : [filas];
          const columnas = [...new Set(lista.flatMap((f) => Object.keys(f)))];
          const alChocar = ignoreDuplicates ? 'do nothing' : `do update set ${columnas.map((c) => `${c} = excluded.${c}`).join(', ')}`;
          return respuesta(como(usuario, `insert into moss.${tabla} (${columnas}) select ${columnas} from jsonb_populate_recordset(null::moss.${tabla}, $1::jsonb) on conflict (${onConflict}) ${alChocar}`, [JSON.stringify(lista)]));
        },
      };
    },
    rpc(funcion, argumentos = {}) {
      const nombres = Object.keys(argumentos);
      // null es NULL, como en PostgREST (crear una meta va con p_id null).
      const valores = nombres.map((n) => (argumentos[n] === null || typeof argumentos[n] === 'string' ? argumentos[n] : JSON.stringify(argumentos[n])));
      return respuesta(como(usuario, `select moss.${funcion}(${nombres.map((n, i) => `${n} => $${i + 1}`).join(', ')}) as r`, valores).then((r) => r.rows[0].r));
    },
  };
}

// Empieza ayer a la tarde en Montevideo.
let reloj = Date.parse('2026-10-20T19:00:00Z');
const pasa = (minutos = 1) => { reloj += minutos * 60_000; };
const todosLosDias = [0, 1, 2, 3, 4, 5, 6];
const habito = (id, orden) => ({ id, nombre: id, icono: 'star', dias: todosLosDias, fuente: { tipo: 'manual' }, orden, desde: '2026-10-19' });

/**
 * Un teléfono de un usuario: su almacén (en SQLite, como en el iPhone, o en memoria), el reloj de
 * todos y su sincronización, con un espía en el medio.
 */
async function telefono(usuario, semillaPropia, conSQLite = false) {
  const almacen = crearAlmacen({
    abrir: conSQLite ? () => repositorioSQLite() : async () => repositorioEnMemoria(), catalogo, ahora: () => new Date(reloj), zona: () => 'America/Montevideo',
    sembrar: () => [habito('meditar', 0), habito('leer', 1), habito('agua', 2)], nuevaSemilla: () => semillaPropia,
  });
  await almacen.iniciar();
  const remoto = remotoSupabase(clienteDe(usuario));
  const espia = {
    subidas: [], bajada: null, fallar: false, durante: null,
    async subir(cambios) {
      if (espia.fallar) {
        espia.fallar = false;
        throw new Error('sin conexión');
      }
      espia.subidas.push(cambios);
      espia.durante?.();
      espia.durante = null;
      await remoto.subir(cambios);
    },
    async bajar(...argumentos) {
      espia.bajada = await remoto.bajar(...argumentos);
      return espia.bajada;
    },
    borrado: () => remoto.borrado(),
  };
  return { almacen, espia, sinc: crearSincronizador({ almacen, remoto: espia, usuario }) };
}
const hechosDeHoy = (t) => t.almacen.estado().dias.get(t.almacen.estado().hoy).hechos.join();
const pendiente = async (t) => !sinCambios(await t.almacen.enCola((r) => r.pendientes()));
const enLaCuenta = async (sql) => Number((await db.query(sql.replaceAll('$U', `'${C}'`))).rows[0].n);

// El teléfono A guarda en SQLite, con el repositorio del iPhone; los otros, en memoria.
const a = await telefono(C, 'semilla-a', true);
a.almacen.marcar('meditar', true, 'toque');
a.almacen.responderCuestionario({ edad: 36, sexo: 'm', alturaCm: 178, pesoKg: 80, actividad: 'algo', objetivo: 'mantener', ritmo: 'recomendado' });
await a.sinc.vuelta();
comprobar(
  (await enLaCuenta('select count(*) as n from moss.habitos where usuario = $U')) === 3
    && (await enLaCuenta('select count(*) as n from moss.marcas where usuario = $U')) === 1
    && (await enLaCuenta('select count(*) as n from moss.dias where usuario = $U')) === 1
    && (await enLaCuenta('select count(*) as n from moss.periodos where usuario = $U')) === 7
    && (await enLaCuenta('select count(*) as n from moss.logros where usuario = $U')) >= 1
    && (await enLaCuenta(`select count(*) as n from moss.perfiles where usuario = $U and semilla = 'semilla-a' and nacimiento = 1990`)) === 1
    && (await enLaCuenta('select count(*) as n from moss.metas where usuario = $U')) === 1
    && (await enLaCuenta('select count(*) as n from moss.pesos where usuario = $U')) === 1
    && !(await pendiente(a)),
  'app: un teléfono sube hábitos, constelaciones, marcas, días, logros, semilla, perfil, meta y peso, y no le queda nada pendiente',
);

const b = await telefono(C, 'semilla-b');
await b.sinc.vuelta();
const deB = b.almacen.estado();
comprobar(
  deB.semilla === 'semilla-a' && mismosPeriodos(deB.periodos, a.almacen.estado().periodos) && hechosDeHoy(b) === 'meditar'
    && deB.logros.some((l) => l.id === 'primeraLuz') && deB.perfil?.nacimiento === 1990 && deB.metas[0]?.kcal === a.almacen.estado().metas[0].kcal
    && deB.pesos[0]?.kg === 80 && (await enLaCuenta(`select count(*) as n from moss.perfiles where usuario = $U and semilla = 'semilla-a'`)) === 1,
  'app: un teléfono nuevo baja todo antes de subir: semilla, constelaciones, lo hecho hoy, logros, perfil, meta y peso',
);
comprobar(b.espia.subidas.every((c) => !c.marcas.length && !c.periodos && !c.semilla && !c.perfil && !c.metas.length), 'app: lo que bajó no vuelve a subir');

// Lo que se come, entre los dos teléfonos: lo comido, el agua, una comida guardada, un favorito y
// la cena copiada a mañana, que queda planificada.
pasa();
const hoyA = a.almacen.estado().hoy;
const banana = { fuente: 'base', ref: '1105314', nombre: 'Banana', cantidad: { porcion: '1 mediana', gramosPorcion: 118, veces: 1 }, valores: { kcal: 105.02, proteina: 1.29, carbohidratos: 26.95, grasas: 0.39, fibra: 3.07 } };
const [cena] = a.almacen.registrar([{ ...banana, estimado: true }, itemRapido('Alfajor', { kcal: 250, proteina: 3, carbohidratos: 35, grasas: 11 })], { comida: 'cena' });
a.almacen.sumarAgua();
a.almacen.guardarReceta({ tipo: 'comida', nombre: 'Merienda', items: [banana], porciones: 1, pesoFinal: null });
a.almacen.ponerFavorito('base', '1105314', true);
a.almacen.copiar({ dia: hoyA, comida: 'cena' }, { dia: '2026-10-21' });
await a.sinc.vuelta();
await b.sinc.vuelta();
const comidaDeB = b.almacen.estado();
comprobar(
  delDia(comidaDeB.registros.values(), hoyA).map((r) => r.nombre).join() === 'Banana,Alfajor'
    && comidaDeB.registros.get(cena.id)?.valores.fibra === 3.07 && comidaDeB.registros.get(cena.id)?.estimado === true
    && delDia(comidaDeB.registros.values(), '2026-10-21').every((r) => r.planificado) && delDia(comidaDeB.registros.values(), '2026-10-21').length === 2
    && aguaDelDia(comidaDeB.agua.values(), hoyA) === 250 && [...comidaDeB.recetas.values()][0]?.items[0]?.nombre === 'Banana'
    && [...comidaDeB.favoritos.values()][0]?.favorito === true && !(await pendiente(b)),
  'app: lo comido, el agua, las comidas guardadas y los favoritos llegan al otro teléfono, con lo planificado y lo que fue a ojo',
);
pasa();
b.almacen.borrarRegistro(cena.id);
await b.sinc.vuelta();
await a.sinc.vuelta();
comprobar(
  delDia(a.almacen.estado().registros.values(), hoyA).map((r) => r.nombre).join() === 'Alfajor'
    && (await enLaCuenta(`select count(*) as n from moss.registros where usuario = $U and id = '${cena.id}' and borrado`)) === 1,
  'app: lo que se borra en un teléfono se borra en el otro, y en la cuenta queda la marca',
);

// Progreso: las medidas y la estrategia (el peso meta y el día del control) llegan al otro teléfono.
pasa();
a.almacen.guardarMedidas({ cintura: 85.5, cuello: 38, brazo: 999 });
a.almacen.ponerEstrategia({ pesoMeta: 71, diaDelControl: 4, estilo: 'bajaEnCarbohidratos', semana: { altos: [6, 0], extra: 300 } });
await a.sinc.vuelta();
await b.sinc.vuelta();
const medidasDeB = b.almacen.estado().medidas.get(hoyA);
comprobar(
  medidasDeB?.cintura === 85.5 && medidasDeB?.cuello === 38 && medidasDeB?.brazo === undefined
    && b.almacen.estado().perfil?.pesoMeta === 71 && b.almacen.estado().perfil?.diaDelControl === 4
    && b.almacen.estado().perfil?.semana?.altos.join() === '6,0' && b.almacen.estado().perfil?.semana?.extra === 300
    && b.almacen.estado().metas.some((m) => m.motivo === 'objetivo') && !(await pendiente(b)),
  'app: las medidas (sin lo imposible), el peso meta, el día del control, la semana repartida y las metas del reparto nuevo llegan al otro teléfono',
);

// El plan de comidas: cómo comes y lo armado (con su opción) llegan al otro teléfono; «Comí esto» también.
pasa();
a.almacen.ponerComer({ dieta: 'vegetariana', alergias: ['mani'], comidas: 3, tiempo: 'poco', noMeGusta: ['pollo-arroz'], meGusta: [] });
const armada = { comida: 'almuerzo', opcion: 'lentejas', items: [banana], valores: banana.valores };
const [delAlmuerzo] = a.almacen.planificar(hoyA, [armada], () => 13 * 60);
await a.sinc.vuelta();
await b.sinc.vuelta();
const planDeB = b.almacen.estado();
comprobar(
  planDeB.perfil?.comer?.dieta === 'vegetariana' && planDeB.perfil?.comer?.noMeGusta.join() === 'pollo-arroz'
    && planDeB.registros.get(delAlmuerzo.id)?.plan === 'lentejas' && planDeB.registros.get(delAlmuerzo.id)?.planificado === true && !(await pendiente(b)),
  'app: cómo comes y lo que armó el plan (planificado aunque sea hoy, con su opción) llegan al otro teléfono',
);
pasa();
b.almacen.confirmarComida(hoyA, 'almuerzo');
await b.sinc.vuelta();
await a.sinc.vuelta();
comprobar(a.almacen.estado().registros.get(delAlmuerzo.id)?.planificado === false, 'app: «Comí esto» en un teléfono queda anotado en el otro');

// Sueño: la cara de la mañana y la hora confirmada de una noche sin reloj llegan al otro teléfono, con sus despertares
// (y la marca del de madrugada, que no lleva migración: va dentro de la lista).
pasa();
a.almacen.ponerCara(hoyA, 4);
const despertaresDeA = [
  { desde: new Date(Date.parse(`${hoyA}T06:00:00Z`)).toISOString(), hasta: new Date(Date.parse(`${hoyA}T06:35:00Z`)).toISOString() },
  { desde: new Date(Date.parse(`${hoyA}T08:00:00Z`)).toISOString(), hasta: new Date(Date.parse(`${hoyA}T08:40:00Z`)).toISOString(), madrugada: true },
];
a.almacen.ponerHoraDeLaNoche(hoyA, {
  dormirse: new Date(Date.parse(`${hoyA}T03:30:00Z`)).toISOString(), despertar: new Date(Date.parse(`${hoyA}T11:10:00Z`)).toISOString(), origen: 'corregida', confianza: 'media',
  estimada: { dormirse: new Date(Date.parse(`${hoyA}T03:00:00Z`)).toISOString(), despertar: new Date(Date.parse(`${hoyA}T11:10:00Z`)).toISOString(), despertares: despertaresDeA },
});
await a.sinc.vuelta();
await b.sinc.vuelta();
const nocheDeB = b.almacen.estado().noches.get(hoyA);
comprobar(
  nocheDeB?.cara === 4 && nocheDeB?.hora?.origen === 'corregida' && nocheDeB?.hora?.confianza === 'media'
    && nocheDeB?.hora?.estimada && Date.parse(nocheDeB.hora.estimada.dormirse) === Date.parse(`${hoyA}T03:00:00Z`)
    && JSON.stringify(nocheDeB.hora.estimada.despertares) === JSON.stringify(despertaresDeA) && !(await pendiente(b)),
  'app: la cara de la mañana y la hora corregida de la noche (con lo que había estimado el teléfono y sus despertares) llegan al otro teléfono, sin volver a subir',
);

// Tu nombre (0009_perfil.sql): el que trajo Apple llega al otro teléfono, y el que escribes le gana, sin tocar el perfil.
pasa();
a.almacen.ponerNombre('Agustín Conde', true);
await a.sinc.vuelta();
await b.sinc.vuelta();
const nombreDeApple = b.almacen.estado().nombre?.valor;
pasa();
b.almacen.ponerNombre('Agus');
await b.sinc.vuelta();
await a.sinc.vuelta();
comprobar(
  nombreDeApple === 'Agustín Conde' && a.almacen.estado().nombre?.valor === 'Agus' && a.almacen.estado().perfil?.nacimiento === 1990
    && (await enLaCuenta(`select count(*) as n from moss.perfiles where usuario = $U and nombre = 'Agus' and nacimiento = 1990`)) === 1
    && !(await pendiente(a)) && !(await pendiente(b)),
  'app: tu nombre llega al otro teléfono, el que escribes le gana al que trajo Apple y el perfil queda',
);

// Los dos sin conexión el resto del día, cada uno marca algo distinto; se sincronizan al otro día.
pasa();
a.almacen.marcar('agua', true, 'toque');
pasa();
b.almacen.marcar('leer', true, 'toque');
const ayer = a.almacen.estado().hoy;
reloj = Date.parse('2026-10-21T15:00:00Z');
a.almacen.revisarDia();
b.almacen.revisarDia();
await a.sinc.vuelta();
await b.sinc.vuelta();
await a.sinc.vuelta();
comprobar(
  [a, b].every((t) => t.almacen.estado().dias.get(ayer)?.hechos.join() === 'meditar,leer,agua')
    && (await enLaCuenta(`select count(*) as n from moss.dias where usuario = $U and clave = '${ayer}' and hechos = '{meditar,leer,agua}' and completo`)) === 1,
  'app: si dos teléfonos marcaron cosas distintas el mismo día sin conexión, ese día junta lo de los dos',
);

pasa();
b.almacen.marcar('leer', true, 'toque');
await b.sinc.vuelta();
await a.sinc.vuelta();
comprobar(hechosDeHoy(a) === 'leer', 'app: lo que se marca en un teléfono llega al otro');

pasa();
a.almacen.marcar('agua', true, 'toque');
pasa();
b.almacen.marcar('agua', false, 'deshacer');
await b.sinc.vuelta();
await a.sinc.vuelta();
await b.sinc.vuelta();
comprobar(
  hechosDeHoy(a) === 'leer' && hechosDeHoy(b) === 'leer'
    && (await enLaCuenta(`select count(*) as n from moss.marcas where usuario = $U and dia = '2026-10-21' and habito = 'agua' and not hecho`)) === 1
    && (await enLaCuenta(`select count(*) as n from moss.dias where usuario = $U and clave = '2026-10-21' and hechos = '{leer}'`)) === 1,
  'app: entre dos cambios del mismo hábito gana el más nuevo, aunque el viejo suba último',
);

pasa();
a.espia.fallar = true;
a.almacen.marcar('agua', true, 'toque');
const fallo = await a.sinc.vuelta().then(() => false, () => true);
comprobar(fallo && (await pendiente(a)), 'app: si la subida falla, lo hecho queda pendiente');
a.espia.durante = () => a.almacen.marcar('leer', false, 'deshacer');
await a.sinc.vuelta(false);
comprobar(await pendiente(a), 'app: lo que se marca mientras sube queda pendiente para la próxima');
await a.sinc.vuelta(false);
comprobar(
  !(await pendiente(a)) && (await enLaCuenta(`select count(*) as n from moss.marcas where usuario = $U and dia = '2026-10-21' and hecho`)) === 1
    && (await enLaCuenta(`select count(*) as n from moss.marcas where usuario = $U and dia = '2026-10-21' and habito = 'agua' and hecho`)) === 1,
  'app: y en la próxima sube todo',
);

// Lo ya bajado no vuelve a bajar: con los dos teléfonos al día, se hace viejo todo lo de la cuenta y se pide lo nuevo.
await b.sinc.vuelta();
await db.exec(`set session_replication_role = replica;
  ${['perfiles', 'habitos', 'marcas', 'dias', 'metas', 'pesos', 'registros', 'recetas', 'propios', 'favoritos', 'agua', 'medidas', 'noches'].map((t) => `update moss.${t} set recibido = now() - interval '1 hour';`).join(' ')}
  set session_replication_role = origin;`);
await a.sinc.vuelta();
const vacia = a.espia.bajada.datos;
pasa();
b.almacen.marcar('meditar', true, 'toque');
await b.sinc.vuelta();
await a.sinc.vuelta();
const nueva = a.espia.bajada.datos;
comprobar(
  !vacia.habitos.length && !vacia.marcas.length && !vacia.dias.length && !vacia.perfil && !vacia.semilla && !vacia.metas.length && !vacia.pesos.length
    && !vacia.registros.length && !vacia.agua.length && !vacia.recetas.length && !vacia.favoritos.length && !vacia.medidas.length && !vacia.noches.length
    && !vacia.nombre && !nueva.habitos.length && nueva.marcas.length === 1 && nueva.dias.length === 1 && hechosDeHoy(a) === 'meditar,agua' && hechosDeHoy(b) === 'meditar,agua',
  'app: al volver, baja solo lo que cambió desde la última vez',
);

// Un teléfono nuevo con años de historia: Supabase devuelve de a mil filas.
await db.query(`insert into moss.dias (usuario, clave, constelacion, habitos, hechos, luz, completo)
  select $1, d::date, null, '{meditar}', '{meditar}', 3, true from generate_series('2022-01-01'::date, '2026-01-31'::date, interval '1 day') as d`, [C]);
await db.query(`insert into moss.registros (usuario, id, dia, comida, momento, fuente, nombre, kcal, proteina, carbohidratos, grasas)
  select $1, 'viejo-' || d::date, d::date, 'cena', d, 'rapida', 'Pizza', 800, 30, 90, 35 from generate_series('2025-01-01'::date, '2025-12-31'::date, interval '1 day') as d`, [C]);
const historia = await enLaCuenta('select count(*) as n from moss.dias where usuario = $U');
const c = await telefono(C, 'semilla-c');
await c.sinc.vuelta();
comprobar(historia > 1000 && c.almacen.estado().dias.size === historia, `app: un teléfono nuevo baja todos los días aunque sean miles (${historia})`);
comprobar(
  c.almacen.estado().registros.has(cena.id) && ![...c.almacen.estado().registros.keys()].some((id) => id.startsWith('viejo-')),
  'app: de lo comido, un teléfono nuevo baja solo los últimos cuatro meses; lo viejo queda en la cuenta',
);
comprobar(c.almacen.estado().nombre?.valor === 'Agus' && !(await c.almacen.enCola((r) => r.pendientes())).nombre, 'app: un teléfono nuevo baja tu nombre, sin volver a subirlo');

// «Borrar mis datos» en un teléfono llega al otro (0018_borrados.sql). Una cuenta solo para esto.
const F = '00000000-0000-4000-8000-00000000000f';
await db.exec(`insert into auth.users (id) values ('${F}')`);
const enLaDeF = async (donde) => Number((await db.query(`select count(*) as n from moss.marcas where usuario = $1 and ${donde}`, [F])).rows[0].n);
pasa();
const fa = await telefono(F, 'semilla-fa');
fa.almacen.marcar('meditar', true, 'toque');
fa.almacen.responderCuestionario({ edad: 30, sexo: 'f', alturaCm: 165, pesoKg: 60, actividad: 'algo', objetivo: 'mantener', ritmo: 'recomendado' });
await fa.sinc.vuelta();
const fb = await telefono(F, 'semilla-fb');
await fb.sinc.vuelta();
const fbLaConocia = fb.almacen.estado().perfil?.alturaCm === 165 && hechosDeHoy(fb) === 'meditar';
// Marcado en fb antes de enterarse: es de antes del borrado.
pasa();
fb.almacen.marcar('leer', true, 'toque');
// fa borra sus datos como Perfil: en la cuenta, su teléfono de cero y una sincronización nueva, que sigue usándose.
pasa();
await fa.sinc.terminar();
await clienteDe(F).rpc('borrar_mis_datos');
await fa.almacen.olvidarTodo();
const faDeNuevo = crearSincronizador({ almacen: fa.almacen, remoto: fa.espia, usuario: F });
await faDeNuevo.vuelta();
pasa();
fa.almacen.marcar('agua', true, 'toque');
await faDeNuevo.vuelta();
await fb.sinc.vuelta();
pasa();
fb.almacen.marcar('meditar', true, 'toque');
await fb.sinc.vuelta();
await faDeNuevo.vuelta();
comprobar(
  fbLaConocia && fb.almacen.estado().perfil === null && !fb.almacen.estado().entradaHecha && (await enLaDeF(`habito = 'leer'`)) === 0
    && hechosDeHoy(fa) === 'meditar,agua' && hechosDeHoy(fb) === 'meditar,agua' && (await enLaDeF('hecho')) === 2,
  'app: «borrar mis datos» en un teléfono llega al otro: olvida lo suyo sin volver a subirlo y baja lo nuevo; el que borró no olvida dos veces',
);

const intruso = crearSincronizador({ almacen: a.almacen, remoto: remotoSupabase(clienteDe(B)), usuario: B });
const sincronizo = await intruso.vuelta();
comprobar(!sincronizo && intruso.deOtraCuenta() && (await db.query(`select count(*) as n from moss.habitos where usuario = '${B}'`)).rows[0].n === 0, 'app: los datos de un teléfono nunca se mezclan con otra cuenta');

// El catálogo del servidor (0004_medir.sql), como lo baja el teléfono: con su porción y su densidad.
const { actualizarCatalogo, filasDelCatalogo } = await import('../src/comida/catalogoLocal.ts');
await actualizarCatalogo(clienteDe(B));
const delCatalogo = (await filasDelCatalogo()).find((f) => f.id === -200001);
comprobar(delCatalogo?.nombre_es === 'Leche entera' && delCatalogo.densidad === 1.03 && delCatalogo.porciones[0]?.gramos === 206 && delCatalogo.codigos[0] === '7730000000001',
  'app: el teléfono baja el catálogo del servidor, con sus porciones, su densidad y sus códigos');

// ------------------------------------------------------------ 8. El vínculo con Ascent (0008_vinculo.sql)
// Cuentas nuevas, cada una con su perfil de Ascent sin nombre (lo crea el disparador, como en Ascent):
// MOSS es la de Moss (con Apple), ASCENT la de Ascent (con el correo), OTRA otra cuenta de Moss que
// nunca usó Ascent, SOLA una que usa las dos apps con la misma cuenta y TERCERO, alguien más.
const [MOSS, ASCENT, OTRA, SOLA, TERCERO] = ['e1', 'e2', 'e3', 'e4', 'e5'].map((x) => `00000000-0000-4000-8000-0000000000${x}`);
await db.exec(`insert into auth.users (id) values ('${MOSS}'), ('${ASCENT}'), ('${OTRA}'), ('${SOLA}'), ('${TERCERO}');
  update public.profiles set username = 'agus', racha_actual = 37, umbral_estancamiento = 3 where id = '${ASCENT}';
  update public.profiles set username = 'sola', racha_actual = 4 where id = '${SOLA}';
  update public.profiles set username = 'tercero', racha_actual = 200, umbral_estancamiento = 8 where id = '${TERCERO}';
  insert into public.ejercicios (id, nombre, grupo, creado_por) values ('sentadilla', 'Sentadilla', 'piernas', null), ('press_mancuernas', 'Press con mancuernas', 'pecho', null),
    ('dominadas', 'Dominadas', 'espalda', null), ('flexiones', 'Flexiones', 'pecho', null), ('cinta', 'Cinta', 'cardio', null), ('propio_abc', 'Mi máquina', 'espalda', '${ASCENT}'),
    ('propio_ajeno', 'La máquina del tercero', 'pecho', '${TERCERO}');`);
// La rutina activa de ASCENT, con lo roto que Ascent tira (rutina_dias_limpios): el domingo un propio suyo y uno
// ajeno (copiado de un amigo); el lunes series de texto, un ejercicio vacío, un número suelto y la cinta con
// minutos; el martes descanso con un ejercicio que no cuenta; el miércoles series con decimales y repeticiones de
// más; el jueves vacío y los demás faltan. Además, una rutina suya que no está activa y la de TERCERO.
await db.query(`insert into public.rutinas (user_id, nombre, activa, dias) values ($1, 'Vieja', false, $2), ($1, 'Empuje y piernas', true, $3), ($4, 'Del tercero', true, $2)`, [
  ASCENT, JSON.stringify([{ descanso: false, ejercicios: [{ ejercicio: 'flexiones', series: 9 }] }]),
  JSON.stringify([
    { descanso: false, ejercicios: [{ ejercicio: 'propio_abc', series: 4 }, { ejercicio: 'propio_ajeno', series: 3 }] },
    { ejercicios: [{ ejercicio: 'sentadilla', series: 3, reps: 5 }, { ejercicio: 'press_mancuernas', series: '4' }, { ejercicio: '' }, 5, { ejercicio: 'cinta', series: 0, minutos: 30 }] },
    { descanso: true, ejercicios: [{ ejercicio: 'sentadilla', series: 3 }] },
    { descanso: 'no', ejercicios: [{ ejercicio: 'sentadilla', series: 2.6, reps: 150 }, { ejercicio: 'dominadas', series: 120, reps: 8 }] },
    {},
  ]),
  TERCERO,
]);
const diaDeAscent = async (usuario, fecha, descanso = false) => (await db.query('insert into public.logs (user_id, fecha, es_descanso) values ($1, $2, $3) returning id', [usuario, fecha, descanso])).rows[0].id;
const sesionDeAscent = (usuario, log, { inicio, minutos = null, estado = 'terminada', series, bloques, copiada = false }) => db.query(
  'insert into public.sesiones (user_id, log_id, inicio, fin, estado, series, bloques, copiada) values ($1, $2, $3, $4, $5, $6, $7, $8)',
  [usuario, log, inicio, minutos === null ? null : new Date(Date.parse(inicio) + minutos * 60_000).toISOString(), estado, series, JSON.stringify(bloques), copiada]);
// ASCENT: el 20 una sesión abandonada (que no cuenta, como en Ascent; con bloques rotos, que igual se ignorarían) y una de 55 minutos con barra,
// mancuernas y lastre; el 21 una de 3 minutos (no cuenta como duración) con el peso del cuerpo y otra
// con un ejercicio propio de un lado por vez; el 22 descanso; el 23 anotado sin cronómetro; el 24 un
// descanso con una sesión que todavía corre; y uno viejo, de septiembre.
const veinte = await diaDeAscent(ASCENT, '2026-10-20');
await sesionDeAscent(ASCENT, veinte, { inicio: '2026-10-20T20:30:00Z', estado: 'abandonada', series: 1,
  bloques: [5, { ejercicio: 3, series: 2 }, { ejercicio: 'sentadilla', series: 'abc' }, { ejercicio: 'sentadilla', series: -1, pesos: [10] }] });
await sesionDeAscent(ASCENT, veinte, { inicio: '2026-10-20T21:00:00Z', minutos: 55, series: 7, bloques: [
  { ejercicio: 'sentadilla', series: 3, pesos: [100, 100, 105], reps: [5, 5, 3], carga: 'total' },
  { ejercicio: 'press_mancuernas', series: 2, pesos: [30, null], carga: 'par' },
  { ejercicio: 'dominadas', series: 2, pesos: [10], reps: [8, 'x'], carga: 'lastre' }] });
const veintiuno = await diaDeAscent(ASCENT, '2026-10-21');
await sesionDeAscent(ASCENT, veintiuno, { inicio: '2026-10-21T11:00:00Z', minutos: 3, series: 2, bloques: [{ ejercicio: 'flexiones', series: 2, pesos: [20, 20], carga: 'corporal' }] });
await sesionDeAscent(ASCENT, veintiuno, { inicio: '2026-10-21T22:00:00Z', minutos: 40, series: 4,
  bloques: [{ ejercicio: 'propio_abc', series: 4, pesos: [50, 50, '55', true], reps: [10, 10, 8.5, 1000], carga: 'una' }] });
await diaDeAscent(ASCENT, '2026-10-22', true);
await diaDeAscent(ASCENT, '2026-10-23');
await sesionDeAscent(ASCENT, await diaDeAscent(ASCENT, '2026-10-24', true), { inicio: '2026-10-24T12:00:00Z', estado: 'corriendo', series: 3, bloques: [{ ejercicio: 'cinta', series: 1, minutos: 30 }] });
await sesionDeAscent(ASCENT, await diaDeAscent(ASCENT, '2026-09-01'), { inicio: '2026-09-01T21:00:00Z', minutos: 60, series: 5, bloques: [{ ejercicio: 'sentadilla', series: 5, pesos: [90, 90, 90, 90, 90] }] });
await db.exec(`insert into public.prs (user_id, ejercicio, peso, reps, es_real, fecha) values
    ('${ASCENT}', 'sentadilla', 140, 1, true, '2026-06-01'), ('${ASCENT}', 'sentadilla', 115, 5, false, '2026-10-15'),
    ('${ASCENT}', 'press_mancuernas', 32, 8, false, '2026-10-18'), ('${ASCENT}', 'dominadas', 20, 3, false, '2026-05-01'), ('${ASCENT}', 'dominadas', 10, 5, false, '2026-10-19');
  insert into public.weights (user_id, fecha, valor) values ('${ASCENT}', '2026-10-20', 80), ('${ASCENT}', '2026-10-21', 79.8), ('${ASCENT}', '2026-10-23', 79.5), ('${ASCENT}', '2026-09-10', 82);
  insert into moss.pesos (usuario, fecha, kg, origen, momento) values ('${MOSS}', '2026-10-21', 79.6, 'salud', now()), ('${MOSS}', '2026-10-22', 79.7, 'manual', now()), ('${MOSS}', '2026-09-15', 81, 'manual', now());
  insert into public.prs (user_id, ejercicio, peso, reps, es_real, fecha) values ('${TERCERO}', 'sentadilla', 250, 1, true, '2026-10-25');
  insert into public.weights (user_id, fecha, valor) values ('${TERCERO}', '2026-10-25', 95), ('${SOLA}', '2026-10-22', 60);
  insert into moss.pesos (usuario, fecha, kg, origen, momento) values ('${TERCERO}', '2026-10-25', 94, 'manual', now()), ('${SOLA}', '2026-10-23', 59.5, 'manual', now());`);
await sesionDeAscent(TERCERO, await diaDeAscent(TERCERO, '2026-10-25'), { inicio: '2026-10-25T21:00:00Z', minutos: 70, series: 4, bloques: [{ ejercicio: 'sentadilla', series: 4, pesos: [200, 200, 200, 200] }] });
await sesionDeAscent(SOLA, await diaDeAscent(SOLA, '2026-10-22'), { inicio: '2026-10-22T09:00:00Z', minutos: 30, series: 2, bloques: [{ ejercicio: 'press_mancuernas', series: 2, pesos: [10, 10], carga: 'par' }] });

const vinculos = async () => (await db.query('select moss, ascent, origen from moss.vinculo order by desde, moss')).rows.map((v) => `${v.moss.slice(-2)}-${v.ascent.slice(-2)}-${v.origen}`).join();
const vincularConLaClave = (cuentaMoss, cuentaAscent, origen) => db.transaction(async (tx) => {
  await tx.exec('set local role service_role');
  return (await tx.query('select moss.vincular_cuentas(cuenta_moss => $1, cuenta_ascent => $2, origen => $3) as r', [cuentaMoss, cuentaAscent, origen])).rows[0].r;
});
const errorAlVincular = (...argumentos) => vincularConLaClave(...argumentos).then(() => null, (e) => e.message);
const estadoDe = async (u) => (await como(u, 'select moss.estado_del_vinculo() as r')).rows[0].r;
const sesionesDe = async (u, desde = '2026-10-01') => (await como(u, 'select moss.ascent_sesiones($1) as r', [desde])).rows[0].r;
const marcasDe = async (u, desde = '2026-09-01') => (await como(u, 'select moss.ascent_marcas($1) as r', [desde])).rows[0].r;
const pesosDe = async (u, app = 'moss', desde = '2026-10-01') => (await como(u, 'select moss.pesos_compartidos($1, $2) as r', [desde, app])).rows[0].r;
const pesosEnTexto = (lista) => lista.map((p) => `${p.fecha} ${Number(p.kg)} ${p.de}`).join(', ');
const rutinaDe = async (u) => (await como(u, 'select moss.ascent_rutina() as r')).rows[0].r;
const ajustesDe = async (u) => (await como(u, 'select moss.ascent_ajustes() as r')).rows[0].r;
/** La rutina en una línea: cada día con su número, «descanso» o sus ejercicios (id:nombre:grupo:series, y minutos o repeticiones). */
const rutinaEnTexto = (r) => r && `${r.nombre} | ${r.dias.map((d) => `${d.dia} ${d.descanso ? 'descanso' : d.ejercicios.map((e) => `${e.id}:${e.nombre}:${e.musculos.join('/')}:${e.series}${'minutos' in e ? `:${e.minutos}min` : ''}${'reps' in e ? `:${e.reps}reps` : ''}`).join(' ')}`).join(' | ')}`;

comprobar(
  JSON.stringify(await estadoDe(MOSS)) === JSON.stringify({ desde: null, nombre: null, vinculada: false })
    && !(await sesionesDe(MOSS)).length && !(await marcasDe(MOSS, '2000-01-01')).length && !(await pesosDe(MOSS)).length
    && (await rutinaDe(MOSS)) === null && (await ajustesDe(MOSS)) === null,
  'vínculo: sin vincular, no está vinculada y las lecturas cruzadas no devuelven nada',
);
comprobar(
  await falla('anon', 'select moss.ascent_rutina()') && await falla('anon', 'select moss.ascent_ajustes()')
    && await falla(MOSS, 'select * from public.rutinas') && await falla(MOSS, 'select racha_actual from public.profiles'),
  'vínculo: sin sesión no se pide la rutina ni los ajustes, y las tablas de Ascent no se leen directo',
);
comprobar(
  await falla(MOSS, `insert into moss.vinculo (moss, ascent, origen) values ('${MOSS}', '${ASCENT}', 'moss')`)
    && await falla(MOSS, `select moss.vincular_cuentas('${MOSS}', '${ASCENT}', 'moss')`) && await falla('anon', `select moss.vincular_cuentas('${MOSS}', '${ASCENT}', 'moss')`)
    && await falla('anon', 'select moss.estado_del_vinculo()') && await falla('anon', `select moss.ascent_sesiones('2026-10-01')`) && !(await vinculos()),
  'vínculo: nadie lo escribe desde la app, ni en la tabla ni con moss.vincular_cuentas (solo la clave de servicio); sin sesión no se pregunta nada',
);
comprobar(
  (await errorAlVincular(MOSS, OTRA, 'moss')) === 'sin_ascent' && (await errorAlVincular(MOSS, ASCENT, 'web')) === 'pedido' && (await errorAlVincular(MOSS, null, 'moss')) === 'pedido' && !(await vinculos()),
  'vínculo: la cuenta de Ascent tiene que tener nombre de usuario (si no, sin_ascent), y sin las dos cuentas o desde otra app no se vincula',
);
const vinculoNuevo = await vincularConLaClave(MOSS, ASCENT, 'moss');
const estadoDeMoss = await estadoDe(MOSS);
comprobar(
  vinculoNuevo?.nombre === 'agus' && (await vinculos()) === 'e1-e2-moss' && estadoDeMoss.vinculada === true && estadoDeMoss.nombre === 'agus' && !Number.isNaN(Date.parse(estadoDeMoss.desde))
    && JSON.stringify(await estadoDe(ASCENT)) === JSON.stringify(estadoDeMoss) && (await estadoDe(TERCERO)).vinculada === false,
  'vínculo: se vincula una cuenta de Moss con una de Ascent, y las dos ven el mismo estado (con el usuario de Ascent); un tercero no',
);
comprobar(
  (await como(MOSS, 'select * from moss.vinculo')).rows.length === 1 && (await como(ASCENT, 'select * from moss.vinculo')).rows.length === 1
    && !(await como(TERCERO, 'select * from moss.vinculo')).rows.length && await falla('anon', 'select * from moss.vinculo')
    && await falla(MOSS, `update moss.vinculo set origen = 'ascent'`) && await falla(ASCENT, 'delete from moss.vinculo') && (await vinculos()) === 'e1-e2-moss',
  'vínculo: cada cuenta ve solo su vínculo (de los dos lados) y nadie lo cambia ni lo borra directo',
);

const sesiones = await sesionesDe(MOSS);
const resumen = (lista) => lista.map((d) => `${d.fecha} ${d.series} ${Number(d.kilos)} ${Number(d.minutos)} ${d.inicio ? new Date(d.inicio).toISOString().slice(11, 16) : '-'}`).join(', ');
const ejerciciosDel = (fecha) => sesiones.find((d) => d.fecha === fecha)?.ejercicios.map((e) => `${e.id}:${e.nombre}:${e.musculos.join('/')}:${e.series.map((x) => `${x.kilos ?? '-'}x${x.reps ?? '-'}`).join(' ')}`).join(', ');
comprobar(
  // El 20, sin la sesión abandonada de las 20:30 (0021_sin_sesiones_abandonadas.sql): ni su serie ni su hora.
  resumen(sesiones) === '2026-10-20 7 375 55 21:00, 2026-10-21 6 200 40 11:00, 2026-10-23 0 0 0 -, 2026-10-24 3 0 0 12:00',
  `vínculo: los días de gimnasio de Ascent, juntando las sesiones de cada día (las abandonadas no cuentan; la que todavía corre, sí), con el peso movido como lo cuenta Ascent (${resumen(sesiones)})`,
);
const porSesion = sesiones.map((d) => d.sesiones.map((s) => `${new Date(s.inicio).toISOString().slice(11, 16)} ${Number(s.minutos)}`).join(' + ')).join(', ');
comprobar(
  // El 21, la de las 11:00 (3 minutos, que no cuentan) y la de las 22:00: juntas parecían una de 40 minutos a las 11:00.
  porSesion === '21:00 55, 11:00 0 + 22:00 40, , 12:00 0',
  `vínculo: cada sesión del día con su hora y lo que duró, en orden (0024_cada_sesion_del_dia.sql) (${porSesion})`,
);
comprobar(
  ejerciciosDel('2026-10-20') === 'sentadilla:Sentadilla:piernas:100x5 100x5 105x3, press_mancuernas:Press con mancuernas:pecho:60x- -x-, dominadas:Dominadas:espalda:10x8 -x-'
    && ejerciciosDel('2026-10-21') === 'flexiones:Flexiones:pecho:-x- -x-, propio_abc:Mi máquina:espalda:100x10 100x10 -x- -x-'
    && ejerciciosDel('2026-10-23') === '' && ejerciciosDel('2026-10-24') === 'cinta:Cinta:cardio:-x-',
  'vínculo: cada ejercicio con su nombre, su grupo y sus series (×2 con mancuernas o un lado por vez, el lastre solo, el peso del cuerpo sin número, lo roto afuera)',
);
const marcas = (lista) => lista.map((m) => `${m.fecha} ${m.ejercicio} ${Number(m.kilos)}x${m.reps}`).join(', ');
comprobar(
  marcas(await marcasDe(MOSS)) === '2026-05-01 Dominadas 20x3, 2026-06-01 Sentadilla 140x1, 2026-10-15 Sentadilla 115x5, 2026-10-18 Press con mancuernas 32x8, 2026-10-19 Dominadas 10x5'
    && marcas(await marcasDe(MOSS, '2026-10-16')) === '2026-05-01 Dominadas 20x3, 2026-06-01 Sentadilla 140x1, 2026-10-18 Press con mancuernas 32x8, 2026-10-19 Dominadas 10x5',
  'vínculo: las marcas desde una fecha y, de cada ejercicio, la mejor de siempre aunque sea de antes',
);
comprobar(
  pesosEnTexto(await pesosDe(MOSS)) === '2026-10-20 80 ascent, 2026-10-21 79.6 moss, 2026-10-22 79.7 moss, 2026-10-23 79.5 ascent'
    && pesosEnTexto(await pesosDe(ASCENT, 'ascent')) === '2026-10-20 80 ascent, 2026-10-21 79.8 ascent, 2026-10-22 79.7 moss, 2026-10-23 79.5 ascent'
    && pesosEnTexto(await pesosDe(MOSS, 'moss', '2026-09-01')).startsWith('2026-09-10 82 ascent, 2026-09-15 81 moss'),
  'vínculo: el peso de las dos apps junto, uno por día, desde las dos; el día que hay de las dos gana el de la app que pregunta',
);
const deMoss = JSON.stringify([await sesionesDe(MOSS, '2000-01-01'), await marcasDe(MOSS, '2000-01-01'), await pesosDe(MOSS, 'moss', '2000-01-01')]);
comprobar(
  !deMoss.includes('2026-10-25') && !deMoss.includes('250') && !/\b9[45]\b/.test(deMoss) && !(await sesionesDe(ASCENT)).length && !(await marcasDe(ASCENT)).length
    && !(await sesionesDe(TERCERO)).length && !(await marcasDe(TERCERO)).length && !(await pesosDe(TERCERO)).length,
  'vínculo: nunca llega nada de un tercero, y lo de Ascent lo lee solo la cuenta de Moss del vínculo',
);
const RUTINA_DE_ASCENT = 'Empuje y piernas | 0 propio_abc:Mi máquina:espalda:4 propio_ajeno:propio_ajeno::3'
  + ' | 1 sentadilla:Sentadilla:piernas:3:5reps press_mancuernas:Press con mancuernas:pecho:0 cinta:Cinta:cardio:0:30min'
  + ' | 2 descanso | 3 sentadilla:Sentadilla:piernas:3 dominadas:Dominadas:espalda:99:8reps | 4  | 5  | 6 ';
comprobar(
  rutinaEnTexto(await rutinaDe(MOSS)) === RUTINA_DE_ASCENT,
  `vínculo: la rutina activa de Ascent, los siete días con sus ejercicios (el nombre de un propio ajeno no llega), con las reglas de Ascent para lo roto (${rutinaEnTexto(await rutinaDe(MOSS))})`,
);
comprobar(
  JSON.stringify(await ajustesDe(MOSS)) === JSON.stringify({ racha: 37, umbral: 3 }),
  `vínculo: el umbral de estancamiento y la racha de la cuenta de Ascent (${JSON.stringify(await ajustesDe(MOSS))})`,
);
comprobar(
  (await rutinaDe(ASCENT)) === null && (await ajustesDe(ASCENT)) === null && (await rutinaDe(TERCERO)) === null && (await ajustesDe(TERCERO)) === null
    && !JSON.stringify(await rutinaDe(MOSS)).includes('tercero') && !JSON.stringify(await rutinaDe(MOSS)).includes('flexiones'),
  'vínculo: la rutina y los ajustes los lee solo la cuenta de Moss del vínculo: nunca los de un tercero ni una rutina que no está activa',
);
await db.query(`update public.rutinas set activa = false where user_id = $1`, [ASCENT]);
comprobar((await rutinaDe(MOSS)) === null && (await ajustesDe(MOSS))?.umbral === 3, 'vínculo: sin rutina activa en Ascent, la rutina es null y los ajustes siguen');
await db.query(`update public.rutinas set activa = true where user_id = $1 and nombre = 'Empuje y piernas'`, [ASCENT]);

await vincularConLaClave(OTRA, ASCENT, 'ascent');
comprobar(
  (await vinculos()) === 'e3-e2-ascent' && !(await estadoDe(MOSS)).vinculada && !(await sesionesDe(MOSS)).length && (await sesionesDe(OTRA)).length === 4
    && (await rutinaDe(MOSS)) === null && (await ajustesDe(MOSS)) === null && rutinaEnTexto(await rutinaDe(OTRA)) === RUTINA_DE_ASCENT,
  'vínculo: vincular otra vez borra el vínculo anterior de esa cuenta de Ascent, y la de Moss de antes deja de leerla',
);
await vincularConLaClave(SOLA, SOLA, 'moss');
comprobar(
  (await estadoDe(SOLA)).nombre === 'sola' && resumen(await sesionesDe(SOLA)) === '2026-10-22 2 40 30 09:00' && pesosEnTexto(await pesosDe(SOLA)) === '2026-10-22 60 ascent, 2026-10-23 59.5 moss'
    && (await vinculos()) === 'e3-e2-ascent,e4-e4-moss' && (await rutinaDe(SOLA)) === null && JSON.stringify(await ajustesDe(SOLA)) === JSON.stringify({ racha: 4, umbral: 6 }),
  'vínculo: la misma cuenta en las dos apps se vincula consigo misma y lee lo suyo de Ascent',
);
await vincularConLaClave(SOLA, ASCENT, 'moss');
comprobar((await vinculos()) === 'e4-e2-moss', 'vínculo: vincular borra los vínculos anteriores de las dos cuentas, de cualquier lado');
await como(ASCENT, 'select moss.desvincular()');
await como(ASCENT, 'select moss.desvincular()');
comprobar(!(await vinculos()) && !(await estadoDe(SOLA)).vinculada && await falla('anon', 'select moss.desvincular()'), 'vínculo: se desvincula desde cualquiera de los dos lados, y otra vez no pasa nada');

await vincularConLaClave(MOSS, ASCENT, 'moss');
await como(MOSS, 'select moss.borrar_mis_datos()');
comprobar(
  (await vinculos()) === 'e1-e2-moss' && pesosEnTexto(await pesosDe(MOSS)) === '2026-10-20 80 ascent, 2026-10-21 79.8 ascent, 2026-10-23 79.5 ascent' && (await sesionesDe(MOSS)).length === 4,
  'vínculo: «borrar mis datos de Moss» borra lo de Moss y no toca Ascent ni el vínculo (se quita desde Perfil)',
);

// Vincular desde Moss con un código de un uso (0014_codigo_de_vinculo.sql): lo pide la cuenta de Moss y lo usa la
// de Ascent. Antes, MOSS vinculada con TERCERO y SOLA con ASCENT, para ver que vincular borra los anteriores.
const codigoDe = async (u) => (await como(u, 'select moss.crear_codigo_de_vinculo() as r')).rows[0].r;
const usarCodigo = async (u, codigo) => (await como(u, 'select moss.vincular_con_codigo($1) as r', [codigo])).rows[0].r;
const enUnaPalabra = (r) => (r.ok ? `ok:${r.nombre}` : r.error);
const huellaDe = (codigo) => createHash('sha256').update(codigo).digest('hex');
const codigosDe = async (u) => (await db.query(`select encode(hash, 'hex') as hash, usado is not null as usado, to_jsonb(c)::text as fila
  from moss.codigos_de_vinculo c where moss = $1 order by vence`, [u])).rows;
const hayCodigo = async (codigo) => (await db.query(`select 1 from moss.codigos_de_vinculo where encode(hash, 'hex') = $1`, [huellaDe(codigo)])).rows.length === 1;
await como(MOSS, 'select moss.desvincular()');
await vincularConLaClave(MOSS, TERCERO, 'moss');
await vincularConLaClave(SOLA, ASCENT, 'moss');
comprobar(
  await falla('anon', 'select moss.crear_codigo_de_vinculo()') && await falla('anon', `select moss.vincular_con_codigo('x')`)
    && await falla(MOSS, 'select * from moss.codigos_de_vinculo') && await falla(MOSS, `insert into moss.codigos_de_vinculo (hash, moss, vence) values ('\x00', '${MOSS}', now())`)
    && await falla(MOSS, 'delete from moss.codigos_de_vinculo') && await falla(MOSS, 'update moss.codigos_de_vinculo set usado = null'),
  'código de vínculo: sin sesión no se pide ni se usa, y la tabla no se lee ni se escribe desde la app',
);
const primerCodigo = await codigoDe(MOSS);
const codigo = await codigoDe(MOSS);
const guardados = await codigosDe(MOSS);
comprobar(
  /^[A-Za-z0-9_-]{43}$/.test(codigo) && codigo !== primerCodigo && guardados.length === 1 && guardados[0].hash === huellaDe(codigo) && !guardados[0].usado
    && !guardados[0].fila.includes(codigo) && !guardados[0].fila.includes(primerCodigo) && !(await hayCodigo(primerCodigo)),
  'código de vínculo: 32 bytes al azar en base64url; se guarda solo su sha256, y uno nuevo borra el anterior sin usar',
);
comprobar(
  (await usarCodigo(OTRA, codigo)).error === 'sin_ascent' && !(await codigosDe(MOSS))[0].usado
    && enUnaPalabra(await usarCodigo(ASCENT, primerCodigo)) === 'no_existe' && enUnaPalabra(await usarCodigo(ASCENT, 'A'.repeat(43))) === 'no_existe'
    && enUnaPalabra(await usarCodigo(ASCENT, 'corto')) === 'no_existe' && enUnaPalabra(await usarCodigo(ASCENT, null)) === 'no_existe'
    && (await vinculos()) === 'e1-e5-moss,e4-e2-moss',
  'código de vínculo: una cuenta sin nombre de usuario de Ascent no lo usa (sin_ascent, y el código sigue), y uno que no existe no vincula nada',
);
const conCodigo = await usarCodigo(ASCENT, codigo);
comprobar(
  JSON.stringify(conCodigo) === JSON.stringify({ ok: true, nombre: 'agus' }) && (await vinculos()) === 'e1-e2-ascent' && (await estadoDe(MOSS)).nombre === 'agus'
    && !(await estadoDe(TERCERO)).vinculada && !(await estadoDe(SOLA)).vinculada && (await codigosDe(MOSS))[0].usado,
  'código de vínculo: la cuenta de Ascent lo usa y vincula, desde Ascent, borrando los vínculos anteriores de las dos cuentas',
);
comprobar(
  enUnaPalabra(await usarCodigo(ASCENT, codigo)) === 'usado' && enUnaPalabra(await usarCodigo(TERCERO, codigo)) === 'usado' && (await vinculos()) === 'e1-e2-ascent',
  'código de vínculo: se usa una sola vez',
);
const vencido = await codigoDe(MOSS);
await db.query(`update moss.codigos_de_vinculo set vence = now() - interval '1 second' where moss = $1 and usado is null`, [MOSS]);
const sinVencer = await db.query(`select vence > now() + interval '4 minutes' and vence <= now() + interval '5 minutes' as bien from moss.codigos_de_vinculo where moss = $1 and usado is not null`, [MOSS]);
comprobar(
  enUnaPalabra(await usarCodigo(TERCERO, vencido)) === 'vencido' && (await vinculos()) === 'e1-e2-ascent' && sinVencer.rows[0]?.bien === true,
  'código de vínculo: vence a los 5 minutos y vencido no vincula',
);
const aLaVez = await codigoDe(MOSS);
// PGlite tiene una sola conexión: las dos van en orden, cada una en su transacción. Que no se cuelen depende del
// update con «usado is null» (ver 0014): la segunda vuelve a mirar la fila y ya está usada.
const dos = await Promise.all([usarCodigo(TERCERO, aLaVez), usarCodigo(ASCENT, aLaVez)]);
comprobar(
  !(await hayCodigo(vencido)) && dos.map(enUnaPalabra).sort().join() === 'ok:tercero,usado' && (await vinculos()) === 'e1-e5-ascent',
  `código de vínculo: con dos a la vez, solo una lo usa (${dos.map(enUnaPalabra).join(', ')}); pedir otro borra los vencidos`,
);
await vincularConLaClave(MOSS, ASCENT, 'moss');
// Lo de Moss que lee Ascent (0015_moss_para_ascent.sql): Moss sube el resumen de cada día solo con el vínculo, Ascent
// lee el día, las semanas, el objetivo y el año de la cuenta de Moss del vínculo, nadie más, y al desvincular se borra.
await como(MOSS, `insert into moss.perfiles (nacimiento, sexo, altura_cm, actividad, objetivo, ritmo, peso_meta) values (1990, 'm', 178, 'algo', 'bajar', 'recomendado', 75)
  on conflict (usuario) do update set objetivo = 'bajar', ritmo = 'recomendado', peso_meta = 75, sin_deficit = false`);
await como(MOSS, `insert into moss.metas (desde, kcal, proteina, carbohidratos, grasas, gasto, motivo, momento) values ('2026-11-02', 2200, 160, 230, 70, 2700, 'inicial', '2026-11-02T08:00:00Z')`);
await como(MOSS, `insert into moss.pesos (fecha, kg, origen, momento) values ('2026-11-03', 80, 'manual', '2026-11-03T07:00:00Z') on conflict do nothing`);
await como(MOSS, `insert into moss.noches (fecha, cara) values ('2026-11-04', 4)`);
for (const [id, momento, comida, k, p, c, g, plan] of [
  ['p1', '2026-11-04T08:00:00Z', 'desayuno', 400, 30, 50, 10, false], ['p2', '2026-11-04T08:00:00Z', 'desayuno', 100, 5, 10, 4, false],
  ['p3', '2026-11-04T13:00:00Z', 'almuerzo', 800, 50, 90, 25, false], ['p4', '2026-11-04T20:00:00Z', 'cena', 700, 40, 60, 20, true],
]) {
  await como(MOSS, `insert into moss.registros (id, dia, comida, momento, fuente, nombre, kcal, proteina, carbohidratos, grasas, planificado) values ($1, '2026-11-04', $2, $3, 'rapida', 'X', $4, $5, $6, $7, $8)`,
    [id, comida, momento, k, p, c, g, plan]);
}
const resumenDeHoy = { fecha: '2026-11-04', dormido: 412, necesidad: 480, deuda: 290, deuda_palabra: 'baja', energia: 'suficiente', meta: { kcal: 2200, proteina: 160, carbohidratos: 230, grasas: 70 } };
const guardar = async (u, dias) => (await como(u, 'select moss.guardar_resumenes($1::jsonb) as r', [JSON.stringify(dias)])).rows[0].r;
const hoyDe = async (u, fecha = '2026-11-04') => (await como(u, 'select moss.moss_hoy($1) as r', [fecha])).rows[0].r;
comprobar(
  await guardar(MOSS, [resumenDeHoy]) === true && await guardar(ASCENT, [resumenDeHoy]) === false && await guardar(SOLA, [resumenDeHoy]) === false
    && await falla(MOSS, 'select * from moss.resumenes_para_ascent') && await falla(MOSS, `delete from moss.resumenes_para_ascent`)
    && await falla('anon', `select moss.moss_hoy('2026-11-04')`) && await falla('anon', `select moss.guardar_resumenes('[]')`)
    && await falla(MOSS, `select moss.guardar_resumenes('[{"fecha":"ayer"}]')`),
  'Moss para Ascent: el resumen lo sube solo la cuenta de Moss con el vínculo, nadie lo lee directo y anon no llama nada',
);
// Un día que no es hoy llega sin energía ni deuda: quedan las de antes.
await guardar(MOSS, [{ ...resumenDeHoy, energia: undefined, deuda: undefined, deuda_palabra: undefined, dormido: 420 }]);
const dia = await hoyDe(ASCENT);
comprobar(
  dia.noche.dormido === 420 && dia.noche.cara === 4 && dia.noche.deuda === 290 && dia.noche.deuda_palabra === 'baja' && dia.energia === 'suficiente'
    && JSON.stringify(dia.comida.total) === JSON.stringify({ kcal: 1300, grasas: 39, proteina: 85, carbohidratos: 150 })
    && dia.comida.meta.kcal === 2200 && dia.comida.comidas.length === 2 && dia.comida.comidas[0].kcal === 500 && dia.comida.comidas[1].comida === 'almuerzo'
    && dia.sin_deficit === false,
  `Moss para Ascent: el día con la noche, la energía, lo comido sin lo planificado y cada comida con su hora (${JSON.stringify(dia.comida.total)})`,
);
const semanas = (await como(ASCENT, `select moss.moss_semanas('2026-11-04') as r`)).rows[0].r;
const objetivo = (await como(ASCENT, 'select moss.moss_objetivo() as r')).rows[0].r;
const anio = (await como(ASCENT, 'select moss.moss_anio(2026) as r')).rows[0].r;
comprobar(
  semanas[0].lunes === '2026-11-02' && semanas[0].dias_con_comida === 1 && semanas[0].balance === 1300 - 2700 && Number(semanas[0].proteina_g_kg) === 1.06
    && semanas[0].noches === 1 && semanas[0].dormido === 420 && Number(semanas[0].peso) === 80
    && objetivo.objetivo === 'bajar' && Number(objetivo.peso_meta) === 75 && anio.noches >= 1 && anio.dias_con_comida >= 1,
  `Moss para Ascent: las semanas, el objetivo y el año (${JSON.stringify(semanas[0])})`,
);
await como(MOSS, `update moss.perfiles set sin_deficit = true`);
comprobar(
  (await hoyDe(ASCENT)).comida.meta === null && (await como(ASCENT, `select moss.moss_semanas('2026-11-04') as r`)).rows[0].r[0].balance === null,
  'Moss para Ascent: sin déficit, ni la meta ni el balance',
);
await como(MOSS, `update moss.perfiles set sin_deficit = false`);
comprobar(
  await hoyDe(MOSS) === null && await hoyDe(TERCERO) === null && (await como(TERCERO, 'select moss.moss_objetivo() as r')).rows[0].r === null
    && (await como(TERCERO, `select moss.moss_semanas('2026-11-04') as r`)).rows[0].r === null,
  'Moss para Ascent: lo lee solo la cuenta de Ascent del vínculo; desde Moss o un tercero, null',
);
await como(ASCENT, 'select moss.desvincular()');
comprobar(
  (await db.query('select count(*)::int as n from moss.resumenes_para_ascent where usuario = $1', [MOSS])).rows[0].n === 0 && await hoyDe(ASCENT) === null,
  'Moss para Ascent: al desvincular, el resumen se borra y Ascent ya no lee nada',
);
// Lo de esta prueba se va: lo que sigue cuenta los pesos y lo comido de esta cuenta.
await db.query(`delete from moss.pesos where usuario = $1 and fecha = '2026-11-03'`, [MOSS]);
await vincularConLaClave(MOSS, ASCENT, 'moss');

// Las metas de fuerza y el RIR (0016_metas_de_fuerza.sql): las dos cuentas del vínculo leen, crean y borran las metas
// de la cuenta de Moss; nadie más; al desvincular se borran. Y cada serie de Ascent llega con su RIR.
const dia26 = await diaDeAscent(ASCENT, '2026-10-26');
await sesionDeAscent(ASCENT, dia26, { inicio: '2026-10-26T21:00:00Z', minutos: 50, series: 3, bloques: [
  { ejercicio: 'press_banca', series: 3, pesos: [80, 80, 80], reps: [5, 5, 4], rir: [2, 1, 'x'], carga: 'total' }] });
const metasDeFuerzaDe = async (u) => (await como(u, 'select moss.metas_de_fuerza() as r')).rows[0].r;
const guardarMetaDeFuerza = async (u, id, ejercicio, kilos, reps) => (await como(u, 'select moss.guardar_meta_de_fuerza($1, $2, $3, $4) as r', [id, ejercicio, kilos, reps])).rows[0].r;
const borrarMetaDeFuerza = async (u, id) => (await como(u, 'select moss.borrar_meta_de_fuerza($1) as r', [id])).rows[0].r;
const metaDeMoss = await guardarMetaDeFuerza(MOSS, null, 'press_banca', 100, 1);
const metaDeAscent = await guardarMetaDeFuerza(ASCENT, null, 'sentadilla', 140, 3);
const delVeintiseis = (await sesionesDe(MOSS, '2026-10-26')).find((s) => s.fecha === '2026-10-26');
comprobar(
  !!metaDeMoss && !!metaDeAscent && await guardarMetaDeFuerza(SOLA, null, 'press_banca', 50, 1) === null && await guardarMetaDeFuerza(TERCERO, null, 'press_banca', 50, 1) === null
    && (await metasDeFuerzaDe(ASCENT)).length === 2 && (await metasDeFuerzaDe(MOSS)).map((m) => `${m.ejercicio}:${Number(m.kilos)}x${m.reps}`).join() === 'press_banca:100x1,sentadilla:140x3'
    && await metasDeFuerzaDe(TERCERO) === null && await metasDeFuerzaDe(SOLA) === null
    && await falla('anon', 'select moss.metas_de_fuerza()') && await falla(MOSS, 'select * from moss.metas_de_fuerza') && await falla(MOSS, 'select moss.cuenta_del_vinculo()')
    && await falla(MOSS, `select moss.guardar_meta_de_fuerza(null, 'press_banca', 0, 1)`) && await falla(MOSS, `select moss.guardar_meta_de_fuerza(null, 'press_banca', 100, 31)`),
  'metas de fuerza: las crean y las leen las dos cuentas del vínculo, nadie más, y con valores posibles',
);
comprobar(
  await guardarMetaDeFuerza(ASCENT, metaDeMoss, 'press_banca', 105, 1) === metaDeMoss && await guardarMetaDeFuerza(TERCERO, metaDeMoss, 'press_banca', 200, 1) === null
    && Number((await metasDeFuerzaDe(MOSS))[0].kilos) === 105 && await borrarMetaDeFuerza(TERCERO, metaDeAscent) === false && await borrarMetaDeFuerza(MOSS, metaDeAscent) === true
    && (await metasDeFuerzaDe(ASCENT)).length === 1,
  'metas de fuerza: cambiar y borrar solo las de la cuenta',
);
// Una por ejercicio (0022_una_meta_por_ejercicio.sql): crear otra del mismo ejercicio, desde cualquiera de las dos
// cuentas, cambia la que había; y las repetidas de antes quedan en una, la última que se cambió aunque se haya creado
// antes (el peso muerto), sin tocar las de otra cuenta con el mismo ejercicio (la del tercero, más vieja). Para eso se
// arman sin el índice y se corre la migración otra vez.
const otraDelMismo = await guardarMetaDeFuerza(ASCENT, null, 'press_banca', 110, 2);
const unaSola = await metasDeFuerzaDe(MOSS);
await db.exec('drop index moss.metas_de_fuerza_un_ejercicio');
await db.query(`insert into moss.metas_de_fuerza (usuario, ejercicio, kilos, reps, creada, actualizada) values
  ($1, 'press_banca', 90, 1, now() - interval '2 days', now() - interval '1 day'), ($1, 'sentadilla', 120, 5, now(), now()),
  ($1, 'sentadilla', 130, 5, now() - interval '1 day', now() - interval '1 day'),
  ($1, 'peso_muerto', 180, 1, now() - interval '3 days', now() - interval '1 hour'), ($1, 'peso_muerto', 170, 1, now() - interval '1 day', now() - interval '1 day'),
  ($2, 'press_banca', 80, 1, now() - interval '3 days', now() - interval '3 days')`, [MOSS, TERCERO]);
await db.exec(readFileSync(join(carpeta, '0022_una_meta_por_ejercicio.sql'), 'utf8'));
const sinRepetidas = await metasDeFuerzaDe(MOSS);
const delTercero = (await db.query('select ejercicio, kilos::float as kilos from moss.metas_de_fuerza where usuario = $1', [TERCERO])).rows;
comprobar(
  otraDelMismo === metaDeMoss && unaSola.length === 1 && Number(unaSola[0].kilos) === 110 && unaSola[0].reps === 2
    && sinRepetidas.map((m) => `${m.ejercicio}:${Number(m.kilos)}x${m.reps}`).sort().join() === 'peso_muerto:180x1,press_banca:110x2,sentadilla:120x5'
    && JSON.stringify(delTercero) === '[{"ejercicio":"press_banca","kilos":80}]'
    && await db.query(`insert into moss.metas_de_fuerza (usuario, ejercicio, kilos, reps) values ($1, 'press_banca', 50, 1)`, [MOSS]).then(() => false, () => true),
  `metas de fuerza: una por ejercicio, también si se crea otra vez desde Ascent; de las repetidas queda la última que se cambió, aunque se haya creado antes, y las de otra cuenta no se tocan (${JSON.stringify(sinRepetidas?.map((m) => [m.ejercicio, Number(m.kilos), m.reps]))}, del tercero ${JSON.stringify(delTercero)})`,
);
await db.query('delete from moss.metas_de_fuerza where usuario = $1', [TERCERO]);
// El tope de 20: con 20, una nueva no entra; crear otra vez la de un ejercicio que ya tiene no cuenta (la cambia).
await db.query(`insert into moss.metas_de_fuerza (usuario, ejercicio, kilos, reps) select $1, 'propio_' || n, 50, 5 from generate_series(1, 17) n`, [MOSS]);
const laVeintiuno = await como(MOSS, `select moss.guardar_meta_de_fuerza(null, 'remo_barra', 100, 5)`).then(() => 'entró', (e) => e.message);
const conVeinte = await guardarMetaDeFuerza(ASCENT, null, 'press_banca', 115, 2).catch((e) => e.message);
const lasVeinte = await metasDeFuerzaDe(MOSS);
comprobar(
  laVeintiuno === 'demasiadas' && conVeinte === metaDeMoss && lasVeinte.length === 20 && Number(lasVeinte.find((m) => m.ejercicio === 'press_banca')?.kilos) === 115,
  `metas de fuerza: con 20, una nueva no entra y la de un ejercicio que ya tiene se cambia (${laVeintiuno}, ${conVeinte === metaDeMoss ? 'la cambió' : conVeinte}, ${lasVeinte.length})`,
);
comprobar(
  JSON.stringify(delVeintiseis?.ejercicios[0]?.series.map((x) => x.rir)) === '[2,1,null]'
    && (await sesionesDe(MOSS)).filter((s) => s.fecha === '2026-10-20').flatMap((s) => s.ejercicios.flatMap((e) => e.series.map((x) => x.rir))).every((r) => r === null),
  `RIR: cada serie trae el suyo, y sin anotar, null (${JSON.stringify(delVeintiseis?.ejercicios[0]?.series)})`,
);
await como(ASCENT, 'select moss.desvincular()');
comprobar(
  (await db.query('select count(*)::int as n from moss.metas_de_fuerza where usuario = $1', [MOSS])).rows[0].n === 0 && await metasDeFuerzaDe(MOSS) === null,
  'metas de fuerza: al desvincular se borran',
);
await vincularConLaClave(MOSS, ASCENT, 'moss');
// Las sesiones copiadas (0019_sesiones_copiadas.sql, de la migración 103 de Ascent): «Registrar el día» copia el último
// entrenamiento de ese día de la rutina. Cada ejercicio llega con la marca de su sesión, para dejarlo fuera de la tendencia.
const dia27 = await diaDeAscent(ASCENT, '2026-10-27');
await sesionDeAscent(ASCENT, dia27, { inicio: '2026-10-27T21:00:00Z', minutos: 45, series: 3, copiada: true, bloques: [
  { ejercicio: 'sentadilla', series: 3, pesos: [100, 100, 100], reps: [5, 5, 5], carga: 'total' }] });
const copiadas = (await sesionesDe(MOSS, '2026-10-26')).filter((s) => s.fecha === '2026-10-26' || s.fecha === '2026-10-27');
comprobar(
  copiadas.length === 2 && copiadas.find((s) => s.fecha === '2026-10-27')?.ejercicios.every((e) => e.copiada === true)
    && copiadas.find((s) => s.fecha === '2026-10-26')?.ejercicios.every((e) => e.copiada === false),
  `sesiones copiadas: cada ejercicio trae la marca de su sesión (${JSON.stringify(copiadas.map((s) => [s.fecha, s.ejercicios.map((e) => e.copiada)]))})`,
);
// La carga de cada ejercicio (0020_carga_de_cada_ejercicio.sql): cómo se anotó en Ascent, para decir «por mancuerna» o
// «por lado» en una meta de fuerza. Los kilos siguen llegando en total.
const cargas = Object.fromEntries((await sesionesDe(MOSS, '2026-09-01')).flatMap((x) => x.ejercicios.map((e) => [`${x.fecha}:${e.id}`, e.carga])));
comprobar(
  cargas['2026-10-20:sentadilla'] === 'total' && cargas['2026-10-20:press_mancuernas'] === 'par' && cargas['2026-10-20:dominadas'] === 'lastre'
    && cargas['2026-10-21:propio_abc'] === 'una' && cargas['2026-10-21:flexiones'] === 'corporal' && cargas['2026-09-01:sentadilla'] === null,
  `la carga de cada ejercicio llega como se anotó y, sin ella, null (${JSON.stringify(cargas)})`,
);
// Lo de esta prueba se va: lo que sigue cuenta las sesiones de esta cuenta.
await db.query('delete from public.sesiones where log_id = any($1)', [[dia26, dia27]]);
await db.query('delete from public.logs where id = any($1)', [[dia26, dia27]]);

// Cuánto bajas y tu experiencia (0017_baja_y_experiencia.sql): Moss los sube con el resumen de hoy y moss_objetivo() los
// devuelve, del último día que los tenga; si un día no vienen, quedan los de antes.
const objetivo17De = async () => (await como(ASCENT, 'select moss.moss_objetivo() as r')).rows[0].r;
const subido17 = await guardar(MOSS, [{ fecha: '2026-11-04', baja_semanal: 0.83, experiencia: 'intermedio' }]);
await guardar(MOSS, [{ fecha: '2026-11-05', dormido: 400 }]);
const objetivo17 = await objetivo17De();
comprobar(
  subido17 === true && Number(objetivo17.baja_semanal) === 0.83 && objetivo17.experiencia === 'intermedio'
    && await falla(MOSS, `select moss.guardar_resumenes('[{"fecha":"2026-11-06","experiencia":"experto"}]')`)
    && await falla(MOSS, `select moss.guardar_resumenes('[{"fecha":"2026-11-06","baja_semanal":40}]')`),
  `baja y experiencia: Moss los sube con el resumen y Ascent los lee en moss_objetivo (${JSON.stringify(objetivo17)})`,
);
await db.query('delete from moss.resumenes_para_ascent where usuario = $1', [MOSS]);

// La app (src/lib/ascentRemoto.ts) y la función moss-vincular, contra esta base: Auth de mentira (cada
// token es de una cuenta) y PostgREST como lo llama la función, con la clave de servicio.
const SECRETA = 'sb_secret_de_prueba';
globalThis.Deno = { env: { get: (k) => ({ SUPABASE_URL: 'https://proyecto.supabase.co', SUPABASE_SECRET_KEYS: JSON.stringify({ default: SECRETA }) })[k] } };
const { default: funcionVincular } = await import('../supabase/functions/moss-vincular/index.ts');
const ascentRemoto = await import('../src/lib/ascentRemoto.ts');
const tokenDe = (cuenta) => `token-${cuenta}`;
const deJson = (estado, cuerpo) => new Response(JSON.stringify(cuerpo), { status: estado, headers: { 'Content-Type': 'application/json' } });
const fetchDeVerdad = globalThis.fetch;
globalThis.fetch = async (url, init = {}) => {
  const headers = new Headers(init.headers);
  if (String(url) === 'https://proyecto.supabase.co/auth/v1/user') {
    const cuenta = /^Bearer token-(.+)$/.exec(headers.get('authorization') ?? '')?.[1];
    if (!cuenta) return deJson(401, { code: 'bad_jwt' });
    const existe = (await db.query('select 1 from auth.users where id::text = $1', [cuenta])).rows.length;
    return existe ? deJson(200, { id: cuenta }) : deJson(403, { code: 'user_not_found' });
  }
  if (String(url) === 'https://proyecto.supabase.co/rest/v1/rpc/vincular_cuentas') {
    if (headers.get('apikey') !== SECRETA) return deJson(401, { code: 'PGRST301', message: 'sin la clave' });
    if (headers.get('content-profile') !== 'moss') return deJson(404, { code: 'PGRST202', message: 'no está en public' });
    const { cuenta_moss, cuenta_ascent, origen } = JSON.parse(init.body);
    try {
      return deJson(200, await vincularConLaClave(cuenta_moss, cuenta_ascent, origen));
    } catch (e) {
      return deJson(e.code === '23505' ? 409 : /^(P0001|22)/.test(e.code ?? '') ? 400 : 500, { code: e.code, message: e.message });
    }
  }
  throw new Error(`pedido inesperado a ${url}`);
};
/** El cliente de la app, con la sesión de una cuenta (o sin sesión) y las funciones del servidor. */
const conSesion = (cuenta) => ({
  ...clienteDe(cuenta),
  auth: { getSession: async () => ({ data: { session: cuenta ? { access_token: tokenDe(cuenta) } : null }, error: null }) },
  functions: {
    async invoke(funcion, { body, headers }) {
      const r = await funcionVincular.fetch(new Request(`https://proyecto.supabase.co/functions/v1/${funcion}`, { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));
      return r.ok ? { data: await r.json(), error: null, response: r } : { data: null, error: new Error('FunctionsHttpError'), response: r };
    },
  },
});
await como(MOSS, 'select moss.desvincular()');
ascentRemoto.probarCon(() => conSesion(MOSS));
const errores = [await ascentRemoto.vincular(''), await ascentRemoto.vincular(tokenDe('00000000-0000-4000-8000-0000000000ff')), await ascentRemoto.vincular(tokenDe(OTRA))].map((r) => r.ok || r.error).join();
ascentRemoto.probarCon(() => conSesion(null));
const sinSesion = await ascentRemoto.vincular(tokenDe(ASCENT));
ascentRemoto.probarCon(() => conSesion(MOSS));
const vinculada = await ascentRemoto.vincular(tokenDe(ASCENT));
comprobar(
  errores === 'vencida,vencida,sin_ascent' && !sinSesion.ok && sinSesion.error === 'sin_sesion' && vinculada.ok && vinculada.nombre === 'agus' && (await vinculos()) === 'e1-e2-moss',
  'app: vincular pasa por moss-vincular con las dos sesiones: una sesión de Ascent vencida, una cuenta que nunca usó Ascent o sin sesión en Moss no vinculan',
);
const estadoEnLaApp = await ascentRemoto.estadoDelVinculo();
const enLaApp = await ascentRemoto.sesionesDeAscent('2026-10-01');
const primera = enLaApp[0]?.ejercicios[0];
comprobar(
  estadoEnLaApp.vinculada && estadoEnLaApp.nombre === 'agus' && typeof estadoEnLaApp.desde === 'string'
    && enLaApp.map((d) => `${d.fecha} ${d.series} ${d.kilos} ${d.minutos} ${'inicio' in d}`).join() === '2026-10-20 7 375 55 true,2026-10-21 6 200 40 true,2026-10-23 0 0 0 false,2026-10-24 3 0 0 true'
    && primera?.id === 'sentadilla' && primera.nombre === 'Sentadilla' && primera.musculos.join() === 'piernas' && primera.series[2].kilos === 105 && primera.series[2].reps === 3
    && enLaApp[0].ejercicios[1].series[1].kilos === null
    // Cada sesión, solo los días con dos o más (0024_cada_sesion_del_dia.sql).
    && JSON.stringify(enLaApp.map((d) => d.porSesion?.map((x) => x.minutos) ?? null)) === '[null,[0,40],null,null]',
  'app: el estado del vínculo y los días de gimnasio de Ascent llegan con la forma de src/lib/ascentRemoto.ts',
);
const marcasEnLaApp = await ascentRemoto.marcasDeAscent('2026-10-16');
const pesosEnLaApp = await ascentRemoto.pesosCompartidos('2026-10-01');
comprobar(
  marcasEnLaApp.map((m) => `${m.id} ${m.ejercicio} ${m.fecha} ${m.kilos} ${m.reps}`).join() === 'dominadas Dominadas 2026-05-01 20 3,sentadilla Sentadilla 2026-06-01 140 1,press_mancuernas Press con mancuernas 2026-10-18 32 8,dominadas Dominadas 2026-10-19 10 5'
    && pesosEnLaApp.map((p) => `${p.fecha} ${p.kg} ${p.de}`).join() === '2026-10-20 80 ascent,2026-10-21 79.8 ascent,2026-10-23 79.5 ascent',
  'app: las marcas y el peso compartido llegan con la forma de src/lib/ascentRemoto.ts',
);
const rutinaEnLaApp = await ascentRemoto.rutinaDeAscent();
const ajustesEnLaApp = await ascentRemoto.ajustesDeAscent();
const lunesEnLaApp = rutinaEnLaApp?.dias.find((x) => x.dia === 1);
comprobar(
  rutinaEnLaApp?.nombre === 'Empuje y piernas' && rutinaEnLaApp.dias.length === 7 && rutinaEnLaApp.dias.find((x) => x.dia === 2)?.descanso === true
    && JSON.stringify(lunesEnLaApp?.ejercicios) === JSON.stringify([
      { id: 'sentadilla', nombre: 'Sentadilla', musculos: ['piernas'], series: 3, reps: 5 },
      { id: 'press_mancuernas', nombre: 'Press con mancuernas', musculos: ['pecho'], series: 0 },
      { id: 'cinta', nombre: 'Cinta', musculos: ['cardio'], series: 0, minutos: 30 },
    ])
    && JSON.stringify(ajustesEnLaApp) === JSON.stringify({ umbral: 3, racha: 37 }),
  'app: la rutina de Ascent y sus ajustes llegan con la forma de src/lib/ascentRemoto.ts',
);
// Las metas desde la app: con 20, crear otra rechaza con «demasiadas» (lo que dice el aviso), crear la de un ejercicio que
// ya tiene la cambia, cambiar una que ya no está da null (src/almacen/ascent.ts la guarda entonces como nueva) y borrar
// una que no está, false.
await db.query(`insert into moss.metas_de_fuerza (usuario, ejercicio, kilos, reps) select $1, 'propio_' || n, 50, 5 from generate_series(1, 20) n`, [MOSS]);
const laVeintiunoEnLaApp = await ascentRemoto.guardarMetaDeFuerza({ ejercicio: 'remo_barra', kilos: 100, reps: 5 }).then(() => 'entró', (e) => e.message);
const otraVezEnLaApp = await ascentRemoto.guardarMetaDeFuerza({ ejercicio: 'propio_3', kilos: 55, reps: 5 }).catch((e) => e.message);
const yaNoEsta = '00000000-0000-4000-8000-0000000000aa';
const cambiarLaQueNoEsta = await ascentRemoto.guardarMetaDeFuerza({ id: yaNoEsta, ejercicio: 'propio_4', kilos: 55, reps: 5 });
const borrarLaQueNoEsta = await ascentRemoto.borrarMetaDeFuerza(yaNoEsta);
const metasEnLaApp = await ascentRemoto.metasDeFuerza();
comprobar(
  laVeintiunoEnLaApp === 'demasiadas' && cambiarLaQueNoEsta === null && borrarLaQueNoEsta === false
    && metasEnLaApp?.length === 20 && metasEnLaApp.find((m) => m.id === otraVezEnLaApp)?.kilos === 55,
  `app: las metas con 20 dicen «demasiadas»; cambiar una que ya no está da null y borrarla, false (${laVeintiunoEnLaApp})`,
);
await db.query('delete from moss.metas_de_fuerza where usuario = $1', [MOSS]);
const desdeAscent = await funcionVincular.fetch(new Request('https://proyecto.supabase.co/functions/v1/moss-vincular', {
  method: 'POST', headers: { Authorization: `Bearer ${tokenDe(ASCENT)}` }, body: JSON.stringify({ otra: tokenDe(MOSS), desde: 'ascent' }),
}));
comprobar(desdeAscent.status === 200 && (await desdeAscent.json()).nombre === 'agus' && (await vinculos()) === 'e1-e2-ascent', 'app: desde Ascent se vincula igual, con las cuentas al revés');
await ascentRemoto.desvincular();
comprobar(!(await ascentRemoto.estadoDelVinculo()).vinculada && !(await ascentRemoto.sesionesDeAscent('2026-10-01')).length && !(await vinculos()), 'app: desvincular desde Moss');
const codigoDeLaApp = await ascentRemoto.crearCodigoDeVinculo();
const conElDeLaApp = codigoDeLaApp ? await usarCodigo(ASCENT, codigoDeLaApp) : null;
comprobar(
  /^[A-Za-z0-9_-]{43}$/.test(codigoDeLaApp ?? '') && conElDeLaApp?.ok === true && (await ascentRemoto.estadoDelVinculo()).nombre === 'agus' && (await vinculos()) === 'e1-e2-ascent',
  'app: Moss pide el código de un uso y, cuando Ascent lo usa, queda vinculada',
);
await ascentRemoto.desvincular();
ascentRemoto.probarCon(() => null);
const sinSupabase = [await ascentRemoto.estadoDelVinculo(), await ascentRemoto.sesionesDeAscent('2026-10-01'), await ascentRemoto.marcasDeAscent('2026-10-01'),
  await ascentRemoto.pesosCompartidos('2026-10-01'), await ascentRemoto.vincular(tokenDe(ASCENT)), await ascentRemoto.desvincular(),
  await ascentRemoto.rutinaDeAscent(), await ascentRemoto.ajustesDeAscent(), await ascentRemoto.crearCodigoDeVinculo()];
ascentRemoto.probarCon(() => ({ ...conSesion(MOSS), rpc: async () => ({ data: null, error: { message: 'Failed to fetch' } }), functions: { invoke: async () => ({ data: null, error: new Error('FunctionsFetchError') }) } }));
const rechaza = (promesa) => promesa.then(() => 'resolvió', () => 'rechazó');
const sinConexion = [await rechaza(ascentRemoto.sesionesDeAscent('2026-10-01')), await rechaza(ascentRemoto.estadoDelVinculo()), (await ascentRemoto.vincular(tokenDe(ASCENT))).error,
  await rechaza(ascentRemoto.rutinaDeAscent()), await rechaza(ascentRemoto.ajustesDeAscent()), await rechaza(ascentRemoto.crearCodigoDeVinculo())];
comprobar(
  JSON.stringify(sinSupabase) === JSON.stringify([{ vinculada: false, nombre: null, desde: null }, [], [], [], { ok: false, error: 'sin_sesion' }, null, null, null, null])
    && sinConexion.join() === 'rechazó,rechazó,red,rechazó,rechazó,rechazó',
  'app: sin Supabase no hay vínculo, nada que leer ni código; sin conexión las lecturas y el código se rechazan (queda lo que había) y vincular dice «red»',
);
// La OTA puede llegar antes que 0013_ascent_rutina.sql: PostgREST contesta PGRST202 (no está la función). La lectura
// se rechaza como sin conexión, y el teléfono se queda con lo que tenía (src/almacen/ascent.ts lo prueba).
ascentRemoto.probarCon(() => ({ ...conSesion(MOSS), rpc: async () => ({ data: null, error: { code: 'PGRST202', message: 'Could not find the function moss.ascent_rutina' } }) }));
comprobar(
  (await rechaza(ascentRemoto.rutinaDeAscent())) === 'rechazó' && (await rechaza(ascentRemoto.ajustesDeAscent())) === 'rechazó',
  'app: sin las funciones nuevas en la base, la rutina y los ajustes se rechazan sin romper nada',
);
globalThis.fetch = fetchDeVerdad;

// ------------------------------------------------------------ 9. Dos cuentas (D29)
// Moss y Ascent son dos cuentas, aunque a veces compartan el usuario de Auth (Supabase une el Apple ID
// de Moss al correo de Ascent cuando coinciden). Las funciones de verdad (moss-vincular y
// moss-borrar-cuenta) contra esta base, con un Auth de mentira que conoce las identidades de cada
// usuario. Borrar desde Ascent se simula como lo hace Ascent: con dos usuarios, borra el suyo de
// Auth; con el mismo, llama a moss.desvincular() y borra lo suyo de `public`.
const { default: funcionBorrar } = await import('../supabase/functions/moss-borrar-cuenta/index.ts');
const cuentaNueva = async (id, proveedores, usuarioDeAscent = null) => {
  await db.query('insert into auth.users (id) values ($1)', [id]);
  for (const p of proveedores) await db.query('insert into auth.identities (user_id, provider) values ($1, $2)', [id, p]);
  if (usuarioDeAscent) {
    await db.query('update public.profiles set username = $2 where id = $1', [id, usuarioDeAscent]);
    await sesionDeAscent(id, await diaDeAscent(id, '2026-10-20'), { inicio: '2026-10-20T09:00:00Z', minutos: 40, series: 3, bloques: [{ ejercicio: 'sentadilla', series: 3, pesos: [80, 80, 80] }] });
    await db.query(`insert into public.weights (user_id, fecha, valor) values ($1, '2026-10-20', 75)`, [id]);
  }
};
/** Lo de Ascent de una cuenta, en `public`: si tiene perfil, con qué nombre, y cuántos días y pesos. */
const deAscentEn = async (id) => (await db.query(`select (select username from public.profiles where id = $1) as nombre,
  (select count(*) from public.profiles where id = $1)::int as perfil, (select count(*) from public.logs where user_id = $1)::int as dias,
  (select count(*) from public.weights where user_id = $1)::int as pesos`, [id])).rows[0];
const existe = async (id) => (await db.query('select 1 from auth.users where id = $1', [id])).rows.length === 1;
const proveedoresDe = async (id) => (await db.query('select provider from auth.identities where user_id = $1 order by provider', [id])).rows.map((f) => f.provider).join();
const llamarFuncion = async (funcion, token, cuerpo) => {
  const r = await funcion.fetch(new Request('https://proyecto.supabase.co/functions/v1/x', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(cuerpo) }));
  return { estado: r.status, cuerpo: await r.json() };
};
const vincularDesde = (desde, propia, otra) => llamarFuncion(funcionVincular, tokenDe(propia), { otra: tokenDe(otra), desde });
const borrarEnMoss = (cuenta) => llamarFuncion(funcionBorrar, tokenDe(cuenta), {});
globalThis.fetch = async (url, init = {}) => {
  const u = String(url);
  const headers = new Headers(init.headers);
  const deLaSesion = /^Bearer token-(.+)$/.exec(headers.get('authorization') ?? '')?.[1];
  const conLaClave = headers.get('apikey') === SECRETA && headers.get('authorization') === `Bearer ${SECRETA}`;
  if (u === 'https://proyecto.supabase.co/auth/v1/user') {
    if (!deLaSesion) return deJson(401, { code: 'bad_jwt' });
    if (!(await existe(deLaSesion))) return deJson(403, { code: 'user_not_found' });
    const filas = (await db.query('select id, provider from auth.identities where user_id = $1', [deLaSesion])).rows;
    return deJson(200, { id: deLaSesion, identities: filas.map((f) => ({ identity_id: f.id, id: deLaSesion, user_id: deLaSesion, provider: f.provider })) });
  }
  if (u === 'https://proyecto.supabase.co/rest/v1/rpc/vincular_cuentas' || u === 'https://proyecto.supabase.co/rest/v1/rpc/borrar_cuenta') {
    if (!conLaClave) return deJson(401, { code: 'PGRST301', message: 'sin la clave' });
    if (headers.get('content-profile') !== 'moss') return deJson(404, { code: 'PGRST202', message: 'no está en public' });
    const datos = JSON.parse(init.body);
    try {
      if (u.endsWith('/borrar_cuenta')) {
        await comoServicio('select moss.borrar_cuenta($1)', [datos.cuenta]);
        return new Response(null, { status: 204 });
      }
      return deJson(200, await vincularConLaClave(datos.cuenta_moss, datos.cuenta_ascent, datos.origen));
    } catch (e) {
      return deJson(/^(P0001|22)/.test(e.code ?? '') ? 400 : 500, { code: e.code, message: e.message });
    }
  }
  const borrarUsuario = /^https:\/\/proyecto\.supabase\.co\/auth\/v1\/admin\/users\/(.+)$/.exec(u)?.[1];
  if (borrarUsuario && init.method === 'DELETE') {
    if (!conLaClave) return deJson(401, { code: 'no_authorization' });
    const r = await db.query('delete from auth.users where id::text = $1', [decodeURIComponent(borrarUsuario)]);
    return r.affectedRows ? deJson(200, {}) : deJson(404, { code: 'user_not_found' });
  }
  // Como GoTrue (DeleteIdentity): con la sesión del usuario, solo una identidad suya y nunca la última.
  const quitar = /^https:\/\/proyecto\.supabase\.co\/auth\/v1\/user\/identities\/(.+)$/.exec(u)?.[1];
  if (quitar && init.method === 'DELETE') {
    if (!deLaSesion) return deJson(401, { code: 'bad_jwt' });
    const suyas = (await db.query('select id from auth.identities where user_id = $1', [deLaSesion])).rows.map((f) => f.id);
    if (suyas.length <= 1) return deJson(422, { code: 'single_identity_not_deletable' });
    if (!suyas.includes(quitar)) return deJson(422, { code: 'identity_not_found' });
    await db.query('delete from auth.identities where id = $1', [quitar]);
    return deJson(200, {});
  }
  throw new Error(`pedido inesperado a ${u}`);
};

const [MISMA, SOLO_MOSS, SOLO_ASCENT, MOSS2, ASCENT2, MISMA2] = ['f1', 'f2', 'f3', 'f4', 'f5', 'f6'].map((x) => `00000000-0000-4000-8000-0000000000${x}`);
await cuentaNueva(MISMA, ['email', 'apple'], 'misma');
await cuentaNueva(SOLO_MOSS, ['apple']);
await cuentaNueva(SOLO_ASCENT, ['email'], 'otra');
for (const c of [MISMA, SOLO_MOSS]) await llenarMoss(c);

// Vincular con el mismo correo: el mismo usuario de Auth en los dos lados.
const mismoCorreo = await vincularDesde('moss', MISMA, MISMA);
comprobar(
  mismoCorreo.estado === 200 && mismoCorreo.cuerpo.nombre === 'misma' && (await vinculos()).includes('f1-f1-moss') && (await estadoDe(MISMA)).vinculada
    && (await sesionesDe(MISMA)).length === 1 && pesosEnTexto(await pesosDe(MISMA)) === '2026-10-20 75 ascent, 2026-10-21 70 moss',
  'dos cuentas: con el mismo correo, el mismo usuario de Auth se vincula consigo mismo y cada app lee lo suyo y lo de la otra',
);
// Vincular con correos distintos: dos usuarios de Auth.
const correosDistintos = await vincularDesde('ascent', SOLO_ASCENT, SOLO_MOSS);
comprobar(
  correosDistintos.estado === 200 && (await vinculos()).includes('f2-f3-ascent') && (await estadoDe(SOLO_MOSS)).nombre === 'otra' && (await estadoDe(SOLO_ASCENT)).vinculada
    && (await sesionesDe(SOLO_MOSS)).length === 1,
  'dos cuentas: con correos (o Apple ID) distintos, dos usuarios de Auth se vinculan, desde cualquiera de las dos apps',
);

// Borrar en Moss una cuenta solo de Moss: se va el usuario de Auth, con lo de Moss y el vínculo; Ascent sigue.
const ascentAntes = await deAscentEn(SOLO_ASCENT);
const soloDeMoss = await borrarEnMoss(SOLO_MOSS);
comprobar(
  soloDeMoss.estado === 200 && !soloDeMoss.cuerpo.queda && !(await existe(SOLO_MOSS)) && (await filasDeMoss(SOLO_MOSS)) === 0 && !(await vinculos()).includes('f2-')
    && (await existe(SOLO_ASCENT)) && JSON.stringify(await deAscentEn(SOLO_ASCENT)) === JSON.stringify(ascentAntes) && ascentAntes.dias === 1
    && !(await estadoDe(SOLO_ASCENT)).vinculada,
  'borrar en Moss (solo de Moss): se borra el usuario de Auth con todo lo de Moss y el vínculo; la cuenta de Ascent queda intacta y deja de recibir lo de Moss',
);

// Borrar en Moss la cuenta que también es la de Ascent: se va lo de Moss y Apple; el usuario y `public` siguen.
const misma = await deAscentEn(MISMA);
const compartida = await borrarEnMoss(MISMA);
comprobar(
  compartida.estado === 200 && compartida.cuerpo.queda === true && (await existe(MISMA)) && (await proveedoresDe(MISMA)) === 'email'
    && (await filasDeMoss(MISMA)) === 0 && !(await vinculos()).includes('f1-') && JSON.stringify(await deAscentEn(MISMA)) === JSON.stringify(misma) && misma.pesos === 1
    && !(await estadoDe(MISMA)).vinculada && pesosEnTexto(await pesosDe(MISMA)) === '',
  'borrar en Moss (la misma cuenta que Ascent): se borra todo lo de Moss y el vínculo y se le quita Apple; el usuario de Auth y lo de Ascent quedan intactos',
);
const otraVez = await borrarEnMoss(MISMA);
comprobar(otraVez.estado === 200 && (await existe(MISMA)) && (await proveedoresDe(MISMA)) === 'email', 'borrar en Moss otra vez (se perdió la respuesta): no pasa nada más y Ascent sigue');

// Borrar en Ascent, con dos usuarios: Ascent borra el suyo de Auth y el vínculo se va solo; Moss intacta.
await cuentaNueva(MOSS2, ['apple']);
await cuentaNueva(ASCENT2, ['email'], 'ascent2');
await llenarMoss(MOSS2);
await vincularDesde('moss', MOSS2, ASCENT2);
const moss2 = await filasDeMoss(MOSS2);
await db.query('delete from auth.users where id = $1', [ASCENT2]);
comprobar(
  !(await vinculos()).includes('f4-') && (await existe(MOSS2)) && (await filasDeMoss(MOSS2)) === moss2 && moss2 >= 7 && !(await estadoDe(MOSS2)).vinculada
    && !(await sesionesDe(MOSS2)).length,
  'borrar en Ascent (dos usuarios): se borra el usuario de Ascent y el vínculo con él; la cuenta de Moss queda intacta y deja de recibir lo de Ascent',
);

// Borrar en Ascent la cuenta que también es la de Moss: Ascent llama a moss.desvincular() con su
// sesión y borra lo suyo de `public`, sin borrar el usuario de Auth.
await cuentaNueva(MISMA2, ['email', 'apple'], 'misma2');
await llenarMoss(MISMA2);
await vincularDesde('ascent', MISMA2, MISMA2);
const misma2 = await filasDeMoss(MISMA2);
await como(MISMA2, 'select moss.desvincular()');
await db.query('delete from public.profiles where id = $1', [MISMA2]);
comprobar(
  !(await vinculos()).includes('f6-') && (await existe(MISMA2)) && (await filasDeMoss(MISMA2)) === misma2 && (await deAscentEn(MISMA2)).perfil === 0
    && !(await estadoDe(MISMA2)).vinculada && pesosEnTexto(await pesosDe(MISMA2)) === '',
  'borrar en Ascent (la misma cuenta que Moss): con moss.desvincular() se corta el vínculo y lo de Moss queda intacto',
);

// Desvincular, de los dos lados y con la misma cuenta: los datos quedan en cada app.
await cuentaNueva(ASCENT2, ['email'], 'ascent2');
await vincularDesde('moss', MOSS2, ASCENT2);
await como(ASCENT2, 'select moss.desvincular()');
const desdeAscentSolo = await vinculos();
await vincularDesde('ascent', ASCENT2, MOSS2);
await como(MOSS2, 'select moss.desvincular()');
const desdeMossSolo = await vinculos();
await vincularDesde('moss', MISMA2, MISMA2);
await como(MISMA2, 'select moss.desvincular()');
comprobar(
  !desdeAscentSolo.includes('f4-') && !desdeMossSolo.includes('f4-') && !(await vinculos()).includes('f6-') && (await filasDeMoss(MOSS2)) === moss2
    && (await filasDeMoss(MISMA2)) === misma2 && (await deAscentEn(ASCENT2)).dias === 1 && (await existe(MOSS2)) && (await existe(ASCENT2)) && (await existe(MISMA2)),
  'desvincular: desde Moss, desde Ascent o con la misma cuenta, se corta solo el vínculo y cada app queda con lo suyo',
);
globalThis.fetch = fetchDeVerdad;

// Borrar el usuario de Auth, de cualquiera de los dos lados (o la misma cuenta), también borra el vínculo.
await vincularConLaClave(MOSS, ASCENT, 'moss');
await vincularConLaClave(SOLA, SOLA, 'moss');
await db.exec(`delete from auth.users where id = '${ASCENT}'`);
const sinAscent = await vinculos();
await db.exec(`delete from auth.users where id = '${SOLA}'`);
comprobar(sinAscent.includes('e4-e4-moss') && !sinAscent.includes('e1-') && !(await vinculos()).includes('e4-'), 'vínculo: borrar el usuario de Auth (el de Ascent, el de Moss o el mismo de las dos) borra el vínculo');

// ------------------------------------------------------------ 9. La comida de la comunidad (0012_comunidad.sql)
// Doce cuentas de hace un mes (las que cuentan) y una de recién.
const vecino = (n) => `00000000-0000-4000-8000-00000000c0${n.toString(16).padStart(2, '0')}`;
const V = Array.from({ length: 12 }, (_, i) => vecino(i + 1));
const RECIEN = vecino(0x20);
await db.exec(`insert into auth.users (id, created_at) values ${V.map((v) => `('${v}', now() - interval '30 days')`).join(', ')};
  insert into auth.users (id) values ('${RECIEN}')`);
/** El código con su dígito verificador (EAN-8, UPC-A o EAN-13, según el largo de la base). */
const gtin = (base) => base + (10 - ([...base].reverse().reduce((s, d, i) => s + Number(d) * (i % 2 === 0 ? 3 : 1), 0) % 10)) % 10;
const argumentos = (v) => [v.codigo ?? null, v.nombre, v.marca ?? null, v.kcal, v.p, v.c, v.g, v.fibra ?? null, null, null, v.sodio ?? null, v.porcion ?? null, v.gramos ?? null, v.region ?? ''];
const proponer = (u, v) => como(u, 'select moss.proponer_alimento($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) as r', argumentos(v)).then((r) => r.rows[0].r);
/** El código de error con que se rechaza, o null si entra. */
const rechazo = (u, v) => proponer(u, v).then(() => null, (e) => e.code);
const reportar = (u, id, motivo = 'valores') => como(u, 'select moss.reportar_de_la_comunidad($1, $2, $3) as r', [id, motivo, '  Las calorías están mal  ']).then((r) => r.rows[0].r);
const deLaComunidad = async (donde = '') => (await comoServicio(`select * from moss.catalogo where comunidad ${donde} order by id`)).rows;
const filaDelCatalogo = async (id) => (await comoServicio('select * from moss.catalogo where id = $1', [id])).rows[0];

comprobar(
  await falla(V[0], 'select * from moss.propuestas') && await falla(V[0], 'select * from moss.reportes_comunidad')
    && await falla(V[0], 'select * from moss.comunidad_reglas') && await falla(V[0], 'select * from moss.comunidad')
    && await falla(V[0], `insert into moss.propuestas (clave, nombre, kcal, proteina, carbohidratos, grasas) values ('codigo:12345670', 'Pan', 250, 8, 50, 2)`)
    && await falla(V[0], 'update moss.comunidad_reglas set confirmaciones = 2') && await falla(V[0], `select moss.evaluar_propuesta('codigo:12345670')`)
    && await falla('anon', `select moss.proponer_alimento('', 'Pan', null, 250, 8, 50, 2)`) && await falla('anon', 'select moss.reportar_de_la_comunidad(1, $1)', ['valores']),
  'comunidad: nadie lee ni escribe las propuestas, los reportes ni los umbrales desde la app, ni publica salteándose las reglas; sin sesión, nada',
);

// El mismo producto, como EAN-13 y como UPC-A (lo que lee el escáner de un iPhone o de otro).
const upc = gtin('03600029145');
const ean = '0' + upc;
const galleta = { codigo: ean, nombre: 'Galletitas Maná Vainilla', marca: 'Arcor', kcal: 400, p: 10, c: 60, g: 13, porcion: '3 galletitas', gramos: 25, region: 'UY' };
const primeras = [
  await proponer(V[0], galleta),
  await proponer(V[1], { ...galleta, nombre: 'galletitas mana vainilla', kcal: 410, p: 10.5, c: 61, g: 13.5, porcion: null, gramos: null, region: 'uy' }),
  await proponer(V[3], { ...galleta, nombre: 'Otra cosa', kcal: 250, p: 5, c: 40, g: 8, region: 'BR' }),
];
const antesDeLaTercera = (await deLaComunidad()).length;
const tercera = await proponer(V[2], { ...galleta, codigo: upc, nombre: 'Galletas de vainilla', kcal: 420, p: 11, c: 62, g: 14, region: 'AR' });
const [publicada] = await deLaComunidad();
comprobar(
  primeras.every((r) => r === 'guardada') && antesDeLaTercera === 0 && tercera === 'publicada',
  'comunidad: dos personas no publican y un valor raro no suma; la tercera parecida, sí (con el código como EAN-13 o como UPC-A)',
);
comprobar(
  publicada?.kcal === 410 && publicada.proteina === 10.5 && publicada.carbohidratos === 61 && publicada.grasas === 13.5 && publicada.personas === 3
    && publicada.nombre_es === 'Galletitas Maná Vainilla' && publicada.nombre_en === publicada.nombre_es && publicada.marca === 'Arcor'
    && publicada.paises.join() === 'AR,UY' && publicada.codigos.join() === [ean, upc].sort().join()
    && publicada.porciones.length === 1 && publicada.porciones[0].es === '3 galletitas' && publicada.porciones[0].gramos === 25
    && publicada.retirado === false && Number(publicada.id) >= 9e9 && Number.isSafeInteger(Number(publicada.id))
    && (await como(V[9], 'select id from moss.catalogo where comunidad')).rows.length === 1,
  'comunidad: se publica la mediana del grupo (sin el raro), el nombre más repetido, la porción de la primera, los países y los dos códigos, con un id aparte, y la ve cualquiera',
);

const yogur = { codigo: gtin('779123456789'), nombre: 'Yogur bebible', kcal: 80, p: 3, c: 12, g: 2 };
const tresVeces = [await proponer(V[4], yogur), await proponer(V[4], { ...yogur, kcal: 82 }), await proponer(V[4], yogur)];
const filasDelYogur = (await comoServicio('select count(*)::int as n from moss.propuestas where codigo = $1', [yogur.codigo])).rows[0].n;
comprobar(
  tresVeces.every((r) => r === 'guardada') && filasDelYogur === 1 && !(await deLaComunidad(`and codigos @> array['${yogur.codigo}']`)).length,
  'comunidad: una persona que propone tres veces no publica: pisa la suya',
);

const formas = ['Tarta de la abuela', 'tarta de la Abuela', 'TARTA DE LA ABUELA!', 'Tarta  de la abuela', 'Tárta de la abuela'];
const sinCodigo = [];
for (const [i, nombre] of formas.entries()) sinCodigo.push(await proponer(V[i], { nombre, marca: i % 2 ? 'casera' : 'Casera', kcal: 300 + i, p: 6, c: 35, g: 15 }));
comprobar(
  sinCodigo.slice(0, 4).every((r) => r === 'guardada') && sinCodigo[4] === 'publicada'
    && (await deLaComunidad(`and nombre_es = 'Tarta de la abuela' and marca = 'Casera' and codigos = '{}' and personas = 5`)).length === 1,
  'comunidad: sin código hacen falta cinco con el mismo nombre y marca (sin importar mayúsculas, tildes ni signos)',
);

const valido = gtin('779000111222');
const rechazos = [
  await rechazo(V[5], { ...yogur, codigo: valido.slice(0, -1) + ((Number(valido.slice(-1)) + 1) % 10) }),
  await rechazo(V[5], { ...yogur, codigo: '12345' }),
  await rechazo(V[5], { ...yogur, codigo: gtin('779000111') }),
  await rechazo(V[5], { ...yogur, nombre: 'Promo en www.ofertas.com' }),
  await rechazo(V[5], { ...yogur, nombre: 'Escribime a yo@correo' }),
  await rechazo(V[5], { ...yogur, nombre: '12345 %' }),
  await rechazo(V[5], { ...yogur, kcal: 100, p: 30, c: 30, g: 10 }),
  await rechazo(V[5], { ...yogur, kcal: 950 }),
  await rechazo(V[5], { ...yogur, kcal: 490, p: 50, c: 50, g: 10 }),
  await rechazo(V[5], { ...yogur, kcal: 'NaN' }),
  await rechazo(V[5], { ...yogur, porcion: '1 vaso', gramos: null }),
];
comprobar(
  rechazos.every((c) => c === '22023') && (await rechazo(V[5], { ...yogur, nombre: 'Leche 拿铁', porcion: '1 vaso', gramos: 200 })) === null,
  `comunidad: se rechazan con 22023 el dígito verificador malo, un largo que no es GTIN, una dirección o una arroba en el nombre, un nombre sin letras, kcal que no cierran con 4/4/9, valores imposibles y la porción a medias (${rechazos.join()})`,
);

await comoServicio('update moss.comunidad_reglas set propuestas_por_dia = 3');
const conTope = [];
for (let i = 0; i < 4; i++) conTope.push(await rechazo(V[6], { ...yogur, codigo: gtin(`77955500000${i}`) }));
const cambiarLaPrimera = await rechazo(V[6], { ...yogur, codigo: gtin('779555000000'), kcal: 81 });
await comoServicio('update moss.comunidad_reglas set propuestas_por_dia = 30');
comprobar(
  conTope.slice(0, 3).every((c) => c === null) && conTope[3] === '22023' && cambiarLaPrimera === null,
  'comunidad: el tope por día (en las reglas) rechaza la de más, y cambiar una que ya estaba no lo gasta',
);

const descremada = { codigo: gtin('779777000001'), nombre: 'Leche descremada', kcal: 35, p: 3.3, c: 5, g: 0.1 };
const conLaRecien = [await proponer(V[0], descremada), await proponer(V[1], descremada), await proponer(RECIEN, descremada)];
await db.exec(`update auth.users set created_at = now() - interval '2 days' where id = '${RECIEN}'`);
const yaNoEsRecien = await proponer(RECIEN, descremada);
comprobar(
  conLaRecien.every((r) => r === 'guardada') && yaNoEsRecien === 'publicada',
  'comunidad: una cuenta de recién no cuenta; con la antigüedad mínima, su propuesta sí',
);

const idGalleta = publicada.id;
const laMisma = [await reportar(V[0], idGalleta), await reportar(V[0], idGalleta, 'porcion'), await reportar(V[0], idGalleta)];
const conUnaPersona = (await filaDelCatalogo(idGalleta)).retirado;
const segundo = await reportar(V[1], idGalleta);
const tercero = await reportar(V[2], idGalleta);
const unReporte = (await comoServicio('select nota, motivo from moss.reportes_comunidad where usuario = $1', [V[0]])).rows;
comprobar(
  laMisma.every((r) => r === false) && conUnaPersona === false && segundo === false && tercero === true && (await filaDelCatalogo(idGalleta)).retirado === true
    && unReporte.length === 1 && unReporte[0].nota === 'Las calorías están mal' && unReporte[0].motivo === 'valores',
  'comunidad: tres reportes de la misma persona cuentan una vez y no la ocultan; tres de personas distintas, sí (retirado)',
);
const reporteMalo = (u, id, motivo) => reportar(u, id, motivo).then(() => null, (e) => e.code);
comprobar(
  (await reporteMalo(V[3], -200001, 'valores')) === '22023' && (await reporteMalo(V[3], idGalleta, 'me cae mal')) === '22023',
  'comunidad: solo se reporta lo de la comunidad, con un motivo conocido',
);

const corregida = { ...galleta, kcal: 450, p: 10, c: 65, g: 16 };
const vuelta = [await proponer(V[4], corregida), await proponer(V[5], { ...corregida, kcal: 455 })];
const todaviaOculta = (await filaDelCatalogo(idGalleta)).retirado;
vuelta.push(await proponer(V[6], { ...corregida, kcal: 460 }));
const republicada = await filaDelCatalogo(idGalleta);
comprobar(
  vuelta.join() === 'guardada,guardada,publicada' && todaviaOculta === true && republicada.retirado === false && republicada.kcal === 455 && republicada.personas === 3,
  'comunidad: oculta, lo propuesto antes no cuenta, y tres propuestas nuevas la vuelven a publicar corregida, con el mismo id',
);
comprobar((await reportar(V[0], idGalleta)) === false, 'comunidad: los reportes de antes de volver a publicarse dejan de contar');

const cafe = { codigo: gtin('779888000001'), nombre: 'Café molido', kcal: 2, p: 0.1, c: 0.3, g: 0 };
await comoServicio('update moss.comunidad_reglas set confirmaciones = 2');
const conDos = [await proponer(V[7], cafe), await proponer(V[8], cafe)];
await comoServicio('update moss.comunidad_reglas set confirmaciones = 3');
comprobar(conDos.join() === 'guardada,publicada', 'comunidad: cambiar un umbral es un update en las reglas: con dos confirmaciones, publica con dos');
await comoServicio(`update moss.catalogo set retirado = true where codigos @> array['${cafe.codigo}']`);
await proponer(V[9], cafe);
comprobar((await deLaComunidad(`and codigos @> array['${cafe.codigo}']`))[0]?.retirado === true, 'comunidad: lo que Moss retira a mano no lo vuelve a publicar una propuesta');

await reportar(V[7], idGalleta);
const deUnaCuenta = async (u) => Number((await comoServicio(`select (select count(*) from moss.propuestas where usuario = $1)
  + (select count(*) from moss.reportes_comunidad where usuario = $1) as n`, [u])).rows[0].n);
const conLoSuyo = await deUnaCuenta(V[7]);
const publicadas = JSON.stringify(await deLaComunidad());
await como(V[7], 'select moss.borrar_mis_datos()');
comprobar(
  conLoSuyo === 2 && (await deUnaCuenta(V[7])) === 0 && (await deUnaCuenta(V[8])) === 1 && JSON.stringify(await deLaComunidad()) === publicadas,
  'comunidad: «borrar mis datos» borra tus propuestas y tus reportes, y nada de otro; lo publicado queda',
);
const deV0 = await deUnaCuenta(V[0]);
await db.exec(`delete from auth.users where id = '${V[0]}'`);
comprobar(
  deV0 > 0 && (await deUnaCuenta(V[0])) === 0 && JSON.stringify(await deLaComunidad()) === publicadas,
  'comunidad: borrar el usuario de Auth borra sus propuestas y reportes en cascada, sin tocar lo publicado',
);

await db.close();
console.log(fallas ? `\n${fallas} comprobaciones fallaron.` : '\nTodo bien.');
process.exit(fallas ? 1 : 0);
