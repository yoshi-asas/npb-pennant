import type { LeagueId, TeamId } from '../engine/types.ts';
import type { Snapshot } from './snapshot.ts';

/**
 * 優勝確率の推移。snapshots/ に1日1ファイルずつ残っている計算結果を、
 * 球団ごとの時系列に並べ直す。
 */

export interface TrendPoint {
	/** スナップショットの asOfDate（結果が確定している最後の試合日） */
	date: string;
	probability: number;
}

export interface TrendSeries {
	teamId: TeamId;
	points: TrendPoint[];
	/** 期間中の最大値 */
	peak: number;
	/** 最終日の値 */
	last: number;
}

export interface LeagueTrend {
	/** スナップショットがある日（昇順・重複なし） */
	dates: string[];
	series: TrendSeries[];
}

/**
 * 期間中一度もこの確率に届かなかった球団は線を引かない。
 * 0% に張りついた線が何本も重なると、読める線が埋もれるだけになる。
 */
export const DEFAULT_MIN_PEAK = 0.005;

/**
 * 同じ asOfDate のスナップショットが複数あれば generatedAt が新しいほうを採る。
 * 試合のない日に再計算すると、前日と同じ asOfDate のファイルが上書きされうるため。
 */
export function dedupeByDate(snapshots: readonly Snapshot[]): Snapshot[] {
	const byDate = new Map<string, Snapshot>();
	for (const snapshot of snapshots) {
		const current = byDate.get(snapshot.asOfDate);
		if (!current || snapshot.generatedAt > current.generatedAt) {
			byDate.set(snapshot.asOfDate, snapshot);
		}
	}
	return [...byDate.values()].sort((a, b) => (a.asOfDate < b.asOfDate ? -1 : 1));
}

export function buildTrend(
	snapshots: readonly Snapshot[],
	league: LeagueId,
	minPeak = DEFAULT_MIN_PEAK
): LeagueTrend {
	const ordered = dedupeByDate(snapshots);
	const pointsByTeam = new Map<TeamId, TrendPoint[]>();

	for (const snapshot of ordered) {
		const standings = snapshot.leagues[league]?.standings ?? [];
		for (const team of standings) {
			const points = pointsByTeam.get(team.teamId) ?? [];
			points.push({ date: snapshot.asOfDate, probability: team.championProbability });
			pointsByTeam.set(team.teamId, points);
		}
	}

	const series = [...pointsByTeam.entries()]
		.map(([teamId, points]) => ({
			teamId,
			points,
			peak: Math.max(...points.map((p) => p.probability)),
			last: points.at(-1)?.probability ?? 0
		}))
		.filter((s) => s.peak >= minPeak)
		// 凡例と表の並びは最終日の確率順。並べば期間中の最大値で決める
		.sort((a, b) => b.last - a.last || b.peak - a.peak);

	return { dates: ordered.map((s) => s.asOfDate), series };
}

/**
 * "YYYY-MM-DD" 同士の日数差。UTC で組み立てて UTC で比べる（format.ts と同じ理由）。
 */
export function daysBetween(from: string, to: string): number {
	const ms = Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`);
	return Math.round(ms / 86_400_000);
}

/**
 * 端のラベルが重ならないよう、y 座標を最小間隔 gap だけ離す。
 * 入力の順序は保ったまま、上から押し下げ、はみ出した分を下から押し戻す。
 */
export function spreadLabels(
	ys: readonly number[],
	gap: number,
	min: number,
	max: number
): number[] {
	const order = ys.map((y, index) => ({ y, index })).sort((a, b) => a.y - b.y);
	const placed = order.map((item) => Math.min(max, Math.max(min, item.y)));

	for (let i = 1; i < placed.length; i++) {
		placed[i] = Math.max(placed[i]!, placed[i - 1]! + gap);
	}
	const overflow = (placed.at(-1) ?? max) - max;
	if (overflow > 0) {
		placed[placed.length - 1] = max;
		for (let i = placed.length - 2; i >= 0; i--) {
			placed[i] = Math.min(placed[i]!, placed[i + 1]! - gap);
		}
	}

	const result = new Array<number>(ys.length);
	order.forEach((item, rank) => {
		result[item.index] = placed[rank]!;
	});
	return result;
}
