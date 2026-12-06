-- Yerel gelistirme tohumu. VAROLAN VERIYI SILER.
-- Ilk hali tools/gen_seed.py ile Python arsivinden uretildi; arsiv kaldirildi,
-- kaynak artik BU DOSYA (elle duzenlenir). Testler basliklara bakiyor
-- ("Bütçe onayı 6 gündür bekliyor") — var olan satirlarin metnini degistirme.

-- Kokler (Birimler, Etkinlik Turleri, Etkinlik Yerleri) GOCUN (spec/74):
-- tohum yalniz Birimler'in ICINI yeniden kurar; etkinlik turleri/yerleri kalir.
-- `users` TRUNCATE edilmez: cascade `nodes`'u da (created_by FK) bosaltip
-- kokleri silerdi. Kullanicilar DELETE ile (FK kurallari: created_by null olur).
truncate teams, team_members, team_nodes, pillars, chats, records,
         record_participants, actions, cards, messages, activity
  restart identity cascade;
delete from users;
delete from nodes where parent_id = (select id from nodes where key = 'units');

-- === kullanicilar ===
insert into users (id,email,name,color,is_admin,created_at) values ('075deca4-2769-59ea-ace4-039eed00ca23','efe@ekiptakip.local','Efe','#5b8cff',false,now() - interval '10 day');
insert into users (id,email,name,color,is_admin,created_at) values ('4f5c8d98-3962-5a7d-b38f-c4a7b023d676','selin@ekiptakip.local','Selin','#e5484d',true,now() - interval '9 day');
insert into users (id,email,name,color,is_admin,created_at) values ('7a995bfb-9114-538d-b999-14fa104f12a6','deniz@ekiptakip.local','Deniz','#d99a2b',false,now() - interval '8 day');
-- yetkisiz/iliskisiz kullanici senaryolari icin (hicbir dal izni yok)
insert into users (id,email,name,color,is_admin,created_at) values ('6a39d915-1ee4-44d2-b14b-323d87a5828e','ayse@ekiptakip.local','Ayşe','#2f9e8f',false,now() - interval '7 day');
insert into users (id,email,name,color,is_admin,created_at) values ('84f19ab9-1788-4761-9181-2ac9f0b7a436','mert@ekiptakip.local','Mert','#c2410c',false,now() - interval '6 day');
insert into users (id,email,name,color,is_admin,created_at) values ('8bb5cdb7-eabe-444b-bce5-350d58d623e8','zeynep@ekiptakip.local','Zeynep','#a21caf',false,now() - interval '5 day');
insert into users (id,email,name,color,is_admin,created_at) values ('f1b9e26d-3b3f-40db-a500-f25a3bd05c2c','can@ekiptakip.local','Can','#4d7c0f',false,now() - interval '4 day');
-- telefon: OTF formunda etkinlik sorumlusunun telefonu profilden gelir
update users set phone = v.phone from (values
  ('075deca4-2769-59ea-ace4-039eed00ca23'::uuid, '0532 111 22 33'),
  ('4f5c8d98-3962-5a7d-b38f-c4a7b023d676'::uuid, '0533 222 33 44'),
  ('7a995bfb-9114-538d-b999-14fa104f12a6'::uuid, '0535 333 44 55'),
  ('6a39d915-1ee4-44d2-b14b-323d87a5828e'::uuid, '0536 444 55 66'),
  ('84f19ab9-1788-4761-9181-2ac9f0b7a436'::uuid, '0537 555 66 77'),
  ('8bb5cdb7-eabe-444b-bce5-350d58d623e8'::uuid, '0538 666 77 88')
) as v(id, phone) where users.id = v.id;

-- === agac ===
insert into nodes (id,parent_id,name,node_type,sort_order) values ('a9394863-062f-5089-abd3-2a8c418fb542',(select id from nodes where key = 'units'),'Yıllık Bayi Toplantısı 2026','generic',0);
insert into nodes (id,parent_id,name,node_type,sort_order) values ('bbaee7a5-07f1-5b7d-875a-59fc6942a231','a9394863-062f-5089-abd3-2a8c418fb542','Malzeme Temini','generic',1);
insert into nodes (id,parent_id,name,node_type,sort_order) values ('57494550-15de-5aa6-9802-a5252f8f1e4a','bbaee7a5-07f1-5b7d-875a-59fc6942a231','Bütçe Onayı','step',2);
insert into nodes (id,parent_id,name,node_type,sort_order) values ('dd5ed529-e44d-54f6-afba-b218e4cbfaf8','bbaee7a5-07f1-5b7d-875a-59fc6942a231','Tedarikçi Seçimi','step',3);
insert into nodes (id,parent_id,name,node_type,sort_order) values ('06bae0c1-8cee-56db-bcfa-bdd35369822b','bbaee7a5-07f1-5b7d-875a-59fc6942a231','Sevkiyat & Teslim','step',4);
insert into nodes (id,parent_id,name,node_type,sort_order) values ('5827deb7-728d-5db6-9f39-14c104a85839','a9394863-062f-5089-abd3-2a8c418fb542','Mekan & Lojistik','generic',5);
insert into nodes (id,parent_id,name,node_type,sort_order) values ('41eee365-69dd-5754-aa3f-56db46389a7b','5827deb7-728d-5db6-9f39-14c104a85839','Salon Sözleşmesi','step',6);
insert into nodes (id,parent_id,name,node_type,sort_order) values ('8faf733b-1edf-5a47-ae49-21ae9e0aff78','5827deb7-728d-5db6-9f39-14c104a85839','Ulaşım & Konaklama','step',7);
insert into nodes (id,parent_id,name,node_type,sort_order) values ('3db083eb-480d-5074-a404-3ccaef898c23','a9394863-062f-5089-abd3-2a8c418fb542','İletişim & Tanıtım','generic',8);
insert into nodes (id,parent_id,name,node_type,sort_order) values ('e808326b-48df-5fb9-8fe5-91e41393c264',(select id from nodes where key = 'units'),'Üretim Hattı A','cell',9);
insert into nodes (id,parent_id,name,node_type,sort_order) values ('cb696ac4-63d5-5367-910e-029cc36793ef','e808326b-48df-5fb9-8fe5-91e41393c264','Dolum Makinesi','machine',10);
insert into nodes (id,parent_id,name,node_type,sort_order) values ('dfdd0adf-007d-5313-8641-4d93eab19700','cb696ac4-63d5-5367-910e-029cc36793ef','Kapak Ünitesi','machine',11);
insert into nodes (id,parent_id,name,node_type,sort_order) values ('47faa240-5071-59ad-95c3-4660ae2ff476','cb696ac4-63d5-5367-910e-029cc36793ef','Etiketleme Ünitesi','machine',12);

