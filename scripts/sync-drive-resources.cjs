#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { execFile, execFileSync } = require('node:child_process');
const { promisify } = require('node:util');

const execFileAsync = promisify(execFile);

const REPO_ROOT = path.resolve(__dirname, '..');
const DEFAULT_CONFIG_PATH = path.join(__dirname, 'drive-resources.config.json');
const FOLDER_MIME_TYPE = 'application/vnd.google-apps.folder';

function loadConfig(configPath = DEFAULT_CONFIG_PATH) {
  const raw = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  return {
    rootFolderName: raw.rootFolderName || 'DayTwo-Resources',
    rootFolderId: process.env.DAYTWO_DRIVE_ROOT_ID || raw.rootFolderId || '',
    roots: Array.isArray(raw.roots) && raw.roots.length > 0 ? raw.roots : ['assets'],
    excludeNames: Array.isArray(raw.excludeNames) ? raw.excludeNames : ['.DS_Store', 'Thumbs.db'],
    manifestFileName: raw.manifestFileName || 'resource-manifest.json',
  };
}

function normalizeVersion(rawVersion) {
  const trimmed = String(rawVersion || '').trim();
  if (!trimmed) {
    throw new Error('버전 문자열이 비어 있습니다.');
  }
  if (/[\\/\0]/.test(trimmed)) {
    throw new Error(`유효하지 않은 버전 이름입니다: "${trimmed}"`);
  }
  return trimmed.startsWith('v') ? trimmed : `v${trimmed}`;
}

function resolveProjectVersion(repoRoot = REPO_ROOT) {
  const releaseManifestPath = path.join(repoRoot, '.release-please-manifest.json');
  if (fs.existsSync(releaseManifestPath)) {
    try {
      const manifest = JSON.parse(fs.readFileSync(releaseManifestPath, 'utf8'));
      if (manifest && typeof manifest['.'] === 'string' && manifest['.'].trim()) {
        return manifest['.'].trim();
      }
    } catch {
      // Fallback to package.json
    }
  }
  const pkgPath = path.join(repoRoot, 'package.json');
  if (fs.existsSync(pkgPath)) {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    if (pkg && typeof pkg.version === 'string' && pkg.version.trim()) {
      return pkg.version.trim();
    }
  }
  throw new Error('.release-please-manifest.json 또는 package.json에서 버전을 찾을 수 없습니다.');
}

function getGitCommit(repoRoot = REPO_ROOT) {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
      cwd: repoRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
}

function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

function toPosix(relPath) {
  return relPath.split(path.sep).join('/');
}

function scanLocalResources(repoRoot, roots, excludeNames = ['.DS_Store', 'Thumbs.db']) {
  const excluded = new Set(excludeNames);
  const files = [];

  function walk(absDir, relBase) {
    const entries = fs.readdirSync(absDir, { withFileTypes: true }).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    for (const entry of entries) {
      if (excluded.has(entry.name)) continue;
      const absPath = path.join(absDir, entry.name);
      const relPath = toPosix(path.join(relBase, entry.name));
      if (entry.isDirectory()) {
        walk(absPath, relPath);
      } else if (entry.isFile()) {
        const stat = fs.statSync(absPath);
        files.push({
          relPath,
          absPath,
          size: stat.size,
          sha256: sha256File(absPath),
        });
      }
    }
  }

  for (const root of roots) {
    const absRoot = path.join(repoRoot, root);
    if (!fs.existsSync(absRoot)) {
      throw new Error(`리소스 경로를 찾을 수 없습니다: ${root}`);
    }
    const stat = fs.statSync(absRoot);
    if (stat.isDirectory()) {
      walk(absRoot, toPosix(root));
    } else if (stat.isFile()) {
      files.push({
        relPath: toPosix(root),
        absPath: absRoot,
        size: stat.size,
        sha256: sha256File(absRoot),
      });
    }
  }

  files.sort((a, b) => a.relPath.localeCompare(b.relPath));
  return files;
}

