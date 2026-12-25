// Entry program for boost-x-daily-20261224-2000.
// Reads POSTS.json from the repository root, checks its shape (1 to 4 X post
// addresses in the list form), and writes the validated list to the output
// directory. Exit 0 means the entry file is ready for the house to read.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const REPO_DIR = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

type PostList = { posts: string[] };

const X_POST = /^https:\/\/(?:x|twitter)\.com\/(?:www\.|mobile\.)?[A-Za-z0-9_]{1,15}\/status\/(\d{1,25})\/?$/;

function fail(message: string): never {
  console.error(`POSTS.json rejected: ${message}`);
  process.exit(1);
}

function readPostList(file: string): PostList {
  let raw: string;
  try {
    raw = readFileSync(file, 'utf8');
  } catch (err) {
    fail(`cannot read ${file}: ${(err as Error).message}`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    fail(`not valid JSON: ${(err as Error).message}`);
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    fail('top level must be an object with a posts array');
  }
  const posts = (parsed as Record<string, unknown>).posts;
  if (!Array.isArray(posts)) {
    fail('posts must be an array of X post addresses');
  }
  if (posts.length < 1 || posts.length > 4) {
    fail(`posts must name 1 to 4 posts, found ${posts.length}`);
  }
  const kept: string[] = [];
  const seenIds = new Set<string>();
  for (const item of posts) {
    if (typeof item !== 'string') {
      fail('every item in posts must be a string');
    }
    const address = item.trim();
    const match = X_POST.exec(address);
    if (!match) {
      fail(`not an X post address: ${address}`);
    }
    const statusId = match[1];
    if (seenIds.has(statusId)) {
      fail(`post ${statusId} is named twice; one entry per post`);
    }
    seenIds.add(statusId);
    kept.push(address);
  }
  return { posts: kept };
}

function main(): void {
  const source = join(REPO_DIR, 'POSTS.json');
  const list = readPostList(source);
  mkdirSync(OUT_DIR, { recursive: true });
  const target = join(OUT_DIR, 'POSTS.json');
  try {
    writeFileSync(target, `${JSON.stringify(list, null, 2)}\n`, 'utf8');
  } catch (err) {
    fail(`cannot write ${target}: ${(err as Error).message}`);
  }
  for (const address of list.posts) {
    console.log(`post ${address}`);
  }
  console.log(`wrote ${list.posts.length} post(s) to ${target}`);
}

main();
