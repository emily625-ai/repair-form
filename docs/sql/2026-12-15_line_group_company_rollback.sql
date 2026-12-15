-- 還原 2026-12-15 新增的 8 個 LINE 群組公司對應（三新、騏霖、台肥、瑞建、東泰興、水美、純聚、久資化工）
-- 依據：宗悌 12/15 群組截圖與「對，都是分開的」
delete from public.line_sender_company
where key_type = 'group'
  and sender_id in (
    'C9a97d75a05d1f02d1ade6c2e27c3baf8',
    'C483102205bd4e962167d519293d8aa24',
    'C4abb338f89bc142aa9599944c613c9f6',
    'Caf1851b56eb41dde458cf7577f488190',
    'C597257c1ed4f085e538dfa1f87e2e045',
    'Cd1fd0709536a08de46bd04f36a54f4d9',
    'Cb8ed67c2392b5a874535e050cc632cdc',
    'C64984c31e7128ccffe6d0dff1bad3a4e'
  );
