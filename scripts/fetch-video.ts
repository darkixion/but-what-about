/** Usage: node scripts/fetch-video.ts <video id>...   (put -- first if an ID starts with a dash) */
import { execFile } from 'node:child_process';
import { access, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { promisify } from 'node:util';
import { stringify } from 'yaml';
import { captionsToText } from './lib/captions.ts';

const run = promisify(execFile);
const root = join(import.meta.dirname, '..');
const transcripts = join(root, '.transcripts');
const videos = join(root, 'src/content/videos');
const exists = (path: string) => access(path).then(() => true, () => false);

async function download(id: string, folder: string): Promise<void> {
  const options = ['--quiet', '--no-warnings', '--skip-download', '--write-subs', '--write-auto-subs'];
  options.push('--sub-langs', 'en-orig,en', '--sub-format', 'json3', '--write-info-json', '--no-playlist');
  const url = `https://www.youtube.com/watch?v=${id}`;
  await run('uvx', ['--quiet', 'yt-dlp@latest', ...options, '-o', join(folder, 'video'), url], { timeout: 90_000 });
}

async function fetchVideo(id: string): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), 'video-'));
  try {
    for (let attempt = 1; ; attempt++) {
      try {
        await download(id, folder);
        break;
      } catch (error) {
        // yt-dlp fails if the second caption track is refused, even when the first one arrived.
        if ((await readdir(folder)).some((name) => name.endsWith('.json3'))) break;
        if (attempt > 2 || !/429|too many requests/i.test(String(error))) throw error;
        console.error(`${id}: YouTube asked us to slow down, waiting a minute`);
        await wait(60_000);
      }
    }
    const names = await readdir(folder);
    const captions = names.find((name) => name.includes('en-orig')) ?? names.find((name) => name.endsWith('.json3'));
    if (!captions) throw new Error('has no English captions');
    if (!names.includes('video.info.json')) throw new Error('came without its details');
    const info = JSON.parse(await readFile(join(folder, 'video.info.json'), 'utf8')) as {
      title: string;
      channel: string;
      upload_date: string;
      description: string;
    };
    const text = captionsToText(JSON.parse(await readFile(join(folder, captions), 'utf8')));
    const published = info.upload_date.replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3');
    const { title, channel, description } = info;
    await writeFile(join(videos, `${id}.yaml`), stringify({ title, channel, published }));
    await writeFile(
      join(transcripts, `${id}.txt`),
      `${title}\n${channel}, ${published}\n\n--- Description ---\n${description}\n\n--- Captions ---\n${text}\n`,
    );
    return `${title} (${text.split(/\s+/).length} words)`;
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

await mkdir(transcripts, { recursive: true });
const ids = process.argv.slice(2).filter((id) => id !== '--');
let fetched = 0;
for (const id of ids) {
  if (await exists(join(transcripts, `${id}.txt`))) {
    console.log(`${id}: already here`);
    continue;
  }
  if (fetched++ > 0) await wait(3000);
  try {
    console.log(`${id}: ${await fetchVideo(id)}`);
  } catch (error) {
    console.error(`${id}: FAILED, ${error instanceof Error ? error.message.split('\n').slice(-2).join(' ') : error}`);
    process.exitCode = 1;
  }
}
