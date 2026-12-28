/**
 * Las comidas de cada país (alimentos/comidas-*.txt, 27/12/2026): cada una sale primera al buscarla, con el nombre que
 * se ve ahí, contra la base de verdad (assets/alimentos.db). Los casos están en comidas-de-cada-pais.txt.
 * @jest-environment node
 */
/// <reference types="node" />

import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';

import { buscarAlimentos, type Opciones } from './buscar';

const db = new DatabaseSync(join(__dirname, '../../assets/alimentos.db'), { readOnly: true });
const base = { getAllAsync: async <T,>(sql: string, ...parametros: (string | number)[]) => db.prepare(sql).all(...parametros) as T[] };

// Cada línea: «PAÍS idioma | lo que se escribe | el nombre que tiene que salir primero».
const CASOS = readFileSync(join(__dirname, 'comidas-de-cada-pais.txt'), 'utf8')
  .split(/\r?\n/)
  .filter((l) => l.trim() && !l.startsWith('//'))
  .map((l) => l.split('|').map((x) => x.trim()) as [string, string, string]);

describe('las comidas de cada país', () => {
  it.each(CASOS)('en %s, «%s»', async (donde, texto, esperado) => {
    const [region, idioma] = donde.split(' ') as [string, Opciones['idioma']];
    const [r] = await buscarAlimentos(base, texto, { idioma, region });
    expect(r?.nombre).toBe(esperado);
  });
});