function buildResourceManifest({ versionTag, sourceVersion, roots, files, gitCommit, uploadedAt }) {
  const fileMap = {};
  let totalBytes = 0;
  for (const file of files) {
    fileMap[file.relPath] = {
      size: file.size,
      sha256: file.sha256,
    };
    totalBytes += file.size;
  }
  return {
    schemaVersion: 1,
    project: 'daytwo',
    version: versionTag,
    sourceVersion,
    gitCommit: gitCommit || null,
    uploadedAt: uploadedAt || new Date().toISOString(),
    roots,
    fileCount: files.length,
    totalBytes,
    files: fileMap,
  };
}

function diffManifests(localManifest, remoteManifest) {
  const localFiles = (localManifest && localManifest.files) || {};
  const remoteFiles = (remoteManifest && remoteManifest.files) || {};

  const added = [];
  const modified = [];
  const unchanged = [];
  const removed = [];

  for (const [relPath, info] of Object.entries(localFiles)) {
    const remote = remoteFiles[relPath];
    if (!remote) {
      added.push(relPath);
    } else if (remote.sha256 !== info.sha256 || remote.size !== info.size) {
      modified.push(relPath);
    } else {
      unchanged.push(relPath);
    }
  }

  for (const relPath of Object.keys(remoteFiles)) {
    if (!localFiles[relPath]) {
      removed.push(relPath);
    }
  }

  return { added, modified, unchanged, removed };
}

function extractDriveId(output) {
  const text = String(output || '').trim();
  if (!text) return null;
  try {
    const parsed = JSON.parse(text);
    if (parsed && typeof parsed.id === 'string') return parsed.id;
  } catch {
    // Not JSON; parse CLI text output.
  }
  const match = text.match(/\(ID:\s*([A-Za-z0-9_-]+)\)/i) || text.match(/\bID:\s*([A-Za-z0-9_-]+)/i);
  return match ? match[1] : null;
}

function isRetryableDriveError(err) {
  const msg = `${err && err.message ? err.message : ''}\n${err && err.stderr ? err.stderr : ''}`;
  if (/violates the current security policy|needs authentication|no credentials found/i.test(msg)) {
    return false;
  }
  if (/RATE_LIMIT_EXCEEDED|rateLimitExceeded|userRateLimitExceeded|Quota exceeded/i.test(msg)) {
    return true;
  }
  if (/\b403\b/.test(msg)) {
    return false;
  }
  return /429|500|502|503|504|timeout|ECONNRESET|ETIMEDOUT|socket hang up/i.test(msg);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function createDriveClient({ account } = {}) {
  const env = { ...process.env };
  if (account) {
    env.AGY_ACCOUNT = account;
  }

  async function runGdrive(args, { retries = 10 } = {}) {
    let attempt = 0;
    while (true) {
      try {
        const { stdout } = await execFileAsync('gdrive', args, {
          env,
          maxBuffer: 20 * 1024 * 1024,
        });
        return stdout;
      } catch (err) {
        if (attempt < retries && isRetryableDriveError(err)) {
          attempt += 1;
          const isRateLimit = /RATE_LIMIT_EXCEEDED|rateLimitExceeded|userRateLimitExceeded|Quota exceeded/i.test(
            `${err.message || ''}\n${err.stderr || ''}`,
          );
          const baseMs = isRateLimit ? 5000 : 1500;
          const maxMs = isRateLimit ? 30000 : 20000;
          const jitter = Math.floor(Math.random() * 1500);
          await sleep(Math.min(maxMs, baseMs * Math.pow(1.6, attempt - 1)) + jitter);
          continue;
        }
        const details = [err.stderr, err.stdout, err.message].filter(Boolean).join('\n').trim();
        const wrapped = new Error(`gdrive ${args.join(' ')} 실패:\n${details}`);
        wrapped.cause = err;
        throw wrapped;
      }
    }
  }

  return {
    async listFolder(folderId) {
      const out = await runGdrive(['readonly', 'ls', folderId, '--max', '0', '--json']);
      const parsed = JSON.parse(out || '[]');
      return Array.isArray(parsed) ? parsed : [];
    },
    async searchExactName(name) {
      const out = await runGdrive(['readonly', 'search', '--name-exact', name, '--json']);
      const parsed = JSON.parse(out || '[]');
      return Array.isArray(parsed) ? parsed : [];
    },
    async getInfo(fileId) {
      const out = await runGdrive(['readonly', 'info', fileId, '--json']);
      return JSON.parse(out);
    },
    async mkdir(name, parentId) {
      const args = ['mutate', 'mkdir', name];
      if (parentId) args.push('--parent', parentId);
      const out = await runGdrive(args);
      const id = extractDriveId(out);
      if (!id) {
        throw new Error(`생성된 폴더 ID를 파싱할 수 없습니다 (${name}): ${out}`);
      }
      return { id, name, mimeType: FOLDER_MIME_TYPE };
    },
    async upload(localPath, parentId) {
      const out = await runGdrive(['mutate', 'upload', localPath, '--parent', parentId]);
      return { id: extractDriveId(out), raw: out.trim() };
    },
    async update(fileId, localPath) {
      const out = await runGdrive(['mutate', 'update', fileId, localPath]);
      return { id: fileId, raw: out.trim() };
    },
    async download(fileId, outPath) {
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      await runGdrive(['readonly', 'download', fileId, '--out', outPath]);
    },
  };
}

async function runWithConcurrency(items, concurrency, worker) {
  const limit = Math.max(1, Number(concurrency) || 1);
  let cursor = 0;
  const results = new Array(items.length);

  async function next() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await worker(items[index], index);
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => next());
  await Promise.all(workers);
  return results;
}