-- === dal izinleri (v1: users.scope_node_id) ===
insert into user_node_scopes (user_id,node_id) values ('075deca4-2769-59ea-ace4-039eed00ca23','bbaee7a5-07f1-5b7d-875a-59fc6942a231');
insert into user_scopes (user_id,scope) values ('075deca4-2769-59ea-ace4-039eed00ca23','edit_nodes');
insert into user_node_scopes (user_id,node_id) values ('7a995bfb-9114-538d-b999-14fa104f12a6','e808326b-48df-5fb9-8fe5-91e41393c264');
insert into user_scopes (user_id,scope) values ('7a995bfb-9114-538d-b999-14fa104f12a6','edit_nodes');

-- === takimlar (her birine bir chats satiri) ===
insert into chats (id) values ('83bcd37e-650a-5353-9e33-67d5cebd01e4');
insert into teams (id,name,description,chat_id,color) values ('2ebfe4f2-d0cc-5e82-9579-059601fe9275','Tasarım','Görsel üretim: afiş, sosyal medya, sahne tasarımı.','83bcd37e-650a-5353-9e33-67d5cebd01e4','#8e6bff');
insert into chats (id) values ('3673b099-afa3-5af3-bedb-d9834935206f');
insert into teams (id,name,description,chat_id,color) values ('b7d5cc5f-ef59-594b-a67a-6a356fd372f3','Maliye','Bütçe, onay akışları ve ödemeler.','3673b099-afa3-5af3-bedb-d9834935206f','#1c8a5b');
insert into chats (id) values ('19a11e32-eeac-511e-bb5a-3bced961cd5a');
insert into teams (id,name,description,chat_id,color) values ('fc8b1cd5-7c9f-53c6-a2cc-978a9bec79a5','Satın Alım','Tedarikçi seçimi, sözleşme ve sevkiyat takibi.','19a11e32-eeac-511e-bb5a-3bced961cd5a','#b4501a');
insert into team_members (team_id,user_id,role) values ('2ebfe4f2-d0cc-5e82-9579-059601fe9275','075deca4-2769-59ea-ace4-039eed00ca23','lead');
insert into team_members (team_id,user_id,role) values ('2ebfe4f2-d0cc-5e82-9579-059601fe9275','4f5c8d98-3962-5a7d-b38f-c4a7b023d676','mentor');
insert into team_members (team_id,user_id,role) values ('b7d5cc5f-ef59-594b-a67a-6a356fd372f3','4f5c8d98-3962-5a7d-b38f-c4a7b023d676','lead');
insert into team_members (team_id,user_id,role) values ('b7d5cc5f-ef59-594b-a67a-6a356fd372f3','075deca4-2769-59ea-ace4-039eed00ca23','member');
insert into team_members (team_id,user_id,role) values ('fc8b1cd5-7c9f-53c6-a2cc-978a9bec79a5','7a995bfb-9114-538d-b999-14fa104f12a6','member');
insert into team_members (team_id,user_id,role) values ('fc8b1cd5-7c9f-53c6-a2cc-978a9bec79a5','075deca4-2769-59ea-ace4-039eed00ca23','member');
-- Ayse Tasarim, Mert Satin Alim, Zeynep Maliye; Can takimsiz (yeni gelen)
insert into team_members (team_id,user_id,role) values ('2ebfe4f2-d0cc-5e82-9579-059601fe9275','6a39d915-1ee4-44d2-b14b-323d87a5828e','member');
insert into team_members (team_id,user_id,role) values ('fc8b1cd5-7c9f-53c6-a2cc-978a9bec79a5','84f19ab9-1788-4761-9181-2ac9f0b7a436','lead');
insert into team_members (team_id,user_id,role) values ('b7d5cc5f-ef59-594b-a67a-6a356fd372f3','8bb5cdb7-eabe-444b-bce5-350d58d623e8','member');

