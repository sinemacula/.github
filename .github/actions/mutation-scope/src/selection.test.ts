import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';

import type { SelectionOptions } from './config.ts';
import { createSelector } from './selection.ts';

const FILES = [
    'src/a.ts',
    'src/a.test.ts',
    'src/a.spec.ts',
    'src/A.TS',
    'src/sub/b.tsx',
    'src/sub/c.vue',
    'src/sub/d.js',
    'src/sub/e.mjs',
    'src/sub/f.cjs',
    'src/sub/g.mts',
    'src/sub/deep/h.ts',
    'src/__tests__/i.ts',
    'src/.hidden/j.ts',
    'src/.k.ts',
    'src/generated/l.ts',
    'src/Generated/m.ts',
    'src/testing/n.ts',
    'src/icons/o.vue',
    'src/p.stories.ts',
    'src/[id].ts',
    'src/(group)/page.tsx',
    'src/{brace}.ts',
    'src/!bang.ts',
    'src/with space.ts',
    'src/ünïcode.ts',
    'src/back\\slash.ts',
    'src/node_modules/q.ts',
    'src/.next/r.ts',
    'src/stryker.log',
    'src/types.d.ts',
    'lib/s.ts',
    'lib/s.spec.ts',
    'packages/one/src/t.ts',
    'packages/one/src/t.test.ts',
    'packages/.two/src/u.ts',
    'node_modules/pkg/v.ts',
    '.github/scripts/w.ts',
    '.next/x.ts',
    '.nuxt/x.ts',
    '.svelte-kit/x.ts',
    '.stryker-tmp/sandbox/src/a.ts',
    'reports/mutation/mutation.html',
    'reports/mutation/mutation.json',
    'reports/stryker-incremental.json',
    'build/y.ts',
    'build/keep.ts',
    'z.tsbuildinfo',
    'stryker.log',
    'root.ts',
];

const LINKS: Record<string, string> = { 'src/link.ts': 'a.ts', 'src/linkdir': 'sub' };

const SCENARIOS: Record<string, Partial<SelectionOptions>> = {
    "Stryker's default": {
        mutate: [
            '{src,lib}/**/!(*.+(s|S)pec|*.+(t|T)est).+(cjs|mjs|js|ts|mts|cts|jsx|tsx|html|vue|svelte)',
            '!{src,lib}/**/__tests__/**/*.+(cjs|mjs|js|ts|mts|cts|jsx|tsx|html|vue|svelte)',
        ],
    },
    'packages and exclusions': {
        mutate: ['src/**/*.ts', 'packages/*/src/**/*.ts', '!**/*.test.ts', '!src/testing/**'],
    },
    braces: { mutate: ['src/**/*.{ts,vue}', '!src/**/*.test.ts', '!src/**/*.stories.ts', '!src/icons/**'] },
    're-inclusion in order': { mutate: ['src/**', '!src/sub/**', 'src/sub/*.tsx', '!src/sub/b.tsx', 'src/sub/b.*'] },
    'explicit dot segments': {
        mutate: [
            'src/.hidden/**/*.ts',
            '.github/**/*.ts',
            'src/.k.ts',
            '.next/**',
            '.nuxt/**',
            '.svelte-kit/**',
            'src/*.ts',
        ],
    },
    everything: { mutate: ['**', '**/*', '**/.*'] },
    'ranges on exclusions': { mutate: ['src/**/*.ts', '!src/a.ts:1-2', '!src/sub/deep/h.ts:1:2-3:4'] },
    'relative and absolute forms': { mutate: ['./src/*.ts', 'lib/../lib/*.ts', '/abs/never.ts', '', 'root.ts'] },
    'literal magic characters': {
        mutate: ['src/[[]id].ts', 'src/\\(group\\)/*', 'src/\\{brace\\}.ts', 'src/!bang.ts'],
    },
    'ignored directories': {
        mutate: ['**/*.ts'],
        ignorePatterns: ['src/generated', 'build', '!build/keep.ts', 'SRC/SUB/DEEP', 'src/*.d.ts'],
    },
    'ignore negations reinclude always-ignored paths': {
        mutate: ['**/*.ts'],
        ignorePatterns: ['!node_modules', '!node_modules/pkg/**', '!src/node_modules/**', '!.next/**'],
    },
    'hidden directories ignored, one let back in': {
        mutate: ['**/*.ts', '.github/**/*.ts', '.next/**'],
        ignorePatterns: ['.*/**', '!.github', '!.github/**', '!.next', 'build'],
    },
    'an anchored directory ignore': { mutate: ['src/**/*.{ts,tsx}'], ignorePatterns: ['/src/sub/'] },
    'a directory ignore': { mutate: ['src/**/*.{ts,tsx}'], ignorePatterns: ['src/sub/'] },
    'directory-only and anchored ignores': {
        mutate: ['**/*.{ts,tsx,vue}'],
        ignorePatterns: ['/src/sub/', 'deep', '**/one/**', '*.vue', '!src/sub/c.vue'],
    },
    'report and temporary files': {
        mutate: ['src/**', 'reports/**', 'build/**'],
        tempDirName: 'src/sub',
        incrementalFile: 'src/a.ts',
        htmlReportFile: 'build/y.ts',
        jsonReportFile: 'reports/mutation/mutation.html',
    },
    'symbolic links': { mutate: ['src/link*', 'src/linkdir/**'] },
};

