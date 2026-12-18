import fs from 'node:fs';
import path from 'node:path';

import { MUTATION_RANGE, readSelectionOptions } from './config.ts';
import { type Change, changedLines, changes, type Git, runGit, trackedFiles } from './diff.ts';
import { indexByStem, isTestFile, namedSources } from './mapping.ts';
import { createSelector } from './selection.ts';
import { isScript, widen } from './widen.ts';

export interface Scope {
    /** The Stryker config file the selection came from. */
    readonly config: string;
    /** One `--mutate` entry per line: a path, or a path and its line range. */
    readonly entries: readonly string[];
    /** Files mutated whole that would otherwise have been narrowed, and why. */
    readonly whole: readonly { readonly file: string; readonly reason: string }[];
    /** Each changed test and the mutable files it is named for, which are mutated whole. */
    readonly tests: readonly { readonly file: string; readonly sources: readonly string[] }[];
}

// The scope is one entry a line, read back trimmed, with a leading ! as an exclusion and a trailing range split off.
function assertCarriable(file: string): void {
    if (/[\r\n,]/.test(file) || file.startsWith('!') || file !== file.trim() || MUTATION_RANGE.test(file)) {
        throw new Error(`'${file}' cannot be written as a --mutate entry.`);
    }
}

function read(file: string): string | undefined {
    try {
        return fs.readFileSync(file, 'utf8');
    } catch {
        return undefined;
    }
}

function narrowed(git: Git, base: string, change: Change, cwd: string): string[] | string {
    const source = git(['cat-file', 'blob', change.blob]);

    // Stryker reads the working tree, so ranges from the commit only hold while the two agree.
    if (read(path.join(cwd, change.path)) !== source) {
        return 'the working tree differs from HEAD';
    }

    const lines = changedLines(git, base, change, source.split('\n').length);

    if (lines.length === 0) {
        return [];
    }

    const ranges = widen(source, change.path, lines);

    return ranges === undefined
        ? 'its syntax could not be parsed'
        : ranges.map(({ start, end }) => `${change.path}:${start}-${end}`);
}

// Both sides of a rename count, and a deleted test still names what it tested.
function changedTests(git: Git, changed: readonly Change[], selected: (file: string) => boolean): Scope['tests'] {
    const tests = [...new Set(changed.flatMap(({ path, from }) => (from === undefined ? [path] : [from, path])))]
        .filter(isTestFile)
        .sort();

    if (tests.length === 0) {
        return [];
    }

    const index = indexByStem(trackedFiles(git));

    return tests.map(file => ({ file, sources: namedSources(file, index).filter(selected).sort() }));
}

/**
 * The `--mutate` entries for what `<base>...HEAD` changes in what Stryker
 * mutates, and the whole of each mutable file a changed test is named for.
 */
export async function mutationScope(cwd: string, base: string): Promise<Scope> {
    const git = runGit(cwd);
    const options = await readSelectionOptions(cwd);
    const selected = createSelector(options, cwd);
    const changed = changes(git, base);
    const tests = changedTests(git, changed, selected);
    const tested = [...new Set(tests.flatMap(({ sources }) => sources))].sort();
    const entries: string[] = [];
    const whole: { file: string; reason: string }[] = [];

    for (const change of changed) {
        if (
            change.status === 'D' ||
            change.mode === '160000' ||
            !selected(change.path) ||
            tested.includes(change.path)
        ) {
            continue;
        }

        assertCarriable(change.path);

        const renamedWithin = change.status === 'R' && change.from !== undefined && selected(change.from);

        if (change.mode === '120000' || !isScript(change.path) || !(change.status === 'M' || renamedWithin)) {
            entries.push(change.path);
            continue;
        }

        const result = narrowed(git, base, change, cwd);

        if (typeof result === 'string') {
            whole.push({ file: change.path, reason: result });
            entries.push(change.path);
        } else {
            entries.push(...result);
        }
    }

    for (const file of tested) {
        assertCarriable(file);
        entries.push(file);
    }

    return { config: options.file, entries, whole, tests };
}
