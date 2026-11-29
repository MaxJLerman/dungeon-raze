#!/bin/zsh
# usage: flow.sh <email> <score>  -> bearer guest, one run, magic link into <email>
H=http://localhost:8787; LOG=$(dirname $0)/../$WLOG
TOK=$(curl -s -D - -o /dev/null -X POST $H/api/auth/sign-in/anonymous -H "Origin: $H" -H 'Content-Type: application/json' -d '{}' | grep -i '^set-auth-token' | awk '{print $2}' | tr -d '\r')
GUEST=$(curl -s -H "Authorization: Bearer $TOK" $H/api/me | node -pe 'JSON.parse(require("fs").readFileSync(0)).user.id')
curl -s -o /dev/null -H "Authorization: Bearer $TOK" -X POST $H/api/runs -H 'Content-Type: application/json' -d "{\"score\":$2}"
curl -s -o /dev/null -H "Authorization: Bearer $TOK" -X POST $H/api/auth/sign-in/magic-link -H "Origin: $H" -H 'Content-Type: application/json' -d "{\"email\":\"$1\"}"
sleep 0.3; URL=$(grep -o 'url=http[^ ]*' $LOG | tail -1 | cut -c5-)
curl -s -o /dev/null -w "verify=%{http_code} " -H "Authorization: Bearer $TOK" "$URL"; echo "guest=$GUEST"
