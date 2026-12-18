import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';

import { GitFixture } from './git-fixture.ts';
import { run } from './main.ts';

const MODULE = 'export const value = 1 +\n    2;\n';

describe('run', () => {
    let output: string;
    const previous = process.cwd();

    beforeEach(() => {
        output = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'output-')), 'output');
        fs.writeFileSync(output, '');
        process.env['GITHUB_OUTPUT'] = output;
        process.env['INPUT_BASE'] = 'master';
    });

    afterEach(() => {
        process.chdir(previous);
        process.exitCode = undefined;
    });

    const scope = (): string => /^scope<<(.+)\n([\s\S]*)\n\1\n$/.exec(fs.readFileSync(output, 'utf8'))?.[2] ?? '';

    it('sets the scope output, one entry a line, warning of files it cannot narrow', async () => {
        const fixture = new GitFixture({ 'stryker.config.json': '{"mutate":["src/**"]}', 'src/a.ts': MODULE });
        fixture
            .write({ 'src/a.ts': MODULE.replace('2', '3 +'), 'src/b.ts': MODULE, 'src/c.vue': '<template />\n' })
            .commit();
        process.chdir(fixture.root);

        await run();

        assert.equal(process.exitCode, undefined);
        assert.deepEqual(scope().split('\n').sort(), ['src/a.ts', 'src/b.ts', 'src/c.vue']);
    });

    it('sets the scope for the files changed tests are named for', async () => {
        const fixture = new GitFixture({
            'stryker.config.json': '{"mutate":["src/**","!**/*.test.ts"]}',
            'src/a.ts': MODULE,
        });
        fixture.write({ 'src/a.test.ts': 'a();\n', 'e2e/flow.spec.ts': 'flow();\n' }).commit();
        process.chdir(fixture.root);

        await run();

        assert.equal(process.exitCode, undefined);
        assert.equal(scope(), 'src/a.ts');
    });

    it('sets an empty scope when nothing mutable changed', async () => {
        const fixture = new GitFixture({ 'stryker.config.json': '{"mutate":["src/**"]}' });
        fixture.write({ 'README.md': 'text\n' }).commit();
        process.chdir(fixture.root);

        await run();

        assert.equal(process.exitCode, undefined);
        assert.equal(scope(), '');
    });

    it('fails the step, setting no scope, when the scope cannot be computed', async () => {
        process.chdir(new GitFixture({}).root);

        await run();

        assert.equal(process.exitCode, 1);
        assert.equal(fs.readFileSync(output, 'utf8'), '');
    });

    it('runs from the committed bundle with an ES module config', () => {
        const fixture = new GitFixture({ 'stryker.config.mjs': "export default { mutate: ['src/**'] };\n" });
        fixture.write({ 'src/a.ts': MODULE }).commit();

        execFileSync(process.execPath, [path.join(import.meta.dirname, '../dist/index.cjs')], { cwd: fixture.root });

        assert.equal(scope(), 'src/a.ts');
    });
});