async function resolveRootFolder(client, config, { createIfMissing = false, dryRun = false } = {}) {
  if (config.rootFolderId) {
    try {
      const info = await client.getInfo(config.rootFolderId);
      if (info && info.id && !info.trashed) {
        return { id: info.id, name: info.name || config.rootFolderName, created: false };
      }
    } catch {
      // Fallback to search by name
    }
  }

  const matches = await client.searchExactName(config.rootFolderName);
  const folder = matches.find((item) => item.mimeType === FOLDER_MIME_TYPE && !item.trashed);
  if (folder) {
    return { id: folder.id, name: folder.name, created: false };
  }

  if (!createIfMissing) {
    throw new Error(`구글 드라이브에서 루트 폴더("${config.rootFolderName}")를 찾을 수 없습니다.`);
  }

  if (dryRun) {
    return { id: 'DRY_RUN_ROOT_ID', name: config.rootFolderName, created: true };
  }

  const created = await client.mkdir(config.rootFolderName);
  return { id: created.id, name: created.name, created: true };
}

async function loadRemoteManifest(client, versionFolderId, manifestFileName) {
  const children = await client.listFolder(versionFolderId);
  const manifestItem = children.find(
    (item) => item.name === manifestFileName && item.mimeType !== FOLDER_MIME_TYPE,
  );
  if (!manifestItem) {
    return { item: null, manifest: null, children };
  }
  const tmpFile = path.join(os.tmpdir(), `daytwo-manifest-${Date.now()}-${Math.random().toString(16).slice(2)}.json`);
  try {
    await client.download(manifestItem.id, tmpFile);
    const manifest = JSON.parse(fs.readFileSync(tmpFile, 'utf8'));
    return { item: manifestItem, manifest, children };
  } finally {
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
}

async function syncPush({
  repoRoot = REPO_ROOT,
  config,
  client,
  versionTag,
  sourceVersion,
  concurrency = 6,
  dryRun = false,
  force = false,
  logger = console,
}) {
  const files = scanLocalResources(repoRoot, config.roots, config.excludeNames);
  const localManifest = buildResourceManifest({
    versionTag,
    sourceVersion,
    roots: config.roots,
    files,
    gitCommit: getGitCommit(repoRoot),
  });

  const rootFolder = await resolveRootFolder(client, config, { createIfMissing: true, dryRun });
  const rootChildren = rootFolder.id === 'DRY_RUN_ROOT_ID' ? [] : await client.listFolder(rootFolder.id);
  let versionFolder = rootChildren.find(
    (item) => item.name === versionTag && item.mimeType === FOLDER_MIME_TYPE,
  );

  let remoteManifest = null;
  let remoteManifestItem = null;

  const childrenCache = new Map();
  const folderInFlight = new Map();

  if (!versionFolder) {
    if (dryRun) {
      versionFolder = { id: 'DRY_RUN_VERSION_ID', name: versionTag, mimeType: FOLDER_MIME_TYPE };
    } else {
      versionFolder = await client.mkdir(versionTag, rootFolder.id);
      childrenCache.set(versionFolder.id, Promise.resolve(new Map()));
    }
  } else {
    const loaded = await loadRemoteManifest(client, versionFolder.id, config.manifestFileName);
    remoteManifest = loaded.manifest;
    remoteManifestItem = loaded.item;
    const byKey = new Map();
    for (const item of loaded.children) {
      const kind = item.mimeType === FOLDER_MIME_TYPE ? 'dir' : 'file';
      byKey.set(`${kind}:${item.name}`, item);
    }
    childrenCache.set(versionFolder.id, Promise.resolve(byKey));
  }

  async function getChildrenMap(parentId) {
    if (parentId.startsWith('DRY_RUN_')) {
      return new Map();
    }
    if (!childrenCache.has(parentId)) {
      const promise = client.listFolder(parentId).then((items) => {
        const byKey = new Map();
        for (const item of items) {
          const kind = item.mimeType === FOLDER_MIME_TYPE ? 'dir' : 'file';
          byKey.set(`${kind}:${item.name}`, item);
        }
        return byKey;
      });
      childrenCache.set(parentId, promise);
    }
    return childrenCache.get(parentId);
  }

  let createdDirs = 0;

  async function ensureDirPath(relDir) {
    if (!relDir || relDir === '.') return versionFolder.id;
    const segments = relDir.split('/').filter(Boolean);
    let currentId = versionFolder.id;

    for (const segment of segments) {
      const cacheKey = `${currentId}/${segment}`;
      if (!folderInFlight.has(cacheKey)) {
        const promise = (async () => {
          const map = await getChildrenMap(currentId);
          const existing = map.get(`dir:${segment}`);
          if (existing) return existing.id;

          createdDirs += 1;
          if (dryRun) {
            const fakeId = `DRY_RUN_DIR_${cacheKey}`;
            map.set(`dir:${segment}`, { id: fakeId, name: segment, mimeType: FOLDER_MIME_TYPE });
            return fakeId;
          }
          const created = await client.mkdir(segment, currentId);
          map.set(`dir:${segment}`, created);
          childrenCache.set(created.id, Promise.resolve(new Map()));
          return created.id;
        })();
        folderInFlight.set(cacheKey, promise);
      }
      currentId = await folderInFlight.get(cacheKey);
    }

    return currentId;
  }

  // Pre-create unique parent directories in depth order to minimize contention.
  const uniqueDirs = Array.from(
    new Set(
      files
        .map((f) => path.posix.dirname(f.relPath))
        .filter((d) => d && d !== '.'),
    ),
  ).sort((a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b));

  const dirIdByRelPath = new Map();
  const dirsByDepth = new Map();
  for (const relDir of uniqueDirs) {
    const depth = relDir.split('/').length;
    if (!dirsByDepth.has(depth)) dirsByDepth.set(depth, []);
    dirsByDepth.get(depth).push(relDir);
  }

  const sortedDepths = Array.from(dirsByDepth.keys()).sort((a, b) => a - b);
  for (const depth of sortedDepths) {
    const dirs = dirsByDepth.get(depth);
    await runWithConcurrency(dirs, concurrency, async (relDir) => {
      const id = await ensureDirPath(relDir);
      dirIdByRelPath.set(relDir, id);
    });
  }

  let uploaded = 0;
  let updated = 0;
  let skipped = 0;
  let processed = 0;

  await runWithConcurrency(files, concurrency, async (file) => {
    const relDir = path.posix.dirname(file.relPath);
    const fileName = path.posix.basename(file.relPath);
    const parentId = relDir === '.' ? versionFolder.id : dirIdByRelPath.get(relDir);
    const siblings = await getChildrenMap(parentId);
    const existingFile = siblings.get(`file:${fileName}`);
    const prevMeta = remoteManifest && remoteManifest.files ? remoteManifest.files[file.relPath] : null;

    const sameByManifest =
      Boolean(prevMeta) && prevMeta.sha256 === file.sha256 && prevMeta.size === file.size;
    const sameByResumeSize =
      !remoteManifest &&
      existingFile &&
      existingFile.size !== undefined &&
      Number(existingFile.size) === file.size;

    if (!force && existingFile && (sameByManifest || sameByResumeSize)) {
      skipped += 1;
    } else if (existingFile) {
      if (!dryRun) {
        await client.update(existingFile.id, file.absPath);
      }
      updated += 1;
    } else {
      if (!dryRun) {
        await client.upload(file.absPath, parentId);
      }
      uploaded += 1;
    }

    processed += 1;
    if (logger && (processed % 50 === 0 || processed === files.length)) {
      logger.log(
        `[drive:push] ${processed}/${files.length} (업로드 ${uploaded}, 갱신 ${updated}, 스킵 ${skipped})`,
      );
    }
  });

  // Upload or update resource-manifest.json
  if (!dryRun) {
    const tmpManifestPath = path.join(os.tmpdir(), config.manifestFileName);
    fs.writeFileSync(tmpManifestPath, `${JSON.stringify(localManifest, null, 2)}\n`, 'utf8');
    try {
      if (remoteManifestItem) {
        await client.update(remoteManifestItem.id, tmpManifestPath);
      } else {
        await client.upload(tmpManifestPath, versionFolder.id);
      }
    } finally {
      if (fs.existsSync(tmpManifestPath)) fs.unlinkSync(tmpManifestPath);
    }
  }

  return {
    rootFolderId: rootFolder.id,
    versionFolderId: versionFolder.id,
    versionTag,
    fileCount: files.length,
    totalBytes: localManifest.totalBytes,
    createdDirs,
    uploaded,
    updated,
    skipped,
    dryRun,
  };
}

async function syncPull({
  repoRoot = REPO_ROOT,
  config,
  client,
  versionTag,
  outDir,
  concurrency = 6,
  dryRun = false,
  logger = console,
}) {
  const targetRoot = outDir ? path.resolve(repoRoot, outDir) : repoRoot;
  const rootFolder = await resolveRootFolder(client, config, { createIfMissing: false });
  const rootChildren = await client.listFolder(rootFolder.id);
  const versionFolder = rootChildren.find(
    (item) => item.name === versionTag && item.mimeType === FOLDER_MIME_TYPE,
  );
  if (!versionFolder) {
    throw new Error(`구글 드라이브에 버전 폴더("${versionTag}")가 없습니다.`);
  }

  const { manifest, children } = await loadRemoteManifest(
    client,
    versionFolder.id,
    config.manifestFileName,
  );

  const remoteFiles = [];
  async function walkRemote(folderId, relBase) {
    const items = folderId === versionFolder.id ? children : await client.listFolder(folderId);
    for (const item of items) {
      if (folderId === versionFolder.id && item.name === config.manifestFileName) continue;
      const relPath = relBase ? `${relBase}/${item.name}` : item.name;
      if (item.mimeType === FOLDER_MIME_TYPE) {
        await walkRemote(item.id, relPath);
      } else {
        remoteFiles.push({ id: item.id, relPath });
      }
    }
  }

  await walkRemote(versionFolder.id, '');
  remoteFiles.sort((a, b) => a.relPath.localeCompare(b.relPath));

  let downloaded = 0;
  let verified = 0;

  await runWithConcurrency(remoteFiles, concurrency, async (file) => {
    const destPath = path.join(targetRoot, ...file.relPath.split('/'));
    if (!dryRun) {
      await client.download(file.id, destPath);
      if (manifest && manifest.files && manifest.files[file.relPath]) {
        const expected = manifest.files[file.relPath].sha256;
        const actual = sha256File(destPath);
        if (actual !== expected) {
          throw new Error(`무결성 검증 실패 (${file.relPath}): expected ${expected}, got ${actual}`);
        }
        verified += 1;
      }
    }
    downloaded += 1;
    if (logger && (downloaded % 50 === 0 || downloaded === remoteFiles.length)) {
      logger.log(`[drive:pull] ${downloaded}/${remoteFiles.length} 완료`);
    }
  });

  return {
    versionTag,
    targetRoot,
    downloaded,
    verified,
    hasManifest: Boolean(manifest),
    dryRun,
  };
}

async function listVersions({ config, client }) {
  const rootFolder = await resolveRootFolder(client, config, { createIfMissing: false });
  const items = await client.listFolder(rootFolder.id);
  const versions = items
    .filter((item) => item.mimeType === FOLDER_MIME_TYPE)
    .map((item) => ({
      id: item.id,
      name: item.name,
      modifiedTime: item.modifiedTime || null,
      url: `https://drive.google.com/drive/folders/${item.id}`,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return {
    rootFolderId: rootFolder.id,
    rootFolderName: rootFolder.name,
    rootUrl: `https://drive.google.com/drive/folders/${rootFolder.id}`,
    versions,
  };
}

async function syncStatus({ repoRoot = REPO_ROOT, config, client, versionTag, sourceVersion }) {
  const files = scanLocalResources(repoRoot, config.roots, config.excludeNames);
  const localManifest = buildResourceManifest({
    versionTag,
    sourceVersion,
    roots: config.roots,
    files,
    gitCommit: getGitCommit(repoRoot),
  });

  const rootFolder = await resolveRootFolder(client, config, { createIfMissing: false });
  const rootChildren = await client.listFolder(rootFolder.id);
  const versionFolder = rootChildren.find(
    (item) => item.name === versionTag && item.mimeType === FOLDER_MIME_TYPE,
  );

  if (!versionFolder) {
    return {
      versionTag,
      remoteExists: false,
      diff: diffManifests(localManifest, null),
    };
  }

  const { manifest: remoteManifest } = await loadRemoteManifest(
    client,
    versionFolder.id,
    config.manifestFileName,
  );

  return {
    versionTag,
    remoteExists: true,
    versionFolderId: versionFolder.id,
    diff: diffManifests(localManifest, remoteManifest),
  };
}

function parseArgs(argv) {
  const [command = 'help', ...rest] = argv;
  const options = {
    version: '',
    out: '',
    concurrency: 6,
    dryRun: false,
    force: false,
    account: process.env.AGY_ACCOUNT || '',
  };

  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (arg === '--version' || arg === '-v') {
      options.version = rest[i + 1] || '';
      i += 1;
    } else if (arg.startsWith('--version=')) {
      options.version = arg.slice('--version='.length);
    } else if (arg === '--out') {
      options.out = rest[i + 1] || '';
      i += 1;
    } else if (arg.startsWith('--out=')) {
      options.out = arg.slice('--out='.length);
    } else if (arg === '--concurrency') {
      options.concurrency = Number(rest[i + 1]) || 6;
      i += 1;
    } else if (arg.startsWith('--concurrency=')) {
      options.concurrency = Number(arg.slice('--concurrency='.length)) || 6;
    } else if (arg === '--account') {
      options.account = rest[i + 1] || '';
      i += 1;
    } else if (arg.startsWith('--account=')) {
      options.account = arg.slice('--account='.length);
    } else if (arg === '--dry-run') {
      options.dryRun = true;
    } else if (arg === '--force') {
      options.force = true;
    } else if (arg === '--help' || arg === '-h') {
      return { command: 'help', options };
    } else {
      throw new Error(`알 수 없는 옵션입니다: ${arg}`);
    }
  }

  return { command, options };
}

function printHelp() {
  console.log(`DayTwo Google Drive 버전별 리소스 동기화 도구

사용법:
  node scripts/sync-drive-resources.cjs <command> [options]

명령:
  push     로컬 앱 리소스(assets/)를 Google Drive 버전 폴더로 업로드/동기화
  pull     Google Drive 특정 버전 폴더의 리소스를 로컬로 다운로드 + SHA-256 검증
  list     Google Drive에 등록된 리소스 버전 폴더 목록 조회
  status   로컬 리소스와 Google Drive 버전 매니페스트 차이 확인

옵션:
  --version <ver>     버전 지정 (기본값: .release-please-manifest.json / package.json 버전)
  --out <dir>         pull 대상 디렉터리 (기본값: 저장소 루트)
  --concurrency <n>   병렬 요청 수 (기본값: 6)
  --dry-run           실제 Drive 변경 없이 실행 계획만 확인
  --force             동일 해시 파일도 강제로 다시 업로드/갱신
  --account <email>   Google Drive 계정 지정 (AGY_ACCOUNT)
`);
}

async function main() {
  const { command, options } = parseArgs(process.argv.slice(2));
  if (command === 'help') {
    printHelp();
    return;
  }

  const config = loadConfig();
  const client = createDriveClient({ account: options.account });

  if (command === 'list') {
    const result = await listVersions({ config, client });
    console.log(`루트 폴더: ${result.rootFolderName} (${result.rootUrl})`);
    if (result.versions.length === 0) {
      console.log('등록된 버전 폴더가 없습니다.');
      return;
    }
    for (const ver of result.versions) {
      console.log(`- ${ver.name} (${ver.url})${ver.modifiedTime ? ` [${ver.modifiedTime}]` : ''}`);
    }
    return;
  }

  const sourceVersion = options.version ? options.version.replace(/^v/, '') : resolveProjectVersion();
  const versionTag = normalizeVersion(options.version || sourceVersion);

  if (command === 'push') {
    const result = await syncPush({
      config,
      client,
      versionTag,
      sourceVersion,
      concurrency: options.concurrency,
      dryRun: options.dryRun,
      force: options.force,
    });
    console.log(
      `${result.dryRun ? '[DRY-RUN] ' : ''}완료: ${result.versionTag} (총 ${result.fileCount}개 파일, ${(
        result.totalBytes /
        (1024 * 1024)
      ).toFixed(2)} MB | 폴더 생성 ${result.createdDirs}, 업로드 ${result.uploaded}, 갱신 ${
        result.updated
      }, 스킵 ${result.skipped})`,
    );
    if (!result.dryRun) {
      console.log(`버전 폴더 URL: https://drive.google.com/drive/folders/${result.versionFolderId}`);
    }
    return;
  }

  if (command === 'pull') {
    const result = await syncPull({
      config,
      client,
      versionTag,
      outDir: options.out,
      concurrency: options.concurrency,
      dryRun: options.dryRun,
    });
    console.log(
      `${result.dryRun ? '[DRY-RUN] ' : ''}완료: ${result.versionTag} → ${result.targetRoot} (다운로드 ${
        result.downloaded
      }개, 무결성 검증 ${result.verified}개)`,
    );
    return;
  }

  if (command === 'status') {
    const result = await syncStatus({ config, client, versionTag, sourceVersion });
    if (!result.remoteExists) {
      console.log(`${result.versionTag}: Google Drive에 아직 업로드되지 않았습니다 (로컬 ${result.diff.added.length}개).`);
      return;
    }
    const { added, modified, removed, unchanged } = result.diff;
    console.log(
      `${result.versionTag}: 동일 ${unchanged.length} | 추가 ${added.length} | 수정 ${modified.length} | 원격에만 존재 ${removed.length}`,
    );
    for (const p of added.slice(0, 10)) console.log(`  + ${p}`);
    for (const p of modified.slice(0, 10)) console.log(`  ~ ${p}`);
    for (const p of removed.slice(0, 10)) console.log(`  - ${p}`);
    return;
  }

  throw new Error(`알 수 없는 명령입니다: ${command}`);
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err.message || err);
    process.exit(1);
  });
}

module.exports = {
  loadConfig,
  normalizeVersion,
  resolveProjectVersion,
  scanLocalResources,
  buildResourceManifest,
  diffManifests,
  extractDriveId,
  parseArgs,
  syncPush,
  syncPull,
  syncStatus,
  listVersions,
};
