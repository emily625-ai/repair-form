-- 還原 2026-12-16_swift_subcategory_merge.sql
begin;
update cases set new_subcategory='查核分析說明', classification_code='V3-0341' where id='20261110-007' and project_name='SWIFT' and classification_code='V3-0369';
insert into activity_log(case_id,action,changed_by,detail) values('20261110-007','編輯','Claude（依使用者指示）','分類還原（SWIFT 次分類取消還原）：SWIFT－問題諮詢／一般諮詢 → SWIFT－問題諮詢／查核分析說明');
update cases set new_subcategory='地磅資料未回傳', classification_code='V3-0335' where id='20261112-002' and project_name='SWIFT' and classification_code='V3-0367';
insert into activity_log(case_id,action,changed_by,detail) values('20261112-002','編輯','Claude（依使用者指示）','分類還原（SWIFT 次分類取消還原）：SWIFT－硬體／硬體異常 → SWIFT－硬體／地磅資料未回傳');
update cases set new_subcategory='查核分析說明', classification_code='V3-0341' where id='20261116-004' and project_name='SWIFT' and classification_code='V3-0369';
insert into activity_log(case_id,action,changed_by,detail) values('20261116-004','編輯','Claude（依使用者指示）','分類還原（SWIFT 次分類取消還原）：SWIFT－問題諮詢／一般諮詢 → SWIFT－問題諮詢／查核分析說明');
update cases set new_subcategory='爐溫/其他設備訊號未回傳', classification_code='V3-0337' where id='20261214-009' and project_name='SWIFT' and classification_code='V3-0367';
insert into activity_log(case_id,action,changed_by,detail) values('20261214-009','編輯','Claude（依使用者指示）','分類還原（SWIFT 次分類取消還原）：SWIFT－硬體／硬體異常 → SWIFT－硬體／爐溫/其他設備訊號未回傳');
update cases set new_subcategory='影像/辨識資料異常', classification_code='V3-0338' where id='20261216-004' and project_name='SWIFT' and classification_code='V3-0368';
insert into activity_log(case_id,action,changed_by,detail) values('20261216-004','編輯','Claude（依使用者指示）','分類還原（SWIFT 次分類取消還原）：SWIFT－軟體／軟體異常 → SWIFT－軟體／影像/辨識資料異常');
commit;
