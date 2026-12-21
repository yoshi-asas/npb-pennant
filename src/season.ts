import type { SeasonShape, TeamId } from './engine/types.ts';

/**
 * 年度ごとの設定。年度に依存する値はすべてここに集める。
 *
 * 新しいシーズンへ切り替えるときは、下の SEASON_YEAR を書き換えるだけでよい。
 * サイトのタイトル・データの読み込み先（data/<year>/）・スクレイパーと
 * スナップショットの既定の年度・CI がすべてこの値に従う。
 * 手順の詳細は docs/SPEC.md §12。
 */
export const SEASON_YEAR = 2026;

export interface SeasonConfig {
	shape: SeasonShape;
	/**
	 * 前年の最終順位（1〜6）。順位決定の最終タイブレークに使う。
	 * 出典は NPB 公式の年度別順位表。前年のこのサイトの latest.json の rank でもよい
	 * （公式順位表との完全一致を verify で確認済みのため）。
	 */
	prevRank: Record<TeamId, number>;
}

export const SEASONS: Readonly<Record<number, SeasonConfig>> = {
	2026: {
		shape: { totalGames: 143, intraLeagueGamesPerPair: 25, interLeagueGamesPerPair: 3 },
		// 2025年の最終順位
		//   セ: 阪神 / DeNA / 巨人 / 中日 / 広島 / ヤクルト
		//   パ: ソフトバンク / 日本ハム / オリックス / 楽天 / 西武 / ロッテ
		prevRank: { t: 1, db: 2, g: 3, d: 4, c: 5, s: 6, h: 1, f: 2, b: 3, e: 4, l: 5, m: 6 }
	},
	2027: {
		// TODO: 2027年の日程発表後に試合数・交流戦のカード数を確認する（2026年と同じと仮定）
		shape: { totalGames: 143, intraLeagueGamesPerPair: 25, interLeagueGamesPerPair: 3 },
		// 2026年の最終順位（data/2026/latest.json の 10/8 時点、全球団143試合消化）
		//   セ: 阪神 / 巨人 / DeNA / 広島 / ヤクルト / 中日
		//   パ: ソフトバンク / 西武 / 日本ハム / オリックス / ロッテ / 楽天
		prevRank: { t: 1, g: 2, db: 3, c: 4, s: 5, d: 6, h: 1, l: 2, f: 3, b: 4, m: 5, e: 6 }
	}
};

const config = SEASONS[SEASON_YEAR];
if (!config) throw new Error(`src/season.ts に ${SEASON_YEAR} 年の設定がない`);

/** 現在のシーズンの構成（総試合数など） */
export const SEASON: SeasonShape = config.shape;

/** 現在のシーズンにおける前年最終順位 */
export const PREV_RANK: Readonly<Record<TeamId, number>> = config.prevRank;
