import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { rankTeams } from './compare.ts';
import { buildRecords, remainingHeadToHead } from './standings.ts';
import { getTeam, teamsOf, TEAMS } from './teams.ts';
import { SEASON, SEASON_YEAR } from '../season.ts';
import type { Game, LeagueId } from './types.ts';

/**
 * コミットされている games.json 自体の整合性チェック。
 * ネットワークを使わないので CI でも毎回走る（公式との照合は scripts/verify-standings.ts）。
 */
const games = JSON.parse(readFileSync(`data/${SEASON_YEAR}/games.json`, 'utf8')) as Game[];
const records = buildRecords(games);

/** 1球団あたりの交流戦の試合数（6球団 × 1カード） */
const INTERLEAGUE_GAMES = SEASON.interLeagueGamesPerPair * 6;

/** 交流戦の未消化試合が日程に残っておらず、1試合以上消化済み */
const interleagueOver =
	games.some((g) => g.status === 'final' && isInterleague(g)) &&
	!games.some((g) => g.status === 'scheduled' && isInterleague(g));

function isInterleague(game: Game): boolean {
	return getTeam(game.home).league !== getTeam(game.away).league;
}

function interleaguePlayed(teamId: Game['home']): number {
	const record = records.get(teamId)!;
	return record.games - (record.leagueWins + record.leagueLosses + record.leagueDraws);
}

describe('games.json の整合性', () => {
	it('全試合が12球団のいずれかで、日付が YYYY-MM-DD 形式', () => {
		const ids = new Set(TEAMS.map((t) => t.id));
		for (const game of games) {
			expect(ids.has(game.home), `未知のホーム: ${game.home}`).toBe(true);
			expect(ids.has(game.away), `未知のビジター: ${game.away}`).toBe(true);
			expect(game.home).not.toBe(game.away);
			expect(game.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
		}
	});

	it('確定試合はスコアを持ち、未確定試合は持たない', () => {
		for (const game of games) {
			if (game.status === 'final') {
				expect(game.homeScore).not.toBeNull();
				expect(game.awayScore).not.toBeNull();
			} else {
				expect(game.homeScore).toBeNull();
				expect(game.awayScore).toBeNull();
			}
		}
	});

	it('どの球団も総試合数を超えていない', () => {
		for (const team of TEAMS) {
			const record = records.get(team.id)!;
			expect(record.games, team.short).toBeLessThanOrEqual(SEASON.totalGames);
			expect(record.games).toBe(record.wins + record.losses + record.draws);
		}
	});

	it('対戦成績が両方向で一致している', () => {
		for (const team of TEAMS) {
			const record = records.get(team.id)!;
			for (const opponent of TEAMS) {
				if (opponent.id === team.id) continue;
				const mine = record.h2h[opponent.id];
				const theirs = records.get(opponent.id)!.h2h[team.id];
				if (!mine && !theirs) continue;
				expect(mine?.wins ?? 0, `${team.short} 対 ${opponent.short}`).toBe(theirs?.losses ?? 0);
				expect(mine?.draws ?? 0).toBe(theirs?.draws ?? 0);
			}
		}
	});

	it('同一リーグの対戦は25試合を超えず、残り試合数と辻褄が合う', () => {
		for (const league of ['central', 'pacific'] as LeagueId[]) {
			const matrix = remainingHeadToHead(records, league, SEASON);
			for (const team of teamsOf(league)) {
				const record = records.get(team.id)!;
				for (const opponent of teamsOf(league)) {
					if (opponent.id === team.id) continue;
					const h2h = record.h2h[opponent.id];
					const played = h2h ? h2h.wins + h2h.losses + h2h.draws : 0;
					expect(played, `${team.short} 対 ${opponent.short}`).toBeLessThanOrEqual(
						SEASON.intraLeagueGamesPerPair
					);
				}
				// 残り試合 = 同一リーグの残り + 交流戦の残り。交流戦が終わっていれば後者は0
				const remainingIntra = [...(matrix.get(team.id)?.values() ?? [])].reduce(
					(a, b) => a + b,
					0
				);
				const remainingInter = INTERLEAGUE_GAMES - interleaguePlayed(team.id);
				expect(remainingIntra, team.short).toBe(SEASON.totalGames - record.games - remainingInter);
			}
		}
	});

	it('リーグ戦と交流戦の内訳が総成績と一致する', () => {
		for (const team of TEAMS) {
			const record = records.get(team.id)!;
			expect(record.leagueWins).toBeLessThanOrEqual(record.wins);
			// 交流戦の日程が全部消化されたあとは、ちょうど18試合になっているはず。
			// それまで（開幕〜6月）は上限だけを見る
			if (interleagueOver) {
				expect(interleaguePlayed(team.id), team.short).toBe(INTERLEAGUE_GAMES);
			} else {
				expect(interleaguePlayed(team.id), team.short).toBeLessThanOrEqual(INTERLEAGUE_GAMES);
			}
		}
	});

	it('順位表が矛盾なく並ぶ（同順位が発生しない）', () => {
		for (const league of ['central', 'pacific'] as LeagueId[]) {
			const ranked = rankTeams(
				teamsOf(league).map((t) => records.get(t.id)!),
				league
			);
			expect(ranked).toHaveLength(6);
			expect(new Set(ranked.map((r) => r.teamId)).size).toBe(6);
			// 勝率は単調に下がるはず
			for (let i = 1; i < ranked.length; i++) {
				const above = ranked[i - 1]!;
				const below = ranked[i]!;
				const pctAbove = above.wins / (above.wins + above.losses);
				const pctBelow = below.wins / (below.wins + below.losses);
				expect(
					pctAbove,
					`${getTeam(above.teamId).short} >= ${getTeam(below.teamId).short}`
				).toBeGreaterThanOrEqual(pctBelow - 1e-12);
			}
		}
	});
});