-- === takim <-> agac baglari (team_nodes, spec/22) ===
insert into team_nodes (team_id,node_id) values ('b7d5cc5f-ef59-594b-a67a-6a356fd372f3','57494550-15de-5aa6-9802-a5252f8f1e4a');
insert into team_nodes (team_id,node_id) values ('fc8b1cd5-7c9f-53c6-a2cc-978a9bec79a5','dd5ed529-e44d-54f6-afba-b218e4cbfaf8');
insert into team_nodes (team_id,node_id) values ('fc8b1cd5-7c9f-53c6-a2cc-978a9bec79a5','06bae0c1-8cee-56db-bcfa-bdd35369822b');
insert into team_nodes (team_id,node_id) values ('2ebfe4f2-d0cc-5e82-9579-059601fe9275','3db083eb-480d-5074-a404-3ccaef898c23');

-- === pillar'lar (her birinin OZEL takimi + sohbeti) ===
insert into chats (id) values ('e06edac5-43c7-54fe-bb16-709e29993e6c');
insert into teams (id,name,description,chat_id,color) values ('d615f71d-4e38-5eb1-b9ec-fa10341c9d16','Güvenlik','İş güvenliği pillar''ı.','e06edac5-43c7-54fe-bb16-709e29993e6c','#d13350');
insert into pillars (id,name,description,color,team_id,sort_order) values ('d8f95951-d7a9-51a0-9010-0aa28a8115c8','Güvenlik','İş güvenliği pillar''ı.','#d13350','d615f71d-4e38-5eb1-b9ec-fa10341c9d16',0);
insert into chats (id) values ('f8d3a04f-804f-5813-85bc-6bdd53c0f89b');
insert into teams (id,name,description,chat_id,color) values ('5aaca90a-6a2c-5366-8b7d-4af9b8039dc2','Kalite','Kalite pillar''ı.','f8d3a04f-804f-5813-85bc-6bdd53c0f89b','#2c74ad');
insert into pillars (id,name,description,color,team_id,sort_order) values ('b3ee4ed6-ec9c-52ff-8cd4-326d0d6e31dc','Kalite','Kalite pillar''ı.','#2c74ad','5aaca90a-6a2c-5366-8b7d-4af9b8039dc2',1);
insert into team_members (team_id,user_id,role) values ('d615f71d-4e38-5eb1-b9ec-fa10341c9d16','7a995bfb-9114-538d-b999-14fa104f12a6','lead');
insert into team_members (team_id,user_id,role) values ('d615f71d-4e38-5eb1-b9ec-fa10341c9d16','4f5c8d98-3962-5a7d-b38f-c4a7b023d676','member');
insert into team_members (team_id,user_id,role) values ('5aaca90a-6a2c-5366-8b7d-4af9b8039dc2','075deca4-2769-59ea-ace4-039eed00ca23','lead');
insert into team_members (team_id,user_id,role) values ('5aaca90a-6a2c-5366-8b7d-4af9b8039dc2','7a995bfb-9114-538d-b999-14fa104f12a6','mentor');

