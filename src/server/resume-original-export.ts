import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { originalResumeFiles, isOriginalResumeTemplate } from '@/lib/resume-studio-templates';
import type { ExportResume } from './resume-studio-export';

const execute = promisify(execFile);
let rendering = false;
export async function renderOriginalResume(draft: ExportResume, format: 'docx' | 'pdf') {
  if (!isOriginalResumeTemplate(draft.template)) throw new Error('invalid_template');
  if (rendering) throw new Error('export_busy');
  rendering = true;
  let dir: string | undefined;
  try {
    dir = await mkdtemp(join(tmpdir(), 'openats-resume-'));
    const input = join(dir, 'draft.json');
    const output = join(dir, 'resume.docx');
    await writeFile(input, JSON.stringify(draft), { encoding: 'utf8', mode: 0o600 });
    const source = join(process.cwd(), 'templates', 'resumes', originalResumeFiles[draft.template]);
    await execute(process.env.RESUME_PYTHON_PATH || (process.platform === 'win32' ? 'python' : 'python3'),
      [join(process.cwd(), 'scripts', 'render-original-resume.py'), source, input, output],
      { timeout: 15000, maxBuffer: 1024 * 1024, windowsHide: true });
    if (format === 'docx') return await readFile(output);
    await execute(process.env.RESUME_LIBREOFFICE_PATH || 'soffice',
      ['-env:UserInstallation=' + pathToFileURL(join(dir, 'profile')).href, '--headless', '--convert-to', 'pdf:writer_pdf_Export', '--outdir', dir, output],
      { timeout: 30000, maxBuffer: 1024 * 1024, windowsHide: true });
    return await readFile(join(dir, 'resume.pdf'));
  } finally {
    try { if (dir) await rm(dir, { recursive: true, force: true }); }
    finally { rendering = false; }
  }
}
