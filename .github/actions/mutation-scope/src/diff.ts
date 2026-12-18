import { execFileSync } from 'node:child_process';

export type Git = (args: readonly string[]) => string;

/** One file in the diff, as its new side. */
export interface Change {
    /** Git's status letter: A, M, R, T and so on. */
    readonly status: string;
    readonly path: string;
    /** The old path of a rename. */
    readonly from: string | undefined;
    readonly mode: string;
    readonly blob: string;
}

/** A run of new-side lines, 1-based and inclusive. */
export interface LineRange {
    readonly start: number;
    readonly end: number;
}

/** Runs git in `cwd`, failing with git's own message. */
export const runGit =
    (cwd: string): Git =>
    args => {
        try {
            return execFileSync('git', args, {
                cwd,
                encoding: 'utf8',
                maxBuffer: 1024 * 1024 * 1024,
                stdio: ['ignore', 'pipe', 'pipe'],
            });
        } catch (error) {
            const stderr = String((error as { stderr?: unknown }).stderr ?? '').trim();
            throw new Error(`git ${args.join(' ')} failed: ${stderr || (error as Error).message}`);
        }
    };

const HUNK = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/;

/** The files `<base>...HEAD` changes, with renames found. */
export function changes(git: Git, base: string): Change[] {
    const fields = git(['diff', '--raw', '-z', '--no-abbrev', '--find-renames', `${base}...HEAD`]).split('\0');
    const found: Change[] = [];
    let index = 0;

    // Each record is `:<old mode> <new mode> <old blob> <new blob> <status>`, then its path, or a rename's two paths.
    while (index < fields.length - 1) {
        const [, mode = '', , blob = '', status = ''] = (fields[index++] ?? '').split(' ');
        const first = fields[index++] ?? '';
        const second = /^[RC]/.test(status) ? (fields[index++] ?? '') : undefined;

        found.push({
            status: status.charAt(0),
            path: second ?? first,
            from: second === undefined ? undefined : first,
            mode,
            blob,
        });
    }

    return found;
}

/** The files committed at HEAD, leaving out submodules. */
export function trackedFiles(git: Git): string[] {
    return git(['ls-tree', '-r', '-z', '--full-tree', 'HEAD'])
        .split('\0')
        .filter(record => record.split(' ')[1] === 'blob')
        .map(record => record.slice(record.indexOf('\t') + 1));
}

/**
 * The new-side lines a modified or renamed file changes. A deletion counts as
 * a change to the lines either side of it.
 */
export function changedLines(git: Git, base: string, change: Change, lineCount: number): LineRange[] {
    const paths = change.from === undefined ? [change.path] : [change.from, change.path];
    const diff = git([
        '--literal-pathspecs',
        'diff',
        '-U0',
        '--text',
        '--no-color',
        '--no-ext-diff',
        '--no-textconv',
        '--find-renames',
        `${base}...HEAD`,
        '--',
        ...paths,
    ]);
    const ranges: LineRange[] = [];

    for (const line of diff.split('\n')) {
        const hunk = HUNK.exec(line);

        if (hunk === null) {
            continue;
        }

        const start = Number(hunk[1]);
        const count = hunk[2] === undefined ? 1 : Number(hunk[2]);

        if (count > 0) {
            ranges.push({ start, end: start + count - 1 });
        } else {
            ranges.push({ start: Math.max(start, 1), end: Math.min(start + 1, Math.max(lineCount, 1)) });
        }
    }

    return ranges;
}