-- === kayitlar ===
-- records.chat_id NOT NULL: sohbet kayitla AYNI islemde dogar.
insert into chats (id) values ('fb54605c-bdd8-5c5b-9415-a1b83d9eedd8');
insert into records (id,unit_id,team_id,chat_id,kind,title,description,status,priority,owner_id,created_by,due_date,created_at,updated_at) values ('556094c3-7ade-5964-988d-a848ac5778ef','57494550-15de-5aa6-9802-a5252f8f1e4a','b7d5cc5f-ef59-594b-a67a-6a356fd372f3','fb54605c-bdd8-5c5b-9415-a1b83d9eedd8','issue','Bütçe onayı 6 gündür bekliyor','Finans departmanı onay vermeden tedarikçi ile sözleşme imzalanamıyor. Zincirin tamamı bekliyor.','open','critical','7a995bfb-9114-538d-b999-14fa104f12a6','4f5c8d98-3962-5a7d-b38f-c4a7b023d676',date '2026-09-04',timestamptz '2026-09-08T04:31:03.408342+00:00',timestamptz '2026-09-20T04:11:03.408439+00:00');
insert into record_participants (record_id,user_id) values ('556094c3-7ade-5964-988d-a848ac5778ef','7a995bfb-9114-538d-b999-14fa104f12a6');
insert into record_participants (record_id,user_id) values ('556094c3-7ade-5964-988d-a848ac5778ef','4f5c8d98-3962-5a7d-b38f-c4a7b023d676');
insert into record_participants (record_id,user_id) values ('556094c3-7ade-5964-988d-a848ac5778ef','075deca4-2769-59ea-ace4-039eed00ca23');
insert into chats (id) values ('37d08cb0-acd8-548e-918c-8429c64c5bee');
insert into records (id,unit_id,team_id,chat_id,kind,title,description,status,priority,owner_id,created_by,due_date,created_at,updated_at) values ('9305276f-2d38-518a-adb9-ef4cbca5051b','06bae0c1-8cee-56db-bcfa-bdd35369822b','fc8b1cd5-7c9f-53c6-a2cc-978a9bec79a5','37d08cb0-acd8-548e-918c-8429c64c5bee','issue','Sevkiyat tarihi etkinlikten sonraya düşüyor','Tedarikçi teslim tarihi 3 Eylül; etkinlik 28 Ağustos.','in_progress','critical','075deca4-2769-59ea-ace4-039eed00ca23','075deca4-2769-59ea-ace4-039eed00ca23',date '2026-09-10',timestamptz '2026-09-09T04:31:03.408442+00:00',timestamptz '2026-09-20T01:31:03.408443+00:00');
insert into record_participants (record_id,user_id) values ('9305276f-2d38-518a-adb9-ef4cbca5051b','075deca4-2769-59ea-ace4-039eed00ca23');
insert into record_participants (record_id,user_id) values ('9305276f-2d38-518a-adb9-ef4cbca5051b','4f5c8d98-3962-5a7d-b38f-c4a7b023d676');
insert into chats (id) values ('9347d7b4-42b1-582a-a88f-0408878c2309');
insert into records (id,unit_id,team_id,chat_id,kind,title,description,status,priority,owner_id,created_by,due_date,created_at,updated_at) values ('e7819ffb-890e-57cf-a535-a34db36d5af3','dfdd0adf-007d-5313-8641-4d93eab19700',null,'9347d7b4-42b1-582a-a88f-0408878c2309','task','Kapak Ünitesi — tekrar eden kayıp','3 DMS kaydından açıldı. Tekrar eden duruş, LE''ye taşınması değerlendiriliyor.','pending','high','7a995bfb-9114-538d-b999-14fa104f12a6','4f5c8d98-3962-5a7d-b38f-c4a7b023d676',null,timestamptz '2026-09-12T04:31:03.408444+00:00',timestamptz '2026-09-19T23:31:03.408445+00:00');
insert into record_participants (record_id,user_id) values ('e7819ffb-890e-57cf-a535-a34db36d5af3','7a995bfb-9114-538d-b999-14fa104f12a6');
insert into chats (id) values ('d369df23-d89b-54e9-a6b2-8734060bc43f');
insert into records (id,unit_id,team_id,chat_id,kind,title,description,status,priority,owner_id,created_by,due_date,created_at,updated_at) values ('f78ab92f-f2a8-5002-ad5b-2abc9c2d3589','57494550-15de-5aa6-9802-a5252f8f1e4a','b7d5cc5f-ef59-594b-a67a-6a356fd372f3','d369df23-d89b-54e9-a6b2-8734060bc43f','task','Onay akışına vekalet mekanizması ekle','CFO izindeyken onay zinciri duruyor; vekalet tanımı gerekiyor.','in_progress','medium','075deca4-2769-59ea-ace4-039eed00ca23','4f5c8d98-3962-5a7d-b38f-c4a7b023d676',null,timestamptz '2026-09-14T04:31:03.408446+00:00',timestamptz '2026-09-19T02:31:03.408446+00:00');
insert into record_participants (record_id,user_id) values ('f78ab92f-f2a8-5002-ad5b-2abc9c2d3589','075deca4-2769-59ea-ace4-039eed00ca23');
insert into record_participants (record_id,user_id) values ('f78ab92f-f2a8-5002-ad5b-2abc9c2d3589','4f5c8d98-3962-5a7d-b38f-c4a7b023d676');
insert into chats (id) values ('77a5053c-6b77-58a0-a6f8-4d890a9787ff');
insert into records (id,unit_id,team_id,chat_id,kind,title,description,status,priority,owner_id,created_by,due_date,created_at,updated_at) values ('2e1b1635-e910-5381-94c7-6779396b5de0','dd5ed529-e44d-54f6-afba-b218e4cbfaf8','fc8b1cd5-7c9f-53c6-a2cc-978a9bec79a5','77a5053c-6b77-58a0-a6f8-4d890a9787ff','issue','Tedarikçi teklifleri karşılaştırılamıyor','Üç teklif farklı formatta geldi; kıyas tablosu çıkarılamıyor.','open','medium','075deca4-2769-59ea-ace4-039eed00ca23','075deca4-2769-59ea-ace4-039eed00ca23',null,timestamptz '2026-09-13T04:31:03.408447+00:00',timestamptz '2026-09-18T04:31:03.408448+00:00');
insert into record_participants (record_id,user_id) values ('2e1b1635-e910-5381-94c7-6779396b5de0','075deca4-2769-59ea-ace4-039eed00ca23');

-- === kayit <-> pillar (ortogonal) ===
update records set pillar_id = 'd8f95951-d7a9-51a0-9010-0aa28a8115c8' where id = '9305276f-2d38-518a-adb9-ef4cbca5051b';
update records set pillar_id = 'b3ee4ed6-ec9c-52ff-8cd4-326d0d6e31dc' where id = 'e7819ffb-890e-57cf-a535-a34db36d5af3';
update records set pillar_id = 'b3ee4ed6-ec9c-52ff-8cd4-326d0d6e31dc' where id = '2e1b1635-e910-5381-94c7-6779396b5de0';

