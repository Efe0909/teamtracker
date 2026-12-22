#!/bin/bash
# JSON API sozlesmesi — KOSAN iki Rust surecine karsi (tools/vm_test.sh kaldirir):
#   B  = sahte kimlik (EKIPTAKIP_AUTH=sahte), tohumlu veritabani
#   BG = Google kipi (sahte istemci kimligiyle; Google'a gercekten gidilir)
#   PSQL = ayni veritabanina psql komutu
#
# Metin DEGIL alan karsilastirir: `{"error": "<kod>"}`, `user.name`, yonlendirme
# hedefi. Bu testler sinirin (spec/15-sinirlar.md) yazili halidir.
set -u
: "${B:?}" "${BG:?}" "${PSQL:?}"
P=0; F=0; CUR=""; J=$(mktemp -d); trap 'rm -rf "$J"' EXIT
t(){ CUR="$1"; }
ok(){ if [ "$1" = "$2" ]; then P=$((P+1)); else F=$((F+1)); printf '  \033[31mHATA\033[0m %-34s %-24s bekle=%s gercek=%s\n' "$CUR" "$3" "$2" "$1"; fi; }
DB(){ $PSQL -t -A -c "$1"; }
code(){ curl -s -o /dev/null -w '%{http_code}' "$@"; }
loc(){ curl -s -o /dev/null -w '%{redirect_url}' "$@"; }

SELIN=$(DB "select id from users where name='Selin'")
DENIZ=$(DB "select id from users where name='Deniz'")

t me_anonymous
R=$(curl -s "$B/api/me")
ok "$(jq -r .user <<<"$R")" null "user"
ok "$(jq -r .auth <<<"$R")" fake "auth"
ok "$(jq -r .csrf <<<"$R")" null "csrf"
ok "$(jq -r '.dev_users|length' <<<"$R")" 7 "dev_users"

t no_html_anywhere
ok "$(code "$B/")" 404 "/"
ok "$(curl -s "$B/tasks" | jq -r .error)" not_found "eski HTML yolu"

t fake_mode_hides_google
ok "$(code "$B/api/auth/google?next=app")" 404 "google start"
ok "$(code "$B/api/auth/callback?code=x&state=y")" 404 "callback"

t dev_login
ok "$(code -c "$J/c" "$B/api/auth/dev-login?user_id=$SELIN")" 303 "status"
ok "$(loc "$B/api/auth/dev-login?user_id=$SELIN")" "$B/" "yonlendirme /"
R=$(curl -s -b "$J/c" "$B/api/me")
ok "$(jq -r .user.name <<<"$R")" Selin "user.name"
ok "$(jq -r .user.is_admin <<<"$R")" true "is_admin"
TOK=$(jq -r .csrf <<<"$R"); ok "${#TOK}" 64 "csrf uzunlugu"
ok "$(code "$B/api/auth/dev-login?user_id=nope")" 400 "gecersiz uuid"
ok "$(code "$B/api/auth/dev-login?user_id=00000000-0000-0000-0000-000000000000")" 404 "olmayan kullanici"

t csrf_gate
# R1-F02/G2: her CSRF reddi security_events'e mi yaziliyor — yalniz OTURUMLU
# olani (Python _reject kurali, spec/90). $J/c oturumu Selin'e ait.
SE0=$(DB "select count(*) from security_events where event_type='permission_denied'")
ok "$(code -b "$J/c" -X POST "$B/api/auth/logout")" 403 "tokensiz"
ok "$(curl -s -b "$J/c" -X POST -H "X-CSRF-Token: yanlis" "$B/api/auth/logout" | jq -r .error)" csrf "yanlis token"
ok "$(DB "select count(*) from security_events where event_type='permission_denied'")" "$((SE0+2))" "oturumlu csrf reddi iki kez yazildi"
ok "$(DB "select detail from security_events where event_type='permission_denied' order by created_at desc limit 1")" "csrf: /api/auth/logout" "detay csrf: on eki"
ok "$(code -X POST -H "X-CSRF-Token: $TOK" "$B/api/auth/logout")" 403 "cerezsiz"
ok "$(DB "select count(*) from security_events where event_type='permission_denied'")" "$((SE0+2))" "cerezsiz csrf reddi yazilmaz"

t tampered_cookie_is_anonymous
awk 'BEGIN{FS=OFS="\t"} $6=="ekiptakip"{$7="X" substr($7,2)} 1' "$J/c" > "$J/bad"
ok "$(curl -s -b "$J/bad" "$B/api/me" | jq -r .user)" null "imza bozuk"

t deactivation_is_immediate
DB "update users set is_active=false where id='$SELIN'" >/dev/null
ok "$(curl -s -b "$J/c" "$B/api/me" | jq -r .user)" null "kapatilan dustu"
ok "$(code "$B/api/auth/dev-login?user_id=$SELIN")" 404 "kapatilan giremez"
DB "update users set is_active=true where id='$SELIN'" >/dev/null

t logout
ok "$(code -b "$J/c" -c "$J/c" -X POST -H "X-CSRF-Token: $TOK" "$B/api/auth/logout")" 204 "status"
ok "$(curl -s -b "$J/c" "$B/api/me" | jq -r .user)" null "oturum kapandi"
ok "$(DB "select count(*) from security_events where event_type='logout' and actor_id='$SELIN'")" 1 "denetim izi"

t new_login_rotates_csrf
curl -s -c "$J/d" -o /dev/null "$B/api/auth/dev-login?user_id=$DENIZ"
T1=$(curl -s -b "$J/d" "$B/api/me" | jq -r .csrf)
curl -s -b "$J/d" -c "$J/d" -o /dev/null "$B/api/auth/dev-login?user_id=$DENIZ"
T2=$(curl -s -b "$J/d" "$B/api/me" | jq -r .csrf)
ok "$([ "$T1" != "$T2" ] && [ ${#T2} = 64 ] && echo V || echo Y)" V "token yenilendi"

# --- is uclari (kayit, eylem, sohbet, takim) ---------------------------------
# Selin admin; Deniz uye (Maliye, Satin Alim degil). Tohum: 5 kayit, 3 takim.
curl -s -c "$J/w" -o /dev/null "$B/api/auth/dev-login?user_id=$SELIN"
WT=$(curl -s -b "$J/w" "$B/api/me" | jq -r .csrf)
curl -s -c "$J/n" -o /dev/null "$B/api/auth/dev-login?user_id=$DENIZ"
NT=$(curl -s -b "$J/n" "$B/api/me" | jq -r .csrf)
g(){ curl -s -b "$J/$1" "$B$2"; }
w(){ curl -s -b "$J/$1" -X "$2" -H "X-CSRF-Token: $3" -H 'Content-Type: application/json' -d "$5" "$B$4"; }
wc_(){ curl -s -o /dev/null -w '%{http_code}' -b "$J/$1" -X "$2" -H "X-CSRF-Token: $3" -H 'Content-Type: application/json' -d "$5" "$B$4"; }
BUTCE=$(DB "select id from records where title like 'Bütçe onayı%'")
BCHAT=$(DB "select chat_id from records where id='$BUTCE'")
VEKALET=$(DB "select id from records where title like 'Onay akışına vekalet%'")
VCHAT=$(DB "select chat_id from records where id='$VEKALET'")
UNIT=$(DB "select unit_id from records where id='$BUTCE'")

t anonymous_is_401
ok "$(code "$B/api/meta")" 401 "meta"
ok "$(curl -s "$B/api/records" | jq -r .error)" unauthorized "records"

t meta
R=$(g w /api/meta)
ok "$(jq -r .me.id <<<"$R")" "$SELIN" "me.id"
ok "$(jq '.users|length' <<<"$R")" 7 "users"
ok "$(jq '.teams|length' <<<"$R")" 5 "teams (3 sade + 2 pillar takimi)"
ok "$(jq -r '.external_off|index("decision")!=null' <<<"$R")" true "anahtarsiz karar servisi kapali"
ok "$(jq -c '[.pillars[]|.name]' <<<"$R")" '["Güvenlik","Kalite"]' "pillars sort_order, ad"
ok "$(jq -c '.pillars[0]|keys' <<<"$R")" '["color","description","id","is_active","name","sort_order","team_id"]' "MetaPillar alanlari"
ok "$(jq -c '.teams[0]|keys' <<<"$R")" '["banner_id","chat_id","color","description","id","name","node_ids","pillar_id"]' "MetaTeam alanlari (node_id yok)"
ok "$(jq '[.teams[]|select(.pillar_id!=null)]|length' <<<"$R")" 2 "pillar takimlari pillar_id tasir"
ok "$(jq '[.teams[]|select(.name=="Satın Alım")|.node_ids|length][0]' <<<"$R")" 2 "team_nodes: Satin Alim iki dugumde"
ok "$(jq -c '[.nodes[].node_type]|unique' <<<"$R")" '["category","cell","checkpoint","generic","machine","operational","option","step","widget"]' "agacta team/pillar turu yok"
ok "$(jq -c '[.nodes[]|select(.parent_id==null).key]' <<<"$R")" '["units","event_management","finance"]' "kokler key ile (spec/74, spec/81)"
ok "$(jq -c '[.nodes[]|select(.depth==1 and .root_key!="units").key]' <<<"$R")" '["event_types","event_locations","event_outcomes","budget_categories"]' "Etkinlik Yonetimi ve Maliye bolumleri key ile"
ok "$(jq -c '.me.favorite_nodes' <<<"$R")" '[]' "favoriler bos"
ok "$(jq '[.nodes[]|select(.depth==0)]|length > 0' <<<"$R")" true "agac koku"
ok "$(jq '.users[0]|has("email")' <<<"$R")" false "e-posta sizmaz"

t websocket_gate
# Yukseltme istegi: oturum + Origin kapisi. Olaylarin kendisi (abonelik, yetki)
# Rust birim testlerinde; burada yalniz el sikismanin durum kodu. curl 101'den
# sonra bekler, -m 1 keser (cikis kodu 28, durum kodu yine yazilir).
UP=(-H "Connection: Upgrade" -H "Upgrade: websocket" -H "Sec-WebSocket-Version: 13" -H "Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==")
ok "$(code -m 1 "${UP[@]}" "$B/api/ws")" 401 "oturumsuz"
ok "$(code -m 1 -b "$J/w" "${UP[@]}" -H "Origin: https://evil.example" "$B/api/ws")" 403 "yabanci Origin"
ok "$(curl -s -m 1 -b "$J/w" "${UP[@]}" -H "Origin: https://evil.example" "$B/api/ws" | jq -r .error)" bad_origin "kod bad_origin"
ok "$(code -m 1 -b "$J/w" "${UP[@]}" "$B/api/ws")" 101 "Origin'siz (tarayici disi) gecer"
ok "$(code -m 1 -b "$J/w" "${UP[@]}" -H "Origin: ${B}" "$B/api/ws")" 101 "ayni Origin gecer"

