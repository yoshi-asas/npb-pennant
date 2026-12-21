import { describe, expect, it } from 'vitest';
import { teamsOf } from './engine/teams.ts';
import type { LeagueId } from './engine/types.ts';
import { SEASON_YEAR, SEASONS } from './season.ts';

describe('年度設定', () => {
	it('現在の年度の設定がある', () => {
		expect(SEASONS[SEASON_YEAR]).toBeDefined();
	});

	for (const [year, config] of Object.entries(SEASONS)) {
		it(`${year}年: 前年順位が各リーグで1〜6位の並べ替えになっている`, () => {
			for (const league of ['central', 'pacific'] as LeagueId[]) {
				const ranks = teamsOf(league)
					.map((team) => config.prevRank[team.id])
					.sort((a, b) => a - b);
				expect(ranks, `${year} ${league}`).toEqual([1, 2, 3, 4, 5, 6]);
			}
		});

		it(`${year}年: 総試合数が同一リーグ戦と交流戦の合計に一致する`, () => {
			const { totalGames, intraLeagueGamesPerPair, interLeagueGamesPerPair } = config.shape;
			expect(intraLeagueGamesPerPair * 5 + interLeagueGamesPerPair * 6).toBe(totalGames);
		});
	}
});