-- === eylemler ===
insert into actions (record_id,title,owner_id,created_by,status,due_date,created_at) values ('556094c3-7ade-5964-988d-a848ac5778ef','CFO vekalet onayını IT üzerinden tamamlat','7a995bfb-9114-538d-b999-14fa104f12a6','4f5c8d98-3962-5a7d-b38f-c4a7b023d676','open',date '2026-09-22',timestamptz '2026-09-09T04:31:03.408452+00:00');
insert into actions (record_id,title,owner_id,created_by,status,due_date,created_at) values ('556094c3-7ade-5964-988d-a848ac5778ef','Tedarikçiden fiyat kilidi uzatması iste','075deca4-2769-59ea-ace4-039eed00ca23','4f5c8d98-3962-5a7d-b38f-c4a7b023d676','in_progress',date '2026-09-19',timestamptz '2026-09-10T04:31:03.408454+00:00');
insert into actions (record_id,title,owner_id,created_by,status,due_date,created_at) values ('2e1b1635-e910-5381-94c7-6779396b5de0','Teklifleri tek şablona geçir','075deca4-2769-59ea-ace4-039eed00ca23','075deca4-2769-59ea-ace4-039eed00ca23','closed',null,timestamptz '2026-09-14T04:31:03.408454+00:00');
insert into actions (record_id,title,owner_id,created_by,status,due_date,created_at) values ('9305276f-2d38-518a-adb9-ef4cbca5051b','Alternatif kargo firmalarından süre al',null,'075deca4-2769-59ea-ace4-039eed00ca23','open',date '2026-09-24',timestamptz '2026-09-18T04:31:03.408455+00:00');

-- === sohbet ve gunluk ===
-- events BOLUNDU: konusma -> messages, denetim -> activity (spec §5, §6).
insert into activity (chat_id,actor_id,verb,subject_label,detail,created_at) values ('fb54605c-bdd8-5c5b-9415-a1b83d9eedd8','4f5c8d98-3962-5a7d-b38f-c4a7b023d676','note','Bütçe onayı 6 gündür bekliyor','Selin bu hatayı açtı ve Deniz''e atadı',timestamptz '2026-09-08T04:31:03.408456+00:00');
insert into messages (chat_id,author_id,body,created_at) values ('fb54605c-bdd8-5c5b-9415-a1b83d9eedd8','4f5c8d98-3962-5a7d-b38f-c4a7b023d676','Deniz, finanstan dönüş var mı? Tedarikçi fiyat kilidi cuma bitiyor.',timestamptz '2026-09-08T04:39:03.408457+00:00');
insert into messages (chat_id,author_id,body,created_at) values ('fb54605c-bdd8-5c5b-9415-a1b83d9eedd8','7a995bfb-9114-538d-b999-14fa104f12a6','CFO izinde, vekaleten onay için IT''den yetki devri istedim.',timestamptz '2026-09-09T07:31:03.408458+00:00');
insert into activity (chat_id,actor_id,verb,subject_label,detail,created_at) values ('fb54605c-bdd8-5c5b-9415-a1b83d9eedd8',null,'note','Bütçe onayı 6 gündür bekliyor','Durum "Açık" olarak kaldı — 3 gündür hareket yok',timestamptz '2026-09-11T04:31:03.408458+00:00');
insert into messages (chat_id,author_id,body,created_at) values ('fb54605c-bdd8-5c5b-9415-a1b83d9eedd8','075deca4-2769-59ea-ace4-039eed00ca23','Bu bir DH kaydı ama üçüncü tekrar. Kapak Ünitesi''ndeki gibi LE''ye taşıyalım mı?',timestamptz '2026-09-20T04:11:03.408459+00:00');
insert into activity (chat_id,actor_id,verb,subject_label,detail,created_at) values ('37d08cb0-acd8-548e-918c-8429c64c5bee','075deca4-2769-59ea-ace4-039eed00ca23','note','Sevkiyat tarihi etkinlikten sonraya düşüyor','Efe bu hatayı açtı',timestamptz '2026-09-09T04:31:03.408459+00:00');
insert into messages (chat_id,author_id,body,created_at) values ('37d08cb0-acd8-548e-918c-8429c64c5bee','075deca4-2769-59ea-ace4-039eed00ca23','Bu aslında bütçe onayının türevi; zinciri o tutuyor.',timestamptz '2026-09-20T01:31:03.408460+00:00');
insert into activity (chat_id,actor_id,verb,subject_label,detail,created_at) values ('9347d7b4-42b1-582a-a88f-0408878c2309','4f5c8d98-3962-5a7d-b38f-c4a7b023d676','note','Kapak Ünitesi — tekrar eden kayıp','Selin bu görevi açtı ve Deniz''e atadı',timestamptz '2026-09-12T04:31:03.408460+00:00');
insert into messages (chat_id,author_id,body,created_at) values ('9347d7b4-42b1-582a-a88f-0408878c2309','7a995bfb-9114-538d-b999-14fa104f12a6','3 DMS kaydından açıldı, kök neden analizi bekliyor.',timestamptz '2026-09-19T23:31:03.408461+00:00');
insert into messages (chat_id,author_id,body,created_at) values ('d369df23-d89b-54e9-a6b2-8734060bc43f','4f5c8d98-3962-5a7d-b38f-c4a7b023d676','Standart şablon hazırlıyorum.',timestamptz '2026-09-19T02:31:03.408462+00:00');
insert into messages (chat_id,author_id,body,created_at) values ('77a5053c-6b77-58a0-a6f8-4d890a9787ff','075deca4-2769-59ea-ace4-039eed00ca23','Üç teklif farklı formatta geldi.',timestamptz '2026-09-18T04:31:03.408462+00:00');
insert into messages (chat_id,author_id,body,created_at) values ('3673b099-afa3-5af3-bedb-d9834935206f','4f5c8d98-3962-5a7d-b38f-c4a7b023d676','Bu hafta önceliğimiz bütçe onayı; vekalet çıkmazsa cuma eskale ediyoruz.',timestamptz '2026-09-18T04:31:03.408463+00:00');
insert into messages (chat_id,author_id,body,created_at) values ('3673b099-afa3-5af3-bedb-d9834935206f','075deca4-2769-59ea-ace4-039eed00ca23','Fiyat kilidi için tedarikçiyle konuştum, bir hafta daha var.',timestamptz '2026-09-19T00:31:03.408464+00:00');
insert into messages (chat_id,author_id,body,created_at) values ('19a11e32-eeac-511e-bb5a-3bced961cd5a','075deca4-2769-59ea-ace4-039eed00ca23','Alternatif kargo tekliflerini bugün topluyorum, akşam buraya bırakırım.',timestamptz '2026-09-19T22:31:03.408464+00:00');
insert into messages (chat_id,author_id,body,created_at) values ('83bcd37e-650a-5353-9e33-67d5cebd01e4','4f5c8d98-3962-5a7d-b38f-c4a7b023d676','Afiş taslakları hazır; ölçüler için Efe''den dönüş bekliyorum.',timestamptz '2026-09-17T04:31:03.408465+00:00');