const options = (scenario: Partial<SelectionOptions>): SelectionOptions => ({
    file: 'stryker.config.json',
    mutate: [],
    ignorePatterns: [],
    tempDirName: '.stryker-tmp',
    incrementalFile: 'reports/stryker-incremental.json',
    htmlReportFile: 'reports/mutation/mutation.html',
    jsonReportFile: 'reports/mutation/mutation.json',
    ...scenario,
});

function fixture(): string {
    const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'selection-')));

    for (const file of FILES) {
        fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
        fs.writeFileSync(path.join(root, file), 'export const value = 1;\n');
    }

    for (const [link, target] of Object.entries(LINKS)) {
        fs.symlinkSync(target, path.join(root, link));
    }

    return root;
}

// Every entry a crawl could meet, with links as leaves, as git lists them.
function walk(root: string, directory = ''): string[] {
    return fs.readdirSync(path.join(root, directory), { withFileTypes: true }).flatMap(entry => {
        const relative = directory === '' ? entry.name : `${directory}/${entry.name}`;

        return entry.isDirectory() ? walk(root, relative) : [relative];
    });
}

interface Reader {
    resolveInputFileNames(): Promise<string[]>;
    resolveFileDescriptions(files: string[]): Record<string, { mutate: unknown }>;
}

type ReaderClass = new (fileSystem: unknown, log: unknown, options: unknown) => Reader;

// Stryker exports only its runner, so its file selection is read from the module that implements it. The
// package entry loads first, since Stryker 9's modules only initialise in that order.
async function projectReader(packageName: string): Promise<ReaderClass> {
    await import(packageName);
    const root = path.dirname(createRequire(import.meta.url).resolve(`${packageName}/package.json`));
    const module = await import(pathToFileURL(path.join(root, 'dist/src/fs/project-reader.js')).href);

    return module.ProjectReader;
}

const quiet = { warn: () => undefined, info: () => undefined, debug: () => undefined, isDebugEnabled: () => false };

async function strykerSelects(reader: ReaderClass, root: string, selection: SelectionOptions): Promise<string[]> {
    const instance = new reader(fs.promises, quiet, {
        mutate: selection.mutate,
        ignorePatterns: selection.ignorePatterns,
        tempDirName: selection.tempDirName,
        incremental: false,
        incrementalFile: selection.incrementalFile,
        force: false,
        htmlReporter: { fileName: selection.htmlReportFile },
        jsonReporter: { fileName: selection.jsonReportFile },
    });
    const descriptions = instance.resolveFileDescriptions(await instance.resolveInputFileNames());

    return Object.entries(descriptions)
        .filter(([, description]) => description.mutate !== false)
        .map(([file]) => path.relative(root, file).split(path.sep).join('/'))
        .sort();
}

for (const packageName of ['stryker-core-9', '@stryker-mutator/core']) {
    describe(`selection matches ${packageName}`, () => {
        const root = fixture();
        const files = walk(root);

        for (const [name, scenario] of Object.entries(SCENARIOS)) {
            it(name, async () => {
                const selection = options(scenario);
                const previous = process.cwd();
                process.chdir(root);

                try {
                    const expected = await strykerSelects(await projectReader(packageName), root, selection);
                    const select = createSelector(selection, root);

                    assert.notEqual(expected.length, 0);
                    assert.notEqual(expected.length, files.length);
                    assert.deepEqual(files.filter(file => select(file)).sort(), expected);
                } finally {
                    process.chdir(previous);
                }
            });
        }
    });
}
