import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import ts from 'typescript';

import type { LineRange } from './diff.ts';
import { isScript, mergeRanges, widen } from './widen.ts';

const fixture = (name: string): string => fs.readFileSync(path.join(import.meta.dirname, '../fixtures', name), 'utf8');

describe('mergeRanges', () => {
    it('merges overlapping and touching ranges in order', () => {
        assert.deepEqual(
            mergeRanges([
                { start: 9, end: 9 },
                { start: 1, end: 3 },
                { start: 4, end: 5 },
                { start: 2, end: 2 },
                { start: 7, end: 7 },
            ]),
            [
                { start: 1, end: 5 },
                { start: 7, end: 7 },
                { start: 9, end: 9 },
            ],
        );
    });
});

describe('widen', () => {
    const source = fixture('sample.ts');
    const at = (line: number): LineRange[] | undefined => widen(source, 'sample.ts', [{ start: line, end: line }]);

    it('widens a changed line to its whole expression', () => {
        assert.deepEqual(at(18), [{ start: 17, end: 18 }]);
    });

    it('stops at the enclosing statement', () => {
        assert.deepEqual(at(20), [{ start: 20, end: 20 }]);
    });

    it('stops at blocks, class members, switch cases and catch clauses', () => {
        for (const line of [15, 19, 28, 29, 49]) {
            assert.deepEqual(at(line), [{ start: line, end: line }], `line ${line}`);
        }
    });

    it('widens a changed for (;;) header to its loop', () => {
        assert.deepEqual(at(54), [{ start: 54, end: 60 }]);
    });

    it('keeps a changed line no token is on', () => {
        assert.deepEqual(at(64), [{ start: 64, end: 64 }]);
    });

    it('keeps a change in a doc comment, an enum member or at the end of the file to its line', () => {
        for (const line of [1, 75, 78, 81]) {
            assert.deepEqual(at(line), [{ start: line, end: line }], `line ${line}`);
        }
    });

    it('widens JSX to the expression it sits in', () => {
        assert.deepEqual(widen(fixture('sample.tsx'), 'sample.tsx', [{ start: 15, end: 15 }]), [
            { start: 11, end: 19 },
        ]);
    });

    it('parses JSX in a .js file', () => {
        assert.deepEqual(widen(fixture('sample.js'), 'sample.js', [{ start: 14, end: 14 }]), [{ start: 14, end: 14 }]);
    });

    it('reads a declaration file', () => {
        assert.deepEqual(widen('export declare const x: string;\n', 'types.d.ts', [{ start: 1, end: 1 }]), [
            { start: 1, end: 1 },
        ]);
    });

    it('gives up on syntax it cannot parse', () => {
        assert.equal(widen('const a = ;\n', 'broken.ts', [{ start: 1, end: 1 }]), undefined);
        assert.equal(widen('const a: number = 1;\n', 'typed.js', [{ start: 1, end: 1 }]), undefined);
    });
});

describe('isScript', () => {
    it('narrows the files Stryker parses as scripts', () => {
        for (const file of ['a.js', 'a.jsx', 'a.mjs', 'a.cjs', 'a.ts', 'a.mts', 'a.cts', 'a.tsx', 'A.TS', 'a.d.ts']) {
            assert.equal(isScript(file), true, file);
        }
    });

    it('leaves HTML, Vue and Svelte files whole', () => {
        for (const file of ['a.vue', 'a.html', 'a.htm', 'a.svelte', 'a.json', 'Makefile']) {
            assert.equal(isScript(file), false, file);
        }
    });
});

// What a scoped run may lose: a mutant of a node that holds a block, statement, class member, case or catch
// clause on the changed line, which Stryker only mutates when the whole node is in range; and any mutant on a
// changed line that holds no code.
const BOUNDARIES: readonly ((node: ts.Node) => boolean)[] = [
    ts.isStatement,
    ts.isBlock,
    ts.isClassElement,
    ts.isCaseBlock,
    ts.isCaseOrDefaultClause,
    ts.isCatchClause,
];

interface Span {
    readonly start: number;
    readonly end: number;
}

const contains = (outer: Span, inner: Span): boolean => outer.start <= inner.start && inner.end <= outer.end;

function shape(source: string, name: string): { boundaries: Span[]; code: Set<number> } {
    const file = ts.createSourceFile(name, source, ts.ScriptTarget.Latest);
    const line = (position: number): number => file.getLineAndCharacterOfPosition(position).line + 1;
    const boundaries: Span[] = [];
    const code = new Set<number>();
    const walk = (node: ts.Node): void => {
        const span = { start: line(node.getStart(file)), end: line(node.getEnd()) };
        const children = node.getChildren(file).filter(child => !ts.isJSDoc(child));

        if (BOUNDARIES.some(isBoundary => isBoundary(node))) {
            boundaries.push(span);
        }

        if (children.length === 0 && node.kind !== ts.SyntaxKind.EndOfFileToken) {
            for (let at = span.start; at <= span.end; at++) {
                code.add(at);
            }
        }

        children.forEach(walk);
    };

    walk(file);

    return { boundaries, code };
}

interface Mutant {
    readonly mutatorName: string;
    readonly replacement: string;
    readonly location: {
        readonly start: { line: number; column: number };
        readonly end: { line: number; column: number };
    };
}

type Instrument = (name: string, content: string, ranges: readonly LineRange[] | undefined) => Promise<Mutant[]>;

async function instrumenter(packageName: string): Promise<Instrument> {
    const { Instrumenter } = await import(packageName);
    const quiet = { debug: () => undefined, info: () => undefined, warn: () => undefined, isDebugEnabled: () => false };
    const options = { plugins: null, excludedMutations: [], ignorers: [], noHeader: true };

    return async (name, content, ranges) => {
        // As Stryker reads a `path:start-end` entry.
        const mutate =
            ranges?.map(({ start, end }) => ({
                start: { line: start - 1, column: 0 },
                end: { line: end - 1, column: Number.MAX_SAFE_INTEGER },
            })) ?? true;
        const result = await new Instrumenter(quiet).instrument([{ name, content, mutate }], options);

        return result.mutants;
    };
}

const key = ({ mutatorName, replacement, location: { start, end } }: Mutant): string =>
    `${mutatorName} ${start.line}:${start.column}-${end.line}:${end.column} ${replacement}`;

for (const packageName of ['stryker-instrumenter-9', '@stryker-mutator/instrumenter']) {
    describe(`widened ranges keep ${packageName}'s mutants of the changed code`, () => {
        for (const name of ['sample.ts', 'sample.tsx', 'sample.js']) {
            it(name, async () => {
                const instrument = await instrumenter(packageName);
                const source = fixture(name);
                const all = await instrument(name, source, undefined);
                const { boundaries, code } = shape(source, name);
                const lines = source.split('\n').length;

                assert.notEqual(all.length, 0);

                for (let line = 1; line <= lines; line++) {
                    const ranges = widen(source, name, [{ start: line, end: line }]);

                    assert.notEqual(ranges, undefined);

                    const kept = new Set((await instrument(name, source, ranges)).map(key));
                    const changed = { start: line, end: line };
                    const lost = all.filter(mutant => {
                        const span = { start: mutant.location.start.line + 1, end: mutant.location.end.line + 1 };
                        const allowed =
                            !code.has(line) ||
                            boundaries.some(inner => contains(span, inner) && contains(inner, changed));

                        return contains(span, changed) && !kept.has(key(mutant)) && !allowed;
                    });

                    assert.deepEqual(lost.map(key), [], `line ${line}`);
                }
            });
        }
    });
}