-- === etkinlikler ===
-- Tarihler CURRENT_DATE'e gore: tohum hangi gun kosarsa kossun "Bu hafta",
-- "Yaklasan" ve "Gecmis" dolu kalir. Havuz = tarihsiz (date null). Her etkinligin
-- kendi sohbeti var (026). Turler ve yerler Etkinlik Yonetimi altindaki kokten
-- gelir; yer dugumleri sabit id ile (yeniden tohumda cift olmaz). Etkinlikler
-- truncate'in cascade'iyle silinir, tekrar eklenir.
insert into nodes (id,parent_id,name,node_type,sort_order) values
  ('1c000001-0000-4000-8000-000000000000',(select id from nodes where key = 'event_locations'),'Merkez Salon','location',0),
  ('1c000002-0000-4000-8000-000000000000',(select id from nodes where key = 'event_locations'),'Atölye 2','location',1),
  ('1c000003-0000-4000-8000-000000000000',(select id from nodes where key = 'event_locations'),'Kongre Merkezi','location',2),
  ('1c000004-0000-4000-8000-000000000000',(select id from nodes where key = 'event_locations'),'Dış saha','location',3)
on conflict (id) do nothing;

insert into chats (id) values
  ('cc000001-0000-4000-8000-000000000000'),('cc000002-0000-4000-8000-000000000000'),('cc000003-0000-4000-8000-000000000000'),
  ('cc000004-0000-4000-8000-000000000000'),('cc000005-0000-4000-8000-000000000000'),('cc000006-0000-4000-8000-000000000000'),
  ('cc000007-0000-4000-8000-000000000000'),('cc000008-0000-4000-8000-000000000000'),('cc000009-0000-4000-8000-000000000000'),
  ('cc00000a-0000-4000-8000-000000000000'),('cc00000b-0000-4000-8000-000000000000'),('cc00000c-0000-4000-8000-000000000000'),
  ('cc00000d-0000-4000-8000-000000000000');

