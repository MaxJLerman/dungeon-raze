\echo '=== top 10, all-time board (120k rows)'
explain (analyze, buffers, costs off) select user_id, score, reached_at from best_scores where ruleset_id=1 and board_key='all' order by score desc, reached_at asc limit 10;
\echo '=== top 100, week board'
explain (analyze, buffers, costs off) select user_id, score, reached_at from best_scores where ruleset_id=1 and board_key='w:2026-W48' order by score desc, reached_at asc limit 100;
\echo '=== my rank, a median player on all-time (seed-60001)'
explain (analyze, buffers, costs off) select b.score, 1 + (select count(*) from best_scores o where o.ruleset_id=b.ruleset_id and o.board_key=b.board_key and (o.score > b.score or (o.score = b.score and o.reached_at < b.reached_at))) as rank from best_scores b where b.ruleset_id=1 and b.board_key='all' and b.user_id='seed-60001';
\echo '=== my rank, worst case: the lowest score on all-time'
explain (analyze, buffers, costs off) select b.score, 1 + (select count(*) from best_scores o where o.ruleset_id=b.ruleset_id and o.board_key=b.board_key and (o.score > b.score or (o.score = b.score and o.reached_at < b.reached_at))) as rank from best_scores b where b.ruleset_id=1 and b.board_key='all' and b.user_id=(select user_id from best_scores where board_key='all' order by score asc limit 1);
\echo '=== my rank via window function (for comparison)'
explain (analyze, buffers, costs off) select * from (select user_id, score, rank() over (order by score desc, reached_at asc) r from best_scores where ruleset_id=1 and board_key='all') t where user_id='seed-60001';
\echo '=== neighbours around me: 5 above'
explain (analyze, buffers, costs off) select o.user_id, o.score from best_scores o, best_scores b where b.ruleset_id=1 and b.board_key='all' and b.user_id='seed-60001' and o.ruleset_id=1 and o.board_key='all' and (o.score > b.score or (o.score = b.score and o.reached_at < b.reached_at)) order by o.score asc, o.reached_at desc limit 5;
\echo '=== conditional upsert, 3 boards, new score lower (no write expected)'
begin;
explain (analyze, buffers, costs off) insert into best_scores (ruleset_id, board_key, user_id, score, reached_at) values (1,'w:2026-W48','seed-7',0,now()),(1,'y:2026','seed-7',0,now()),(1,'all','seed-7',0,now())
 on conflict (ruleset_id, board_key, user_id) do update set score=excluded.score, reached_at=excluded.reached_at where excluded.score > best_scores.score;
\echo '=== conditional upsert, 3 boards, new score higher (3 writes expected)'
explain (analyze, buffers, costs off) insert into best_scores (ruleset_id, board_key, user_id, score, reached_at) values (1,'w:2026-W48','seed-7',2000000,now()),(1,'y:2026','seed-7',2000000,now()),(1,'all','seed-7',2000000,now())
 on conflict (ruleset_id, board_key, user_id) do update set score=excluded.score, reached_at=excluded.reached_at where excluded.score > best_scores.score;
rollback;
