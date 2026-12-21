import type { SeasonSeed } from '../engine/simulate.ts';
import type { LeagueId } from '../engine/types.ts';
import { SEASON_YEAR } from '../season.ts';
import type { Snapshot } from './snapshot.ts';

/**
 * サイトが読む data/<year>/ の JSON。年度は src/season.ts の SEASON_YEAR で決まる。
 *
 * JSON の静的 import はパスに変数を書けないので、全年度を glob で拾ってから
 * 当年ぶんを引く。読むのはビルド時（Astro の frontmatter）だけなので、
 * 他の年度のファイルがクライアントへ送られることはない。
 */
const files = import.meta.glob<unknown>('../../data/*/{latest,seed-central,seed-pacific}.json', {
	eager: true,
	import: 'default'
});

function load(name: string): unknown {
	const data = files[`../../data/${SEASON_YEAR}/${name}.json`];
	if (data === undefined) {
		throw new Error(
			`data/${SEASON_YEAR}/${name}.json がない。年度を切り替えたら npm run update を先に流すこと`
		);
	}
	return data;
}

/** 当年の最新の計算結果 */
export const latest = load('latest') as Snapshot;

/** もしもシミュレーターに渡す初期状態 */
export const seeds: Record<LeagueId, SeasonSeed> = {
	central: load('seed-central') as SeasonSeed,
	pacific: load('seed-pacific') as SeasonSeed
};

const snapshotFiles = import.meta.glob<Snapshot>('../../data/*/snapshots/*.json', {
	eager: true,
	import: 'default'
});

/**
 * 当年の日ごとの計算結果すべて（順不同）。優勝確率の推移グラフが読む。
 * CI が1日1ファイル足すので、ビルドし直せばそのまま推移が伸びる。
 */
export const snapshots: Snapshot[] = Object.entries(snapshotFiles)
	.filter(([path]) => path.startsWith(`../../data/${SEASON_YEAR}/snapshots/`))
	.map(([, snapshot]) => snapshot);