-- kind_id: Etkinlik Turleri altindaki secenek; location_id: yer dugumu ya da null.
insert into events (id,title,status,priority,owner_id,date,start_time,location_id,attendees,description,created_by,chat_id,kind_id) values
  ('ee000001-0000-4000-8000-000000000000','Üç aylık performans değerlendirmesi','done','high','4f5c8d98-3962-5a7d-b38f-c4a7b023d676',current_date - 25,time '10:00','1c000001-0000-4000-8000-000000000000',12,'Ekip liderleriyle çeyrek sonu değerlendirmesi. Tutanak yazıldı.','075deca4-2769-59ea-ace4-039eed00ca23','cc000001-0000-4000-8000-000000000000',(select id from nodes where parent_id = (select id from nodes where key = 'event_types') and name = 'Toplantı')),
  ('ee000002-0000-4000-8000-000000000000','Güvenlik farkındalık eğitimi','done','medium','f1b9e26d-3b3f-40db-a500-f25a3bd05c2c',current_date - 12,time '14:00','1c000002-0000-4000-8000-000000000000',20,'Oltalama ve parola hijyeni. Katılım listesi kapatıldı.','075deca4-2769-59ea-ace4-039eed00ca23','cc000002-0000-4000-8000-000000000000',(select id from nodes where parent_id = (select id from nodes where key = 'event_types') and name = 'Eğitim')),
  ('ee000003-0000-4000-8000-000000000000','Ekip kahvaltısı','planning','medium','84f19ab9-1788-4761-9181-2ac9f0b7a436',current_date - 2,null,null,10,'Mekan kesinleşmedi, bütçe onayı bekleniyor.','075deca4-2769-59ea-ace4-039eed00ca23','cc000003-0000-4000-8000-000000000000',(select id from nodes where parent_id = (select id from nodes where key = 'event_types') and name = 'Sosyal')),
  ('ee000004-0000-4000-8000-000000000000','Tasarım sprint planlama','confirmed','high','075deca4-2769-59ea-ace4-039eed00ca23',current_date - 3,time '09:30','1c000001-0000-4000-8000-000000000000',8,'Afiş ve sosyal medya takvimi için sprint planı.','075deca4-2769-59ea-ace4-039eed00ca23','cc000004-0000-4000-8000-000000000000',(select id from nodes where parent_id = (select id from nodes where key = 'event_types') and name = 'Toplantı')),
  ('ee000005-0000-4000-8000-000000000000','Ekip yemeği','planning','low','8bb5cdb7-eabe-444b-bce5-350d58d623e8',current_date,null,null,9,'Bu akşam. Yer ve katılım listesi açık.','075deca4-2769-59ea-ace4-039eed00ca23','cc000005-0000-4000-8000-000000000000',(select id from nodes where parent_id = (select id from nodes where key = 'event_types') and name = 'Sosyal')),
  ('ee000006-0000-4000-8000-000000000000','Bölgesel tedarikçi konferansı','confirmed','critical','4f5c8d98-3962-5a7d-b38f-c4a7b023d676',current_date + 4,time '09:00','1c000003-0000-4000-8000-000000000000',150,'Tedarikçi ve lojistik ortaklarıyla yıllık buluşma.','075deca4-2769-59ea-ace4-039eed00ca23','cc000006-0000-4000-8000-000000000000',(select id from nodes where parent_id = (select id from nodes where key = 'event_types') and name = 'Konferans')),
  ('ee000007-0000-4000-8000-000000000000','Yeni ürün eğitimi','planning','high','075deca4-2769-59ea-ace4-039eed00ca23',current_date + 12,time '13:30','1c000002-0000-4000-8000-000000000000',15,'Yeni hat için operatör eğitimi.','075deca4-2769-59ea-ace4-039eed00ca23','cc000007-0000-4000-8000-000000000000',(select id from nodes where parent_id = (select id from nodes where key = 'event_types') and name = 'Eğitim')),
  ('ee000008-0000-4000-8000-000000000000','Tedarikçi saha ziyareti','idea','medium','f1b9e26d-3b3f-40db-a500-f25a3bd05c2c',current_date + 35,null,'1c000004-0000-4000-8000-000000000000',4,'Üretici tesisinde kalite kontrol süreçlerini yerinde görmek.','075deca4-2769-59ea-ace4-039eed00ca23','cc000008-0000-4000-8000-000000000000',(select id from nodes where parent_id = (select id from nodes where key = 'event_types') and name = 'Saha ziyareti')),
  ('ee000009-0000-4000-8000-000000000000','Bahar pikniği','idea','low','6a39d915-1ee4-44d2-b14b-323d87a5828e',current_date + 70,null,null,60,'Bahar başı, tüm birimler için açık piknik.','075deca4-2769-59ea-ace4-039eed00ca23','cc000009-0000-4000-8000-000000000000',(select id from nodes where parent_id = (select id from nodes where key = 'event_types') and name = 'Sosyal')),
  ('ee00000a-0000-4000-8000-000000000000','Aylık bütçe toplantısı','cancelled','high','84f19ab9-1788-4761-9181-2ac9f0b7a436',current_date + 20,time '11:00','1c000001-0000-4000-8000-000000000000',6,'İptal: katılımcılar yoğun, yeni tarih açılmadı.','075deca4-2769-59ea-ace4-039eed00ca23','cc00000a-0000-4000-8000-000000000000',(select id from nodes where parent_id = (select id from nodes where key = 'event_types') and name = 'Toplantı')),
  ('ee00000b-0000-4000-8000-000000000000','Yıl ortası kongre katılımı','idea','medium',null,null,null,null,3,'Hangi kongreye gidileceği henüz konuşulmadı.','075deca4-2769-59ea-ace4-039eed00ca23','cc00000b-0000-4000-8000-000000000000',(select id from nodes where parent_id = (select id from nodes where key = 'event_types') and name = 'Konferans')),
  ('ee00000c-0000-4000-8000-000000000000','Mekan keşfi: kış kampı','planning','low','8bb5cdb7-eabe-444b-bce5-350d58d623e8',null,null,null,5,'Üç aday mekan var, ziyaret tarihi bekleniyor.','075deca4-2769-59ea-ace4-039eed00ca23','cc00000c-0000-4000-8000-000000000000',(select id from nodes where parent_id = (select id from nodes where key = 'event_types') and name = 'Saha ziyareti')),
  ('ee00000d-0000-4000-8000-000000000000','Kalite denetim eğitimi','idea','high','4f5c8d98-3962-5a7d-b38f-c4a7b023d676',null,null,null,18,'Yeni denetim formu için tarih seçilmedi.','075deca4-2769-59ea-ace4-039eed00ca23','cc00000d-0000-4000-8000-000000000000',(select id from nodes where parent_id = (select id from nodes where key = 'event_types') and name = 'Eğitim'));

