import type { Snapshot } from './snapshot.ts';

/**
 * data/2026/snapshots/*.json をビルド時にすべて読み込む。
 * ファイルが増えればそのまま推移グラフに載る（CI が毎日1ファイル足す）。
 */
const modules = import.meta.glob<Snapshot>('../../data/2026/snapshots/*.json', {
	eager: true,
	import: 'default'
});

export const SNAPSHOTS_2026: Snapshot[] = Object.values(modules);
