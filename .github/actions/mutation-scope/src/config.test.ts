import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { CONFIG_FILE_NAMES, readSelectionOptions } from './config.ts';

const directory = (files: Record<string, string>): string => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'stryker-config-'));

    for (const [file, content] of Object.entries(files)) {
        fs.writeFileSync(path.join(root, file), content);
    }

    return root;
};

const MUTATE = ['src/**/*.ts', '!src/**/*.test.ts'];

describe('readSelectionOptions', () => {
    it("looks for the config files in Stryker's order", () => {
        assert.deepEqual(CONFIG_FILE_NAMES, [
            'stryker.conf.json',
            'stryker.conf.js',
            'stryker.conf.mjs',
            'stryker.conf.cjs',
            'stryker.config.json',
            'stryker.config.js',
            'stryker.config.mjs',
            'stryker.config.cjs',
            '.stryker.conf.json',
            '.stryker.conf.js',
            '.stryker.conf.mjs',
            '.stryker.conf.cjs',
            '.stryker.config.json',
            '.stryker.config.js',
            '.stryker.config.mjs',
            '.stryker.config.cjs',
        ]);
    });

    it("reads JSON and fills in Stryker's defaults", async () => {
        const root = directory({ 'stryker.config.json': JSON.stringify({ mutate: MUTATE }) });

        assert.deepEqual(await readSelectionOptions(root), {
            file: 'stryker.config.json',
            mutate: MUTATE,
            ignorePatterns: [],
            tempDirName: '.stryker-tmp',
            incrementalFile: 'reports/stryker-incremental.json',
            htmlReportFile: 'reports/mutation/mutation.html',
            jsonReportFile: 'reports/mutation/mutation.json',
        });
    });

    it('reads the options that keep files from Stryker', async () => {
        const config = {
            mutate: MUTATE,
            ignorePatterns: ['build'],
            tempDirName: 'tmp',
            incrementalFile: 'cache/incremental.json',
            htmlReporter: { fileName: 'out/report.html' },
            jsonReporter: { fileName: 'out/report.json' },
        };
        const root = directory({ 'stryker.config.json': JSON.stringify(config) });

        assert.deepEqual(await readSelectionOptions(root), {
            file: 'stryker.config.json',
            mutate: MUTATE,
            ignorePatterns: ['build'],
            tempDirName: 'tmp',
            incrementalFile: 'cache/incremental.json',
            htmlReportFile: 'out/report.html',
            jsonReportFile: 'out/report.json',
        });
    });

    it('takes the default export of an ES module or CommonJS config', async () => {
        const configs: Record<string, string> = {
            'stryker.conf.js': `export default { mutate: ${JSON.stringify(MUTATE)} };`,
            'stryker.config.mjs': `export default { mutate: ${JSON.stringify(MUTATE)} };`,
            '.stryker.conf.cjs': `module.exports = { mutate: ${JSON.stringify(MUTATE)} };`,
        };

        for (const [file, content] of Object.entries(configs)) {
            const options = await readSelectionOptions(
                directory({ 'package.json': '{"type":"module"}', [file]: content }),
            );

            assert.equal(options.file, file);
            assert.deepEqual(options.mutate, MUTATE);
        }
    });

    it('takes the first config file Stryker would', async () => {
        const root = directory({
            '.stryker.conf.json': JSON.stringify({ mutate: ['hidden/**'] }),
            'stryker.config.json': JSON.stringify({ mutate: ['config/**'] }),
            'stryker.conf.json': JSON.stringify({ mutate: ['conf/**'] }),
        });

        assert.deepEqual((await readSelectionOptions(root)).mutate, ['conf/**']);
    });

    it('keeps a line range on an exclusion', async () => {
        const root = directory({ 'stryker.config.json': JSON.stringify({ mutate: ['src/**', '!src/a.ts:1-2'] }) });

        assert.deepEqual((await readSelectionOptions(root)).mutate, ['src/**', '!src/a.ts:1-2']);
    });

    it('keeps only the own properties of a JS default export, as Stryker does', async () => {
        const root = directory({
            'stryker.config.mjs': "export default Object.create({ mutate: ['inherited/**'] });",
        });

        await assert.rejects(readSelectionOptions(root), /has no `mutate` list/);
    });

    it('stops at a config file it cannot check, as Stryker does', async () => {
        const root = directory({ 'stryker.config.json': '{"mutate":["src/**"]}' });
        fs.symlinkSync('stryker.conf.json', path.join(root, 'stryker.conf.json'));

        await assert.rejects(readSelectionOptions(root), { code: 'ELOOP' });
    });

    const failures: Record<string, [Record<string, string>, RegExp]> = {
        'the deprecated files option': [
            { 'stryker.config.json': '{"mutate":["src/**"],"files":["src/a.ts"]}' },
            /sets the deprecated `files`, which the scope does not read/,
        ],
        'the deprecated htmlReporter.baseDir option': [
            { 'stryker.config.json': '{"mutate":["src/**"],"htmlReporter":{"baseDir":"src"}}' },
            /sets the deprecated `htmlReporter.baseDir`/,
        ],
        'a null option Stryker would reject': [
            { 'stryker.config.json': '{"mutate":["src/**"],"htmlReporter":{"fileName":null}}' },
            /sets `htmlReporter.fileName` to something other than a string/,
        ],
        'no config file': [{}, /No Stryker config file found; looked for stryker\.conf\.json, /],
        'invalid JSON': [{ 'stryker.config.json': '{' }, /stryker\.config\.json is not valid JSON: /],
        'no default export': [{ 'stryker.config.mjs': 'export const mutate = [];' }, /does not hold an options object/],
        'no mutate list': [{ 'stryker.config.json': '{}' }, /stryker\.config\.json has no `mutate` list of globs\.$/],
        'an empty mutate list': [{ 'stryker.config.json': '{"mutate":[]}' }, /has no `mutate` list/],
        'a mutate list that is not strings': [{ 'stryker.config.json': '{"mutate":[1]}' }, /has no `mutate` list/],
        'a line range on a mutate entry': [
            { 'stryker.config.json': '{"mutate":["src/a.ts:1:2-3:4"]}' },
            /stryker\.config\.json limits `mutate` entry 'src\/a\.ts:1:2-3:4' to a line range/,
        ],
        'ignorePatterns that are not strings': [
            { 'stryker.config.json': '{"mutate":["src/**"],"ignorePatterns":"build"}' },
            /sets `ignorePatterns` to something other than a list of strings/,
        ],
        'a tempDirName that is not a string': [
            { 'stryker.config.json': '{"mutate":["src/**"],"tempDirName":1}' },
            /sets `tempDirName` to something other than a string/,
        ],
        'a reporter that is not an object': [
            { 'stryker.config.json': '{"mutate":["src/**"],"htmlReporter":"report.html"}' },
            /sets `htmlReporter` to something other than an object/,
        ],
        'a report file name that is not a string': [
            { 'stryker.config.json': '{"mutate":["src/**"],"jsonReporter":{"fileName":true}}' },
            /sets `jsonReporter.fileName` to something other than a string/,
        ],
    };

    for (const [name, [files, message]] of Object.entries(failures)) {
        it(`fails on ${name}`, async () => {
            await assert.rejects(readSelectionOptions(directory(files)), message);
        });
    }
});