-- Katilimcilar (rol: serbest metin, en fazla 60 karakter).
insert into event_participants (event_id,user_id,role) values
  ('ee000001-0000-4000-8000-000000000000','4f5c8d98-3962-5a7d-b38f-c4a7b023d676','Lider'),
  ('ee000001-0000-4000-8000-000000000000','075deca4-2769-59ea-ace4-039eed00ca23',null),
  ('ee000002-0000-4000-8000-000000000000','f1b9e26d-3b3f-40db-a500-f25a3bd05c2c','Eğitmen'),
  ('ee000002-0000-4000-8000-000000000000','7a995bfb-9114-538d-b999-14fa104f12a6',null),
  ('ee000003-0000-4000-8000-000000000000','84f19ab9-1788-4761-9181-2ac9f0b7a436',null),
  ('ee000004-0000-4000-8000-000000000000','075deca4-2769-59ea-ace4-039eed00ca23',null),
  ('ee000004-0000-4000-8000-000000000000','8bb5cdb7-eabe-444b-bce5-350d58d623e8',null),
  ('ee000005-0000-4000-8000-000000000000','8bb5cdb7-eabe-444b-bce5-350d58d623e8','Organizatör'),
  ('ee000005-0000-4000-8000-000000000000','6a39d915-1ee4-44d2-b14b-323d87a5828e',null),
  ('ee000006-0000-4000-8000-000000000000','4f5c8d98-3962-5a7d-b38f-c4a7b023d676','Sorumlu'),
  ('ee000006-0000-4000-8000-000000000000','075deca4-2769-59ea-ace4-039eed00ca23',null),
  ('ee000006-0000-4000-8000-000000000000','7a995bfb-9114-538d-b999-14fa104f12a6',null),
  ('ee000007-0000-4000-8000-000000000000','075deca4-2769-59ea-ace4-039eed00ca23','Sorumlu'),
  ('ee000007-0000-4000-8000-000000000000','84f19ab9-1788-4761-9181-2ac9f0b7a436',null),
  ('ee000008-0000-4000-8000-000000000000','f1b9e26d-3b3f-40db-a500-f25a3bd05c2c','Sorumlu'),
  ('ee000008-0000-4000-8000-000000000000','6a39d915-1ee4-44d2-b14b-323d87a5828e',null),
  ('ee000009-0000-4000-8000-000000000000','6a39d915-1ee4-44d2-b14b-323d87a5828e','Sorumlu'),
  ('ee00000a-0000-4000-8000-000000000000','84f19ab9-1788-4761-9181-2ac9f0b7a436','Sorumlu'),
  ('ee00000a-0000-4000-8000-000000000000','4f5c8d98-3962-5a7d-b38f-c4a7b023d676',null),
  ('ee00000c-0000-4000-8000-000000000000','8bb5cdb7-eabe-444b-bce5-350d58d623e8','Sorumlu');

-- Ekipler (etkinlik birden fazla ekibi ilgilendirebilir).
insert into event_teams (event_id,team_id) values
  ('ee000001-0000-4000-8000-000000000000','b7d5cc5f-ef59-594b-a67a-6a356fd372f3'),
  ('ee000002-0000-4000-8000-000000000000','d615f71d-4e38-5eb1-b9ec-fa10341c9d16'),
  ('ee000003-0000-4000-8000-000000000000','fc8b1cd5-7c9f-53c6-a2cc-978a9bec79a5'),
  ('ee000004-0000-4000-8000-000000000000','2ebfe4f2-d0cc-5e82-9579-059601fe9275'),
  ('ee000005-0000-4000-8000-000000000000','2ebfe4f2-d0cc-5e82-9579-059601fe9275'),
  ('ee000006-0000-4000-8000-000000000000','fc8b1cd5-7c9f-53c6-a2cc-978a9bec79a5'),
  ('ee000006-0000-4000-8000-000000000000','b7d5cc5f-ef59-594b-a67a-6a356fd372f3'),
  ('ee000007-0000-4000-8000-000000000000','fc8b1cd5-7c9f-53c6-a2cc-978a9bec79a5'),
  ('ee000007-0000-4000-8000-000000000000','5aaca90a-6a2c-5366-8b7d-4af9b8039dc2'),
  ('ee000008-0000-4000-8000-000000000000','5aaca90a-6a2c-5366-8b7d-4af9b8039dc2'),
  ('ee00000a-0000-4000-8000-000000000000','b7d5cc5f-ef59-594b-a67a-6a356fd372f3'),
  ('ee00000c-0000-4000-8000-000000000000','2ebfe4f2-d0cc-5e82-9579-059601fe9275'),
  ('ee00000d-0000-4000-8000-000000000000','5aaca90a-6a2c-5366-8b7d-4af9b8039dc2');

-- Hazirlik adimlari: offset_days etkinlik tarihine gore (gun farki), due_date mutlak.
insert into event_checkpoints (event_id,label,offset_days,due_date,done_at,position) values
  ('ee000006-0000-4000-8000-000000000000','Konuşmacılar kesinleşti',-21,null,now() - interval '5 day',0),
  ('ee000006-0000-4000-8000-000000000000','OTF gönderildi',-7,null,null,1),
  ('ee000006-0000-4000-8000-000000000000','Katılımcı listesi',null,current_date + 2,null,2),
  ('ee000007-0000-4000-8000-000000000000','Malzeme hazır',-7,null,null,0),
  ('ee000008-0000-4000-8000-000000000000','Ziyaret onayı',null,current_date + 20,null,0);