t records_list
ok "$(g w /api/records | jq length)" 5 "hepsi"
ok "$(g w '/api/records?status=uydurma&sort=x' | jq length)" 5 "gecersiz filtre duser"
ok "$(g w '/api/records?done=false' | jq length)" 5 "acik"
ok "$(g w "/api/records?search=b%C3%BCt%C3%A7e" | jq -r '.[0].id')" "$BUTCE" "tam metin"
ok "$(g w '/api/records?sort=priority' | jq -r '.[0].priority')" critical "oncelik sirasi"
ok "$(g w /api/records | jq -r "map(select(.id==\"$BUTCE\"))[0].open_actions")" 2 "acik eylem sayisi"

t record_detail
R=$(g w "/api/records/$BUTCE")
ok "$(jq -r .access.can_edit <<<"$R")" true "admin duzenler"
ok "$(jq '.actions|length' <<<"$R")" 2 "eylemler"
ok "$(jq -r .record.chat_id <<<"$R")" "$BCHAT" "chat_id"
ok "$(g w /api/records/bozuk | jq -r .error)" not_found "bozuk kimlik"
ok "$(code -b "$J/w" "$B/api/records/00000000-0000-0000-0000-000000000000")" 404 "olmayan"

t record_patch
ok "$(w w PATCH "$WT" "/api/records/$BUTCE" '{"field":"status","value":"closed"}' | jq -r .error)" open_actions "acik eylemle kapanmaz"
ok "$(wc_ w PATCH "$WT" "/api/records/$BUTCE" '{"field":"status","value":"closed"}')" 409 "409"
ok "$(w w PATCH "$WT" "/api/records/$BUTCE" '{"field":"status","value":"uydurma"}' | jq -r .error)" invalid_body "gecersiz deger"
ok "$(w w PATCH "$WT" "/api/records/$BUTCE" '{"field":"sifre","value":"x"}' | jq -r .error)" invalid_body "bilinmeyen alan"
ok "$(w w PATCH "$WT" "/api/records/$BUTCE" '{"field":"priority","value":"low"}' | jq -r .record.priority)" low "oncelik"
ok "$(DB "select detail from activity where verb='field_changed' and target_label='priority'")" '{"from":"critical","to":"low"}' "olgu, cumle degil"
w w PATCH "$WT" "/api/records/$BUTCE" '{"field":"priority","value":"low"}' >/dev/null
ok "$(DB "select count(*) from activity where verb='field_changed'")" 1 "degismeyen deger iz birakmaz"
ok "$(w w PATCH "$WT" "/api/records/$BUTCE" "{\"field\":\"unit_id\",\"value\":\"$SELIN\"}" | jq -r .error)" invalid_unit "birim dugum olmali"

t record_patch_stale
# `base` = istemcinin GORDUGU deger. Alan baska biri tarafindan degistiyse
# yazma reddedilir (409 stale_field), sessiz son-yazan-kazanir olmaz.
ok "$(w w PATCH "$WT" "/api/records/$BUTCE" '{"field":"priority","value":"high","base":"critical"}' | jq -r .error)" stale_field "bayat base"
ok "$(wc_ w PATCH "$WT" "/api/records/$BUTCE" '{"field":"priority","value":"high","base":"critical"}')" 409 "409"
ok "$(DB "select priority from records where id='$BUTCE'")" low "bayat yazma uygulanmadi"
ok "$(DB "select count(*) from activity where verb='field_changed'")" 1 "reddedilen yazma iz birakmaz"
ok "$(w w PATCH "$WT" "/api/records/$BUTCE" '{"field":"priority","value":"high","base":"low"}' | jq -r .record.priority)" high "guncel base kabul"
ok "$(DB "select detail from activity where verb='field_changed' and target_label='priority' order by created_at desc limit 1")" '{"from":"low","to":"high"}' "gunluk eski degeri islemden alir"
# Hedef deger zaten orada (iki kisi ayni seyi yapti): hata degil, no-op.
ok "$(w w PATCH "$WT" "/api/records/$BUTCE" '{"field":"priority","value":"high","base":"critical"}' | jq -r .record.priority)" high "hedef zaten orada"
# Farkli alan baskasinin degisikligine takilmaz: yalniz kendi alani karsilastirilir.
ok "$(w w PATCH "$WT" "/api/records/$BUTCE" '{"field":"due_date","value":"2030-01-01"}' | jq -r .record.due_date)" 2030-01-01 "base yok = kontrol yok"
ok "$(w w PATCH "$WT" "/api/records/$BUTCE" '{"field":"due_date","value":null,"base":"2030-01-01"}' | jq -r .record.due_date)" null "tarih -> null"
# null gecerli bir base: "bos gormustu".
ok "$(w w PATCH "$WT" "/api/records/$BUTCE" '{"field":"due_date","value":"2031-01-01","base":null}' | jq -r .record.due_date)" 2031-01-01 "base null, alan bos"
ok "$(w w PATCH "$WT" "/api/records/$BUTCE" '{"field":"due_date","value":"2032-01-01","base":null}' | jq -r .error)" stale_field "base null ama alan dolu"
w w PATCH "$WT" "/api/records/$BUTCE" '{"field":"due_date","value":null}' >/dev/null
w w PATCH "$WT" "/api/records/$BUTCE" '{"field":"priority","value":"low"}' >/dev/null

t record_permissions
ok "$(g n "/api/records/$VEKALET" | jq -r .access.can_edit)" false "uye kapsam disi"
ok "$(wc_ n PATCH "$NT" "/api/records/$VEKALET" '{"field":"priority","value":"low"}')" 403 "alan 403"

# R1-F02/G2: yetki 403'u da security_events'e tek satir, aktor + sorgusuz yol.
SE1=$(DB "select count(*) from security_events where event_type='permission_denied'")
ok "$(wc_ n PATCH "$NT" "/api/records/$VEKALET?ignored=1" '{"field":"priority","value":"low"}')" 403 "alan 403 (sorgulu url)"
ok "$(DB "select count(*) from security_events where event_type='permission_denied'")" "$((SE1+1))" "tek satir"
ok "$(DB "select detail from security_events where event_type='permission_denied' order by created_at desc limit 1")" "PATCH /api/records/$VEKALET" "detay: sorgu dizgisi yok"
ok "$(DB "select actor_id from security_events where event_type='permission_denied' order by created_at desc limit 1")" "$DENIZ" "aktor cerezdeki kullanici"

ok "$(wc_ n POST "$NT" "/api/chats/$VCHAT/messages" '{"body":"x"}')" 403 "mesaj 403"
ok "$(g n "/api/records/$BUTCE" | jq -r .access.can_edit_deadline)" false "son tarih kapsami yok"
ok "$(wc_ n PATCH "$NT" "/api/records/$BUTCE" '{"field":"due_date","value":"2026-12-01"}')" 403 "son tarih 403"

t actions
R=$(w w POST "$WT" "/api/records/$BUTCE/actions" "{\"title\":\"Sozlesme taslagi\",\"owner_ids\":[\"$DENIZ\"]}")
ok "$(jq '.actions|length' <<<"$R")" 3 "eklendi"
ok "$(jq -r '.actions[]|select(.title=="Sozlesme taslagi")|.owner_ids|join(",")' <<<"$R")" "$DENIZ" "atanan owner_ids'te"
A=$(DB "select id from actions where title='Sozlesme taslagi'")
ok "$(w w PATCH "$WT" "/api/actions/$A" '{"field":"status","value":"closed","closing_note":"Sozlesme taslagi tamamlandi ve yoneticiye gonderildi."}' | jq -r ".actions[]|select(.id==\"$A\").status")" closed "kapandi"
ok "$(DB "select resolved_by from actions where id='$A'")" "$SELIN" "kapatan izde"
ANOTE='Sozlesme taslagi tamamlandi ve yoneticiye gonderildi.'
ok "$(DB "select closing_note from actions where id='$A'")" "$ANOTE" "eylem kapanis notu saklandi"
BCHAT=$(DB "select chat_id from records where id='$BUTCE'")
ok "$(g w "/api/chats/$BCHAT/feed" | jq -r '.items[]|select(.verb=="closing_note" and .target_label=="action")|.body' | tail -1)" "$ANOTE" "eylem kapanis notu akis mesaji"
w w PATCH "$WT" "/api/actions/$A" '{"field":"status","value":"open"}' >/dev/null
ok "$(DB "select coalesce(closing_note,'NULL') from actions where id='$A'")" NULL "eylem yeniden acilinca not silinir"
ok "$(w w PATCH "$WT" "/api/actions/$A" '{"field":"status","value":"cancelled"}' | jq -r ".actions[]|select(.id==\"$A\").status")" cancelled "eylem iptali not gerektirmez"
ok "$(w w POST "$WT" "/api/records/$BUTCE/actions" '{"title":"  "}' | jq -r .error)" invalid_title "bos baslik"

t messages
ok "$(w w POST "$WT" "/api/chats/$BCHAT/messages" '{"body":"sozlesme testi"}' | jq -r 'has("id")')" true "gonderildi"
M=$(DB "select id from messages where body='sozlesme testi'")
ok "$(g w "/api/chats/$BCHAT/feed" | jq -r '.items[-1].body')" "sozlesme testi" "akista"
ok "$(w w POST "$WT" "/api/chats/$VCHAT/messages" "{\"body\":\"y\",\"reply_to_id\":\"$M\"}" | jq -r .error)" invalid_reply "sohbet disina yanit yok"
ok "$(w w POST "$WT" "/api/chats/$BCHAT/messages" '{"body":"   "}' | jq -r .error)" invalid_body "bos mesaj"

# Gelen kutusu: iliski tek satir, gizlilik ve yalniz MESAJ zamani.
t chat_inbox
ok "$(code "$B/api/chats/inbox")" 401 "oturumsuz"
IT=$(DB "select team_id from team_members where user_id='$DENIZ' order by team_id limit 1")
IC1=91000000-0000-0000-0000-000000000001
IC2=91000000-0000-0000-0000-000000000002
IC3=91000000-0000-0000-0000-000000000003
IC4=91000000-0000-0000-0000-000000000004
IC5=91000000-0000-0000-0000-000000000005
IC6=91000000-0000-0000-0000-000000000006
DB "insert into chats(id) values ('$IC1'),('$IC2'),('$IC3'),('$IC4'),('$IC5'),('$IC6');
    insert into records(id,chat_id,unit_id,kind,title,created_by,owner_id,team_id,access_mode) values
      ('$IC1','$IC1','$UNIT','task','Inbox owner','$SELIN','$DENIZ',null,'private'),
      ('$IC2','$IC2','$UNIT','task','Inbox creator','$DENIZ',null,null,'private'),
      ('$IC3','$IC3','$UNIT','task','Inbox participant','$SELIN',null,null,'private'),
      ('$IC4','$IC4','$UNIT','task','Inbox team','$SELIN',null,'$IT','private'),
      ('$IC5','$IC5','$UNIT','task','Inbox unrelated','$SELIN',null,null,'private'),
      ('$IC6','$IC6','$UNIT','task','Inbox empty','$DENIZ','$DENIZ','$IT','private');
    insert into record_participants(record_id,user_id) values ('$IC3','$DENIZ'),('$IC6','$DENIZ');
    insert into messages(id,chat_id,author_id,body,created_at) values
      ('92000000-0000-0000-0000-000000000001','$IC1','$SELIN','old','2099-01-02'),
      ('92000000-0000-0000-0000-000000000002','$IC1','$DENIZ','latest','2099-01-02'),
      ('92000000-0000-0000-0000-000000000003','$IC2','$DENIZ','creator','2099-01-02'),
      ('92000000-0000-0000-0000-000000000004','$IC3','$DENIZ','participant','2099-01-03');
    insert into activity(chat_id,actor_id,verb,subject_label,detail,created_at)
      values ('$IC1','$SELIN','field_changed','Inbox owner','{\"from\":\"a\",\"to\":\"b\"}','2099-01-04');" >/dev/null
R=$(g n /api/chats/inbox)
ok "$(jq -c '.[0]|keys' <<<"$R")" '["can_post","chat_id","kind","last_actor_id","last_message","record_id","team_id","title","updated_at"]' "sozlesme, sahte unread yok"
ok "$(jq -c '[.[]|select(.title|startswith("Inbox "))|.chat_id]' <<<"$R")" "[\"$IC3\",\"$IC1\",\"$IC2\",\"$IC4\",\"$IC6\"]" "mesaj sirasi, baglar, tekillik"
ok "$(jq -r ".[]|select(.chat_id==\"$IC1\")|.last_message" <<<"$R")" latest "esit zamanda id; faaliyet degil"
ok "$(jq -r ".[]|select(.chat_id==\"$IC1\")|.last_actor_id" <<<"$R")" "$DENIZ" "son mesajin yazari"
ok "$(jq -r ".[]|select(.chat_id==\"$IC4\")|.record_id+\"|\"+.team_id" <<<"$R")" "$IC4|$IT" "kayit navigasyonu"
ok "$(jq -r ".[]|select(.kind==\"team\" and .team_id==\"$IT\")|(.record_id==null and .can_post)" <<<"$R")" true "takim navigasyonu"
ok "$(jq '[.[]|select(.title|startswith("Inbox "))|.can_post]|all' <<<"$R")" true "iliskililer yazabilir"
ok "$(jq ".[]|select(.chat_id==\"$IC6\")|(.last_message==null and .updated_at==null)" <<<"$R")" true "mesajsiz sohbet"
ok "$(g n "/api/chats/$IC5/feed" | jq -r .error)" forbidden "iliskisiz gizli sohbet sizmaz"
DB "delete from records where id in ('$IC1','$IC2','$IC3','$IC4','$IC5','$IC6');
    delete from chats where id in ('$IC1','$IC2','$IC3','$IC4','$IC5','$IC6');" >/dev/null

t create_record_open_to_all
# Kayit acmak herkese, her birimde acik (kullanici karari, spec/90 G1): UNIT
# Deniz'in dali (Uretim Hatti A) DISINDA ve yine 200.
R=$(w n POST "$NT" /api/records "{\"kind\":\"task\",\"title\":\"Sozlesme kaydi\",\"description\":\"Sozlesme taslagi hazirlanacak ve hukuk ekibiyle paylasilarak gozden gecirilecek.\",\"unit_id\":\"$UNIT\",\"owner_id\":null}")
NEW=$(jq -r .id <<<"$R")
ok "$(DB "select created_by from records where id='$NEW'")" "$DENIZ" "acan"
ok "$(w n POST "$NT" /api/records "{\"kind\":\"task\",\"title\":\"abc\",\"description\":\"Bu aciklama uzun ve gecerli bir test metnidir.\",\"unit_id\":\"$UNIT\"}" | jq -r .error)" title_too_short "kisa baslik"
ok "$(w n POST "$NT" /api/records "{\"kind\":\"task\",\"title\":\"Gecerli baslik\",\"description\":\"kisa\",\"unit_id\":\"$UNIT\"}" | jq -r .error)" description_too_short "kisa aciklama"
LEGACY=$(DB "with c as (insert into chats default values returning id) insert into records (unit_id,chat_id,kind,title,description,created_by) select '$UNIT',id,'task','Old','x','$DENIZ' from c returning id" | head -1)
w n PATCH "$NT" "/api/records/$LEGACY" '{"field":"priority","value":"low"}' >/dev/null
ok "$(DB "select priority from records where id='$LEGACY'")" low "degismeyen eski kisa alan denetlenmez"
ok "$(w n PATCH "$NT" "/api/records/$NEW" '{"field":"priority","value":"high"}' | jq -r 'has("quality")')" false "oncelik degisikliginde quality yok"
DB "insert into user_scopes (user_id,scope) values ('$DENIZ','bypass_text_quality')" >/dev/null
ok "$(w n PATCH "$NT" "/api/records/$NEW" '{"field":"title","value":"x"}' | jq -r .record.title)" x "kisa baslik kapsamla"
ok "$(w n PATCH "$NT" "/api/records/$NEW" '{"field":"description","value":"y"}' | jq -r .record.description)" y "kisa aciklama kapsamla"
ok "$(w n PATCH "$NT" "/api/records/$NEW" '{"field":"description","value":null}' | jq -r .error)" description_required "bos aciklama kapsamda da yasak"
ok "$(w n PATCH "$NT" "/api/records/$NEW" '{"field":"status","value":"closed","closing_note":"x"}' | jq -r .record.status)" closed "kisa kapanis notu kapsamla"
w n PATCH "$NT" "/api/records/$NEW" '{"field":"status","value":"open"}' >/dev/null
DB "delete from user_scopes where user_id='$DENIZ' and scope='bypass_text_quality'" >/dev/null
w n PATCH "$NT" "/api/records/$NEW" '{"field":"title","value":"Sozlesme kaydi"}' >/dev/null
w n PATCH "$NT" "/api/records/$NEW" '{"field":"description","value":"Sozlesme taslagi hazirlanacak ve hukuk ekibiyle paylasilarak gozden gecirilecek."}' >/dev/null
ok "$(w n PATCH "$NT" "/api/records/$NEW" '{"field":"description","value":"Sozlesme taslagi hazirlanacak ve hukuk ekibiyle paylasilarak son kez gozden gecirilecek."}' | jq -c '.quality')" '{"outcome":"skipped","reasons":[]}' "kapali servis: quality skipped, uydurma guven yok"
ok "$(w n PATCH "$NT" "/api/records/$NEW" '{"field":"status","value":"closed"}' | jq -r .error)" closing_note_required "kapanis notu zorunlu"
ok "$(w n PATCH "$NT" "/api/records/$NEW" '{"field":"status","value":"closed","closing_note":"Kisa not"}' | jq -r .error)" closing_note_too_short "kisa kapanis notu"
NOTE='Sozlesme taslagi hazirlandi ve yoneticiye inceleme icin gonderildi.'
ok "$(w n PATCH "$NT" "/api/records/$NEW" "{\"field\":\"status\",\"value\":\"closed\",\"closing_note\":\"$NOTE\"}" | jq -r .record.status)" closed "kayit kapandi"
ok "$(DB "select closing_note from records where id='$NEW'")" "$NOTE" "kapanis notu saklandi"
NEWCHAT=$(DB "select chat_id from records where id='$NEW'")
ok "$(g n "/api/chats/$NEWCHAT/feed" | jq -r '.items[]|select(.verb=="closing_note")|.body' | tail -1)" "$NOTE" "kapanis notu akis mesaji"
w n PATCH "$NT" "/api/records/$NEW" '{"field":"status","value":"open"}' >/dev/null
ok "$(DB "select coalesce(closing_note,'NULL') from records where id='$NEW'")" NULL "yeniden acinca not silinir"
ok "$(w n PATCH "$NT" "/api/records/$NEW" '{"field":"status","value":"cancelled"}' | jq -r .record.status)" cancelled "iptal not gerektirmez"

ok "$(g n "/api/records/$NEW" | jq -r .access.can_edit)" true "acan duzenler"
ok "$(w n POST "$NT" /api/records "{\"kind\":\"task\",\"title\":\"Gecersiz birim kaydi\",\"description\":\"Bu kayit gecersiz birim icin dogrulama amaciyla olusturuldu.\",\"unit_id\":\"$DENIZ\"}" | jq -r .error)" invalid_unit "gecersiz birim"

t home_teams_notifications
ok "$(g w /api/home | jq '.counts|has("overdue_records")')" true "sayaclar"
ok "$(g w /api/teams | jq length)" 5 "takimlar"
ok "$(g w /api/notifications | jq '.items|map(select(.actor_id=="'"$SELIN"'"))|length')" 0 "kendi hareketim yok"
ok "$(w w POST "$WT" /api/pins/uydurma '' | jq -r .error)" not_found "bilinmeyen pin"

# --- veri yonetimi: agac uclari (R2-F05, spec/72) ---------------------------
# Efe: edit_nodes + Malzeme Temini dali. Deniz: edit_nodes + Uretim Hatti A
# dali (tohumda tanimli, yukarida). Selin admin.
EFE=$(DB "select id from users where name='Efe'")
curl -s -c "$J/e" -o /dev/null "$B/api/auth/dev-login?user_id=$EFE"
ET=$(curl -s -b "$J/e" "$B/api/me" | jq -r .csrf)

ROOT1=$(DB "select id from nodes where name='Yıllık Bayi Toplantısı 2026'")
MALZEME=$(DB "select id from nodes where name='Malzeme Temini'")
BUTCEN=$(DB "select id from nodes where name='Bütçe Onayı'")
TEDARIK=$(DB "select id from nodes where name='Tedarikçi Seçimi'")
MEKAN=$(DB "select id from nodes where name='Mekan & Lojistik'")
SALON=$(DB "select id from nodes where name='Salon Sözleşmesi'")
ULASIM=$(DB "select id from nodes where name='Ulaşım & Konaklama'")
ILETISIM=$(DB "select id from nodes where name='İletişim & Tanıtım'")
URETIM=$(DB "select id from nodes where name='Üretim Hattı A'")
DOLUM=$(DB "select id from nodes where name='Dolum Makinesi'")
KAPAK=$(DB "select id from nodes where name='Kapak Ünitesi'")
ETIKET=$(DB "select id from nodes where name='Etiketleme Ünitesi'")

t node_read_open_to_all
# Yetkisiz kullanici bile agaci OKUR (spec/21 §11'den bilincli sapma, spec/90
# yeni G maddesi): butun can_* false ama 200 doner, 403 degil.
BOS=$(DB "insert into users (email,name) values ('bos@ekiptakip.local','Yetkisiz') returning id" | head -1)
curl -s -c "$J/bos" -o /dev/null "$B/api/auth/dev-login?user_id=$BOS"
R=$(g bos /api/nodes)
ok "$(jq -c '[.nodes[].can_edit]|unique' <<<"$R")" '[false]' "hicbir dugumde duzenleyemez"
ok "$(jq -c '[.nodes[].can_hard_delete]|unique' <<<"$R")" '[false]' "kalici silemez"
ok "$(jq -c '[.nodes[].child_types|length]|unique' <<<"$R")" '[0]' "hicbir yere ekleyemez"

t node_roots_code_only
# spec/74: kokler yalniz gocle; admin dahil kimse kok yaratamaz/tasiyamaz/kapatamaz.
UNITS=$(DB "select id from nodes where key='units'")
TYPES=$(DB "select id from nodes where key='event_types'")
PLACES=$(DB "select id from nodes where key='event_locations'")
ok "$(DB "select count(*) from nodes where parent_id is null")" 3 "uc kok (units, event_management, finance)"
ok "$(DB "select count(*) from nodes where key is not null and parent_id is not null")" 4 "uc bolum Etkinlik Yonetimi'nin, bir bolum Maliye'nin altinda"
ok "$(DB "select parent_id from nodes where id='$ROOT1'")" "$UNITS" "eski kok Birimler altinda"
ok "$(DB "select node_type from nodes where id='$ROOT1'")" generic "elle operational generic oldu"
ok "$(w w POST "$WT" /api/nodes '{"name":"Selin kok denemesi","node_type":"generic","parent_id":null}' | jq -r .error)" root_locked "admin bile kok yaratamaz"
ok "$(w w PATCH "$WT" "/api/nodes/$UNITS" '{"is_active":false}' | jq -r .error)" root_locked "kok kapatilamaz"
ok "$(w w DELETE "$WT" "/api/nodes/$UNITS" '' | jq -r .error)" root_locked "kok silinemez"
R=$(w w PATCH "$WT" "/api/nodes/$UNITS" '{"name":"Birimlerimiz"}')
ok "$(jq -r ".nodes[]|select(.id==\"$UNITS\").name" <<<"$R")" Birimlerimiz "kokun adi degisir"
ok "$(jq -r ".nodes[]|select(.id==\"$UNITS\").key" <<<"$R")" units "key sabit"
w w PATCH "$WT" "/api/nodes/$UNITS" '{"name":"Birimler"}' >/dev/null
SE2=$(DB "select count(*) from security_events where event_type='permission_denied'")
ok "$(wc_ e POST "$ET" /api/nodes "{\"name\":\"Efe dal disi\",\"node_type\":\"generic\",\"parent_id\":\"$URETIM\"}")" 403 "dal izni olmayan yere ekleyemez"
ok "$(DB "select count(*) from security_events where event_type='permission_denied'")" "$((SE2+1))" "403 denetime yazildi"
ok "$(DB "select detail from security_events where event_type='permission_denied' order by created_at desc limit 1")" "POST /api/nodes" "detay"

t node_branch_scope_iki_yonlu
# Efe'nin Malzeme Temini'nde yetkisi var; Uretim Hatti A'da yok. Kaynakta
# yetkili olmak hedefte yetkisiz olmayi telafi etmez.
ok "$(wc_ e PATCH "$ET" "/api/nodes/$TEDARIK" "{\"parent_id\":\"$URETIM\"}")" 403 "hedef dalda izin yok"
ok "$(DB "select parent_id from nodes where id='$TEDARIK'")" "$MALZEME" "tasinmadi"

t node_move_cycle
ok "$(w w PATCH "$WT" "/api/nodes/$MALZEME" "{\"parent_id\":\"$BUTCEN\"}" | jq -r .error)" move_cycle "kendi cocugunun altina"

t node_types_per_root
# Tur kurallari kok semasindan (refdata.rs): Birimler'de cell artik her yerde.
R=$(w w POST "$WT" /api/nodes "{\"name\":\"Yeni Hücre\",\"node_type\":\"cell\",\"parent_id\":\"$MALZEME\"}")
ok "$(jq -r ".nodes[]|select(.name==\"Yeni Hücre\").node_type" <<<"$R")" cell "cell kok-yalniz degil"
ok "$(w w POST "$WT" /api/nodes "{\"name\":\"Toplanti Yeri\",\"node_type\":\"location\",\"parent_id\":\"$MALZEME\"}" | jq -r .error)" type_not_allowed "Birimler'e location girmez"
ok "$(w w POST "$WT" /api/nodes "{\"name\":\"Gecersiz Adim\",\"node_type\":\"checkpoint\",\"parent_id\":\"$TYPES\"}" | jq -r .error)" type_not_allowed "Etkinlik Turleri'ne yalniz option"
ok "$(w w PATCH "$WT" "/api/nodes/$ILETISIM" "{\"parent_id\":\"$PLACES\"}" | jq -r .error)" type_not_allowed "kokler arasi tasima yok"
ok "$(jq -c ".nodes[]|select(.id==\"$UNITS\").child_types" <<<"$R")" '["cell","machine","task","step","generic"]' "Birimler tur listesi"

t node_event_types
# Yeni tur: sunucu option yapar ve slotlarini (steps, widgets) yaratir.
R=$(w w POST "$WT" /api/nodes "{\"name\":\"Atölye\",\"parent_id\":\"$TYPES\"}")
ATOLYE=$(jq -r '.nodes[]|select(.name=="Atölye").id' <<<"$R")
ok "$(jq -r ".nodes[]|select(.id==\"$ATOLYE\").node_type" <<<"$R")" option "tur sunucudan"
ok "$(jq -c "[.nodes[]|select(.parent_id==\"$ATOLYE\").attrs.slot]" <<<"$R")" '["steps","widgets"]' "slotlar otomatik"
STEPS=$(jq -r ".nodes[]|select(.parent_id==\"$ATOLYE\" and .attrs.slot==\"steps\").id" <<<"$R")
ok "$(w w DELETE "$WT" "/api/nodes/$STEPS" '' | jq -r .error)" operational_locked "slot silinmez"
R=$(w w POST "$WT" /api/nodes "{\"name\":\"Mekan\",\"parent_id\":\"$STEPS\",\"attrs\":{\"offset_days\":-3}}")
ok "$(jq -c '.nodes[]|select(.name=="Mekan" and .node_type=="checkpoint").warnings' <<<"$R")" '["late_checkpoint"]' "7 gun kurali reddetmez, uyarir"
ok "$(w w POST "$WT" /api/nodes "{\"name\":\"Gecersiz Adim\",\"parent_id\":\"$STEPS\",\"attrs\":{\"offset_days\":\"x\"}}" | jq -r .error)" invalid_attrs "attrs dogrulanir"
ok "$(w n POST "$NT" /api/nodes "{\"name\":\"Deniz turu\",\"parent_id\":\"$TYPES\"}" | jq -r .error)" forbidden "manage_event_types yok"
DB "insert into user_scopes (user_id,scope) values ('$DENIZ','manage_event_types')" >/dev/null
ok "$(wc_ n POST "$NT" /api/nodes "{\"name\":\"Deniz turu\",\"parent_id\":\"$TYPES\"}")" 200 "scope ile ekler (dal izni gerekmez)"
DB "delete from user_scopes where user_id='$DENIZ' and scope='manage_event_types'" >/dev/null
ok "$(w w POST "$WT" /api/records "{\"kind\":\"task\",\"title\":\"Gecersiz birim kaydi\",\"description\":\"Bu kayit etkinlik turunu birim olarak kullanamaz.\",\"unit_id\":\"$ATOLYE\"}" | jq -r .error)" unit_outside_units "tur birim degil"

t node_event_management
# Etkinlik Yonetimi: kok yalniz admin; bolumler key'li ama kok degil ("Bolum").
MGMT=$(DB "select id from nodes where key='event_management'")
OUTCOMES=$(DB "select id from nodes where key='event_outcomes'")
R=$(g w /api/nodes)
ok "$(jq -r ".nodes[]|select(.id==\"$TYPES\").locked" <<<"$R")" operational "bolum kok degil, slot gibi kilitli"
ok "$(jq -r ".nodes[]|select(.id==\"$MGMT\").locked" <<<"$R")" root "Etkinlik Yonetimi kok"
ok "$(w w PATCH "$WT" "/api/nodes/$TYPES" '{"is_active":false}' | jq -r .error)" operational_locked "bolum kapatilamaz"
ok "$(w w PATCH "$WT" "/api/nodes/$TYPES" "{\"parent_id\":\"$PLACES\"}" | jq -r .error)" operational_locked "bolum tasinamaz"
ok "$(w w DELETE "$WT" "/api/nodes/$PLACES" '' | jq -r .error)" operational_locked "bolum silinemez"
ok "$(w w POST "$WT" /api/nodes "{\"name\":\"Bolum denemesi\",\"parent_id\":\"$MGMT\"}" | jq -r .error)" type_not_allowed "kokun altina bolum eklenmez"
ok "$(w n PATCH "$NT" "/api/nodes/$MGMT" '{"description":"Deniz bunu duzenleyemez ki."}' | jq -r .error)" forbidden "kok yalniz admin"
ok "$(w n POST "$NT" /api/nodes "{\"name\":\"Deniz kazanimi\",\"parent_id\":\"$OUTCOMES\"}" | jq -r .error)" forbidden "manage_event_outcomes yok"
R=$(w w POST "$WT" /api/nodes "{\"name\":\"Marka bilinirliği\",\"description\":\"Kulübün kampüste tanınırlığını artırır.\",\"parent_id\":\"$OUTCOMES\"}")
ok "$(jq -r '.nodes[]|select(.name=="Marka bilinirliği").node_type' <<<"$R")" outcome "kazanim turu sunucudan"
ok "$(jq -r '.nodes[]|select(.name=="Marka bilinirliği").root_key' <<<"$R")" event_outcomes "bolum key'i"
ok "$(jq -r '.nodes[]|select(.name=="Marka bilinirliği").description' <<<"$R")" "Kulübün kampüste tanınırlığını artırır." "aciklama tutulur"
DB "insert into user_scopes (user_id,scope) values ('$DENIZ','manage_event_outcomes')" >/dev/null
ok "$(wc_ n POST "$NT" /api/nodes "{\"name\":\"Deniz kazanimi\",\"parent_id\":\"$OUTCOMES\"}")" 200 "scope ile kazanim ekler"
DB "delete from user_scopes where user_id='$DENIZ' and scope='manage_event_outcomes'" >/dev/null
# Sabit adlar: slot ve widget adi koddan; aciklama serbest.
WID=$(DB "select id from nodes where parent_id='$ATOLYE' and attrs->>'slot'='widgets'")
ok "$(w w PATCH "$WT" "/api/nodes/$STEPS" '{"name":"Baska ad"}' | jq -r .error)" name_locked "slot adi sabit"
ok "$(wc_ w PATCH "$WT" "/api/nodes/$STEPS" '{"description":"Hazırlık adımları burada durur."}')" 200 "slot aciklamasi degisir"
R=$(w w POST "$WT" /api/nodes "{\"name\":\"otf form\",\"parent_id\":\"$WID\",\"attrs\":{\"widget\":\"otf\"}}")
OTFW=$(jq -r ".nodes[]|select(.parent_id==\"$WID\").id" <<<"$R")
ok "$(jq -r ".nodes[]|select(.id==\"$OTFW\").name" <<<"$R")" "Etkinlik talep formu (OTF)" "widget adi katalogdan, istekteki ad yok sayilir"
ok "$(w w PATCH "$WT" "/api/nodes/$OTFW" '{"name":"otf form"}' | jq -r .error)" name_locked "widget adi sabit"
R=$(w w PATCH "$WT" "/api/nodes/$OTFW" '{"attrs":{"widget":"supplies"}}')
ok "$(jq -r ".nodes[]|select(.id==\"$OTFW\").name" <<<"$R")" "Satın alımlar" "widget turu degisince ad katalogu izler"

t node_favorites
ok "$(w w PUT "$WT" "/api/nodes/$MALZEME/favorite" '' | jq -c .)" "[\"$MALZEME\"]" "favori eklenir"
ok "$(g w /api/meta | jq -c .me.favorite_nodes)" "[\"$MALZEME\"]" "meta'da"
ok "$(w w DELETE "$WT" "/api/nodes/$MALZEME/favorite" '' | jq -c .)" "[]" "favori cikar"

t node_inactive_parent
w w PATCH "$WT" "/api/nodes/$SALON" '{"is_active":false}' >/dev/null
ok "$(w w POST "$WT" /api/nodes "{\"name\":\"Yeni Alt Dugum\",\"node_type\":\"generic\",\"parent_id\":\"$SALON\"}" | jq -r .error)" inactive_parent "pasifin altina eklenemez"
ok "$(w w PATCH "$WT" "/api/nodes/$ULASIM" "{\"parent_id\":\"$SALON\"}" | jq -r .error)" inactive_parent "pasifin altina tasinamaz"
w w PATCH "$WT" "/api/nodes/$SALON" '{"is_active":true}' >/dev/null

t node_invalid_name
ok "$(w w POST "$WT" /api/nodes '{"name":"","node_type":"generic","parent_id":null}' | jq -r .error)" invalid_name "bos ad"
ok "$(w w POST "$WT" /api/nodes '{"name":"Kisa","node_type":"generic","parent_id":null}' | jq -r .error)" name_too_short "kisa ad"
LONG=$(printf 'a%.0s' $(seq 1 201))
ok "$(w w POST "$WT" /api/nodes "{\"name\":\"$LONG\",\"node_type\":\"generic\",\"parent_id\":null}" | jq -r .error)" invalid_name "201 karakter"

t node_invalid_parent
ok "$(w w POST "$WT" /api/nodes '{"name":"Gecersiz Ust Dugum","node_type":"generic","parent_id":"00000000-0000-0000-0000-000000000000"}' | jq -r .error)" invalid_parent "olmayan ust"

t node_types_no_team_pillar
# Takim ve pillar agactan ayrildi (spec/22): o turle yazma invalid_type,
# tur listeleri onlari icermez.
ok "$(w w POST "$WT" /api/nodes "{\"name\":\"Kalite Takımı\",\"node_type\":\"team\",\"parent_id\":\"$MALZEME\"}" | jq -r .error)" invalid_type "team turu ekleme"
ok "$(wc_ w POST "$WT" /api/nodes "{\"name\":\"Kalite\",\"node_type\":\"pillar\",\"parent_id\":null}")" 400 "pillar turu 400"
ok "$(w w PATCH "$WT" "/api/nodes/$ULASIM" '{"node_type":"team"}' | jq -r .error)" invalid_type "tur degisimi team"
R=$(g w /api/nodes)
ok "$(jq -r ".nodes[]|select(.id==\"$BUTCEN\").delete_counts.teams" <<<"$R")" 1 "delete_counts.teams (Maliye bagi)"
ok "$(jq -r ".nodes[]|select(.id==\"$ROOT1\").delete_counts.teams" <<<"$R")" 4 "alt agac toplami (4 seed bagi)"

t node_hard_delete
ok "$(wc_ n DELETE "$NT" "/api/nodes/$ETIKET" '')" 200 "bos (virgin) dugumu yalniz edit ile siler"
ok "$(DB "select count(*) from nodes where id='$ETIKET'")" 0 "gitti"

ok "$(wc_ n DELETE "$NT" "/api/nodes/$DOLUM" '')" 403 "bagimlisi (cocuk + kayit) olani edit tek basina silemez"
DB "insert into user_scopes (user_id,scope) values ('$DENIZ','hard_delete_nodes')" >/dev/null
KREC=$(DB "select id from records where unit_id='$KAPAK'")
ok "$(wc_ n DELETE "$NT" "/api/nodes/$DOLUM" '')" 200 "hard_delete_nodes ile siler"
ok "$(DB "select count(*) from nodes where id='$DOLUM'")" 0 "dugum gitti"
ok "$(DB "select count(*) from nodes where id='$KAPAK'")" 0 "alt agac da gitti"
ok "$(DB "select count(*) from records where id='$KREC'")" 0 "bagimli kayit da gitti"
ok "$(DB "select chat_id is null from activity where verb='node_deleted' and subject_label='Dolum Makinesi'")" t "silme de NULL chat_id ile denetime yazilir"
ok "$(DB "select detail from activity where verb='node_deleted' and subject_label='Dolum Makinesi'")" '{"descendants":1}' "goturulen alt dugum sayisi (Kapak Ünitesi)"
DB "delete from user_scopes where user_id='$DENIZ' and scope='hard_delete_nodes'" >/dev/null

SATIN=$(DB "select id from teams where name='Satın Alım'")
DB "insert into team_nodes (team_id,node_id) values ('$SATIN','$SALON')" >/dev/null
ok "$(wc_ w DELETE "$WT" "/api/nodes/$SALON" '')" 200 "admin kalici silmede yetenegi atlar"
ok "$(DB "select count(*) from nodes where id='$SALON'")" 0 "dugum gitti"
ok "$(DB "select count(*) from team_nodes where node_id='$SALON'")" 0 "team_nodes baglari cascade ile gitti"
ok "$(DB "select count(*) from teams where id='$SATIN'")" 1 "takim hayatta"
ok "$(DB "select count(*) from team_nodes where team_id='$SATIN'")" 2 "takimin diger baglari durur"

t node_activity_olgu
AC0=$(DB "select count(*) from activity where verb='node_changed'")
w w PATCH "$WT" "/api/nodes/$ULASIM" '{"name":"Ulaşım Planı","description":"Ulasim isleminin adimlari ve gerekli tedarik bilgileri ekipte paylasilir."}' >/dev/null
ok "$(DB "select count(*) from activity where verb='node_changed'")" "$((AC0+2))" "iki alan degisti, iki satir"
ok "$(DB "select detail from activity where verb='node_changed' and target_label='name' order by created_at desc limit 1")" '{"from":"Ulaşım & Konaklama","to":"Ulaşım Planı"}' "ad olgu, cumle degil"
ok "$(DB "select detail from activity where verb='node_changed' and target_label='description' order by created_at desc limit 1")" '{"from":null,"to":"Ulasim isleminin adimlari ve gerekli tedarik bilgileri ekipte paylasilir."}' "aciklama olgu"
w w PATCH "$WT" "/api/nodes/$ULASIM" '{"name":"Ulaşım Planı","description":"Ulasim isleminin adimlari ve gerekli tedarik bilgileri ekipte paylasilir."}' >/dev/null
ok "$(DB "select count(*) from activity where verb='node_changed'")" "$((AC0+2))" "degismeyince iz yok"

# null ACIKLAMAYI SILER, VERILMEYEN alan (name) degismez.
w w PATCH "$WT" "/api/nodes/$ULASIM" '{"description":null}' >/dev/null
ok "$(DB "select description from nodes where id='$ULASIM'")" "" "description null ile silinir"
ok "$(DB "select name from nodes where id='$ULASIM'")" "Ulaşım Planı" "verilmeyen alan (name) degismez"

w w PATCH "$WT" "/api/nodes/$TEDARIK" "{\"parent_id\":\"$MEKAN\"}" >/dev/null
ok "$(DB "select detail from activity where verb='node_changed' and target_label='parent' order by created_at desc limit 1")" '{"from":"Malzeme Temini","to":"Mekan & Lojistik"}' "ust degisimi ADLA yazilir"
w w PATCH "$WT" "/api/nodes/$TEDARIK" "{\"parent_id\":\"$MALZEME\"}" >/dev/null   # eski yerine geri

t node_presence
curl -s -b "$J/e" -o /dev/null "$B/api/me"
PT1=$(DB "select last_seen_at from users where id='$EFE'")
curl -s -b "$J/e" -o /dev/null "$B/api/me"
PT2=$(DB "select last_seen_at from users where id='$EFE'")
ok "$([ -n "$PT1" ] && echo V || echo Y)" V "damga yazildi"
ok "$([ "$PT1" = "$PT2" ] && echo V || echo Y)" V "bir dakika icinde ikinci istek yeniden yazmaz"

# --- yonetim paneli (R3-F01..F05, spec/71) -----------------------------------
# Selin admin; Efe'ye manage_users panelden verilir; Deniz yetkisiz baslar.
U(){ printf '{"op":"%s","value":%s}' "$1" "$2"; }

t admin_gate
ok "$(code -b "$J/n" "$B/api/admin")" 403 "yetkisiz okuyamaz"
ok "$(wc_ w PATCH "$WT" "/api/admin/users/$EFE" "$(U grant_scope '"manage_users"')")" 200 "admin kapsam verir"
ok "$(DB "select detail from security_events where event_type='scope_granted' order by created_at desc limit 1")" manage_users "denetim izi"
ok "$(g e /api/admin | jq -r .is_admin)" false "manage_users okur"
ok "$(wc_ e POST "$ET" /api/admin/roles '{"name":"x","scopes":[]}')" 403 "manage_users rol tanimlayamaz"
ok "$(wc_ e PATCH "$ET" "/api/admin/users/$DENIZ" "$(U admin true)")" 403 "manage_users admin yapamaz"
ok "$(wc_ e PATCH "$ET" "/api/admin/users/$SELIN" "$(U active false)")" 403 "manage_users admini kapatamaz"
# Kalite kapisi ayari (spec/76): yalniz admin okur/yazar, sorular sabit.
ok "$(g e /api/admin/quality | jq -r .error)" forbidden "manage_users kalite ayarini okuyamaz"
ok "$(g w /api/admin/quality | jq -r .customized)" false "kalite: varsayilan calisiyor"
QC=$(g w /api/admin/quality | jq -c '.config | .questions.specific.min = 0.3')
ok "$(w w PUT "$WT" /api/admin/quality "$QC" | jq -r '[.config.questions.specific.min, .customized] | @csv')" "0.3,true" "kalite esigi kaydedildi"
ok "$(DB "select count(*) from security_events where event_type='quality_config_changed'")" 1 "kalite degisikligi denetim izine yazildi (024 oncesi kisitta dusuyordu)"
ok "$(w w PUT "$WT" /api/admin/quality '{"questions":{}}' | jq -r .error)" quality_questions_mismatch "eksik soru reddedilir"
ok "$(w w PUT "$WT" /api/admin/quality "$(jq -c '.questions.context.min = 2' <<<"$QC")" | jq -r .error)" quality_min_invalid "gecersiz esik reddedilir"
ok "$(wc_ e PUT "$ET" /api/admin/quality "$QC")" 403 "manage_users kalite ayarini yazamaz"
ok "$(w w DELETE "$WT" /api/admin/quality '' | jq -r .customized)" false "kalite: varsayilana donus"
ok "$(w w PATCH "$WT" "/api/admin/users/$EFE" "$(U grant_scope '"yok_boyle"')" | jq -r .error)" invalid_scope "gecersiz kapsam"

t admin_grant_limits
# spec/75 A1: admin olmayan manage_users yalniz KENDINDE olani verir ve geri
# alir, manage_users'i hic, kendi satirina hic dokunmaz. Admin sinirsiz.
# Efe: edit_nodes + manage_users + Malzeme Temini dali.
ZEYNEP=$(DB "select id from users where name='Zeynep'")
SEA=$(DB "select count(*) from security_events where event_type='permission_denied' and actor_id='$EFE'")
ok "$(w e PATCH "$ET" "/api/admin/users/$EFE" "$(U grant_scope '"manage_teams"')" | jq -r .error)" self_permissions "kendine scope veremez"
ok "$(w e PATCH "$ET" "/api/admin/users/$EFE" "$(U revoke_scope '"edit_nodes"')" | jq -r .error)" self_permissions "kendinden de alamaz"
ok "$(wc_ e PATCH "$ET" "/api/admin/users/$EFE" "$(U active false)")" 403 "kendini kapatamaz (403)"
ok "$(w e PATCH "$ET" "/api/admin/users/$ZEYNEP" "$(U grant_scope '"manage_teams"')" | jq -r .error)" grant_not_held "kendinde olmayan scope"
ok "$(w e PATCH "$ET" "/api/admin/users/$DENIZ" "$(U revoke_scope '"manage_teams"')" | jq -r .error)" grant_not_held "veremeyecegini alamaz"
ok "$(w e PATCH "$ET" "/api/admin/users/$ZEYNEP" "$(U grant_scope '"manage_users"')" | jq -r .error)" grant_manage_users "manage_users verilemez"
ok "$(w e PATCH "$ET" "/api/admin/users/$ZEYNEP" "$(U grant_node "\"$URETIM\"")" | jq -r .error)" grant_not_held "kendi dali disi"
ok "$(DB "select count(*) from security_events where event_type='permission_denied' and actor_id='$EFE'")" "$((SEA+7))" "her red denetimde"
ok "$(DB "select count(*) from user_scopes where (user_id='$ZEYNEP' and scope in ('manage_teams','manage_users')) or (user_id='$EFE' and scope='manage_teams')")" 0 "reddedilen yazilmadi"
ok "$(wc_ e PATCH "$ET" "/api/admin/users/$ZEYNEP" "$(U grant_scope '"edit_nodes"')")" 200 "kendinde olani verir"
ok "$(wc_ e PATCH "$ET" "/api/admin/users/$ZEYNEP" "$(U grant_node "\"$TEDARIK\"")")" 200 "kendi dalinin altini verir"
ok "$(DB "select count(*) from user_node_scopes where user_id='$ZEYNEP' and node_id='$TEDARIK'")" 1 "dal yazildi"
ok "$(wc_ e PATCH "$ET" "/api/admin/users/$ZEYNEP" "$(U revoke_node "\"$TEDARIK\"")")" 200 "kendi dalinda geri alir"
ok "$(wc_ e PATCH "$ET" "/api/admin/users/$ZEYNEP" "$(U revoke_scope '"edit_nodes"')")" 200 "kendinde olani geri alir"
ok "$(wc_ w PATCH "$WT" "/api/admin/users/$SELIN" "$(U grant_scope '"manage_teams"')")" 200 "admin kendi satirina yazar"
ok "$(wc_ w PATCH "$WT" "/api/admin/users/$ZEYNEP" "$(U grant_node "\"$URETIM\"")")" 200 "admin her dali verir"
w w PATCH "$WT" "/api/admin/users/$SELIN" "$(U revoke_scope '"manage_teams"')" >/dev/null
w w PATCH "$WT" "/api/admin/users/$ZEYNEP" "$(U revoke_node "\"$URETIM\"")" >/dev/null

t admin_users
ok "$(w e POST "$ET" /api/admin/users '{"email":" Yeni@X.org ","name":"Yeni"}' | jq -r '.people[]|select(.email=="yeni@x.org").name')" Yeni "davet, e-posta kucuk harf"
ok "$(w e POST "$ET" /api/admin/users '{"email":"YENI@x.org","name":"Iki"}' | jq -r .error)" user_exists "ayni e-posta"
ok "$(w e POST "$ET" /api/admin/users '{"email":"bozuk","name":"x"}' | jq -r .error)" invalid_email "bozuk e-posta"
YENI=$(DB "select id from users where email='yeni@x.org'")
w e PATCH "$ET" "/api/admin/users/$YENI" "$(U active false)" >/dev/null
ok "$(DB "select detail from security_events where event_type='deactivation' and email='yeni@x.org'")" kapatildi "kapatma denetim izi"

t admin_lockout
ok "$(w w PATCH "$WT" "/api/admin/users/$SELIN" "$(U admin false)" | jq -r .error)" self_admin "kendi adminligini kapatamaz"
ok "$(w w PATCH "$WT" "/api/admin/users/$SELIN" "$(U active false)" | jq -r .error)" last_admin "son admin kapatilamaz"
w w PATCH "$WT" "/api/admin/users/$DENIZ" "$(U admin true)" >/dev/null
ok "$(wc_ n PATCH "$NT" "/api/admin/users/$SELIN" "$(U admin false)")" 200 "ikinci admin varken dusurulur"
w n PATCH "$NT" "/api/admin/users/$SELIN" "$(U admin true)" >/dev/null
w w PATCH "$WT" "/api/admin/users/$DENIZ" "$(U admin false)" >/dev/null
ok "$(DB "select count(*) from security_events where event_type in ('admin_granted','admin_revoked')")" 4 "her degisim denetimde"

t admin_roles
R=$(w w POST "$WT" /api/admin/roles '{"name":"Yapici","color":"#e5484d","scopes":["edit_deadline","edit_nodes"],"node_ids":["'"$MALZEME"'"]}')
ROL=$(jq -r '.roles[]|select(.name=="Yapici").id' <<<"$R")
ok "$(jq -r '.roles[]|select(.name=="Yapici").color' <<<"$R")" '#e5484d' "rol rengi"
ok "$(jq -r '.roles[]|select(.name=="Yapici").node_ids[0]' <<<"$R")" "$MALZEME" "rol dali"
ok "$(w w POST "$WT" /api/admin/roles '{"name":"Yapici","scopes":[]}' | jq -r .error)" role_exists "ayni ad"
ok "$(w w POST "$WT" /api/admin/roles '{"name":"Z","scopes":["yok"]}' | jq -r .error)" invalid_scope "gecersiz kapsam"
ok "$(w w POST "$WT" /api/admin/roles '{"name":"Renk","color":"red","scopes":[]}' | jq -r .error)" invalid_color "gecersiz rol rengi"
ok "$(w w POST "$WT" /api/admin/roles '{"name":"Dali","node_ids":["00000000-0000-0000-0000-000000000000"]}' | jq -r .error)" invalid_parent "gecersiz rol dali"
# A1: rolun BUTUN scope ve dal izinleri atayanda olmali; manage_users iceren rol hic.
ok "$(w e PATCH "$ET" "/api/admin/users/$DENIZ" "$(U grant_role "\"$ROL\"")" | jq -r .error)" grant_not_held "rolun scope'u atayanda yok"
w w PATCH "$WT" "/api/admin/users/$EFE" "$(U grant_scope '"edit_deadline"')" >/dev/null
ok "$(wc_ e PATCH "$ET" "/api/admin/users/$DENIZ" "$(U grant_role "\"$ROL\"")")" 200 "manage_users kendinde olani ATAYABILIR"
ok "$(g n /api/nodes | jq -r ".nodes[]|select(.id==\"$TEDARIK\").can_edit")" true "rol dali duzenleme verir"
ok "$(g n /api/meta | jq -r ".users[]|select(.id==\"$DENIZ\").roles[]|select(.id==\"$ROL\").color")" '#e5484d' "meta rol rengi"
ROL2=$(w w POST "$WT" /api/admin/roles '{"name":"Operasyon","color":"#5b8cff","scopes":["edit_nodes"],"node_ids":["'"$MALZEME"'"]}' | jq -r '.roles[]|select(.name=="Operasyon").id')
ok "$(wc_ e PATCH "$ET" "/api/admin/users/$DENIZ" "$(U grant_role \"$ROL2\")")" 200 "ikinci rol de atanabilir"
ok "$(g w /api/admin | jq -r ".people[]|select(.id==\"$DENIZ\").role_ids|length")" 2 "birden fazla rol"
ok "$(g w /api/admin | jq -c ".people[]|select(.id==\"$DENIZ\").scopes[]|select(.name==\"edit_nodes\")|[.direct,(.via_roles|length)]")" '[true,2]' "rol scope tek satir"
ROLWIDE=$(w w POST "$WT" /api/admin/roles '{"name":"Genis dal","scopes":["edit_nodes"],"node_ids":["'"$URETIM"'"]}' | jq -r '.roles[]|select(.name=="Genis dal").id')
ok "$(w e PATCH "$ET" "/api/admin/users/$ZEYNEP" "$(U grant_role \"$ROLWIDE\")" | jq -r .error)" grant_not_held "sahip olmadigi rol dali"
ROLMU=$(w w POST "$WT" /api/admin/roles '{"name":"Kisi yonetimi","scopes":["manage_users"]}' | jq -r '.roles[]|select(.name=="Kisi yonetimi").id')
ok "$(w e PATCH "$ET" "/api/admin/users/$ZEYNEP" "$(U grant_role "\"$ROLMU\"")" | jq -r .error)" grant_manage_users "manage_users iceren rol verilemez"
ok "$(wc_ w PATCH "$WT" "/api/admin/users/$ZEYNEP" "$(U grant_role "\"$ROLMU\"")")" 200 "admin verir"
ok "$(w e PATCH "$ET" "/api/admin/users/$ZEYNEP" "$(U revoke_role "\"$ROLMU\"")" | jq -r .error)" grant_manage_users "manage_users rolunu geri de alamaz"
w w DELETE "$WT" "/api/admin/roles/$ROLMU" '' >/dev/null
w w PATCH "$WT" "/api/admin/users/$DENIZ" "$(U grant_scope '"create_tags"')" >/dev/null
w w PATCH "$WT" "/api/admin/roles/$ROL" '{"scopes":["edit_deadline","create_tags"]}' >/dev/null
ok "$(g w /api/admin | jq -c ".people[]|select(.id==\"$DENIZ\").scopes[]|select(.name==\"create_tags\")|[.direct,(.via_roles|length)]")" "[true,1]" "kaynak: dogrudan + rol"
ok "$(g n /api/meta | jq -r '.me.scopes|index("edit_deadline")!=null')" true "rol duzenlemesi aninda yansir"
w w DELETE "$WT" "/api/admin/roles/$ROL" '' >/dev/null
ok "$(g n /api/meta | jq -c '[.me.scopes|index("edit_deadline"), (index("create_tags")!=null)]')" "[null,true]" "rol gitti, dogrudan verilen kaldi"
w w DELETE "$WT" "/api/admin/roles/$ROL2" '' >/dev/null
ok "$(g n /api/nodes | jq -r ".nodes[]|select(.id==\"$TEDARIK\").can_edit")" false "son rol silinince dal izni kalkar"

t admin_branch_scope
# Python'da dal izninin arayuzu yoktu; edit_nodes dalsiz ise yaramaz.
w w PATCH "$WT" "/api/admin/users/$DENIZ" "$(U grant_node "\"$MALZEME\"")" >/dev/null
ok "$(g n /api/nodes | jq -r ".nodes[]|select(.id==\"$TEDARIK\").can_edit")" true "verilen dalda duzenler"
w w PATCH "$WT" "/api/admin/users/$DENIZ" "$(U revoke_node "\"$MALZEME\"")" >/dev/null
ok "$(g n /api/nodes | jq -r ".nodes[]|select(.id==\"$TEDARIK\").can_edit")" false "geri alinca duzenleyemez"

