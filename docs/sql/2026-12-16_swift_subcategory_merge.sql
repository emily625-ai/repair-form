-- 2026-12-16 宗悌：SWIFT 問題次分類取消（每個大類只留一個次分類）
begin;
update cases set new_subcategory='一般諮詢', classification_code='V3-0369' where id='20261110-007' and project_name='SWIFT' and classification_code='V3-0341';
insert into activity_log(case_id,action,changed_by,detail) values('20261110-007','編輯','Claude（依使用者指示）','分類調整（SWIFT 次分類取消）：SWIFT－問題諮詢／查核分析說明 → SWIFT－問題諮詢／一般諮詢');
update cases set new_subcategory='硬體異常', classification_code='V3-0367' where id='20261112-002' and project_name='SWIFT' and classification_code='V3-0335';
insert into activity_log(case_id,action,changed_by,detail) values('20261112-002','編輯','Claude（依使用者指示）','分類調整（SWIFT 次分類取消）：SWIFT－硬體／地磅資料未回傳 → SWIFT－硬體／硬體異常');
update cases set new_subcategory='一般諮詢', classification_code='V3-0369' where id='20261116-004' and project_name='SWIFT' and classification_code='V3-0341';
insert into activity_log(case_id,action,changed_by,detail) values('20261116-004','編輯','Claude（依使用者指示）','分類調整（SWIFT 次分類取消）：SWIFT－問題諮詢／查核分析說明 → SWIFT－問題諮詢／一般諮詢');
update cases set new_subcategory='硬體異常', classification_code='V3-0367' where id='20261214-009' and project_name='SWIFT' and classification_code='V3-0337';
insert into activity_log(case_id,action,changed_by,detail) values('20261214-009','編輯','Claude（依使用者指示）','分類調整（SWIFT 次分類取消）：SWIFT－硬體／爐溫/其他設備訊號未回傳 → SWIFT－硬體／硬體異常');
update cases set new_subcategory='軟體異常', classification_code='V3-0368' where id='20261216-004' and project_name='SWIFT' and classification_code='V3-0338';
insert into activity_log(case_id,action,changed_by,detail) values('20261216-004','編輯','Claude（依使用者指示）','分類調整（SWIFT 次分類取消）：SWIFT－軟體／影像/辨識資料異常 → SWIFT－軟體／軟體異常');
commit;
