\echo '=== FIX A: same index, query says NULLS LAST'
explain (analyze, buffers, costs off) select user_id, score, reached_at from best_scores where ruleset_id=1 and board_key='all' order by score desc nulls last, reached_at asc limit 10;
\echo '=== FIX A: neighbours, 5 above me, NULLS LAST'
explain (analyze, buffers, costs off) select o.user_id, o.score from best_scores o, best_scores b where b.ruleset_id=1 and b.board_key='all' and b.user_id='seed-60001' and o.ruleset_id=1 and o.board_key='all' and (o.score > b.score or (o.score = b.score and o.reached_at < b.reached_at)) order by o.score asc nulls first, o.reached_at desc limit 5;
\echo '=== FIX B: index built as score DESC (nulls first), plain ORDER BY score DESC'
create index best_scores_rank2_idx on best_scores (ruleset_id, board_key, score desc, reached_at);
explain (analyze, buffers, costs off) select user_id, score, reached_at from best_scores where ruleset_id=1 and board_key='all' order by score desc, reached_at asc limit 10;
explain (analyze, buffers, costs off) select user_id, score, reached_at from best_scores where ruleset_id=1 and board_key='all' order by score desc, reached_at asc limit 10 offset 5000;
drop index best_scores_rank2_idx;
