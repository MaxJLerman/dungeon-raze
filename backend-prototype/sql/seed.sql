\timing on
-- 120k seeded users; all-time board: all of them, year board: half, week board: 1 in 6 (= 200k best_scores rows)
insert into "user" (id, name, email, email_verified, created_at, updated_at, is_anonymous)
select 'seed-'||g, 'Seed '||g, 'seed'||g||'@seed.invalid', false, now(), now(), true from generate_series(1,120000) g;
insert into best_scores (ruleset_id, board_key, user_id, score, reached_at)
select 1, 'all', 'seed-'||g, (random()*1000000)::int, now() - random()*interval '700 days' from generate_series(1,120000) g;
insert into best_scores (ruleset_id, board_key, user_id, score, reached_at)
select 1, 'y:2026', 'seed-'||g, (random()*800000)::int, now() - random()*interval '330 days' from generate_series(1,60000) g;
insert into best_scores (ruleset_id, board_key, user_id, score, reached_at)
select 1, 'w:2026-W48', 'seed-'||g, (random()*500000)::int, now() - random()*interval '6 days' from generate_series(1,20000) g;
-- many ties, to exercise the reached_at tie-break
update best_scores set score = (score/1000)*1000 where user_id like 'seed-1%';
vacuum analyze best_scores;
select board_key, count(*) from best_scores group by 1 order by 2 desc;
select pg_size_pretty(pg_relation_size('best_scores')) heap, pg_size_pretty(pg_relation_size('best_scores_rank_idx')) rank_idx, pg_size_pretty(pg_relation_size('best_scores_ruleset_id_board_key_user_id_pk')) pk_idx;
