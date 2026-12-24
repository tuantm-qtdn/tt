import { LEADERBOARD_SIZE, type LeaderboardId, type LeaderboardView } from "@tt/shared";
import { type SQL, sql } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { ownPlayer } from "../session.ts";
import { players } from "../db/schema.ts";

/**
 * Mỗi bảng là một câu trả về player_id, value, và phần phụ. Chỉ đọc số server tự ghi sau khi đã
 * kiểm kết quả trận; người chưa có thành tích thì không có tên.
 */
const BOARDS: Record<LeaderboardId, SQL> = {
  // Tu sĩ cao nhất của mỗi người; cùng cảnh giới thì hơn nhau ở tu vi.
  "canh-gioi": sql`
    select distinct on (player_id) player_id, realm_level::int as value, cultivation_exp as extra,
      character_id, null::text as zone_id
    from characters
    where unlocked and (realm_level > 0 or cultivation_exp > 0)
    order by player_id, realm_level desc, cultivation_exp desc, character_id`,
  // Trọng trên chỉ mở khi đã phá trọng dưới, nên tổng số tầng là tầng cao nhất.
  thap: sql`
    select player_id, sum(best_floor)::int as value, 0::numeric as extra,
      null::text as character_id, null::text as zone_id
    from zone_progress where mode = 'leo-thap' and best_floor > 0
    group by player_id`,
  "vo-tan": sql`
    select distinct on (player_id) player_id, best_time_sec as value, 0::numeric as extra,
      null::text as character_id, zone_id
    from zone_progress where mode = 'vo-tan' and best_time_sec > 0
    order by player_id, best_time_sec desc, zone_id`,
};

type Row = {
  rank: string;
  name: string;
  value: number;
  character_id: string | null;
  zone_id: string | null;
  me: boolean;
};

/** GET /leaderboard: đầu bảng, cộng dòng của người gọi nếu họ đứng dưới. Không trả email hay mã nào. */
export async function getLeaderboard(db: Db, board: LeaderboardId): Promise<LeaderboardView> {
  const rows = await db.execute<Row>(sql`
    with best as (${BOARDS[board]}),
    ranked as (
      select players.name, best.value, best.character_id, best.zone_id,
        coalesce(${ownPlayer()}, false) as me,
        rank() over (order by best.value desc, best.extra desc) as rank,
        row_number() over (order by best.value desc, best.extra desc, players.created_at) as n
      from best join ${players} on players.id = best.player_id
    )
    select rank, name, value, character_id, zone_id, me from ranked
    where n <= ${LEADERBOARD_SIZE} or me order by n`);
  return {
    board,
    rows: rows.map((r) => ({
      rank: Number(r.rank),
      name: r.name,
      value: r.value,
      characterId: r.character_id,
      zoneId: r.zone_id,
      me: r.me,
    })),
  };
}