# --- takim uyeligi (R4-F09) ---------------------------------------------------
t team_members
TM=$(DB "select team_id from team_members where user_id='$SELIN' and role='lead'")
TMC=$(DB "select chat_id from teams where id='$TM'")
M(){ printf '{"user_id":"%s","role":"%s"}' "$1" "$2"; }
ok "$(wc_ n POST "$NT" "/api/teams/$TM/members" "$(M "$DENIZ" member)")" 403 "manage_teams yoksa 403"
ok "$(w w POST "$WT" "/api/teams/$TM/members" "$(M "$DENIZ" member)" | jq -r ".members[]|select(.user_id==\"$DENIZ\").role")" member "admin ekler"
w w POST "$WT" "/api/teams/$TM/members" "$(M "$DENIZ" mentor)" >/dev/null
w w POST "$WT" "/api/teams/$TM/members" "$(M "$DENIZ" mentor)" >/dev/null   # ayni rol: olgu yok
ok "$(w w DELETE "$WT" "/api/teams/$TM/members/$DENIZ" '' | jq -r "[.members[]|select(.user_id==\"$DENIZ\")]|length")" 0 "cikar"
ok "$(wc_ w DELETE "$WT" "/api/teams/$TM/members/$DENIZ" '')" 404 "uye degilse 404"
ok "$(DB "select string_agg(verb, ',' order by created_at) from activity where chat_id='$TMC' and verb like 'member_%'")" "member_added,member_role,member_removed" "duvara olgu, ayni rol yazilmaz"
ok "$(DB "select detail from activity where chat_id='$TMC' and verb='member_role'")" '{"from":"member","to":"mentor"}' "rol degisimi once/sonra"

# --- takim ve pillar yazmalari (spec/22) ---------------------------------------
t teams_crud
ok "$(w w POST "$WT" /api/teams '{"name":"Ekip","description":null,"color":null}' | jq -r .error)" name_too_short "kisa takim adi"
DB "insert into user_scopes (user_id,scope) values ('$DENIZ','manage_teams')" >/dev/null
ok "$(w n POST "$NT" /api/teams '{"name":"Uzun Takim","description":"kisa","color":null}' | jq -r .error)" description_too_short "kisa aciklama kapsam olmadan"
DB "insert into user_scopes (user_id,scope) values ('$DENIZ','bypass_text_quality')" >/dev/null
R=$(w n POST "$NT" /api/teams '{"name":"Kisa Aciklama","description":"x","color":null}')
SHORT_TEAM=$(jq -r .id <<<"$R")
ok "$([ "$SHORT_TEAM" != null ] && echo V || echo Y)" V "kisa aciklama kapsamla"
ok "$(wc_ n DELETE "$NT" "/api/teams/$SHORT_TEAM" '')" 204 "kapsam testi temizle"
DB "delete from user_scopes where user_id='$DENIZ' and scope in ('manage_teams','bypass_text_quality')" >/dev/null
R=$(w w POST "$WT" /api/teams '{"name":"Bakım Takımı","description":"Makine bakımını planlar ve ekipman arızalarını düzenli olarak izler.","color":"#0f766e"}')
TID=$(jq -r .id <<<"$R")
ok "$(jq -c 'keys' <<<"$R")" '["id"]' "201 { id }"
ok "$(wc_ w POST "$WT" /api/teams '{"name":"Bakım2","description":null,"color":null}')" 201 "201"
TID2=$(DB "select id from teams where name='Bakım2'")
ok "$(DB "select count(*) from chats where id=(select chat_id from teams where id='$TID')")" 1 "sohbetiyle birlikte"
ok "$(DB "select count(*) from activity where verb='team_created' and chat_id=(select chat_id from teams where id='$TID')")" 1 "team_created duvara"
ok "$(w w POST "$WT" /api/teams '{"name":"Bakım Takımı","description":null,"color":null}' | jq -r .error)" name_taken "ayni ad"
ok "$(wc_ w POST "$WT" /api/teams '{"name":"Bakım Takımı","description":null,"color":null}')" 409 "409"
ok "$(w w POST "$WT" /api/teams '{"name":"  ","description":null,"color":null}' | jq -r .error)" invalid_name "bos ad"
ok "$(wc_ n POST "$NT" /api/teams '{"name":"Yetkisiz","description":null,"color":null}')" 403 "manage_teams yoksa 403"
ok "$(DB "select count(*) from teams where name='Yetkisiz'")" 0 "403 yazmaz"

t teams_patch
ok "$(wc_ w PATCH "$WT" "/api/teams/$TID" '{"name":"Bakım Ekibi"}')" 204 "ad"
ok "$(DB "select name||'|'||description from teams where id='$TID'")" "Bakım Ekibi|Makine bakımını planlar ve ekipman arızalarını düzenli olarak izler." "verilmeyen alan degismez"
w w PATCH "$WT" "/api/teams/$TID" '{"description":null,"color":"#111111"}' >/dev/null
ok "$(DB "select coalesce(description,'NULL')||'|'||color from teams where id='$TID'")" "NULL|#111111" "null siler"
ok "$(w w PATCH "$WT" "/api/teams/$TID" '{"name":"Maliye"}' | jq -r .error)" name_taken "ad cakismasi"
ok "$(DB "select detail from activity where verb='team_renamed' and chat_id=(select chat_id from teams where id='$TID')")" '{"from":"Bakım Takımı","to":"Bakım Ekibi"}' "team_renamed olgusu"
ok "$(wc_ w PATCH "$WT" "/api/teams/00000000-0000-0000-0000-000000000000" '{"name":"x"}')" 404 "olmayan takim"
ok "$(wc_ n PATCH "$NT" "/api/teams/$TID" '{"name":"x"}')" 403 "yetkisiz"

t team_node_links
ok "$(wc_ w PUT "$WT" "/api/teams/$TID/nodes/$MEKAN" '')" 204 "bagla"
ok "$(wc_ w PUT "$WT" "/api/teams/$TID/nodes/$MEKAN" '')" 204 "idempotent"
ok "$(DB "select count(*) from team_nodes where team_id='$TID' and node_id='$MEKAN'")" 1 "tek satir"
ok "$(DB "select string_agg(verb||':'||target_label, ',') from activity where verb like 'team_node_%' and chat_id=(select chat_id from teams where id='$TID')")" "team_node_linked:Mekan & Lojistik" "tekrar baglama iz birakmaz"
ok "$(g w /api/meta | jq -c ".teams[]|select(.id==\"$TID\").node_ids")" "[\"$MEKAN\"]" "meta.node_ids"
ok "$(w w PUT "$WT" "/api/teams/$TID/nodes/00000000-0000-0000-0000-000000000000" '' | jq -r .error)" invalid_node "olmayan dugum"
DB "update nodes set is_active=false where id='$ULASIM'" >/dev/null
ok "$(w w PUT "$WT" "/api/teams/$TID/nodes/$ULASIM" '' | jq -r .error)" invalid_node "pasif dugum"
DB "update nodes set is_active=true where id='$ULASIM'" >/dev/null
ok "$(wc_ w PUT "$WT" "/api/teams/00000000-0000-0000-0000-000000000000/nodes/$MEKAN" '')" 404 "olmayan takim"
ok "$(wc_ n PUT "$NT" "/api/teams/$TID/nodes/$ULASIM" '')" 403 "yetkisiz"
ok "$(g w /api/nodes | jq -r ".nodes[]|select(.id==\"$MEKAN\").delete_counts.teams")" 1 "delete_counts.teams"
ok "$(wc_ w DELETE "$WT" "/api/teams/$TID/nodes/$MEKAN" '')" 204 "kopar"
ok "$(wc_ w DELETE "$WT" "/api/teams/$TID/nodes/$MEKAN" '')" 204 "yoksa da 204"
ok "$(DB "select string_agg(verb, ',' order by created_at) from activity where verb like 'team_node_%' and chat_id=(select chat_id from teams where id='$TID')")" "team_node_linked,team_node_unlinked" "kopma bir kez yazildi"

t teams_delete
TREC=$(w w POST "$WT" /api/records "{\"kind\":\"task\",\"title\":\"Takim silme\",\"description\":\"Takim silme davranisini dogrulamak icin olusturulan kayit aciklamasi.\",\"unit_id\":\"$UNIT\",\"owner_id\":null,\"team_id\":\"$TID2\"}" | jq -r .id)
TCHAT=$(DB "select chat_id from teams where id='$TID2'")
ok "$(wc_ n DELETE "$NT" "/api/teams/$TID2" '')" 403 "yetkisiz"
ok "$(wc_ w DELETE "$WT" "/api/teams/$TID2" '')" 204 "sil"
ok "$(DB "select count(*) from teams where id='$TID2'")" 0 "gitti"
ok "$(DB "select count(*) from chats where id='$TCHAT'")" 0 "sohbet tetikleyiciyle gitti"
ok "$(DB "select coalesce(team_id::text,'NULL') from records where id='$TREC'")" NULL "records.team_id NULL"
ok "$(wc_ w DELETE "$WT" "/api/teams/$TID2" '')" 404 "ikinci silme 404"

t pillars_crud
ok "$(w w POST "$WT" /api/pillars '{"name":"abc","description":null,"color":null}' | jq -r .error)" name_too_short "kisa pillar adi"
DB "insert into user_scopes (user_id,scope) values ('$DENIZ','manage_teams')" >/dev/null
ok "$(w n POST "$NT" /api/pillars '{"name":"Valid Pillar","description":"kisa","color":null}' | jq -r .error)" description_too_short "kisa pillar aciklamasi"
DB "delete from user_scopes where user_id='$DENIZ' and scope='manage_teams'" >/dev/null
R=$(w w POST "$WT" /api/pillars '{"name":"Çevre","description":"Çevre çalışmaları ve sürdürülebilirlik hedeflerini kulüp genelinde koordine eder.","color":"#0f766e"}')
PID=$(jq -r .id <<<"$R"); PTID=$(jq -r .team_id <<<"$R")
ok "$(jq -c 'keys' <<<"$R")" '["id","team_id"]' "201 { id, team_id }"
ok "$(DB "select team_id from pillars where id='$PID'")" "$PTID" "ozel takim bagli"
ok "$(DB "select name||'|'||description||'|'||color from teams where id='$PTID'")" "Çevre|Çevre çalışmaları ve sürdürülebilirlik hedeflerini kulüp genelinde koordine eder.|#0f766e" "takim pillar'dan turedi"
ok "$(DB "select count(*) from chats where id=(select chat_id from teams where id='$PTID')")" 1 "sohbet var"
ok "$(DB "select sort_order from pillars where id='$PID'")" 2 "sona eklenir"
ok "$(w w POST "$WT" /api/pillars '{"name":"Çevre","description":null,"color":null}' | jq -r .error)" name_taken "pillar adi"
ok "$(wc_ w POST "$WT" /api/pillars '{"name":"Maliye","description":null,"color":null}')" 409 "takim adiyla cakisma"
ok "$(DB "select count(*) from pillars")" 3 "basarisiz POST pillar birakmaz"
ok "$(DB "select count(*) from teams")" 7 "...takim da (islem geri alindi)"
ok "$(w w POST "$WT" /api/pillars '{"name":"","description":null,"color":null}' | jq -r .error)" invalid_name "bos ad"
ok "$(wc_ n POST "$NT" /api/pillars '{"name":"Yetkisiz","description":null,"color":null}')" 403 "manage_teams yoksa 403"
R=$(g w /api/meta)
ok "$(jq -r ".teams[]|select(.id==\"$PTID\").pillar_id" <<<"$R")" "$PID" "meta: takim.pillar_id"
ok "$(jq -c '[.pillars[].name]' <<<"$R")" '["Güvenlik","Kalite","Çevre"]' "meta.pillars sirasi"

t pillars_patch
ok "$(wc_ w PATCH "$WT" "/api/pillars/$PID" '{"name":"Çevre ve İSG","description":null,"is_active":false,"sort_order":-1}')" 204 "204"
ok "$(DB "select name||'|'||coalesce(description,'NULL')||'|'||is_active||'|'||sort_order from pillars where id='$PID'")" "Çevre ve İSG|NULL|false|-1" "pillar alanlari"
ok "$(DB "select name||'|'||coalesce(description,'NULL') from teams where id='$PTID'")" "Çevre ve İSG|NULL" "ozel takima da yazildi"
ok "$(g w /api/meta | jq -c '[.pillars[]|[.name,.is_active]]')" '[["Çevre ve İSG",false],["Güvenlik",true],["Kalite",true]]' "pasifler de gelir, sort_order'a gore"
ok "$(DB "select detail from activity where verb='team_renamed' and chat_id=(select chat_id from teams where id='$PTID')")" '{"from":"Çevre","to":"Çevre ve İSG"}' "team_renamed duvara"
ok "$(w w PATCH "$WT" "/api/pillars/$PID" '{"name":"Kalite"}' | jq -r .error)" name_taken "ad cakismasi"
ok "$(DB "select name from teams where id='$PTID'")" "Çevre ve İSG" "cakisma takimi bozmaz"
ok "$(w w PATCH "$WT" "/api/teams/$PTID" '{"name":"Baska"}' | jq -r .error)" team_is_pillar "ozel takimin adi takimdan degismez"
ok "$(wc_ w PATCH "$WT" "/api/teams/$PTID" '{"name":"Baska"}')" 409 "409"
ok "$(w w DELETE "$WT" "/api/teams/$PTID" '' | jq -r .error)" team_is_pillar "ozel takim silinmez"
ok "$(wc_ w PATCH "$WT" "/api/pillars/00000000-0000-0000-0000-000000000000" '{"name":"x"}')" 404 "olmayan pillar"
ok "$(wc_ n PATCH "$NT" "/api/pillars/$PID" '{"name":"x"}')" 403 "yetkisiz"

t records_pillar
ok "$(w w POST "$WT" /api/records "{\"kind\":\"task\",\"title\":\"Pasif pillar\",\"description\":\"Bu kayit pasif pillar secimini reddettigini dogrular.\",\"unit_id\":\"$UNIT\",\"owner_id\":null,\"pillar_id\":\"$PID\"}" | jq -r .error)" invalid_pillar "pasif pillar"
ok "$(w w POST "$WT" /api/records "{\"kind\":\"task\",\"title\":\"Yok pillar\",\"description\":\"Bu kayit dugum kimliginin pillar yerine gecmedigini sinar.\",\"unit_id\":\"$UNIT\",\"owner_id\":null,\"pillar_id\":\"$UNIT\"}" | jq -r .error)" invalid_pillar "dugum kimligi pillar degil"
w w PATCH "$WT" "/api/pillars/$PID" '{"is_active":true}' >/dev/null
PREC=$(w w POST "$WT" /api/records "{\"kind\":\"task\",\"title\":\"Pillar kaydi\",\"description\":\"Aktif pillar kaydinin liste ve PATCH filtrelerini dogrulamak icin kullanilir.\",\"unit_id\":\"$UNIT\",\"owner_id\":null,\"pillar_id\":\"$PID\"}" | jq -r .id)
ok "$(DB "select pillar_id from records where id='$PREC'")" "$PID" "aktif pillar"
KALITE=$(DB "select id from pillars where name='Kalite'")
# Kalite'nin iki tohum kaydindan biri (Kapak Ünitesi) node_hard_delete'te gitti.
ok "$(g w "/api/records?pillar=$KALITE" | jq length)" 1 "?pillar= pillars tablosuna bakar"
ok "$(g w "/api/records?pillar=$PID" | jq -r '.[0].title')" "Pillar kaydi" "yeni pillar suzgeci"
ok "$(w w PATCH "$WT" "/api/records/$PREC" "{\"field\":\"pillar_id\",\"value\":\"$UNIT\"}" | jq -r .error)" invalid_pillar "PATCH da pillars'a bakar"
ok "$(w w PATCH "$WT" "/api/records/$PREC" "{\"field\":\"pillar_id\",\"value\":\"$KALITE\"}" | jq -r .record.pillar_id)" "$KALITE" "PATCH pillar"
w w PATCH "$WT" "/api/records/$PREC" "{\"field\":\"pillar_id\",\"value\":\"$PID\"}" >/dev/null

t pillars_delete
DB "insert into user_scopes (user_id,scope) values ('$EFE','manage_teams')" >/dev/null
ok "$(wc_ e DELETE "$ET" "/api/pillars/$PID" '')" 403 "manage_teams yetmez, yalniz admin"
ok "$(wc_ e PATCH "$ET" "/api/pillars/$PID" '{"sort_order":9}')" 204 "manage_teams yazar"
DB "delete from user_scopes where user_id='$EFE' and scope='manage_teams'" >/dev/null
PCHAT=$(DB "select chat_id from teams where id='$PTID'")
ok "$(wc_ w DELETE "$WT" "/api/pillars/$PID" '')" 204 "admin siler"
ok "$(DB "select count(*) from pillars where id='$PID'")" 0 "pillar gitti"
ok "$(DB "select count(*) from teams where id='$PTID'")" 0 "ozel takim gitti"
ok "$(DB "select count(*) from chats where id='$PCHAT'")" 0 "sohbet gitti"
ok "$(DB "select coalesce(pillar_id::text,'NULL') from records where id='$PREC'")" NULL "records.pillar_id NULL"
ok "$(wc_ w DELETE "$WT" "/api/pillars/$PID" '')" 404 "ikinci silme 404"

# --- anma (R4-F03) -----------------------------------------------------------
t mention_invites
ok "$(g n "/api/records/$VEKALET" | jq -r .access.can_edit)" false "anilmadan once duzenleyemez"
w w POST "$WT" "/api/chats/$VCHAT/messages" '{"body":"@Deniz bakar misin? @all","reply_to_id":null}' >/dev/null
ok "$(DB "select count(*) from record_participants where record_id='$VEKALET' and user_id='$DENIZ'")" 1 "@kisi karta katilimci olur"
ok "$(g n "/api/records/$VEKALET" | jq -r .access.can_edit)" true "katilimci duzenler (mail forward)"
w w POST "$WT" "/api/teams/$TM/members" "$(M "$DENIZ" member)" >/dev/null
TMSG=$(DB "select count(*) from record_participants")
w w POST "$WT" "/api/chats/$TMC/messages" '{"body":"@Efe duvarda","reply_to_id":null}' >/dev/null
ok "$(DB "select count(*) from record_participants")" "$TMSG" "takim duvarinda davet yok"

# --- ekler (R3-F08..F13) -------------------------------------------------------
# Deniz VEKALET'e anmayla katilimci oldu (yukarida): o sohbete yazabilir.
t attachments
base64 -d <<<'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==' >"$J/px.png"
up(){ curl -s -b "$J/$1" -X POST -H "X-CSRF-Token: $2" --data-binary "@$3" "$B/api/attachments?name=${4:-a.png}"; }
A1=$(up n "$NT" "$J/px.png" "../../etc/foto.png" | jq -r .id)
ok "$(DB "select mime||' '||original_name from attachments where id='$A1'")" "image/png foto.png" "tur baytlardan, ad yolsuz"
printf 'photo.jpg ama PDF' >"$J/bad.jpg"
ok "$(up n "$NT" "$J/bad.jpg" | jq -r .error)" bad_file_type "uzantiya guvenilmez"
head -c 11000000 /dev/zero >"$J/big"
ok "$(up n "$NT" "$J/big" | jq -r .error)" file_too_big "10 MB siniri"
ok "$(curl -s -o /dev/null -w '%{http_code} %{content_type}' -b "$J/n" "$B/api/attachments/$A1/thumb")" "200 image/jpeg" "kucuk resim"
ok "$(w w POST "$WT" "/api/chats/$VCHAT/messages" "{\"body\":\"\",\"attachment_ids\":[\"$A1\"]}" | jq -r .error)" invalid_attachment "baskasinin eki asilamaz"
MID=$(w n POST "$NT" "/api/chats/$VCHAT/messages" "{\"body\":\"\",\"attachment_ids\":[\"$A1\"]}" | jq -r .id)
ok "$(g n "/api/chats/$VCHAT/feed" | jq -r ".attachments[\"$MID\"][0].id")" "$A1" "akista mesajin eki"
ok "$(w w POST "$WT" "/api/chats/$VCHAT/messages" "{\"body\":\"x\",\"attachment_ids\":[\"$A1\"]}" | jq -r .error)" invalid_attachment "ek iki kez baglanmaz"
ok "$(w n POST "$NT" "/api/chats/$BCHAT/messages" "{\"body\":\"\",\"attachment_ids\":[\"$A1\"]}" | jq -r .error)" invalid_attachment "kamera eki baska hedefte tekrar kullanilmaz"
A2=$(up n "$NT" "$J/px.png" | jq -r .id)
M2=$(w n POST "$NT" "/api/chats/$BCHAT/messages" "{\"body\":\"\",\"attachment_ids\":[\"$A2\"]}" | jq -r .id)
ok "$(g n "/api/chats/$BCHAT/feed" | jq -r ".attachments[\"$M2\"][0].id")" "$A2" "ayni fotograf hedefe bagimsiz yuklenir"

# Belge ve metin (spec/83): aile baytlardan, sinir amactan, sunum indirme.
t document_attachments
upp(){ curl -s -b "$J/$1" -X POST -H "X-CSRF-Token: $2" --data-binary "@$3" "$B/api/attachments?name=$4&purpose=$5"; }
hdr(){ curl -s -o /dev/null -D - -b "$J/n" "$B/api/attachments/$1" | tr -d '\r' | grep -i "^$2:" | cut -d' ' -f2-; }
printf '%%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%%%EOF\n' >"$J/f.pdf"
D1=$(upp n "$NT" "$J/f.pdf" "fatura.pdf" chat)
ok "$(jq -r '.kind+" "+.mime' <<<"$D1")" "document application/pdf" "PDF belge olarak"
D1=$(jq -r .id <<<"$D1")
ok "$(hdr "$D1" content-disposition | cut -d';' -f1)" attachment "belge indirilir"
ok "$(hdr "$D1" x-content-type-options)" nosniff "nosniff"
ok "$(hdr "$D1" content-security-policy)" sandbox "sandbox"
ok "$(code -b "$J/n" "$B/api/attachments/$D1/thumb")" 404 "belgenin kucuk resmi yok"
printf '# Gündem\n- bütçe\n' >"$J/n.md"
T1=$(upp n "$NT" "$J/n.md" "toplantı.md" chat | jq -r .id)
ok "$(hdr "$T1" content-type)" "text/plain; charset=utf-8" "metin hep duz metin"
ok "$(hdr "$T1" content-disposition | grep -c "filename\*=UTF-8''toplant%C4%B1.md")" 1 "Turkce ad RFC 5987"
ok "$(upp n "$NT" "$J/f.pdf" "f.pdf" avatar | jq -r .error)" bad_file_type "profil fotografi yalniz gorsel"
head -c 6000000 /dev/zero | tr '\0' a >"$J/six.txt"
ok "$(upp n "$NT" "$J/six.txt" "six.txt" avatar | jq -r .error)" file_too_big "profil siniri 5 MB"
ok "$(upp n "$NT" "$J/six.txt" "six.txt" chat | jq -r .kind)" text "sohbet siniri 10 MB"
ok "$(upp n "$NT" "$J/f.pdf" "f.pdf" nope | jq -r .error)" invalid_purpose "bilinmeyen amac"
ok "$(w n PATCH "$NT" /api/me/profile "{\"avatar_id\":\"$D1\"}" | jq -r .error)" invalid_avatar "belge profil fotografi olmaz"
M3=$(w n POST "$NT" "/api/chats/$BCHAT/messages" "{\"body\":\"belge\",\"attachment_ids\":[\"$D1\",\"$T1\"]}" | jq -r .id)
ok "$(g n "/api/chats/$BCHAT/feed" | jq -r "[.attachments[\"$M3\"][].kind]|sort|join(\",\")")" "document,text" "mesaja belge ve metin"
I1=$(upp n "$NT" "$J/f.pdf" "f.pdf" invoice | jq -r .id)
ok "$(w n POST "$NT" "/api/chats/$BCHAT/messages" "{\"body\":\"\",\"attachment_ids\":[\"$I1\"]}" | jq -r .error)" invalid_attachment "fatura eki sohbete takilmaz"
ok "$(g n /api/meta | jq -r '.upload_limits.avatar.max_bytes')" 5242880 "meta sinirlari"

# Hesap numaralarim (spec/82 §4): yalniz sahibi, mod-97, yumusak silme.
t bank_accounts
IB1=TR690001000000000000000000; IB2=TR400006200000000000000001
ok "$(g n /api/meta | jq -r '.me.has_bank_account')" false "hesap yok"
ok "$(w n POST "$NT" /api/me/bank-accounts '{"label":"Ziraat","holder_name":"Deniz","iban":"TR690001000000000000000001"}' | jq -r .error)" invalid_iban "saglama tutmaz"
ok "$(w n POST "$NT" /api/me/bank-accounts "{\"label\":\"Ziraat\",\"holder_name\":\"Deniz\",\"iban\":\"tr69 0001 0000 0000 0000 0000 00\"}" | jq -r '.[0].iban+" "+(.[0].is_default|tostring)')" "$IB1 true" "ilk hesap varsayilan, normalize"
L2=$(w n POST "$NT" /api/me/bank-accounts "{\"label\":\"Garanti\",\"holder_name\":\"Deniz\",\"iban\":\"$IB2\"}")
ok "$(jq -r '[.[]|.is_default|tostring]|join(",")' <<<"$L2")" "true,false" "ikinci varsayilan degil"
BA1=$(jq -r '.[0].id' <<<"$L2"); BA2=$(jq -r '.[1].id' <<<"$L2")
ok "$(g w /api/me/bank-accounts | jq -r 'length')" 0 "baskasinin hesabi listede yok"
ok "$(wc_ w PATCH "$WT" "/api/me/bank-accounts/$BA2" '{"is_default":true}')" 404 "baskasinin hesabi yazilamaz"
ok "$(w n PATCH "$NT" "/api/me/bank-accounts/$BA2" '{"is_default":true}' | jq -r '.[0].id')" "$BA2" "varsayilan degisir"
ok "$(w n DELETE "$NT" "/api/me/bank-accounts/$BA2" '' | jq -r '.[0].id+" "+(.[0].is_default|tostring)')" "$BA1 true" "varsayilan silinince kalan varsayilan"
ok "$(DB "select coalesce(iban,'-')||' '||iban_last4 from bank_accounts where id='$BA2'")" "- 0001" "silinen: IBAN gider, son 4 kalir"
ok "$(g n /api/meta | jq -r '.me.has_bank_account')" true "meta hesap var"
ok "$(g n /api/me/export | jq -r '.bank_accounts|length')" 1 "disa aktarimda kendi hesaplari"

t attachment_tags
ok "$(wc_ n POST "$NT" "/api/attachments/$A1/tags" '{"name":"İstanbul"}')" 403 "tag_media yoksa 403"
w w POST "$WT" "/api/attachments/$A1/tags" '{"name":"İstanbul"}' >/dev/null
ok "$(w w POST "$WT" "/api/attachments/$A1/tags" '{"name":"istanbul"}' | jq -r '.tags|length')" 1 "slug tekil: ayni etiket"
TAG=$(DB "select id from tags where slug='istanbul'")
ok "$(w w DELETE "$WT" "/api/attachments/$A1/tags/$TAG" '' | jq -r '.tags|length')" 0 "etiket cikar"

t attachment_delete
ok "$(wc_ e DELETE "$ET" "/api/attachments/$A1" '')" 403 "yukleyen degilse silemez"
ok "$(wc_ n DELETE "$NT" "/api/attachments/$A1" '')" 204 "yukleyen siler"
ok "$(code -b "$J/n" "$B/api/attachments/$A1")" 404 "dosya gitti"
ok "$(g n "/api/chats/$VCHAT/feed" | jq -r ".attachments[\"$MID\"][0].deleted")" true "mesaj kalir, mezar tasi"

# --- kart bloklari (R4-F01, F02, F12) -------------------------------------------
# Iletisim dalinda kayit: Efe (Malzeme) ve Deniz (Uretim) duzenleyemez.
t cards
KR=$(w w POST "$WT" /api/records "{\"kind\":\"task\",\"title\":\"Kart denemesi\",\"description\":\"Toplanti ve katilim bilgilerini gosteren kartlari burada test edecegiz.\",\"unit_id\":\"$ILETISIM\",\"owner_id\":null,\"card_types\":[\"meeting\",\"pool\",\"media\"]}" | jq -r .id)
ok "$(g n "/api/records/$KR" | jq -r '[.access.can_edit, (.cards|map(.card_type)|join(","))]|join(" ")')" "false meeting,pool,media" "acilista kart secici"
KM=$(g w "/api/records/$KR" | jq -r '.cards[]|select(.card_type=="meeting").id')
KP=$(g w "/api/records/$KR" | jq -r '.cards[]|select(.card_type=="pool").id')
KMD=$(g w "/api/records/$KR" | jq -r '.cards[]|select(.card_type=="media").id')
ok "$(w w PATCH "$WT" "/api/cards/$KM" '{"title":"Planlama","data":{"when":"2026-10-01T18:30","link":"https://meet.x/a","evil":"x"}}' | jq -c ".cards[]|select(.id==\"$KM\").data")" '{"link":"https://meet.x/a","title":"Planlama","when":"2026-10-01T18:30"}' "beyaz liste"
ok "$(w w PATCH "$WT" "/api/cards/$KM" '{"data":{"link":"javascript:alert(1)"}}' | jq -r .error)" invalid_link "yalniz http(s) baglanti"
ok "$(w w POST "$WT" "/api/records/$KR/cards" '{"card_type":"survey"}' | jq -r .error)" invalid_card_type "bilinmeyen tur eklenemez"
ok "$(wc_ n POST "$NT" "/api/records/$KR/cards" '{"card_type":"pool"}')" 403 "duzenleyemeyen kart ekleyemez"

t card_signups
ok "$(w n PUT "$NT" "/api/cards/$KP/signup" '{"answer":"yes"}' | jq -r ".cards[]|select(.id==\"$KP\").signups[0].user_id")" "$DENIZ" "katilim duzenleme istemez"
ok "$(w n PUT "$NT" "/api/cards/$KP/signup" '{"answer":"maybe"}' | jq -r .error)" invalid_answer "havuzda belki yok"
w e PUT "$ET" "/api/cards/$KM/signup" '{"answer":"maybe","note":"gec kalirim"}' >/dev/null
ok "$(w w PATCH "$WT" "/api/cards/$KM" '{"title":"Planlama 2"}' | jq -r ".cards[]|select(.id==\"$KM\").signups[0].note")" "gec kalirim" "duzenleme katilimi silmez"
ok "$(w n PUT "$NT" "/api/cards/$KP/signup" '{"answer":null}' | jq -r ".cards[]|select(.id==\"$KP\").signups|length")" 0 "geri cekil"

t card_media
KA=$(up w "$WT" "$J/px.png" | jq -r .id)
ok "$(w w POST "$WT" "/api/cards/$KMD/attachments" "{\"attachment_ids\":[\"$KA\"]}" | jq -r ".cards[]|select(.id==\"$KMD\").attachments[0].id")" "$KA" "medya kartina gorsel"
ok "$(w w POST "$WT" "/api/cards/$KM/attachments" "{\"attachment_ids\":[\"$KA\"]}" | jq -r .error)" invalid_card_type "yalniz medya kartina"
ok "$(w w DELETE "$WT" "/api/cards/$KMD" '' | jq -r '.cards|length')" 2 "kart silinir"
ok "$(DB "select count(*) from card_attachments where attachment_id='$KA'")" 0 "ek bagsiz kalir (supurmeye)"

# --- yetki kararlari (spec/75 §6, §7; 2026-10-03) -------------------------------
CAN=$(DB "select id from users where name='Can'")
curl -s -c "$J/c2" -o /dev/null "$B/api/auth/dev-login?user_id=$CAN"
CT=$(curl -s -b "$J/c2" "$B/api/me" | jq -r .csrf)
OWN(){ printf '{"field":"owner_id","value":%s}' "$1"; }

t record_owner_change
# A2: sorumluyu mevcut sorumlu, admin ya da birimin dal editoru degistirir.
# Deniz katilimci (can_edit) ama Tedarikci Secimi onun dali degil; Efe'nin
# dali (Malzeme Temini) onu kapsiyor.
OR=$(w w POST "$WT" /api/records "{\"kind\":\"task\",\"title\":\"Sorumlu denemesi\",\"description\":\"Kayit sorumlusu degistirme yetkisi bu icerik uzerinden sinanir.\",\"unit_id\":\"$TEDARIK\",\"owner_id\":\"$SELIN\"}" | jq -r .id)
w w PUT "$WT" "/api/records/$OR/participants/$DENIZ" '' >/dev/null
ok "$(w n PATCH "$NT" "/api/records/$OR" "$(OWN "\"$DENIZ\"")" | jq -r .error)" owner_change_denied "duzenleyen kendini sorumlu yapamaz"
ok "$(wc_ n PATCH "$NT" "/api/records/$OR" "$(OWN null)")" 403 "sorumluyu bosaltamaz"
ok "$(DB "select owner_id from records where id='$OR'")" "$SELIN" "degismedi"
ok "$(wc_ w PATCH "$WT" "/api/records/$OR" "$(OWN null)")" 200 "admin bosaltir"
ok "$(w n PATCH "$NT" "/api/records/$OR" "$(OWN "\"$ZEYNEP\"")" | jq -r .error)" owner_change_denied "sorumlusuzu baskasina veremez"
ok "$(wc_ n PATCH "$NT" "/api/records/$OR" "$(OWN "\"$DENIZ\"")")" 200 "sorumlusuz kaydi kendine alir"
ok "$(wc_ n PATCH "$NT" "/api/records/$OR" "$(OWN "\"$ZEYNEP\"")")" 200 "sorumlu devreder"
ok "$(w n PATCH "$NT" "/api/records/$OR" "$(OWN "\"$DENIZ\"")" | jq -r .error)" owner_change_denied "devreden geri alamaz"
ok "$(wc_ e PATCH "$ET" "/api/records/$OR" "$(OWN "\"$EFE\"")")" 200 "dal editoru degistirir"
ok "$(DB "select owner_id from records where id='$OR'")" "$EFE" "son sorumlu"

t event_owner_change
# A2 etkinlikte: ayni kural + manage_events. Sorumlu ikize de yazilir.
EV=$(w w POST "$WT" /api/events "{\"title\":\"Yetki etkinligi\",\"description\":\"Yetki degisikligi testinde kullanilan etkinlik aciklamasi.\",\"kind_id\":\"$ATOLYE\",\"unit_id\":\"$TEDARIK\"}")
EVID=$(jq -r .id <<<"$EV"); EVREC=$(jq -r .record_id <<<"$EV")
w w PUT "$WT" "/api/events/$EVID/participants/$DENIZ" '{}' >/dev/null
ok "$(w n PATCH "$NT" "/api/events/$EVID" "$(OWN "\"$DENIZ\"")" | jq -r .error)" owner_change_denied "katilimci onaylayici olamaz"
DB "insert into user_scopes (user_id,scope) values ('$DENIZ','manage_events')" >/dev/null
ok "$(wc_ n PATCH "$NT" "/api/events/$EVID" "$(OWN "\"$DENIZ\"")")" 200 "manage_events degistirir"
DB "delete from user_scopes where user_id='$DENIZ' and scope='manage_events'" >/dev/null
ok "$(DB "select owner_id from records where id='$EVREC'")" "$DENIZ" "ikize yazildi"
ok "$(wc_ n PATCH "$NT" "/api/events/$EVID" "$(OWN "\"$SELIN\"")")" 200 "sorumlu devreder"

t purchases_v2
# spec/73 §5 (017): kalem etkinlikten bagimsiz; sponsor adim degil istek; teslim
# isareti ve satin alindi AYRI kapilar. `purchased` yalniz review_purchases.
ok "$(wc_ n POST "$NT" "/api/events/$EVID/materials" '{"name":"Lehim teli"}')" 403 "scope'suz ekleyemez"
DB "insert into user_scopes (user_id,scope) values ('$DENIZ','manage_purchases')" >/dev/null
M=$(w n POST "$NT" "/api/events/$EVID/materials" '{"name":"Lehim teli"}')
MID=$(jq -r '.materials[0].id' <<<"$M")
ok "$(jq -r '.materials[0]|"\(.qty) \(.state) \(.purchased)"' <<<"$M")" "1 0 false" "varsayilanlar"
ok "$(DB "select (m.created_by='$DENIZ')::text||' '||(select count(*) from event_materials where material_id=m.id) from materials m where m.id='$MID'")" "true 1" "ekleyen ve etkinlik bagi"
ok "$(w n PATCH "$NT" "/api/materials/$MID" '{"qty":0}' | jq -r .error)" invalid_qty "adet >= 1"
ok "$(w n PATCH "$NT" "/api/materials/$MID" '{"state":4}' | jq -r .error)" invalid_state "sponsor adimi yok: state <= 3"
ok "$(w n PATCH "$NT" "/api/materials/$MID" '{"delivered":true}' | jq -r .error)" not_approved "onaysiz teslim edilmez"
ok "$(w n PATCH "$NT" "/api/materials/$MID" '{"chosen":"sponsor"}' | jq -r .error)" no_sponsor "sponsorsuz sponsor secilmez"
ok "$(w n PATCH "$NT" "/api/materials/$MID" '{"qty":12,"has_sponsor":true,"sponsor_qty":8,"sponsor_date":"2026-10-15","chosen":"sponsor"}' | jq -r '.materials[0]|"\(.qty) \(.has_sponsor) \(.sponsor_qty) \(.sponsor_chosen)"')" "12 true 8 true" "sponsor istegi"
ok "$(w n PATCH "$NT" "/api/materials/$MID" '{"has_sponsor":false}' | jq -r '.materials[0]|"\(.sponsor_qty) \(.sponsor_chosen) \(.sponsor_date)"')" "null false null" "vazgecince sponsor alanlari temizlenir"
ok "$(w n PATCH "$NT" "/api/materials/$MID" '{"owned":true}' | jq -r '.materials[0].owned')" true "elde var"
ok "$(w n PATCH "$NT" "/api/materials/$MID" '{"has_sponsor":true}' | jq -r .error)" owned_no_sponsor "elde olan sponsordan istenmez"
w n PATCH "$NT" "/api/materials/$MID" '{"owned":false}' >/dev/null
P1=$(w n POST "$NT" "/api/materials/$MID/providers" '{"contact":"firma.example","price":100}' | jq -r '.materials[0].providers[0].id')
ok "$(w n PATCH "$NT" "/api/material-providers/$P1" '{"price":99.5,"arrival_date":"2026-10-12"}' | jq -r '.materials[0].providers[0]|"\(.price) \(.arrival_date)"')" "99.5 2026-10-12" "teklif duzenlenir"
ok "$(w n PATCH "$NT" "/api/material-providers/$P1" '{"price":null}' | jq -r '.materials[0].providers[0].price')" null "null fiyati siler"
ok "$(w n PATCH "$NT" "/api/materials/$MID" "{\"chosen\":\"$P1\"}" | jq -r '.materials[0].chosen_provider_id')" "$P1" "teklif secilir"
M2=$(w n POST "$NT" "/api/events/$EVID/materials" '{"name":"Rozet"}'); MID2=$(jq -r '.materials[1].id' <<<"$M2")
ok "$(w n PATCH "$NT" "/api/materials/$MID2" "{\"chosen\":\"$P1\"}" | jq -r .error)" invalid_provider "baska kalemin teklifi secilmez"
w n DELETE "$NT" "/api/material-providers/$P1" '' >/dev/null
ok "$(DB "select chosen_provider_id is null from materials where id='$MID'")" t "teklif silinince secim kalkar"

t purchased_review
w n PATCH "$NT" "/api/materials/$MID" '{"state":2}' >/dev/null
ok "$(wc_ n PATCH "$NT" "/api/materials/$MID/purchased" '{"purchased":true}')" 403 "manage_purchases satin alindi isaretlemez"
DB "insert into user_scopes (user_id,scope) values ('$DENIZ','review_purchases')" >/dev/null
ok "$(w n PATCH "$NT" "/api/materials/$MID/purchased" '{"purchased":true}' | jq -r .error)" not_approved "onaysiz satin alinmis sayilmaz"
w n PATCH "$NT" "/api/materials/$MID" '{"state":3,"delivered":true}' >/dev/null
ok "$(w n PATCH "$NT" "/api/materials/$MID/purchased" '{"purchased":true}' | jq -r '"\(.purchased) \(.delivered)"')" "true true" "maliye isaretler"
ok "$(DB "select (purchased_at is not null)::text||' '||(purchased_by='$DENIZ')::text from materials where id='$MID'")" "true true" "ne zaman, kim"
ok "$(w n PATCH "$NT" "/api/materials/$MID" '{"qty":3}' | jq -r .error)" purchased_locked "satin alinan kalemin tedarigi donar"
ok "$(wc_ n DELETE "$NT" "/api/materials/$MID" '')" 409 "silinemez"
ok "$(w n PATCH "$NT" "/api/materials/$MID" '{"notes":"teslim alindi","delivered":false}' | jq -r '.materials[0]|"\(.notes) \(.delivered)"')" "teslim alindi false" "not ve teslim isareti serbest"
w n PATCH "$NT" "/api/materials/$MID/purchased" '{"purchased":false}' >/dev/null
ok "$(DB "select purchased::text||' '||(purchased_at is null)::text from materials where id='$MID'")" "false true" "inceleme geri alinir"
DB "delete from user_scopes where user_id='$DENIZ' and scope in ('manage_purchases','review_purchases')" >/dev/null

# Maliye (spec/81): fatura yalniz kaleme bagli ve bolunebilir; onay kalemi
# satin alindi yapar, SEB fonluyu ayin dosyasina koyar; defter degismez.
t finance_invoices
ok "$(wc_ n GET "$NT" /api/finance/summary '')" 403 "maliye disi ozeti goremez"
MA=$(DB "insert into materials (name, state, created_by) values ('Afiş baskı', 3, '$DENIZ') returning id" | head -1)
DB "insert into event_materials values ('$MA','$EVID')" >/dev/null
GENCAT=$(DB "select id from nodes where node_type='category' and attrs->>'ledger'='general' order by sort_order limit 1")
MB=$(DB "insert into materials (name, state, category_id) values ('Toner', 3, '$GENCAT') returning id" | head -1)
MX=$(DB "insert into materials (name, state) values ('Onaysız', 1) returning id" | head -1)
INV1=$(upp n "$NT" "$J/f.pdf" "fatura.pdf" invoice | jq -r .id)
CHAT1=$(upp n "$NT" "$J/f.pdf" "f.pdf" chat | jq -r .id)
inv(){ printf '{"purchased_on":"%s","total":%s,"paid_by":"member","payee_account_id":"%s","items":[%s],"attachment_ids":["%s"]}' \
  "$(date +%F)" "$1" "$BA1" "$2" "$3"; }
ok "$(w n POST "$NT" /api/finance/invoices "$(inv 640 "{\"material_id\":\"$MA\",\"amount\":400},{\"material_id\":\"$MB\",\"amount\":239.99}" "$INV1")" | jq -r .error)" invoice_split_mismatch "kalem toplami tutmali"
ok "$(w n POST "$NT" /api/finance/invoices "$(inv 10 "{\"material_id\":\"$MX\",\"amount\":10}" "$INV1")" | jq -r .error)" material_not_approved "onaysiz kalem faturalanmaz"
ok "$(w n POST "$NT" /api/finance/invoices "$(inv 10 "{\"material_id\":\"$MA\",\"amount\":10}" "$CHAT1")" | jq -r .error)" invalid_attachment "sohbet eki faturaya baglanmaz"
F1=$(w n POST "$NT" /api/finance/invoices "$(inv 640 "{\"material_id\":\"$MA\",\"amount\":400},{\"material_id\":\"$MB\",\"amount\":240}" "$INV1")")
FID=$(jq -r .id <<<"$F1")
ok "$(jq -r '"\(.status) \(.total_try) \(.events|length) \(.items|length) \(.attachments[0].kind)"' <<<"$F1")" "pending 640.0 1 2 document" "gonderildi; etkinlik kalemden turedi"
ok "$(wc_ n DELETE "$NT" "/api/attachments/$INV1" '')" 409 "faturanin eki silinmez"
ok "$(code -b "$J/c2" "$B/api/finance/invoices/$FID")" 404 "baskasinin faturasi gorunmez"
ok "$(g n "/api/finance/invoices" | jq -r 'length')" 1 "maliye disi yalniz kendi faturalari"
ok "$(w n POST "$NT" "/api/finance/invoices/$FID/decision" '{"action":"approve"}' | jq -r .error)" review_purchases_required "onay yetki ister"
DB "insert into user_scopes (user_id,scope) values ('$DENIZ','review_purchases'), ('$DENIZ','manage_ledger')" >/dev/null
ok "$(w n POST "$NT" "/api/finance/invoices/$FID/decision" '{"action":"changes"}' | jq -r .error)" note_required "duzeltme notsuz istenmez"
A=$(w n POST "$NT" "/api/finance/invoices/$FID/decision" '{"action":"approve"}')
ok "$(jq -r '"\(.status) \(.claim_id != null) \([.items[]|.funding]|sort|join(","))"' <<<"$A")" "approved true general,seb" "onay: fonlama donar, dosyaya girer"
ok "$(DB "select string_agg(purchased::text, ',') from materials where id in ('$MA','$MB')")" "true,true" "kalemler satin alindi"
ok "$(g w "/api/finance/invoices/$FID" | jq -r .payee.iban)" "$IB1" "maliye tam IBAN'i ayrintida gorur"
ok "$(DB "select count(*) from security_events where event_type='iban_viewed'")" 1 "ve iz kalir"
S=$(g n /api/finance/summary)
ok "$(jq -r '"\(.seb_receivable) \(.member_debts[0].outstanding) \(.member_debts[0].payable)"' <<<"$S")" "400.0 640.0 240.0" "SEB alacagi; genel kisim odenebilir"
L=$(w n POST "$NT" /api/finance/payouts "{\"user_id\":\"$DENIZ\",\"amount\":240}")
ok "$(jq -r '"\(.balance) \(.entries[0].kind)"' <<<"$L")" "-240.0 member_payout" "uyeye odeme kasadan"
CLM=$(jq -r .claim_id <<<"$A")
ok "$(w n PATCH "$NT" "/api/finance/claims/$CLM" '{"status":"paid","received_amount":400}' | jq -r .error)" claim_locked "dosya adim atlamaz"
w n PATCH "$NT" "/api/finance/claims/$CLM" '{"status":"sent"}' >/dev/null
w n PATCH "$NT" "/api/finance/claims/$CLM" '{"status":"office_approved"}' >/dev/null
C=$(w n PATCH "$NT" "/api/finance/claims/$CLM" '{"status":"paid","received_amount":400}')
ok "$(jq -r '"\(.claim.status) \(.claim.seb_total) \(.people[0].amount)"' <<<"$C")" "paid 400.0 400.0" "iade geldi"
S=$(g n /api/finance/summary)
ok "$(jq -r '"\(.cash_balance) \(.seb_receivable) \(.member_debts[0].payable)"' <<<"$S")" "160.0 0.0 400.0" "kasa +400, alacak kapandi, uyeye odenebilir"
ok "$(DB "update ledger_entries set description='x' where kind='seb_refund'" 2>&1 | grep -c '^ERROR: *ledger_immutable')" 1 "defter degismez"
PAY=$(DB "select id from ledger_entries where kind='member_payout'")
ok "$(w n POST "$NT" "/api/finance/ledger/$PAY/reverse" '{}' | jq -r '"\(.balance) \(.entries[0].kind)"')" "400.0 reversal" "ters kayit"
ok "$(wc_ n POST "$NT" "/api/finance/ledger/$PAY/reverse" '{}')" 409 "ikinci kez ters kayit yok"
ok "$(w n POST "$NT" "/api/finance/invoices/$FID/decision" '{"action":"cancel","note":"yanlis"}' | jq -r .error)" claim_locked "odenmis dosyadaki fatura iptal edilmez"
# Dolarla, kasadan: kur sabitlenir, onayda kasaya gider; iptal ters kayit ve satin alindi geri.
MC=$(DB "insert into materials (name, state) values ('Canva Pro', 3) returning id" | head -1)
INV2=$(upp n "$NT" "$J/f.pdf" "canva.pdf" invoice | jq -r .id)
F2=$(w n POST "$NT" /api/finance/invoices "{\"purchased_on\":\"$(date +%F)\",\"currency\":\"usd\",\"total\":25,\"fx_rate\":40.5,\"fx_source\":\"manual\",\"paid_by\":\"club\",\"items\":[{\"material_id\":\"$MC\",\"amount\":25}],\"attachment_ids\":[\"$INV2\"]}")
F2ID=$(jq -r .id <<<"$F2")
ok "$(jq -r '"\(.currency) \(.total_try) \(.payee)"' <<<"$F2")" "USD 1012.5 null" "kur sabit, kasadan odemede hesap yok"
w n POST "$NT" "/api/finance/invoices/$F2ID/decision" '{"action":"approve"}' >/dev/null
ok "$(g n /api/finance/ledger | jq -r '.entries[0]|"\(.kind) \(.amount)"')" "purchase -1012.5" "kasadan satin alim gideri"
ok "$(w n POST "$NT" "/api/finance/invoices/$F2ID/decision" '{"action":"cancel","note":"iade edildi"}' | jq -r .status)" cancelled "iptal"
ok "$(g n /api/finance/ledger | jq -r '"\(.entries[0].kind) \(.entries[0].amount) \(.balance)"')" "reversal 1012.5 400.0" "gider ters kayitla doner"
ok "$(DB "select purchased from materials where id='$MC'")" f "baska faturasi yok: satin alindi kalkar"
ok "$(g n "/api/finance/fx?currency=TRY&on=$(date +%F)" | jq -r .error)" invalid_currency "TL'nin kuru sorulmaz"
# Iade listesi: dosya acilmadan da etkinlik/ay satiri gorunur; acinca etkinligin faturalari girer.
MD=$(DB "insert into materials (name, state) values ('Stant masasi', 3) returning id" | head -1)
DB "insert into event_materials values ('$MD','$EVID')" >/dev/null
INV3=$(upp n "$NT" "$J/f.pdf" "stant.pdf" invoice | jq -r .id)
F3=$(w n POST "$NT" /api/finance/invoices "$(inv 50 "{\"material_id\":\"$MD\",\"amount\":50}" "$INV3")" | jq -r .id)
w n POST "$NT" "/api/finance/invoices/$F3/decision" '{"action":"approve"}' >/dev/null
SL=$(g n /api/finance/claim-slots)
ok "$(jq -r --arg e "$EVID" '[.[]|select(.event_id==$e)]|.[0]|"\(.claim_id) \(.invoice_count) \(.seb_total)"' <<<"$SL")" "null 1 50.0" "etkinlik satiri dosya acilmadan gorunur"
ok "$(jq -r '[.[]|select(.kind=="monthly")]|length >= 1' <<<"$SL")" true "ay satiri"
EC=$(w n POST "$NT" /api/finance/claims "{\"kind\":\"event\",\"event_id\":\"$EVID\"}")
ok "$(jq -r '"\(.claim.kind) \(.claim.invoice_count) \(.claim.seb_total)"' <<<"$EC")" "event 1 50.0" "etkinlik dosyasi aciliskta faturalari alir"
ok "$(w n POST "$NT" /api/finance/claims "{\"kind\":\"event\",\"event_id\":\"$EVID\"}" | jq -r .error)" claim_exists "ikinci dosya acilmaz"
ok "$(curl -s -b "$J/n" "$B/api/finance/claims/$(jq -r .claim.id <<<"$EC")/xlsx" | head -c 2)" PK "iade dosyasi Excel'i"
SL=$(g n /api/finance/claim-slots)
ok "$(jq -r --arg e "$EVID" '[.[]|select(.event_id==$e)]|.[0].claim_id != null' <<<"$SL")" true "satir artik dosyali"
ok "$(jq -r '[.[]|select(.kind=="monthly" and .month==null)]|length' <<<"$SL")" 0 "etkinlik dosyasi aylik satir olarak sizmaz"
ok "$(jq -r --arg e "$EVID" '[.[]|select(.event_id==$e)]|length' <<<"$SL")" 1 "etkinlik tek satir"
DB "delete from user_scopes where user_id='$DENIZ' and scope in ('review_purchases','manage_ledger')" >/dev/null

# Maliye > satin alimlar: kuyruk sayimlari, duvar, tedarikci bul-ya-da-ac + geri doldurma.
t finance_purchasing
DB "insert into user_scopes (user_id,scope) values ('$DENIZ','manage_purchases'), ('$DENIZ','manage_ledger')" >/dev/null
PCAT=$(DB "select id from nodes where node_type='category' and attrs->>'ledger'='general' order by sort_order limit 1")
ok "$(w n POST "$NT" /api/finance/materials '{"name":"Kategorisiz"}' | jq -r .error)" category_required "etkinliksiz kalem kategorisiz acilmaz"
FAR=$(DB "select current_date + 400")
P_FAR=$(w n POST "$NT" /api/finance/materials "{\"name\":\"Uzak kalem\",\"category_id\":\"$PCAT\",\"needed_by\":\"$FAR\"}" | jq -r .id)
P_NEAR=$(w n POST "$NT" /api/finance/materials "{\"name\":\"Yakin kalem\",\"category_id\":\"$PCAT\"}" | jq -r .id)
ok "$(g n "/api/finance/materials?queue=review" | jq -r .counts.review)" "$(DB "select count(*) from materials m where m.state=3 and not m.owned and not m.purchased")" "inceleme kuyrugu sayimi"
ok "$(g n "/api/finance/materials?queue=open" | jq -r .counts.open)" "$(DB "select count(*) from materials m where m.state<3 and not m.owned")" "hazirlaniyor sayimi"
ok "$(g n "/api/finance/materials?queue=all" | jq -r --arg a "$P_NEAR" '[.rows[]|select(.id==$a)]|length')" 1 "tumu kuyrugunda"
ok "$(g n "/api/finance/materials?queue=open" | jq -r --arg a "$P_NEAR" '[.rows[]|select(.id==$a)]|length')" 1 "state 0 hazirlaniyor kuyrugunda"
# Duvar: sutunlar ve ileri/geri araligi.
ok "$(g n "/api/finance/wall" | jq -r '[.prep.total,.tobuy.total,.bought.total]|map(type)|join(",")')" "number,number,number" "duvarin uc sutunu"
ok "$(g n "/api/finance/wall?ahead=30&back=7" | jq -r '"\(.ahead) \(.back)"')" "30 7" "aralik geri doner"
ok "$(g n "/api/finance/wall" | jq -r --arg a "$P_NEAR" '[.prep.items[]|select(.id==$a)]|length')" 1 "state<3 hazirlik sutununda"
w n PATCH "$NT" "/api/finance/materials/$P_FAR" '{"state":3}' >/dev/null
ok "$(g n "/api/finance/wall?ahead=30" | jq -r --arg a "$P_FAR" '[.tobuy.items[]|select(.id==$a)]|length')" 0 "aralik disi kalem alinacakta gorunmez"
ok "$(g n "/api/finance/wall?ahead=30" | jq -r '.tobuy.hidden >= 1')" true "aralik disi sayisi"
ok "$(g n "/api/finance/wall?ahead=0" | jq -r --arg a "$P_FAR" '[.tobuy.items[]|select(.id==$a)]|length')" 1 "0 = tumu"
# Kural: etkinlik kalemi duvardan degismez; alinan kalem geri adima alinmaz.
PEV=$(DB "select material_id from event_materials limit 1")
ok "$(w n PATCH "$NT" "/api/finance/materials/$PEV" '{"state":1}' | jq -r .error)" event_material "etkinlik kalemi duvardan yonetilmez"
DB "update materials set purchased=true, purchased_at=now() where id='$P_FAR'" >/dev/null
ok "$(w n PATCH "$NT" "/api/finance/materials/$P_FAR" '{"state":1}' | jq -r .error)" purchased_locked "alinan kalem geri alinmaz"
# Tedarikci: ayni anahtar ayni tedarikci; teklif yazinca baglanir.
V1=$(w n POST "$NT" /api/finance/vendors '{"name":"Koli Market"}')
ok "$(jq -r .existing <<<"$V1")" false "yeni tedarikci"
V2=$(w n POST "$NT" /api/finance/vendors '{"name":"KOLİ MARKET Ltd. Şti."}')
ok "$(jq -r '"\(.existing) \(.vendor.id == "'"$(jq -r .vendor.id <<<"$V1")"'")"' <<<"$V2")" "true true" "yazim farki yeni satir acmaz"
ok "$(DB "select count(*) from vendors where name_key='ekin matbaa'")" 1 "geri doldurma tedarikciyi acti"
ok "$(DB "select count(*) from material_providers p join materials m on m.id=p.material_id where m.name='Koli bandı' and p.vendor_id is not null")" 2 "tohum teklifleri baglandi (telefon baglanmaz)"
PK=$(w n POST "$NT" /api/finance/materials "{\"name\":\"Teklifli\",\"category_id\":\"$PCAT\",\"offer\":{\"name\":\"Ekin Matbaa A.Ş.\",\"price\":50}}" | jq -r .id)
ok "$(DB "select count(*) from material_providers p join vendors v on v.id=p.vendor_id where p.material_id='$PK' and v.name_key='ekin matbaa'")" 1 "yazilan ad mevcut tedarikciye baglanir"
# Ayrinti: etkinliksiz kalem de ayni /api/materials uclariyla duzenlenir (cevap kalemin kendisi).
ok "$(g n "/api/finance/materials/$PK" | jq -r '"\(.material.name) \(.material.providers|length) \(.event_id) \(.invoices|length)"')" "Teklifli 1 null 0" "etkinliksiz kalem ayrintisi"
ok "$(g n "/api/finance/materials/$PEV" | jq -r '.event_id != null')" true "etkinlik kalemi ayrintisi"
ok "$(w n POST "$NT" "/api/materials/$P_NEAR/providers" '{"contact":"Boya Dukkani","price":10}' | jq -r '"\(.name) \(.providers|length)"')" "Yakin kalem 1" "etkinliksiz kaleme teklif"
ok "$(w n PATCH "$NT" "/api/materials/$P_NEAR" '{"qty":4}' | jq -r .qty)" 4 "etkinliksiz kalem yamasi"
ok "$(DB "select count(*) from material_providers p join vendors v on v.id=p.vendor_id where p.material_id='$P_NEAR' and v.name='Boya Dukkani'")" 1 "teklif tedarikciye baglandi"
# Tarih araligi: araligin disindakiler listeden duser; gruplama anahtari ayni adda ayni.
ok "$(g n "/api/finance/materials?queue=all&from=$FAR&to=$FAR" | jq -r --arg a "$P_FAR" '[.rows[]|select(.id==$a)]|length')" 1 "aralik icindeki kalem"
ok "$(g n "/api/finance/materials?queue=all&from=$(DB "select current_date + 500")" | jq -r '.rows|length')" 0 "aralik disi bos"
ok "$(g n "/api/finance/materials?queue=all" | jq -r '[.rows[]|select(.group_key=="")]|length')" 0 "her satirin grup anahtari var"
ok "$(w n DELETE "$NT" "/api/materials/$P_NEAR" '' | jq -r .deleted)" true "etkinliksiz kalem silinir"
DB "delete from materials where id in ('$P_FAR','$P_NEAR','$PK')" >/dev/null
DB "delete from user_scopes where user_id='$DENIZ' and scope in ('manage_purchases','manage_ledger')" >/dev/null

# Maliye > butce ve analiz (spec/81 §8, §12): donemler, plan vs gercek, Excel ciktisi.
t finance_budget
ok "$(wc_ n GET "$NT" /api/finance/periods '')" 403 "maliye disi donemleri goremez"
DB "insert into user_scopes (user_id,scope) values ('$DENIZ','manage_budgets')" >/dev/null
Y0=$(DB "select date_trunc('year', current_date)::date")
Y1=$(DB "select (date_trunc('year', current_date) + interval '1 year' - interval '1 day')::date")
ok "$(w n POST "$NT" /api/finance/periods '{"name":"","from":"2030-01-01","to":"2030-02-01"}' | jq -r .error)" invalid_name "donem adi bos olmaz"
ok "$(w n POST "$NT" /api/finance/periods '{"name":"Ters","from":"2030-02-01","to":"2030-01-01"}' | jq -r .error)" invalid_period "bitis baslangictan once olmaz"
PER=$(w n POST "$NT" /api/finance/periods "{\"name\":\"Bu yil\",\"from\":\"$Y0\",\"to\":\"$Y1\"}" | jq -r .id)
ok "$(DB "select upper(span) - lower(span) > 300 from finance_periods where id='$PER'")" t "donem kaydedildi"
ok "$(w n POST "$NT" /api/finance/periods "{\"name\":\"Cakisan\",\"from\":\"$Y0\",\"to\":\"$Y0\"}" | jq -r .error)" period_overlap "donemler cakismaz"
BPC=$(DB "select id from nodes where node_type='category' and attrs->>'ledger'='general' order by sort_order limit 1")
BV=$(w n PUT "$NT" /api/finance/budget "{\"period_id\":\"$PER\",\"category_id\":\"$BPC\",\"amount\":1000,\"note\":\"yillik\"}")
ok "$(jq -r --arg c "$BPC" '[.rows[]|select(.category_id==$c and .event_id==null)]|.[0]|"\(.planned) \(.note)"' <<<"$BV")" "1000.0 yillik" "satir yazildi"
ok "$(jq -r --arg c "$BPC" '[.rows[]|select(.category_id==$c and .event_id==null)]|.[0].spent >= 240' <<<"$BV")" true "harcanan faturadan"
ok "$(jq -r --arg e "$EVID" '[.rows[]|select(.event_id==$e)]|map(.spent)|add >= 400' <<<"$BV")" true "etkinlik satiri faturadan"
ok "$(w n PUT "$NT" /api/finance/budget "{\"period_id\":\"$PER\",\"category_id\":\"$BPC\",\"amount\":-5}" | jq -r .error)" invalid_amount "negatif tutar"
ok "$(w n PUT "$NT" /api/finance/budget "{\"period_id\":\"$PER\",\"category_id\":\"$BPC\",\"event_id\":\"$EVID\",\"amount\":250}" | jq -r --arg e "$EVID" --arg c "$BPC" '[.rows[]|select(.event_id==$e and .category_id==$c)]|.[0].planned')" "250.0" "etkinlik payi"
ok "$(g n "/api/finance/budget?period=$PER" | jq -r .period.name)" "Bu yil" "donem gorunumu"
ok "$(w n PUT "$NT" /api/finance/budget "{\"period_id\":\"$PER\",\"category_id\":\"$BPC\"}" | jq -r --arg c "$BPC" '[.rows[]|select(.category_id==$c and .event_id==null)]|.[0].planned')" "0.0" "tutarsiz istek satiri siler"
AN=$(g n "/api/finance/analysis?group=category")
ok "$(jq -r '.group' <<<"$AN")" category "analiz kirilimi"
ok "$(jq -r '[.rows[]|.spent_seb + .spent_general]|add > 0' <<<"$AN")" true "analiz harcanani toplar"
ok "$(jq -r '.rows|map(.label)|index("Kategorisiz") != null' <<<"$AN")" true "kategorisiz satiri"
ok "$(g n "/api/finance/analysis?group=nonsense" | jq -r .group)" month "bilinmeyen kirilim aya duser"
ok "$(curl -s -b "$J/n" "$B/api/finance/analysis.xlsx?group=month" | head -c 2)" PK "analiz Excel'i"
ok "$(curl -s -b "$J/n" "$B/api/finance/budget.xlsx?period=$PER" | head -c 2)" PK "butce Excel'i"
ok "$(wc_ n DELETE "$NT" "/api/finance/periods/$PER" '')" 200 "donem silinir"
ok "$(DB "select count(*) from budget_lines where period_id='$PER'")" 0 "satirlari da gider"
DB "delete from user_scopes where user_id='$DENIZ' and scope='manage_budgets'" >/dev/null

# Tekrarlayan giderler (yazma manage_ledger) ve mail sablonlari (maliye).
t finance_recurring_templates
DB "insert into user_scopes (user_id,scope) values ('$DENIZ','manage_budgets')" >/dev/null
ok "$(wc_ n POST "$NT" /api/finance/recurring '{"name":"Alan adi","amount":120,"every":"year","next_on":"2031-01-01"}')" 403 "kasa yetkisiz tekrarlayan gider acilmaz"
DB "insert into user_scopes (user_id,scope) values ('$DENIZ','manage_ledger')" >/dev/null
ok "$(w n POST "$NT" /api/finance/recurring '{"name":"Alan adi","amount":120,"every":"week","next_on":"2031-01-01"}' | jq -r .error)" invalid_every "yalniz ay/yil"
RC=$(w n POST "$NT" /api/finance/recurring '{"name":"Alan adi","amount":120,"every":"year","next_on":"2031-01-01"}')
ok "$(jq -r '"\(.currency) \(.amount) \(.is_active)"' <<<"$RC")" "TRY 120.0 true" "tekrarlayan gider"
RCID=$(jq -r .id <<<"$RC")
ok "$(w n PATCH "$NT" "/api/finance/recurring/$RCID" '{"next_on":"2032-01-01","is_active":false}' | jq -r '"\(.next_on) \(.is_active)"')" "2032-01-01 false" "ileri alinir, durdurulur"
ok "$(w n PATCH "$NT" "/api/finance/recurring/$RCID" '{"amount":0}' | jq -r .error)" invalid_amount "sifir tutar"
ok "$(g n /api/finance/recurring | jq -r 'length')" 1 "liste"
ok "$(wc_ n DELETE "$NT" "/api/finance/recurring/$RCID" '')" 200 "silinir"
TP=$(w n POST "$NT" /api/finance/templates '{"name":"SEB bildirimi","format":"md","body":"Merhaba {{kulup_adi}}, toplam {{toplam:para}}"}')
ok "$(jq -r '"\(.format) \(.name)"' <<<"$TP")" "md SEB bildirimi" "sablon yuklenir"
TPID=$(jq -r .id <<<"$TP")
ok "$(w n POST "$NT" /api/finance/templates '{"name":"SEB bildirimi","format":"md","body":"x"}' | jq -r .error)" template_exists "ayni ad"
ok "$(w n POST "$NT" /api/finance/templates '{"name":"X","format":"docx","body":"x"}' | jq -r .error)" invalid_format "bicim"
ok "$(w n PUT "$NT" "/api/finance/templates/$TPID" '{"name":"SEB bildirimi","format":"html","body":"<p>{{toplam:para}}</p>"}' | jq -r .format)" html "sablon degisir"
ok "$(g n /api/finance/templates | jq -r '.[0].body')" "<p>{{toplam:para}}</p>" "liste govde tasir"
ok "$(wc_ n DELETE "$NT" "/api/finance/templates/$TPID" '')" 200 "sablon silinir"
DB "delete from user_scopes where user_id='$DENIZ' and scope in ('manage_budgets','manage_ledger')" >/dev/null

t action_owner_participant
# K1: eyleme atanan kayda katilimci olur, eylemini kapatabilir (A3 de kapanir).
ok "$(g c2 "/api/records/$VEKALET" | jq -r .access.can_edit)" false "atanmadan once duzenleyemez"
w w POST "$WT" "/api/records/$VEKALET/actions" "{\"title\":\"Can'in eylemi\",\"owner_ids\":[\"$CAN\"]}" >/dev/null
ok "$(DB "select count(*) from record_participants where record_id='$VEKALET' and user_id='$CAN'")" 1 "acilista sahip katilimci"
CA=$(DB "select id from actions where title='Can''in eylemi'")
ok "$(w c2 PATCH "$CT" "/api/actions/$CA" '{"field":"status","value":"closed","closing_note":"Eylem tamamlandi ve sonuc ekip arkadaslariyla paylasildi."}' | jq -r ".actions[]|select(.id==\"$CA\").status")" closed "sahip kendi eylemini kapatir"
w w PATCH "$WT" "/api/actions/$CA" "{\"field\":\"owner_ids\",\"value\":[\"$ZEYNEP\"]}" >/dev/null
ok "$(DB "select count(*) from record_participants where record_id='$VEKALET' and user_id='$ZEYNEP'")" 1 "atamada sahip katilimci"
w w PATCH "$WT" "/api/actions/$CA" "{\"field\":\"owner_ids\",\"value\":[\"$CAN\"]}" >/dev/null
ok "$(DB "select count(*) from record_participants where record_id='$VEKALET' and user_id='$CAN'")" 1 "idempotent"
ok "$(DB "select count(*) from action_assignees x join actions a on a.id=x.action_id where not exists (select 1 from record_participants p where p.record_id=a.record_id and p.user_id=x.user_id)")" 0 "katilimci olmayan eylem sahibi yok"
# Birden fazla kisi: hepsi katilimci olur, hepsinin "Acik eylemim"inde gorunur, kume degisince kaydedilir.
MA2=$(w w PATCH "$WT" "/api/actions/$CA" "{\"field\":\"owner_ids\",\"value\":[\"$CAN\",\"$ZEYNEP\",\"$CAN\"]}")
ok "$(jq -r ".actions[]|select(.id==\"$CA\")|.owner_ids|length" <<<"$MA2")" 2 "tekrarsiz iki atanan"
w w PATCH "$WT" "/api/actions/$CA" '{"field":"status","value":"open"}' >/dev/null
ok "$(DB "select count(*) from action_assignees where action_id='$CA'")" 2 "iki satir"
ok "$(g c2 /api/actions/mine | jq -r "[.[]|select(.id==\"$CA\")]|length")" 1 "ilk atanan acik eylemini gorur"
ok "$(w w PATCH "$WT" "/api/actions/$CA" '{"field":"owner_ids","value":["00000000-0000-0000-0000-000000000000"]}' | jq -r .error)" unknown_user "bilinmeyen kisi"
ok "$(w w PATCH "$WT" "/api/actions/$CA" '{"field":"owner_ids","value":[]}' | jq -r ".actions[]|select(.id==\"$CA\")|.owner_ids|length")" 0 "bos kume = havuzda"

t card_request_mode
# K5: request kipinde kart cevabi ve oy yalniz onayli uyeye ve duzenleyene.
w w PATCH "$WT" "/api/records/$KR" '{"field":"access_mode","value":"request"}' >/dev/null
ok "$(wc_ n PUT "$NT" "/api/cards/$KP/signup" '{"answer":"yes"}')" 403 "onaysiz katilamaz"
ok "$(wc_ n PUT "$NT" "/api/cards/$KP/vote" '{"options":[0]}')" 403 "onaysiz oy veremez"
ok "$(g n "/api/records/$KR" | jq '.cards|length')" 2 "okuma acik (gizli degil)"
ok "$(wc_ w PUT "$WT" "/api/cards/$KP/signup" '{"answer":"yes"}')" 200 "duzenleyen katilir"
w n POST "$NT" "/api/records/$KR/join" '' >/dev/null
w w POST "$WT" "/api/records/$KR/join-requests/$DENIZ" '{"approve":true}' >/dev/null
ok "$(wc_ n PUT "$NT" "/api/cards/$KP/signup" '{"answer":"yes"}')" 200 "onayli uye katilir"
ok "$(w n PUT "$NT" "/api/cards/$KP/vote" '{"options":[0]}' | jq -r .error)" invalid_card_type "onayli uye oy kapisindan gecer"
w w PATCH "$WT" "/api/records/$KR" '{"field":"access_mode","value":"public"}' >/dev/null

t otf_outcomes
# OTF kazanimlari: listeden secilenler ayri iliski tablosunda (n:m), serbest
# metin event_otf.outcomes'ta; Word'de ikisi birlesir.
OC1=$(DB "select id from nodes where name='Marka bilinirliği' and node_type='outcome'")
R=$(w w PUT "$WT" "/api/events/$EVID/otf" "{\"outcomes\":\"Sponsor tanışması\",\"outcome_ids\":[\"$OC1\"],\"items\":[],\"contacts\":[]}")
ok "$(jq -c '.outcome_ids' <<<"$R")" "[\"$OC1\"]" "secilen kazanim doner"
ok "$(jq -r '.outcomes' <<<"$R")" "Sponsor tanışması" "serbest metin ayri kalir"
ok "$(jq -r ".outcome_options[]|select(.id==\"$OC1\").description" <<<"$R")" "Kulübün kampüste tanınırlığını artırır." "secenek aciklamayi tasir"
ok "$(DB "select outcomes from event_otf where event_id='$EVID'")" "Sponsor tanışması" "DB'de yalniz serbest metin"
ok "$(DB "select count(*) from event_otf_outcomes where event_id='$EVID' and outcome_id='$OC1'")" 1 "iliski tablosunda satir"
ok "$(w w PUT "$WT" "/api/events/$EVID/otf" "{\"outcome_ids\":[\"$TYPES\"]}" | jq -r .error)" invalid_outcome "baska bolumun dugumu kazanim degil"
ok "$(w w PUT "$WT" "/api/events/$EVID/otf" "{\"outcome_ids\":[\"$OUTCOMES\"]}" | jq -r .error)" invalid_outcome "bolumun kendisi secilemez"
ok "$(w w PUT "$WT" "/api/events/$EVID/otf" '{"outcome_ids":["00000000-0000-0000-0000-000000000000"]}' | jq -r .error)" invalid_outcome "olmayan dugum"
ok "$(DB "select count(*) from event_otf_outcomes where event_id='$EVID'")" 1 "reddedilen kayit iliskiyi bozmadi"
curl -s -b "$J/w" -o "$J/otf.docx" "$B/api/events/$EVID/otf.docx"
ok "$(unzip -p "$J/otf.docx" word/document.xml | grep -c "Marka bilinirliği.*Sponsor tanışması")" 1 "Word'de once kazanim adi, sonra serbest metin"
ok "$(w w DELETE "$WT" "/api/nodes/$OC1" '' | jq -r .error)" node_in_use "kullanilan kazanim silinmez"
w w PATCH "$WT" "/api/nodes/$OC1" '{"is_active":false}' >/dev/null
ok "$(g w "/api/events/$EVID/otf" | jq -c "[.outcome_options[]|select(.id==\"$OC1\")|.is_active]")" "[false]" "pasif ama secili kazanim secenekte kalir"
ok "$(wc_ w PUT "$WT" "/api/events/$EVID/otf" "{\"outcome_ids\":[\"$OC1\"]}")" 200 "secili pasif tutulabilir"
w w PUT "$WT" "/api/events/$EVID/otf" '{"outcome_ids":[]}' >/dev/null
ok "$(w w PUT "$WT" "/api/events/$EVID/otf" "{\"outcome_ids\":[\"$OC1\"]}" | jq -r .error)" invalid_outcome "pasif kazanim yeni secilemez"
ok "$(g w "/api/events/$EVID/otf" | jq -c "[.outcome_options[]|select(.id==\"$OC1\")]|length")" 0 "secili degil + pasif: secenekte yok"
w w PATCH "$WT" "/api/nodes/$OC1" '{"is_active":true}' >/dev/null
w w PUT "$WT" "/api/events/$EVID/otf" '{"outcomes":null,"outcome_ids":[]}' >/dev/null

t llm_context
# LLM yuku: kisi/firma/iletisim yapisal olarak YOK, serbest metin varsayilan kapali,
# acilinca temizleyiciden gecer; yonetim ayari yalniz admin.
DESC0=$(DB "select coalesce(description,'') from events where id='$EVID'")
DB "update events set description='Selin ile gorus, ahmet@firma.com, 0532 555 01 17' where id='$EVID'" >/dev/null
LM=$(uuidgen | tr A-Z a-z)
DB "insert into materials (id, name) values ('$LM', 'Lazer kesim')" >/dev/null
DB "insert into event_materials (material_id, event_id) values ('$LM','$EVID')" >/dev/null
DB "insert into material_providers (material_id, contact, name, price) values ('$LM','0212 555 01 42','Kesimhane Ltd',2480)" >/dev/null
R=$(g w "/api/events/$EVID/llm-context")
ok "$(jq -r .club <<<"$R")" "{{KULUP}}" "kulup yer tutucu"
ok "$(jq -r '.event|has("title") or has("description")' <<<"$R")" false "serbest metin varsayilan kapali"
ok "$(jq -r '.materials[]|select(.name=="Lazer kesim")|.offers[0]|[.label,.price]|@csv' <<<"$R")" '"Teklif A",2480.0' "teklif: etiket + fiyat"
ok "$(grep -ciE 'kesimhane|0212|owner_id|created_by|user_id|record_id' <<<"$R")" 0 "firma, iletisim, kimlik alani yok"
R=$(g w "/api/events/$EVID/llm-context?free_text=true")
ok "$(jq -r .event.description <<<"$R")" "{{KISI}} ile gorus, {{EPOSTA}}, {{NO}}" "serbest metin temizlenir"
ok "$(grep -c '@' <<<"$R")" 0 "e-posta sizmadi"
# Malzeme ozeti: oneri ucunun modele gonderdigi daraltilmis yuk.
R=$(g w "/api/events/$EVID/material-brief")
ok "$(jq -r '[.existing[]|select(.name=="Lazer kesim")|.type]|length' <<<"$R")" 1 "ozet: mevcut kalem ad + tur"
ok "$(jq -r '.max_items|type' <<<"$R")" number "ozet: parti boyu"
ok "$(jq -r .event.description <<<"$R")" "{{KISI}} ile gorus, {{EPOSTA}}, {{NO}}" "ozet: bayraksiz yonetim ayarina uyar (acik)"
ok "$(g w "/api/events/$EVID/material-brief?free_text=false" | jq -r '.event|has("description")')" false "ozet: istekte kapatilabilir"
ok "$(grep -ciE 'kesimhane|0212|2480|offers|participant_count' <<<"$R")" 0 "ozet: teklif/fiyat/sayi yok"
ok "$(g w "/api/events/$EVID/material-brief?free_text=true" | jq -r .event.description)" "{{KISI}} ile gorus, {{EPOSTA}}, {{NO}}" "ozet: serbest metin temizlenir"
ok "$(w w PUT "$WT" /api/admin/llm '{"free_text_allowed":false,"rules":{"patterns":true,"known_names":true,"capitalized":false}}' | jq -r .customized)" true "admin ayari kaydeder"
ok "$(g w "/api/events/$EVID/llm-context?free_text=true" | jq -r .error)" free_text_disabled "serbest metin ana anahtardan kapatilabilir"
ok "$(g w "/api/events/$EVID/material-brief" | jq -r '.event|has("description")')" false "ozet: ayar kapaliyken bayraksiz serbest metin yok"
ok "$(wc_ n PUT "$NT" /api/admin/llm '{"free_text_allowed":true,"rules":{"patterns":false,"known_names":false,"capitalized":false}}')" 403 "admin degil ayar yazamaz"
ok "$(w w PUT "$WT" /api/admin/llm '{"bogus":1}' | jq -r .error)" invalid_body "bilinmeyen alan reddedilir"
ok "$(w w DELETE "$WT" /api/admin/llm '' | jq -r .customized)" false "varsayilana don"
ok "$(w w POST "$WT" "/api/events/$EVID/llm-restore" '{"text":"{{KULUP}} / {{YER}}"}' | jq -r .text | grep -c '{{')" 0 "yer tutucular dolar"
# Kapsam: use_generative_ai yoksa yuk ucu ve oneri 403; oneri ayrica manage_purchases ister.
ok "$(code -b "$J/n" "$B/api/events/$EVID/llm-context")" 403 "kapsamsiz kullanici yuku alamaz"
ok "$(code -b "$J/n" "$B/api/events/$EVID/material-brief")" 403 "kapsamsiz kullanici ozeti alamaz"
ok "$(wc_ n POST "$NT" "/api/events/$EVID/llm-restore" '{"text":"x"}')" 403 "geri doldurma da kapsam ister"
ok "$(wc_ n POST "$NT" "/api/events/$EVID/material-suggestions" '{}')" 403 "kapsamsiz oneri"
DB "insert into user_scopes (user_id, scope) values ('$DENIZ','use_generative_ai') on conflict do nothing" >/dev/null
ok "$(code -b "$J/n" "$B/api/events/$EVID/llm-context")" 200 "kapsamli yuku alir"
ok "$(wc_ n POST "$NT" "/api/events/$EVID/material-suggestions" '{}')" 403 "use_generative_ai tek basina yetmez (manage_purchases de)"
DB "delete from user_scopes where user_id='$DENIZ' and scope='use_generative_ai'" >/dev/null
# Kabul edilen oneri: kalem aciklamasini not olarak tasir; asiri uzun not reddedilir.
R=$(w w POST "$WT" "/api/events/$EVID/materials" '{"name":"Oneri kalemi","notes":"neden gerekli"}')
ok "$(jq -r '.materials[]|select(.name=="Oneri kalemi")|.notes' <<<"$R")" "neden gerekli" "onerinin aciklamasi not olur"
ok "$(w w POST "$WT" "/api/events/$EVID/materials" "{\"name\":\"Uzun not\",\"notes\":\"$(head -c 4001 /dev/zero | tr '\0' a)\"}" | jq -r .error)" invalid_notes "asiri uzun not reddedilir"
DB "delete from materials where name in ('Oneri kalemi','Uzun not')" >/dev/null
# Anahtarsiz ortam: servis kapali -> 503, hata kodu on yuzde cevrilir.
ok "$(w w POST "$WT" "/api/events/$EVID/material-suggestions" '{}' | jq -r .error)" suggest_unavailable "anahtarsiz: servis kapali"
DB "delete from materials where id='$LM'" >/dev/null
DB "update events set description=nullif('$DESC0','') where id='$EVID'" >/dev/null

t llm_admin
# Yonetim > Veri isleme ve LLM (spec/79 §11): admin ya da manage_llm. Bu surecte anahtar yok.
ok "$(code -b "$J/n" "$B/api/admin/llm/status")" 403 "yetkisiz durum okuyamaz"
ok "$(code -b "$J/e" "$B/api/admin/llm/profiles")" 403 "manage_users LLM sekmesini acamaz"
DB "insert into user_scopes (user_id, scope) values ('$DENIZ','manage_llm')" >/dev/null
ok "$(code -b "$J/n" "$B/api/admin/llm/status")" 200 "manage_llm okur"
ok "$(wc_ n PUT "$NT" /api/admin/llm '{"free_text_allowed":true,"rules":{"patterns":true,"known_names":true,"capitalized":false}}')" 200 "manage_llm temizleme kuralini da yazar"
w w DELETE "$WT" /api/admin/llm '' >/dev/null
ok "$(w n POST "$NT" /api/admin/llm/redact-try '{"text":"Selin ile gorus, ahmet@firma.com"}' | jq -r .text)" "{{KISI}} ile gorus, {{EPOSTA}}" "temizleyici Dene: gecerli kurallar"
ok "$(w n POST "$NT" /api/admin/llm/redact-try '{"text":"Selin ile gorus","config":{"free_text_allowed":true,"rules":{"patterns":true,"known_names":false,"capitalized":false}}}' | jq -r .text)" "Selin ile gorus" "temizleyici Dene: taslak kurallar"
ok "$(code -b "$J/n" "$B/api/admin")" 403 "manage_llm kisi paneline giremez"
DB "delete from user_scopes where user_id='$DENIZ' and scope='manage_llm'" >/dev/null
R=$(g w /api/admin/llm/status)
ok "$(jq -r '[.key_configured, (.services|length), (.services|map(.on)|any), .retention_days, .body_ttl_days]|@csv' <<<"$R")" 'false,2,false,180,7' "anahtarsiz: servisler kapali"
# Profil (model + parametre + limit) ve gorev (sozlesme + istem + profil). Acilista her uc
# turune bir profil ve her goreve bir satir olusur (manifestin modelleriyle).
TASKS=$(g w /api/admin/llm/tasks)
ok "$(jq -r '.[]|select(.feature=="material_suggestions")|[.profile.name,.effective.model,.effective.batch,.has_prompt]|@csv' <<<"$TASKS")" '"Genel amaçlı","deepseek/deepseek-v4.1-flash",9,true' "oneri: acilista Genel amacli profil, manifest modeli"
ok "$(jq -r '.[]|select(.feature=="quality_gate")|[.profile.name,.endpoint,.effective.timeout_ms]|@csv' <<<"$TASKS")" '"Karar","decisions",3000' "kapi: Karar profili, 3 sn"
SAMPLE=$(jq -c '.[]|select(.feature=="material_suggestions")|.sample_input' <<<"$TASKS")
GEN=$(jq -r '.[]|select(.feature=="material_suggestions")|.profile.id' <<<"$TASKS")
KARAR=$(jq -r '.[]|select(.feature=="quality_gate")|.profile.id' <<<"$TASKS")
ok "$(g w /api/admin/llm/profiles | jq -r 'map(.name+":"+(.used_by|join("+")))|join(",")')" "Genel amaçlı:material_suggestions,Karar:quality_gate" "profiller ve kullanan gorevler"
PG=/api/admin/llm/profiles/$GEN
ok "$(w w PUT "$WT" $PG '{"name":"Genel amaçlı","model":"stub/other","params":{"max_tokens":800}}' | jq -r '[.model,.effective.max_tokens,(.tested_at==null)]|@csv')" '"stub/other",800,true' "servis kapali: profil modeli denenmeden kaydedilir"
ok "$(g w /api/admin/llm/tasks/material_suggestions | jq -r .effective.model)" stub/other "profil degisince gorev de degisir"
ok "$(DB "select detail from security_events where event_type='llm_profile_changed' order by created_at desc limit 1")" "Genel amaçlı: stub/other" "denetim izi"
ok "$(w w PUT "$WT" "/api/admin/llm/profiles/$KARAR" '{"name":"Karar","model":"a/b","params":{"max_tokens":10}}' | jq -r .error)" llm_params_invalid "karar profili yalniz zaman asimi alir"
ok "$(w w PUT "$WT" $PG '{"name":"Genel amaçlı","model":"bozuk ad"}' | jq -r .error)" llm_model_invalid "model adi bicimi"
ok "$(w w PUT "$WT" $PG '{"name":"Karar","model":"a/b"}' | jq -r .error)" llm_profile_name_taken "profil adi tekil"
ok "$(w w PUT "$WT" $PG '{"name":"G","model":"a/b","endpoint":"decisions"}' | jq -r .error)" invalid_body "uc turu degismez"
NEWP=$(w w POST "$WT" /api/admin/llm/profiles '{"name":"Tasarım","endpoint":"chat","model":"stub/design"}' | jq -r .id)
ok "$(w w POST "$WT" /api/admin/llm/profiles '{"name":"tasarım","endpoint":"chat","model":"a/b"}' | jq -r .error)" llm_profile_name_taken "ad buyuk/kucuk harf duyarsiz tekil"
ok "$(w w POST "$WT" /api/admin/llm/profiles '{"name":"X","endpoint":"image","model":"a/b"}' | jq -r .error)" invalid_body "kodda olmayan uc turu"
TS=/api/admin/llm/tasks/material_suggestions
ok "$(w w PUT "$WT" $TS "{\"profile_id\":\"$KARAR\",\"enabled\":true,\"store_bodies\":false}" | jq -r .error)" llm_profile_mismatch "sohbet gorevi karar profili secemez"
ok "$(w w PUT "$WT" $TS "{\"profile_id\":\"$NEWP\",\"batch\":6,\"enabled\":true,\"store_bodies\":false}" | jq -r '[.profile.name,.effective.model,.effective.batch]|@csv')" '"Tasarım","stub/design",6' "servis kapali: gorev yeni profile denemesiz baglanir"
ok "$(DB "select detail from security_events where event_type='llm_task_changed' order by created_at desc limit 1")" "material_suggestions → Tasarım" "denetim izi"
ok "$(w w PUT "$WT" $TS "{\"profile_id\":\"$NEWP\",\"batch\":40,\"enabled\":true,\"store_bodies\":false}" | jq -r .error)" llm_params_invalid "parti siniri"
ok "$(w w PUT "$WT" /api/admin/llm/tasks/quality_gate "{\"profile_id\":\"$KARAR\",\"batch\":9,\"enabled\":true,\"store_bodies\":false}" | jq -r .error)" llm_params_invalid "kapinin partisi yok"
ok "$(w w DELETE "$WT" "/api/admin/llm/profiles/$NEWP" '' | jq -r .error)" llm_profile_in_use "kullanilan profil silinemez"
w w PUT "$WT" $TS "{\"profile_id\":\"$GEN\",\"enabled\":true,\"store_bodies\":false}" >/dev/null
ok "$(w w DELETE "$WT" "/api/admin/llm/profiles/$NEWP" '' | jq -r 'map(.name)|join(",")')" "Genel amaçlı,Karar" "bosalan profil silinir"
ok "$(wc_ w PUT "$WT" /api/admin/llm/tasks/bogus "{\"profile_id\":\"$GEN\",\"enabled\":true,\"store_bodies\":false}")" 404 "bilinmeyen gorev"
ok "$(w w POST "$WT" /api/admin/llm/try "{\"feature\":\"material_suggestions\",\"profile_id\":\"$GEN\",\"input\":$SAMPLE}" | jq -r .error)" llm_service_off "anahtarsiz Dene 503"
# Istem surumleri: yeni surum etkin degil; servis kapaliyken etkinlestirme denemesiz kabul.
PS=/api/admin/llm/prompts/material_suggestions
ok "$(g w $PS | jq -r '[.active, (.versions|length), (.code_default|length > 100)]|@csv')" '0,0,true' "koddaki istem"
ok "$(w w POST "$WT" $PS '{"body":"Suggest materials. At most `max_items` items."}' | jq -r '[.active, .versions[0].version]|@csv')" '0,1' "yeni surum etkin degil"
ok "$(w w POST "$WT" $PS '{"body":"   "}' | jq -r .error)" llm_prompt_invalid "bos istem"
ok "$(w w PUT "$WT" $PS/active '{"version":9}' | jq -r .error)" llm_prompt_invalid "olmayan surum"
ok "$(w w PUT "$WT" $PS/active '{"version":1}' | jq -r .active)" 1 "etkinlestirildi"
ok "$(DB "select detail from security_events where event_type='llm_prompt_changed' order by created_at desc limit 1")" "material_suggestions v1" "denetim izi"
ok "$(code -b "$J/w" "$B/api/admin/llm/prompts/quality_gate")" 404 "kapinin istemi yok (kalite sorulari)"
# Limitler: profil basina dolar, pencere 15 dk - 31 gun.
ok "$(w w POST "$WT" $PG/limits '{"window_minutes":60,"usd":1.5}' | jq -r '.limits[0]|[.profile_name,.window_minutes,.usd,.spent]|@csv')" '"Genel amaçlı",60,1.5,0.0' "limit eklendi"
ok "$(w w POST "$WT" $PG/limits '{"window_minutes":60,"usd":2}' | jq -r '[(.limits|length), .limits[0].usd]|@csv')" '1,2.0' "ayni pencere guncellenir"
ok "$(w w POST "$WT" $PG/limits '{"window_minutes":10,"usd":1}' | jq -r .error)" llm_limit_invalid "15 dk alti"
LID=$(g w /api/admin/llm/limits | jq -r '.[0].id')
ok "$(w w DELETE "$WT" "/api/admin/llm/limits/$LID" '' | jq -r '.limits|length')" 0 "limit silindi"
ok "$(wc_ w DELETE "$WT" "/api/admin/llm/limits/$LID" '')" 404 "olmayan limit"
# Kullanim ve cagri gecmisi: satirlar elle. Eski gun ozette; kisi/sonuc suzgeci yalniz llm_calls.
DB "insert into llm_calls (feature, model, user_id, status, ms, prompt_tokens, completion_tokens, cost_usd)
    values ('material_suggestions','a/b','$SELIN','ok',3000,100,40,0.01),
           ('material_suggestions','a/b','$DENIZ','http',200,null,null,null),
           ('material_suggestions','a/b','$SELIN','limit',0,null,null,null);
    insert into llm_calls (feature, model, user_id, status, ms, cost_usd, created_at)
    select 'quality_gate','respan/span-01-lite','$DENIZ','ok',100,null, now() - make_interval(secs => g)
      from generate_series(1, 55) g;
    insert into llm_usage_daily values (current_date - 400, 'material_suggestions', 'a/b', 10, 1, 1000, 400, 0.5, 0, 9000)" >/dev/null
FROM=$(DB "select current_date - 500")
R=$(g w "/api/admin/llm/usage?from=$FROM")
ok "$(jq -r '.rows|map(select(.model=="a/b"))|[(map(.calls)|add), (map(.errors)|add), (map(.limited)|add), (map(.cost_usd)|add*100|round)]|@csv' <<<"$R")" '12,2,1,51' "ozet + canli satirlar"
ok "$(jq -r ".by_user|map(select(.user_id==\"$SELIN\"))|.[0]|[.calls,.cost_usd]|@csv" <<<"$R")" '1,0.01' "kisi kirilimi (limit cagri sayilmaz)"
ok "$(g w "/api/admin/llm/usage?from=$FROM&user=$DENIZ" | jq -r '.rows|map(.calls)|add')" 56 "kisi suzgeci ozeti kullanmaz"
ok "$(g w "/api/admin/llm/usage?from=2026-13-01" | jq -r .error)" invalid_date "bozuk tarih"
ok "$(g w "/api/admin/llm/calls?status=error" | jq -r '[.total, .rows[0].status, .rows[0].user_id]|@csv')" "1,\"http\",\"$DENIZ\"" "sonuc suzgeci"
R=$(g w "/api/admin/llm/calls?feature=quality_gate")
ok "$(jq -r '[.total, (.rows|length), (.next!=null)]|@csv' <<<"$R")" '55,50,true' "ilk sayfa 50"
NEXT=$(jq -r '.next|@uri' <<<"$R")
ok "$(g w "/api/admin/llm/calls?feature=quality_gate&cursor=$NEXT" | jq -r '[(.rows|length), (.next==null)]|@csv')" '5,true' "imlecle son sayfa"
CID=$(DB "select id from llm_calls where status='http' limit 1")
DB "insert into llm_call_bodies (call_id, request, response) values ('$CID', '{\"model\":\"a/b\"}', 'yanit')" >/dev/null
ok "$(g w "/api/admin/llm/calls/$CID" | jq -r '[.has_body, .request.model, .response]|@csv')" 'true,"a/b","yanit"' "govde ayrintida"
ok "$(g w /api/admin/llm/status | jq -r '[.calls, .bodies, .daily_rows]|@csv')" '58,1,1' "veri sayilari"
DB "delete from llm_calls; delete from llm_usage_daily; update llm_tasks set prompt_version = null; delete from llm_prompts;
    update llm_profiles set model = 'deepseek/deepseek-v4.1-flash', params = '{}' where id = '$GEN'" >/dev/null

t private_event_and_attachments
# A4: ikizi gizli etkinlik, ikizin sohbeti gibi uye olmayana 403.
# A5: gizli kayda bagli ek de; profil fotografi yine herkese.
w w PATCH "$WT" "/api/records/$EVREC" '{"field":"access_mode","value":"private"}' >/dev/null
ok "$(code -b "$J/bos" "$B/api/events/$EVID")" 403 "etkinlik ayrintisi"
ok "$(code -b "$J/bos" "$B/api/events/$EVID/otf")" 403 "OTF"
ok "$(code -b "$J/bos" "$B/api/events/$EVID/otf.docx")" 403 "docx"
ok "$(code -b "$J/n" "$B/api/events/$EVID")" 200 "katilimci gorur"
ok "$(code -b "$J/n" "$B/api/events/$EVID/otf")" 200 "katilimci OTF gorur"
EVCHAT=$(DB "select chat_id from records where id='$EVREC'")
PA=$(up w "$WT" "$J/px.png" | jq -r .id)
w w POST "$WT" "/api/chats/$EVCHAT/messages" "{\"body\":\"\",\"attachment_ids\":[\"$PA\"]}" >/dev/null
ok "$(code -b "$J/bos" "$B/api/attachments/$PA")" 403 "gizli sohbetteki ek"
ok "$(code -b "$J/bos" "$B/api/attachments/$PA/thumb")" 403 "kucuk resmi de"
ok "$(code -b "$J/n" "$B/api/attachments/$PA")" 200 "uye indirir"
AV=$(up w "$WT" "$J/px.png" | jq -r .id)
ok "$(code -b "$J/bos" "$B/api/attachments/$AV")" 200 "bagsiz (profil adayi) ek herkese"
w w PATCH "$WT" /api/me/profile "{\"avatar_id\":\"$PA\"}" >/dev/null
ok "$(code -b "$J/bos" "$B/api/attachments/$PA/thumb")" 200 "profil fotografi gizli sohbetten gelse de herkese"
w w PATCH "$WT" "/api/records/$EVREC" '{"field":"access_mode","value":"public"}' >/dev/null
ok "$(code -b "$J/bos" "$B/api/events/$EVID")" 200 "ikiz acilinca gorunur"

# --- Google kipi -------------------------------------------------------------
t google_me
R=$(curl -s "$BG/api/me"); ok "$(jq -r .auth <<<"$R")" google "auth"
ok "$(jq -r 'has("dev_users")' <<<"$R")" false "dev_users yok"
ok "$(code "$BG/api/auth/dev-login?user_id=$DENIZ")" 404 "dev-login kapali"

t google_start
H=$(curl -s -D - -o /dev/null -c "$J/g" -H "X-Real-IP: 10.0.0.1" "$BG/api/auth/google?next=dashboard")
L=$(grep -i '^location:' <<<"$H" | tr -d '\r' | cut -d' ' -f2)
ok "${L%%\?*}" "https://accounts.google.com/o/oauth2/v2/auth" "Google'a"
for p in "code_challenge_method=S256" "response_type=code" "prompt=select_account" "client_id=test-client"; do
  ok "$(grep -qF "$p" <<<"$L" && echo V || echo Y)" V "$p"
done
ok "$(grep -qF "redirect_uri=http%3A%2F%2F$(sed 's/:/%3A/' <<<"${BG#http://}")%2Fapi%2Fauth%2Fcallback" <<<"$L" && echo V || echo Y)" V "redirect_uri"
ok "$(grep -ci '^set-cookie: oauth=.*HttpOnly' <<<"$H")" 1 "oauth cerezi"
ok "$(code -H "X-Real-IP: 10.0.0.1" "$BG/api/auth/google?next=evil.com")" 400 "serbest hedef yok"

t google_callback_state
STATE=$(sed -n 's/.*[?&]state=\([^&]*\).*/\1/p' <<<"$L")
ok "$(loc -b "$J/g" -H "X-Real-IP: 10.0.0.1" "$BG/api/auth/callback?code=x&state=baska")" "$BG/welcome?error=failed" "state uyusmaz"
ok "$(loc -H "X-Real-IP: 10.0.0.1" "$BG/api/auth/callback?code=x&state=$STATE")" "$BG/welcome?error=failed" "cerezsiz"
ok "$(loc -b "$J/g" -H "X-Real-IP: 10.0.0.1" "$BG/api/auth/callback?error=access_denied&state=$STATE")" "$BG/welcome?error=cancelled" "vazgecti"
ok "$(DB "select count(*) from security_events where event_type='login_denied' and detail like 'oauth:%state%'")" 2 "denetim izi"

t google_callback_reaches_google
# Dogru state + uydurma kod: Google'in token ucu reddetmeli (TLS'in ve
# ag cikisinin kaniti). Oturum ACILMAMALI.
H2=$(curl -s -D - -o /dev/null -c "$J/g2" -H "X-Real-IP: 10.0.0.2" "$BG/api/auth/google?next=app")
S2=$(grep -i '^location:' <<<"$H2" | tr -d '\r' | sed -n 's/.*[?&]state=\([^&]*\).*/\1/p')
ok "$(loc -b "$J/g2" -c "$J/g2" -H "X-Real-IP: 10.0.0.2" "$BG/api/auth/callback?code=uydurma&state=$S2")" "$BG/welcome?error=failed" "sahte kod"
ok "$(DB "select count(*) from security_events where detail like 'oauth: token status%'")" 1 "Google reddetti (TLS calisiyor)"
ok "$(curl -s -b "$J/g2" "$BG/api/me" | jq -r .user)" null "oturum yok"

t login_rate_limit
for _ in $(seq 10); do curl -s -o /dev/null -H "X-Real-IP: 10.9.9.9" "$BG/api/auth/google?next=app"; done
ok "$(loc -H "X-Real-IP: 10.9.9.9" "$BG/api/auth/google?next=app")" "$BG/welcome?error=rate_limited" "11. istek"
ok "$(loc -H "X-Real-IP: 10.9.9.8" "$BG/api/auth/google?next=app" | cut -c1-35)" "https://accounts.google.com/o/oauth" "baska IP etkilenmez"

if [ -n "${BL:-}" ]; then
t llm_live
# Anahtarli surec + sahte OpenRouter (tools/openrouter_stub.py): kayit, maliyet, limit,
# Dene, hata izi, istem, govde uc uca. BL yoksa (vm_test) atlanir.
gl(){ curl -s -b "$J/$1" "$BL$2"; }
wl(){ curl -s -b "$J/$1" -X "$2" -H "X-CSRF-Token: $3" -H 'Content-Type: application/json' -d "$5" "$BL$4"; }
PG=/api/admin/llm/profiles/$GEN
TS=/api/admin/llm/tasks/material_suggestions
PS=/api/admin/llm/prompts/material_suggestions
TRY=/api/admin/llm/try
tryb(){ printf '{"feature":"material_suggestions","profile_id":"%s"%s,"input":%s}' "$1" "$2" "$SAMPLE"; }
R=$(wl w POST "$WT" "/api/events/$EVID/material-suggestions" '{}')
ok "$(jq -r '[.items[0].name, (.items|length), (.batch_id|length)]|@csv' <<<"$R")" '"Servo motor",2,36' "oneri geldi"
ok "$(DB "select concat_ws(',', status, cost_usd, asked, kept, prompt_tokens, user_id = '$SELIN', event_id = '$EVID', is_try, batch_id is not null, profile_id = '$GEN') from llm_calls where feature='material_suggestions'")" "ok,0.004,2,2,120,t,t,f,t,t" "cagri kaydi (profilli)"
ok "$(gl w /api/admin/llm/status | jq -r '.services|map(.on)|all')" true "anahtarli: servisler acik"
# Oneri kaydi (spec/79 §9.1): her oneri satir; kabul kalemi ai dogurur, ret sonraki partiden duser.
SID1=$(jq -r '.items[0].id' <<<"$R"); SID2=$(jq -r '.items[1].id' <<<"$R")
ok "$(DB "select count(*) || ',' || bool_and(status = 'pending') from material_suggestions where batch_id = (select batch_id from llm_calls where feature='material_suggestions')")" "2,true" "oneriler bekliyor olarak kaydedildi"
wl w POST "$WT" "/api/events/$EVID/materials" "{\"name\":\"Servo motor\",\"suggestion_id\":\"$SID1\"}" >/dev/null
ok "$(DB "select concat_ws(',', s.status, m.origin, s.decided_by = '$SELIN') from material_suggestions s join materials m on m.id = s.material_id where s.id = '$SID1'")" "accepted,ai,t" "kabul: kalem ai, oneriye bagli"
ok "$(wl w POST "$WT" "/api/events/$EVID/material-suggestions/$SID2/reject" '{}')" "" "ret 204"
ok "$(DB "select status from material_suggestions where id = '$SID2'")" rejected "ret kaydedildi"
ok "$(wl w POST "$WT" "/api/events/$EVID/material-suggestions/$SID2/reject" '{}' | jq -r .error)" suggestion_decided "karara baglanmis oneri 409"
ok "$(wl w POST "$WT" "/api/events/$EVID/materials" "{\"name\":\"Havya istasyonu\",\"suggestion_id\":\"$SID2\"}" | jq -r .error)" suggestion_decided "reddedilen kabul edilemez"
ok "$(DB "select count(*) from materials where name = 'Havya istasyonu'")" 0 "basarisiz kabul kalem birakmaz"
ok "$(wl w POST "$WT" "/api/events/$EVID/material-suggestions/$(uuidgen | tr A-Z a-z)/reject" '{}' | jq -r .error)" not_found "bilinmeyen oneri"
ok "$(wl w POST "$WT" "/api/events/$EVID/material-suggestions" '{}' | jq -r '.items|length')" 0 "kabul edilen ve DB'de reddedilen tekrar onerilmez"
wl w POST "$WT" "/api/events/$EVID/materials" '{"name":"Elle kalem"}' >/dev/null
ok "$(DB "select origin from materials where name = 'Elle kalem'")" manual "elle eklenen manual"
DB "delete from materials where name in ('Servo motor', 'Elle kalem')" >/dev/null
ok "$(DB "select material_id is null and status = 'accepted' from material_suggestions where id = '$SID1'")" t "kalem silinse de kabul kalir"
# Dolar tavani: profilin son saatteki harcamasi (0.004) tavana ulasti -> 429, limit satiri.
wl w POST "$WT" $PG/limits '{"window_minutes":60,"usd":0.004}' >/dev/null
ok "$(wl w POST "$WT" "/api/events/$EVID/material-suggestions" '{}' | jq -r .error)" suggest_limit "tavan doldu"
ok "$(DB "select count(*) from llm_calls where status='limit'")" 1 "limit satiri"
ok "$(gl w /api/admin/llm/limits | jq -r '.[0].spent')" 0.008 "harcanan gorunur (iki oneri partisi)"
DB "delete from llm_limits" >/dev/null
# Kalite kapisi ayni yoldan: kim, karar, maliyet bilinmiyor (sahte model hep gecer).
wl n POST "$NT" /api/records "{\"kind\":\"task\",\"title\":\"Kapi denemesi\",\"description\":\"Sponsor gorusmesi icin sunum hazirlanacak ve cuma gunu paylasilacak.\",\"unit_id\":\"$UNIT\"}" >/dev/null
ok "$(DB "select concat_ws(',', status, outcome, user_id = '$DENIZ', cost_usd is null, model, profile_id = '$KARAR') from llm_calls where feature='quality_gate'")" "ok,pass,t,t,respan/span-01-lite,t" "kapi cagrisi kaydi"
R=$(wl w POST "$WT" $TRY "{\"feature\":\"quality_gate\",\"profile_id\":\"$KARAR\",\"model\":\"typesafe/jev-router\",\"input\":{\"kind\":\"entry\",\"state\":\"Başlık: x\\nAçıklama: y\"}}")
ok "$(jq -r '[.ok, .output.outcome, .trace.outcome]|@csv' <<<"$R")" 'true,"pass","pass"' "kapi Dene"
ok "$(wl w POST "$WT" $TRY "{\"feature\":\"quality_gate\",\"profile_id\":\"$GEN\",\"input\":{}}" | jq -r .error)" llm_profile_mismatch "Dene: gorev ve profil turu ayni olmali"
# Dene: tam iz cevapta, kisa iz kayitta; gecen Dene profil modelini degistirmeyi acar.
R=$(wl w POST "$WT" $TRY "$(tryb "$GEN" ',"model":"stub/bad"')")
ok "$(jq -r '[.ok, .trace.status, .trace.http_status, (.raw|contains("No endpoints"))]|@csv' <<<"$R")" 'false,"http",400,true' "hata izi"
ok "$(DB "select concat_ws('|', is_try, status, error) from llm_calls where model='stub/bad'")" "t|http|400: No endpoints found that support response_format (Stub)" "kisa iz kayitta"
ok "$(wl w POST "$WT" $TRY "$(tryb "$GEN" ',"model":"stub/garbled"')" | jq -r .trace.status)" parse "JSON olmayan cevap"
ok "$(wl w PUT "$WT" $PG '{"name":"Genel amaçlı","model":"stub/good"}' | jq -r .error)" llm_model_untested "denenmemis model"
R=$(wl w POST "$WT" $TRY "$(tryb "$GEN" ',"model":"stub/good","batch":3')")
ok "$(jq -r '[.ok, (.output.items|length), .trace.cost_usd, (.request.messages|length), (tostring|contains("stub-key"))]|@csv' <<<"$R")" 'true,2,0.004,2,false' "Dene: cikti, maliyet, istek; anahtar yok"
# Gelismis: saglayici secimi ve ornekleme parametresi istege gider; gecersiz saglayici adi 400.
ADV='"params":{"top_p":0.9,"provider":{"only":["relace"],"allow_fallbacks":false}}'
ok "$(wl w POST "$WT" $TRY "$(tryb "$GEN" ",\"model\":\"stub/good\",$ADV")" | jq -c '[.request.top_p, .request.provider]')" '[0.9,{"allow_fallbacks":false,"only":["relace"],"require_parameters":true}]' "Dene: saglayici ve parametre istekte"
ok "$(wl w POST "$WT" $TRY "$(tryb "$GEN" ',"params":{"provider":{"sort":"fastest"}}')" | jq -r .error)" llm_params_invalid "gecersiz saglayici siralamasi"
ok "$(wl w PUT "$WT" $PG '{"name":"Genel amaçlı","model":"stub/good"}' | jq -r '[.model, (.tested_at!=null)]|@csv')" '"stub/good",true' "denenmis model profile kaydedildi"
ok "$(wl w PUT "$WT" $TS "{\"profile_id\":\"$GEN\",\"enabled\":true,\"store_bodies\":true}" | jq -r '[.effective.model, .effective.store_bodies]|@csv')" '"stub/good",true' "gorev profilin modelini alir; govde acik"
ok "$(DB "select count(*) from security_events where event_type='llm_bodies_on'")" 1 "govde saklama denetim izi"
DESC0=$(DB "select coalesce(description,'') from events where id='$EVID'")
DB "update events set description='robot kolu yapimi' where id='$EVID'" >/dev/null
wl w POST "$WT" "/api/events/$EVID/material-suggestions" '{}' >/dev/null
DB "update events set description=nullif('$DESC0','') where id='$EVID'" >/dev/null
CID=$(DB "select id from llm_calls where model='stub/good' and not is_try")
R=$(gl w "/api/admin/llm/calls/$CID")
ok "$(jq -r '[.has_body, .request.model, (.response|contains("Servo")), (tostring|contains("stub-key"))]|@csv' <<<"$R")" 'true,"stub/good",true,false' "govde saklandi, anahtar yok"
ok "$(jq -r '.request.messages[1].content|contains("robot kolu")' <<<"$R")" true "oneri bayraksiz: ayar acikken serbest metin gider"
# Gorevi baska profile baglamak o profille gecen bir Dene ister.
DES=$(wl w POST "$WT" /api/admin/llm/profiles '{"name":"Tasarım","endpoint":"chat","model":"stub/design"}' | jq -r .id)
ok "$(wl w PUT "$WT" $TS "{\"profile_id\":\"$DES\",\"enabled\":true,\"store_bodies\":false}" | jq -r .error)" llm_profile_untested "denenmemis profile baglanmaz"
wl w POST "$WT" $TRY "$(tryb "$DES" '')" >/dev/null
ok "$(wl w PUT "$WT" $TS "{\"profile_id\":\"$DES\",\"enabled\":true,\"store_bodies\":false}" | jq -r '[.profile.name, .effective.model]|@csv')" '"Tasarım","stub/design"' "denenmis profile baglandi"
ok "$(wl w PUT "$WT" $TS "{\"profile_id\":\"$GEN\",\"enabled\":true,\"store_bodies\":false}" | jq -r .profile.name)" "Genel amaçlı" "geri donus (Genel amacli bu gorevle denenmisti)"
# Istem: denenmeden etkinlesmez; Dene secilen surumle gider.
wl w POST "$WT" $PS '{"body":"Suggest at most `max_items` materials as JSON."}' >/dev/null
ok "$(wl w PUT "$WT" $PS/active '{"version":1}' | jq -r .error)" llm_prompt_untested "denenmemis istem"
R=$(wl w POST "$WT" $TRY "$(tryb "$GEN" ',"prompt_version":1')")
ok "$(jq -r '.request.messages[0].content' <<<"$R")" 'Suggest at most `max_items` materials as JSON.' "Dene secilen istemle"
ok "$(wl w PUT "$WT" $PS/active '{"version":1}' | jq -r .active)" 1 "denenmis istem etkin"
# Yonetimden kapatilan gorev: /api/meta kapali der, uc 503.
wl w PUT "$WT" $TS "{\"profile_id\":\"$GEN\",\"enabled\":false,\"store_bodies\":false}" >/dev/null
ok "$(gl w /api/meta | jq -r '.external_off|index("suggest")!=null')" true "meta: kapali"
ok "$(wl w POST "$WT" "/api/events/$EVID/material-suggestions" '{}' | jq -r .error)" suggest_unavailable "kapali gorev"
ok "$(gl w /api/admin/llm/key | jq -r '[.off, .data.limit_remaining]|@csv')" 'false,9.5' "anahtar kullanimi"
ok "$(gl w /api/admin/llm/models | jq -r '[(.models|length), (.models[]|select(.id=="typesafe/jev-router")|.prompt_per_m)]|@csv')" '2,' "model listesi, degisken fiyat bos"
DB "delete from llm_calls; update llm_tasks set prompt_version = null, enabled = true; delete from llm_prompts" >/dev/null
fi

# Yazici asenkron: tum beklenen takim olaylari icin sinirli bekleme.
t domain_events_persisted
for _ in $(seq 50); do
  EVENT_COUNTS=$(DB "select concat_ws(',',
    (select count(*) from domain_events where entity='team' and verb='added' and entity_id='$TID'),
    (select count(*) from domain_events where entity='team_node' and entity_id='$TID'),
    (select count(*) from domain_events where entity='team' and verb='changed' and entity_id='$TID'),
    (select count(*) from domain_events where entity='team' and verb='deleted' and entity_id='$TID2'),
    (select count(*) from domain_events where entity='pillar' and verb='added' and entity_id='$PID'),
    (select count(*) from domain_events where entity='pillar' and verb='changed' and entity_id='$PID'),
    (select count(*) from domain_events where entity='pillar' and verb='deleted' and entity_id='$PID'),
    (select count(*) from domain_events where entity='team' and entity_id='$PTID'))")
  [ "$EVENT_COUNTS" = '1,2,3,1,1,6,1,0' ] && break
  sleep 0.1
done
ok "$EVENT_COUNTS" '1,2,3,1,1,6,1,0' "team/pillar servis olaylari; ic Team olayi yok"

printf '\n  \033[32mgecen=%s\033[0m  kalan=%s\n' "$P" "$F"
[ "$F" = 0 ]
