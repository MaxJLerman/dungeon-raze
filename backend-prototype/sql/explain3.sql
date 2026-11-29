\echo '=== neighbours: 5 just above me, two index ranges, params passed in (no OR)'
explain (analyze, buffers, costs off)
(select user_id, score, reached_at from best_scores where ruleset_id=1 and board_key='all' and score = 320052 and reached_at < '2025-09-04 15:12:48.97234+01' order by score desc nulls last, reached_at desc limit 5)
union all
(select user_id, score, reached_at from best_scores where ruleset_id=1 and board_key='all' and score > 320052 order by score asc nulls first, reached_at desc limit 5)
limit 5;
\echo '=== my rank with params passed in (two counts, no OR)'
explain (analyze, buffers, costs off) select 1 + (select count(*) from best_scores where ruleset_id=1 and board_key='all' and score > 320052) + (select count(*) from best_scores where ruleset_id=1 and board_key='all' and score = 320052 and reached_at < '2025-09-04 15:12:48.97234+01') as rank;
select 1 + (select count(*) from best_scores where ruleset_id=1 and board_key='all' and score > 320052) + (select count(*) from best_scores where ruleset_id=1 and board_key='all' and score = 320052 and reached_at < '2025-09-04 15:12:48.97234+01') as rank_two_counts,
 (select 1 + count(*) from best_scores o where o.ruleset_id=1 and o.board_key='all' and (o.score > 320052 or (o.score = 320052 and o.reached_at < '2025-09-04 15:12:48.97234+01'))) as rank_or,
 (select r from (select user_id, rank() over (order by score desc, reached_at) r from best_scores where ruleset_id=1 and board_key='all') t where user_id='seed-60001') as rank_window;
