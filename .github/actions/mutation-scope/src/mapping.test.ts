import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { indexByStem, isTestFile, namedSources } from './mapping.ts';

describe('isTestFile', () => {
    it('matches test and spec scripts', () => {
        for (const file of ['src/a.test.ts', 'a.spec.tsx', 'lib/a.test.mjs', 'a.spec.cjs', 'a.test.js', 'a.spec.mts']) {
            assert.equal(isTestFile(file), true, file);
        }
    });

    it('skips other files', () => {
        for (const file of ['src/a.ts', 'src/a.test.json', 'src/a.test.ts.snap', 'src/inspect.ts', 'src/aSpec.ts']) {
            assert.equal(isTestFile(file), false, file);
        }
    });
});

describe('indexByStem', () => {
    it('keys files by their path without the last extension', () => {
        assert.deepEqual(
            indexByStem(['src/a.ts', 'src/a.vue', 'src/a.d.ts', 'src/.env', 'Makefile', 'v1.2/b']),
            new Map([
                ['src/a', ['src/a.ts', 'src/a.vue']],
                ['src/a.d', ['src/a.d.ts']],
            ]),
        );
    });
});

describe('namedSources', () => {
    const sources = (test: string, files: string[]): string[] => namedSources(test, indexByStem(files));

    it('names the files beside a colocated test, whatever their extension', () => {
        assert.deepEqual(
            sources('src/Panel.spec.ts', ['src/Panel.vue', 'src/Panel.ts', 'src/panel.ts', 'src/Panel.spec.ts']),
            ['src/Panel.vue', 'src/Panel.ts'],
        );
    });

    it('names the file a mirrored test directory stands for', () => {
        assert.deepEqual(sources('test/lib/a.test.ts', ['lib/a.ts', 'test/lib/a.test.ts', 'src/lib/a.ts']), [
            'lib/a.ts',
        ]);
        assert.deepEqual(sources('src/__tests__/a.test.ts', ['src/a.ts']), ['src/a.ts']);
        assert.deepEqual(sources('packages/p/tests/a.test.ts', ['packages/p/a.ts']), ['packages/p/a.ts']);
    });

    it('drops one test directory at a time', () => {
        assert.deepEqual(sources('test/test/a.test.ts', ['test/a.ts', 'a.ts']), ['test/a.ts']);
    });

    it('keeps a qualifier in the name', () => {
        assert.deepEqual(sources('src/a.unit.test.ts', ['src/a.ts', 'src/a.unit.ts']), ['src/a.unit.ts']);
    });

    it('names nothing for a file that is not a test', () => {
        assert.deepEqual(sources('test/a.ts', ['a.ts']), []);
    });

    it('names nothing when no file matches', () => {
        assert.deepEqual(sources('e2e/specs/auth.spec.ts', ['src/auth.ts']), []);
    });
});
