import { readFileSync } from 'node:fs';
import { sameSnapshotContent, type Snapshot } from './snapshot.ts';

const base = JSON.parse(
	readFileSync(new URL('../../data/2026/snapshots/2026-10-08.json', import.meta.url), 'utf8')
) as Snapshot;

function clone(): Snapshot {
	return structuredClone(base);
}

describe('sameSnapshotContent', () => {
	it('計算時刻と所要時間だけが違うなら同じとみなす', () => {
		const next = clone();
		next.generatedAt = '2026-12-21T00:00:00.000Z';
		next.leagues.central.elapsedMs += 40;
		next.leagues.pacific.elapsedMs += 20;
		expect(sameSnapshotContent(base, next)).toBe(true);
	});

	it('消化試合数が違えば別物とみなす', () => {
		const next = clone();
		next.playedGames += 1;
		expect(sameSnapshotContent(base, next)).toBe(false);
	});

	it('リーグの中身が少しでも違えば別物とみなす', () => {
		const next = clone();
		next.leagues.pacific.standings[0]!.championProbability -= 0.0001;
		expect(sameSnapshotContent(base, next)).toBe(false);
	});
});
