import { sql } from "drizzle-orm";

/**
 * Chép tiến trình chung kiểu cũ sang từng tu sĩ đã mở. Migration 0012 chạy đúng câu này một lần;
 * khôi phục bản sao lưu từ trước đó thì chạy lại.
 */
export const splitCultivation = (playerId: string) => sql`
  update characters c set
    realm_level = p.realm_level,
    cultivation_exp = p.cultivation_exp,
    dao_seeds = p.dao_seeds,
    techniques = coalesce(
      (select jsonb_agg(t.technique_id order by t.technique_id) from techniques t
        where t.player_id = p.id and t.equipped),
      '[]'::jsonb)
  from players p
  where p.id = c.player_id and c.unlocked and p.id = ${playerId}`;
