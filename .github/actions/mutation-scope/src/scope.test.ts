import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import { GitFixture } from './git-fixture.ts';
import { mutationScope } from './scope.ts';

const CONFIG = JSON.stringify({ mutate: ['src/**/*.{ts,tsx,vue}', '!src/**/*.test.ts', '!src/**/*.d.ts'] });

const MODULE = [
    'export function check(value: number): boolean {',
    '    return value > 1 &&',
    '        value < 9;',
    '}',
    '',
].join('\n');

const repository = (files: Record<string, string> = {}): GitFixture =>
    new GitFixture({ 'stryker.config.json': CONFIG, 'src/module.ts': MODULE, ...files });

const scope = async (fixture: GitFixture, base = 'master') => mutationScope(fixture.root, base);

describe('mutationScope', () => {
    it('narrows a modified file to its changed expressions', async () => {
        const fixture = repository()
            .write({ 'src/module.ts': MODULE.replace('value < 9', 'value < 10') })
            .commit();

        assert.deepEqual(await scope(fixture), {
            config: 'stryker.config.json',
            entries: ['src/module.ts:2-3'],
            whole: [],
            tests: [],
        });
    });

    it('mutates a new file whole', async () => {
        const fixture = repository().write({ 'src/added.ts': MODULE }).commit();

        assert.deepEqual((await scope(fixture)).entries, ['src/added.ts']);
    });

    it('skips deleted files and files Stryker does not mutate', async () => {
        const fixture = repository({ 'src/gone.ts': MODULE }).write({
            'src/module.d.ts': MODULE,
            'docs/a.ts': MODULE,
        });
        fs.rmSync(path.join(fixture.root, 'src/gone.ts'));
        fixture.commit();

        assert.deepEqual((await scope(fixture)).entries, []);
    });

    it('skips a rename within the mutable files that changes nothing', async () => {
        const fixture = repository();
        fixture.git('mv', 'src/module.ts', 'src/renamed.ts');
        fixture.commit();

        assert.deepEqual((await scope(fixture)).entries, []);
    });

    it('narrows a rename within the mutable files to what it changes', async () => {
        const fixture = repository();
        fixture.git('mv', 'src/module.ts', 'src/renamed.ts');
        fixture.write({ 'src/renamed.ts': MODULE.replace('value > 1', 'value >= 1') }).commit();

        assert.deepEqual((await scope(fixture)).entries, ['src/renamed.ts:2-3']);
    });

    it('mutates a file renamed in from outside the mutable files whole', async () => {
        const fixture = repository({ 'lib/moved.ts': MODULE });
        fixture.git('mv', 'lib/moved.ts', 'src/moved.ts');
        fixture.commit();

        assert.deepEqual((await scope(fixture)).entries, ['src/moved.ts']);
    });

    it('skips a file renamed out of the mutable files', async () => {
        const fixture = repository();
        fs.mkdirSync(path.join(fixture.root, 'lib'));
        fixture.git('mv', 'src/module.ts', 'lib/module.ts');
        fixture.commit();

        assert.deepEqual((await scope(fixture)).entries, []);
    });

    it('widens a deletion to the expression around it', async () => {
        const longer = MODULE.replace('value < 9;', 'value < 9 &&\n        value !== 5;');
        const fixture = repository({ 'src/module.ts': longer })
            .write({ 'src/module.ts': longer.replace('        value < 9 &&\n', '') })
            .commit();

        assert.deepEqual((await scope(fixture)).entries, ['src/module.ts:2-3']);
    });

    it('narrows TSX and mutates Vue whole', async () => {
        const component = '<script setup lang="ts">\nconst open = false;\n</script>\n';
        const view = 'export const View = () => (\n    <div>{1}</div>\n);\n';
        const fixture = repository({ 'src/view.tsx': view, 'src/panel.vue': component })
            .write({ 'src/view.tsx': view.replace('{1}', '{2}'), 'src/panel.vue': component.replace('false', 'true') })
            .commit();

        assert.deepEqual([...(await scope(fixture)).entries].sort(), ['src/panel.vue', 'src/view.tsx:1-3']);
    });

    it('mutates a file it cannot parse whole', async () => {
        const fixture = repository()
            .write({ 'src/module.ts': MODULE.replace('value < 9', 'value <') })
            .commit();

        assert.deepEqual(await scope(fixture), {
            config: 'stryker.config.json',
            entries: ['src/module.ts'],
            whole: [{ file: 'src/module.ts', reason: 'its syntax could not be parsed' }],
            tests: [],
        });
    });

    it('mutates a file whole when the working tree differs from HEAD', async () => {
        const fixture = repository()
            .write({ 'src/module.ts': MODULE.replace('9', '10') })
            .commit();
        fixture.write({ 'src/module.ts': `// generated\n${MODULE}` });

        assert.deepEqual((await scope(fixture)).whole, [
            { file: 'src/module.ts', reason: 'the working tree differs from HEAD' },
        ]);
    });

    it('mutates a file missing from the working tree whole', async () => {
        const fixture = repository()
            .write({ 'src/module.ts': MODULE.replace('9', '10') })
            .commit();
        fs.rmSync(path.join(fixture.root, 'src/module.ts'));

        assert.deepEqual((await scope(fixture)).entries, ['src/module.ts']);
    });

    it('mutates a symbolic link and a type change whole', async () => {
        const fixture = repository({ 'src/target.ts': MODULE });
        fs.symlinkSync('target.ts', path.join(fixture.root, 'src/link.ts'));
        fs.rmSync(path.join(fixture.root, 'src/module.ts'));
        fs.symlinkSync('target.ts', path.join(fixture.root, 'src/module.ts'));
        fixture.commit();

        assert.deepEqual([...(await scope(fixture)).entries].sort(), ['src/link.ts', 'src/module.ts']);
    });

    it('skips a change of mode alone', async () => {
        const fixture = repository();
        fs.chmodSync(path.join(fixture.root, 'src/module.ts'), 0o755);
        fixture.commit();

        assert.deepEqual((await scope(fixture)).entries, []);
    });

    it('carries quoted and unusual paths as they are', async () => {
        const names = ['src/with space.ts', 'src/ünïcode.ts', 'src/"quoted".ts', 'src/[id].ts', 'src/tab\there.ts'];
        const fixture = repository(Object.fromEntries(names.map(name => [name, MODULE])));
        fixture.write(Object.fromEntries(names.map(name => [name, MODULE.replace('9', '10')]))).commit();

        assert.deepEqual([...(await scope(fixture)).entries].sort(), names.map(name => `${name}:2-3`).sort());
    });

    it('mutates the file a changed test is named for whole', async () => {
        const fixture = repository({ 'src/module.test.ts': 'check(2);\n' })
            .write({ 'src/module.test.ts': 'check(3);\n' })
            .commit();

        assert.deepEqual(await scope(fixture), {
            config: 'stryker.config.json',
            entries: ['src/module.ts'],
            whole: [],
            tests: [{ file: 'src/module.test.ts', sources: ['src/module.ts'] }],
        });
    });

    it('mutates a tested file whole in place of its changed lines', async () => {
        const fixture = repository({ 'src/module.test.ts': 'check(2);\n' })
            .write({ 'src/module.ts': MODULE.replace('9', '10'), 'src/module.test.ts': 'check(3);\n' })
            .commit();

        assert.deepEqual((await scope(fixture)).entries, ['src/module.ts']);
    });

    it('mutates the file a deleted test was named for', async () => {
        const fixture = repository({ 'src/module.test.ts': 'check(2);\n' });
        fs.rmSync(path.join(fixture.root, 'src/module.test.ts'));
        fixture.commit();

        assert.deepEqual((await scope(fixture)).entries, ['src/module.ts']);
    });

    it('maps both names of a renamed test', async () => {
        const fixture = repository({ 'src/other.ts': MODULE, 'src/module.test.ts': 'check(2);\n' });
        fixture.git('mv', 'src/module.test.ts', 'src/other.test.ts');
        fixture.commit();

        assert.deepEqual((await scope(fixture)).entries, ['src/module.ts', 'src/other.ts']);
    });

    it('maps a mirrored test to the mutable file it stands for', async () => {
        const fixture = repository({ 'lib/module.ts': MODULE })
            .write({ 'test/src/module.test.ts': 'check(2);\n', 'test/lib/module.test.ts': 'check(2);\n' })
            .commit();

        assert.deepEqual((await scope(fixture)).tests, [
            { file: 'test/lib/module.test.ts', sources: [] },
            { file: 'test/src/module.test.ts', sources: ['src/module.ts'] },
        ]);
    });

    it('maps no test to a submodule', async () => {
        const fixture = repository();
        const head = fixture.git('rev-parse', 'HEAD').trim();
        fixture.git('update-index', '--add', '--cacheinfo', `160000,${head},src/vendored.ts`);
        fixture.write({ 'src/vendored.test.ts': 'check(2);\n' }).commit();

        assert.deepEqual((await scope(fixture)).tests, [{ file: 'src/vendored.test.ts', sources: [] }]);
    });

    it('fails on a path a --mutate entry cannot carry', async () => {
        for (const name of [
            'src/a,b.ts',
            'src/line\nbreak.ts',
            'src/trailing.ts ',
            ' leading.ts',
            'src/range.ts:1-2',
            '!bang.ts',
        ]) {
            const config = JSON.stringify({ mutate: ['**/*'] });
            const fixture = new GitFixture({ 'stryker.config.json': config }).write({ [name]: MODULE }).commit();

            await assert.rejects(scope(fixture), { message: `'${name}' cannot be written as a --mutate entry.` }, name);
        }
    });

    it('fails without a merge base', async () => {
        const fixture = repository();
        fixture.git('checkout', '-q', '--orphan', 'unrelated');
        fixture.commit('unrelated');

        await assert.rejects(scope(fixture), /no merge base/);
    });

    it('fails on a base it cannot resolve', async () => {
        await assert.rejects(scope(repository(), 'origin/missing'), /git diff .* failed: fatal: /);
    });

    it('fails without a Stryker config', async () => {
        const fixture = new GitFixture({ 'src/module.ts': MODULE });

        await assert.rejects(scope(fixture), /No Stryker config file found/);
    });
});
