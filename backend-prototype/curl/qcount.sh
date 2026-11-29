#!/bin/zsh
# prints the x-db-queries for: anon sign-in, 3 session reads (bearer), 3 session reads (cookie), 1 run submit
H=http://localhost:8787; J=$(mktemp)
h() { grep -i '^x-db-queries' | awk '{print $2}' | tr -d '\r'; }
R=$(curl -s -D - -o /dev/null -c $J -X POST $H/api/auth/sign-in/anonymous -H "Origin: $H" -H 'cf-connecting-ip: 203.0.113.7' -H 'Content-Type: application/json' -d '{}')
TOK=$(echo "$R" | grep -i '^set-auth-token' | awk '{print $2}' | tr -d '\r'); echo "anon sign-in: $(echo "$R" | h)"
for i in 1 2 3; do echo "GET /api/me bearer #$i: $(curl -s -D - -o /dev/null -H "Authorization: Bearer $TOK" $H/api/me | h)"; done
for i in 1 2 3; do echo "GET /api/me cookie #$i: $(curl -s -D - -o /dev/null -b $J -c $J $H/api/me | h)"; done
echo "GET /api/auth/get-session cookie: $(curl -s -D - -o /dev/null -b $J $H/api/auth/get-session | h)"
echo "POST /api/runs cookie: $(curl -s -D - -o /dev/null -b $J -X POST $H/api/runs -H 'Content-Type: application/json' -d '{"score":42}' | h)"
echo "GET /api/boards/all/top: $(curl -s -D - -o /dev/null "$H/api/boards/all/top?n=10" | h)"
echo "--- cookies in jar:"; grep -v '^#\s' $J | grep . | awk '{print $6, length($7)" chars"}'
curl -s -b $J $H/api/me | node -pe 'const s=JSON.parse(require("fs").readFileSync(0)).session; "session.ipAddress="+s.ipAddress'
