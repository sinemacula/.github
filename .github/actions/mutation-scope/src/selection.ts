import path from 'node:path';

import { Minimatch, minimatch } from 'minimatch';

import { MUTATION_RANGE, type SelectionOptions } from './config.ts';

// The rest of this file follows Stryker's ProjectReader and FileMatcher; selection.test.ts holds it to them.
const ALWAYS_IGNORE = ['node_modules', '.git', '*.tsbuildinfo', '/stryker.log', '.next', '.nuxt', '.svelte-kit'];

const normalise = (file: string): string => file.replace(/\\/g, '/');

const matchesFile = (name: string, entry: string, rule: Minimatch): boolean =>
    rule.match(name) || rule.match(entry) || rule.match(`/${entry}`);

const matchesDirectory = (name: string, entry: string, rule: Minimatch): boolean =>
    matchesFile(name, entry, rule) ||
    rule.match(`/${entry}/`) ||
    rule.match(`${entry}/`) ||
    (rule.negate && (rule.match(`/${entry}`, true) || rule.match(entry, true)));

/**
 * Whether Stryker mutates a repository-relative path, given the options from
 * its config and the directory it runs in.
 */
export function createSelector(options: SelectionOptions, cwd: string): (file: string) => boolean {
    const rules = [
        ...ALWAYS_IGNORE,
        options.tempDirName,
        options.incrementalFile,
        options.htmlReportFile,
        options.jsonReportFile,
        ...options.ignorePatterns,
    ].map(pattern => new Minimatch(pattern, { dot: true, flipNegate: true, nocase: true }));

    const kept = (entry: string, directory: boolean): boolean => {
        const name = entry.slice(entry.lastIndexOf('/') + 1);
        let included = true;

        for (const rule of rules) {
            if (rule.negate !== included) {
                const match = directory ? matchesDirectory(name, entry, rule) : matchesFile(name, entry, rule);

                if (match) {
                    included = rule.negate;
                }
            }
        }

        return included;
    };

    // Stryker only reads files under directories it did not ignore.
    const crawled = (file: string): boolean => {
        const parts = file.split('/');

        return parts.every((_, index) => kept(parts.slice(0, index + 1).join('/'), index < parts.length - 1));
    };

    const patterns = options.mutate.map(entry => {
        const negated = entry.startsWith('!');
        const body = negated ? entry.slice(1) : entry;

        return { negated, glob: normalise(path.resolve(cwd, MUTATION_RANGE.exec(body)?.[1] ?? body)) };
    });

    return file => {
        if (!crawled(file)) {
            return false;
        }

        const absolute = normalise(path.resolve(cwd, file));
        let selected = false;

        for (const { negated, glob } of patterns) {
            if (minimatch(absolute, glob, { dot: false })) {
                selected = !negated;
            }
        }

        return selected;
    };
}
