import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const driveSync = require('../scripts/sync-drive-resources.cjs');

const FOLDER_MIME = 'application/vnd.google-apps.folder';

function createMockDriveClient() {
  let seq = 1;
  const nodes = new Map();

  function addNode({ name, parentId = 'ROOT_MY_DRIVE', mimeType, content = null }) {
    const id = `id_${seq++}`;
    const node = {
      id,
      name,
      parentId,
      mimeType,
      modifiedTime: '2026-12-12T00:00:00.000Z',
      content,
    };
    nodes.set(id, node);
    return node;
  }

  const calls = { mkdir: 0, upload: 0, update: 0, download: 0 };

  const client = {
    calls,
    nodes,
    async listFolder(folderId) {
      return Array.from(nodes.values())
        .filter((n) => n.parentId === folderId)
        .map(({ id, name, mimeType, modifiedTime }) => ({ id, name, mimeType, modifiedTime }));
    },
    async searchExactName(name) {
      return Array.from(nodes.values())
        .filter((n) => n.name === name)
        .map(({ id, name: nName, mimeType, modifiedTime }) => ({
          id,
          name: nName,
          mimeType,
          modifiedTime,
        }));
    },
    async getInfo(fileId) {
      const node = nodes.get(fileId);
      if (!node) throw new Error(`Not found: ${fileId}`);
      return { id: node.id, name: node.name, mimeType: node.mimeType, trashed: false };
    },
    async mkdir(name, parentId = 'ROOT_MY_DRIVE') {
      calls.mkdir += 1;
      const node = addNode({ name, parentId, mimeType: FOLDER_MIME });
      return { id: node.id, name: node.name, mimeType: node.mimeType };
    },
    async upload(localPath, parentId) {
      calls.upload += 1;
      const node = addNode({
        name: path.basename(localPath),
        parentId,
        mimeType: 'application/octet-stream',
        content: fs.readFileSync(localPath),
      });
      return { id: node.id };
    },
    async update(fileId, localPath) {
      calls.update += 1;
      const node = nodes.get(fileId);
      if (!node) throw new Error(`Not found: ${fileId}`);
      node.content = fs.readFileSync(localPath);
      return { id: node.id };
    },
    async download(fileId, outPath) {
      calls.download += 1;
      const node = nodes.get(fileId);
      if (!node || !node.content) throw new Error(`No content: ${fileId}`);
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, node.content);
    },
  };

  return client;
}

test('normalizeVersion과 extractDriveId는 입력을 안전하게 정규화·파싱한다', () => {
  assert.equal(driveSync.normalizeVersion('1.0.0'), 'v1.0.0');
  assert.equal(driveSync.normalizeVersion('v2.3.4'), 'v2.3.4');
  assert.throws(() => driveSync.normalizeVersion(''), /비어 있습니다/);
  assert.throws(() => driveSync.normalizeVersion('v1.0/bad'), /유효하지 않은/);

  assert.equal(
    driveSync.extractDriveId('Created folder: DayTwo-Resources (ID: 1ivADV7U4TPsQK9nYA6Yu6kBnz2VkPUAD)'),
    '1ivADV7U4TPsQK9nYA6Yu6kBnz2VkPUAD',
  );
  assert.equal(driveSync.extractDriveId('{"id":"abc_123"}'), 'abc_123');
});

test('syncPush -> 재실행 스킵 -> 파일 수정 갱신 -> syncPull 무결성 검증까지 왕복 동작한다', async () => {
  const tmpRepo = fs.mkdtempSync(path.join(os.tmpdir(), 'daytwo-drive-test-'));
  const restoreDir = fs.mkdtempSync(path.join(os.tmpdir(), 'daytwo-drive-restore-'));
  try {
    fs.mkdirSync(path.join(tmpRepo, 'assets', 'design', 'backgrounds'), { recursive: true });
    fs.mkdirSync(path.join(tmpRepo, 'assets', 'fonts'), { recursive: true });
    fs.writeFileSync(path.join(tmpRepo, 'assets', '.DS_Store'), 'ignore-me');
    fs.writeFileSync(path.join(tmpRepo, 'assets', 'design', 'backgrounds', 'space.png'), 'PNG_SPACE_V1');
    fs.writeFileSync(path.join(tmpRepo, 'assets', 'fonts', 'Pretendard.otf'), 'FONT_BYTES');

    const client = createMockDriveClient();
    const config = {
      rootFolderName: 'DayTwo-Resources',
      rootFolderId: '',
      roots: ['assets'],
      excludeNames: ['.DS_Store'],
      manifestFileName: 'resource-manifest.json',
    };

    const quiet = { log() {} };

    // 1. 첫 업로드
    const first = await driveSync.syncPush({
      repoRoot: tmpRepo,
      config,
      client,
      versionTag: 'v1.0.0',
      sourceVersion: '1.0.0',
      concurrency: 3,
      logger: quiet,
    });
    assert.equal(first.fileCount, 2);
    assert.equal(first.uploaded, 2);
    assert.equal(first.updated, 0);
    assert.equal(first.skipped, 0);

    // 2. 동일 내용 재실행 시 모두 스킵
    const second = await driveSync.syncPush({
      repoRoot: tmpRepo,
      config,
      client,
      versionTag: 'v1.0.0',
      sourceVersion: '1.0.0',
      concurrency: 3,
      logger: quiet,
    });
    assert.equal(second.uploaded, 0);
    assert.equal(second.updated, 0);
    assert.equal(second.skipped, 2);

    // 3. 파일 1개 수정 후 status 및 증분 push 확인
    fs.writeFileSync(path.join(tmpRepo, 'assets', 'design', 'backgrounds', 'space.png'), 'PNG_SPACE_V2');
    const statusBefore = await driveSync.syncStatus({
      repoRoot: tmpRepo,
      config,
      client,
      versionTag: 'v1.0.0',
      sourceVersion: '1.0.0',
    });
    assert.equal(statusBefore.remoteExists, true);
    assert.deepEqual(statusBefore.diff.modified, ['assets/design/backgrounds/space.png']);
    assert.deepEqual(statusBefore.diff.unchanged, ['assets/fonts/Pretendard.otf']);

    const third = await driveSync.syncPush({
      repoRoot: tmpRepo,
      config,
      client,
      versionTag: 'v1.0.0',
      sourceVersion: '1.0.0',
      concurrency: 3,
      logger: quiet,
    });
    assert.equal(third.uploaded, 0);
    assert.equal(third.updated, 1);
    assert.equal(third.skipped, 1);

    // 4. listVersions 확인
    const listed = await driveSync.listVersions({ config, client });
    assert.equal(listed.versions.length, 1);
    assert.equal(listed.versions[0].name, 'v1.0.0');

    // 5. pull 및 SHA-256 무결성 검증
    const pulled = await driveSync.syncPull({
      repoRoot: tmpRepo,
      config,
      client,
      versionTag: 'v1.0.0',
      outDir: restoreDir,
      concurrency: 3,
      logger: quiet,
    });
    assert.equal(pulled.downloaded, 2);
    assert.equal(pulled.verified, 2);
    assert.equal(
      fs.readFileSync(path.join(restoreDir, 'assets', 'design', 'backgrounds', 'space.png'), 'utf8'),
      'PNG_SPACE_V2',
    );
  } finally {
    fs.rmSync(tmpRepo, { recursive: true, force: true });
    fs.rmSync(restoreDir, { recursive: true, force: true });
  }
});
