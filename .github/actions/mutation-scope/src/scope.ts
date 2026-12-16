import fs from 'node:fs';
import path from 'node:path';

import { MUTATION_RANGE, readSelectionOptions } from './config.ts';
import { type Change, changedLines, changes, type Git, runGit } from './diff.ts';
import { createSelector } from './selection.ts';
import { isScript, widen } from './widen.ts';

export interface Scope {
    /** The Stryker config file the selection came from. */
    readonly config: string;
    /** One `--mutate` entry per line: a path, or a path and its line range. */
    readonly entries: readonly string[];
    /** Files mutated whole that would otherwise have been narrowed, and why. */
    readonly whole: readonly { readonly file: string; readonly reason: string }[];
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

/** The `--mutate` entries for what `<base>...HEAD` changes in what Stryker mutates. */
export async function mutationScope(cwd: string, base: string): Promise<Scope> {
    const git = runGit(cwd);
    const options = await readSelectionOptions(cwd);
    const selected = createSelector(options, cwd);
    const entries: string[] = [];
    const whole: { file: string; reason: string }[] = [];

    for (const change of changes(git, base)) {
        if (change.status === 'D' || change.mode === '160000' || !selected(change.path)) {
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

    return { config: options.file, entries, whole };
}
