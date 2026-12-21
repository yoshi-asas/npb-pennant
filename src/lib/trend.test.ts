import { describe, expect, it } from 'vitest';
import type { LeagueId, TeamId } from '../engine/types.ts';
import type { Snapshot } from './snapshot.ts';
import { buildTrend, daysBetween, dedupeByDate, spreadLabels } from './trend.ts';

/** テスト用の最小スナップショット。推移の計算に要る項目だけ埋める */
function snap(
	asOfDate: string,
	central: Partial<Record<TeamId, number>>,
	generatedAt = `${asOfDate}T15:00:00Z`
): Snapshot {
	const standings = Object.entries(central).map(([teamId, championProbability]) => ({
		teamId,
		championProbability
	}));
	return {
		asOfDate,
		generatedAt,
		leagues: { central: { standings }, pacific: { standings: [] } } as unknown as Record<
			LeagueId,
			Snapshot['leagues'][LeagueId]
		>
	} as Snapshot;
}

describe('dedupeByDate', () => {
	it('日付順に並べ、同じ日は generatedAt の新しいほうを残す', () => {
		const old = snap('2026-09-03', { t: 0.5 }, '2026-09-04T00:00:00Z');
		const fresh = snap('2026-09-03', { t: 0.6 }, '2026-09-05T00:00:00Z');
		const result = dedupeByDate([snap('2026-09-05', { t: 0.7 }), fresh, old]);
		expect(result.map((s) => s.asOfDate)).toEqual(['2026-09-03', '2026-09-05']);
		expect(result[0]).toBe(fresh);
	});
});

describe('buildTrend', () => {
	const snapshots = [
		snap('2026-09-03', { t: 0.9, g: 0.1, db: 0.001 }),
		snap('2026-09-02', { t: 0.95, g: 0.05, db: 0 }),
		snap('2026-09-05', { t: 0.4, g: 0.6, db: 0.002 })
	];

	it('球団ごとに日付順の時系列を作る', () => {
		const trend = buildTrend(snapshots, 'central');
		expect(trend.dates).toEqual(['2026-09-02', '2026-09-03', '2026-09-05']);
		const tigers = trend.series.find((s) => s.teamId === 't')!;
		expect(tigers.points.map((p) => p.probability)).toEqual([0.95, 0.9, 0.4]);
		expect(tigers.peak).toBe(0.95);
		expect(tigers.last).toBe(0.4);
	});

	it('最終日の確率が高い順に並べる', () => {
		expect(buildTrend(snapshots, 'central').series.map((s) => s.teamId)).toEqual(['g', 't']);
	});

	it('期間中ずっと閾値未満の球団は外す', () => {
		const ids = buildTrend(snapshots, 'central').series.map((s) => s.teamId);
		expect(ids).not.toContain('db');
		expect(buildTrend(snapshots, 'central', 0.001).series.map((s) => s.teamId)).toContain('db');
	});

	it('スナップショットが無くても落ちない', () => {
		expect(buildTrend([], 'central')).toEqual({ dates: [], series: [] });
	});
});

describe('daysBetween', () => {
	it('月またぎも1日ずれずに数える', () => {
		expect(daysBetween('2026-09-02', '2026-09-02')).toBe(0);
		expect(daysBetween('2026-09-30', '2026-10-01')).toBe(1);
		expect(daysBetween('2026-09-02', '2026-10-08')).toBe(36);
	});
});

describe('spreadLabels', () => {
	it('重なるラベルを間隔 gap 以上に離し、入力の順序で返す', () => {
		const result = spreadLabels([100, 100, 100], 12, 0, 200);
		expect([...result].sort((a, b) => a - b)).toEqual([100, 112, 124]);
	});

	it('下端からはみ出す分は上へ押し戻す', () => {
		const result = spreadLabels([200, 200, 10], 12, 0, 200);
		expect(result).toEqual([188, 200, 10]);
	});

	it('離れているラベルは動かさない', () => {
		expect(spreadLabels([20, 150], 12, 0, 200)).toEqual([20, 150]);
	});
});
