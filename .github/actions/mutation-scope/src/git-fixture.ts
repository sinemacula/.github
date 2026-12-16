import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** A throwaway repository for tests, on branch `master` with one commit. */
export class GitFixture {
    readonly root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'mutation-scope-')));

    constructor(files: Record<string, string>) {
        this.git('init', '-q', '-b', 'master');
        this.git('config', 'user.email', 'test@example.com');
        this.git('config', 'user.name', 'Test');
        this.git('config', 'commit.gpgsign', 'false');
        this.write(files);
        this.commit('base');
        this.git('checkout', '-q', '-b', 'branch');
    }

    git(...args: string[]): string {
        return execFileSync('git', args, { cwd: this.root, encoding: 'utf8' });
    }

    write(files: Record<string, string>): this {
        for (const [file, content] of Object.entries(files)) {
            fs.mkdirSync(path.dirname(path.join(this.root, file)), { recursive: true });
            fs.writeFileSync(path.join(this.root, file), content);
        }

        return this;
    }

    commit(message = 'change'): this {
        this.git('add', '-A');
        this.git('commit', '-q', '--allow-empty', '-m', message);

        return this;
    }
}
