import { describe, expect, it } from 'vitest';
import type { Game, TeamId } from '../src/engine/types.ts';
import { excludePostseason } from './scrape.ts';

function game(date: string, home: TeamId, away: TeamId, status: Game['status'] = 'final'): Game {
	const final = status === 'final';
	return {
		date,
		home,
		away,
		homeScore: final ? 1 : null,
		awayScore: final ? 0 : null,
		status,
		venue: '',
		startTime: final ? null : '18:00'
	};
}

describe('excludePostseason', () => {
	it('規定試合数に達した球団の、それ以降の試合を取り除く', () => {
		const games = [
			game('2026-10-01', 'g', 'db'),
			game('2026-10-02', 'g', 'db'),
			// ここからポストシーズン
			game('2026-10-10', 'g', 'db'),
			game('2026-10-11', 'g', 'db', 'scheduled')
		];
		expect(excludePostseason(games, 2).map((g) => g.date)).toEqual(['2026-10-01', '2026-10-02']);
	});

	it('中止の試合は数えず、振替試合を残す', () => {
		const games = [
			game('2026-09-01', 't', 'c'),
			game('2026-09-02', 't', 'c', 'cancelled'),
			game('2026-09-30', 't', 'c', 'scheduled')
		];
		expect(excludePostseason(games, 2)).toHaveLength(3);
	});
});
